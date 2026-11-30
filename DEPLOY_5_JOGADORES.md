# Guia de Deploy & Link Público para 5+ Jogadores — Dossiê 1808

Este guia responde de forma direta e transparente à pergunta:
> **"O link que vou mandar para 5+ pessoas vai ficar sempre ativo e com memória compartilhada?"**

---

## 1. Resumo Honesto (Leia Antes de Escolher)

Existem **duas formas** de colocar a mesa online hoje:

| Modalidade | Fica ativo 24/7? | Memória compartilhada para 5+ jogadores? | Onde os dados ficam salvos? | Custo |
| :--- | :--- | :--- | :--- | :--- |
| **A. Túnel no seu PC** (`scripts/iniciar-mesa-online.ps1`) | **Não.** Só enquanto seu PC e o terminal estiverem ligados. | **Sim (100%).** Todos editam a mesma crônica em tempo real. | `.data/chronicle-db.json` no seu próprio PC. | **Grátis** |
| **B. Nuvem Node.js Contínua + Disco** (Railway, Fly.io, Render pago ou VPS) | **Sim (24/7).** | **Sim (100%).** | `.data/chronicle-db.json` no volume persistente do servidor. | **Trial / ~$5/mês** (ou Oracle Free VPS) |
| **C. Vercel (Serverless) pura — SEM configurar Supabase** | Sim (24/7) | **NÃO!** Cada função serverless tem `/tmp` isolado e efêmero. | **Perde ou dessincroniza os dados!** | Grátis (não recomendado sem DB) |
| **D. Vercel + Supabase Postgres** *(requer finalizar `SupabaseRepository`)* | **Sim (24/7).** | **Sim (100%).** | Banco PostgreSQL gerenciado no Supabase (`supabase/schema.sql`). | **Grátis** (free tier) |

---

## 2. Detalhe Crítico Sobre a "Memória" da Aplicação

### Como a memória funciona hoje no código
1. O app usa `ApiRepository` como padrão no navegador, enviando leituras e gravações para as APIs `/api/chronicle` e `/api/chronicle/[id]`.
2. No servidor Node.js, `serverStore.ts` salva o estado inteiro da mesa (turnos, rolagens 3d6, pistas no mural e no bolso, post-its, fios vermelhos, códice histórico, sussurros e chat do Bar Off-Game) no arquivo:
   - **`.data/chronicle-db.json`** (com fallback automático para `/tmp/chronicle-db.json` caso o sistema de arquivos seja somente leitura).
3. Portanto, **todos os 5+ jogadores veem e editam a mesma memória** desde que o servidor seja um processo Node contínuo com disco persistente — **ou** que a aplicação esteja conectada a um banco de dados externo (como Supabase Postgres).

### Por que a Vercel sozinha NÃO mantém `.data/chronicle-db.json`
- A Vercel executa rotas de API em **funções serverless** isoladas e efêmeras:
  - A pasta do projeto é **somente leitura** em runtime (`/var/task`).
  - O diretório `/tmp` é **temporário por instância**: além de não ser compartilhado entre usuários/regiões em múltiplas invocações simultâneas, ele é **apagado** sempre que a função hiberna ou recebe novo deploy.
- Além disso, neste repositório:
  - `src/lib/repository/supabaseRepository.ts` ainda está em **modo esqueleto** (lança erro se `NEXT_PUBLIC_USE_SUPABASE=true`), e `@supabase/supabase-js` ainda não está instalado no `package.json`.
  - O schema SQL completo já está pronto em `supabase/schema.sql`, mas exige implementar os métodos de `SupabaseRepository` antes de usar a Vercel com persistência real.

---

## 3. Diagnóstico do Seu Ambiente Local (Windows)

Verificado em `c:\Users\PC\rpg`:
- **Node.js**: `v24.20.0` (instalado)
- **npm / npx**: `11.19.0` (instalado)
- **Git**: `2.51.1` (instalado; esta pasta ainda não tem `.git` inicializado)
- **OpenSSH (`ssh`) e `winget`**: instalados
- **cloudflared**: `2026.11.2` instalado em `%LOCALAPPDATA%\cloudflared\cloudflared.exe` (adicionado ao PATH do usuário)
- **IP Wi-Fi detectado**: `192.168.0.5`
- **Outras ferramentas ausentes**: `ngrok`, `vercel`, `railway`, `docker` não estão instalados (`npx localtunnel` e `ssh` com `localhost.run` existem como fallback).

---

## 4. Opção 1 — Testar Hoje em 2 Minutos (Seu PC + Link Público via Túnel)

Ideal para **jogar agora com os 5 amigos** com zero cadastro em nuvem e **memória 100% persistente** em `.data/chronicle-db.json`.

### Túnel recomendado (`cloudflared` já instalado!)
O `cloudflared` (túnel gratuito oficial da Cloudflare, sem tela de senha e sem o erro `503` comum do `localtunnel`) já está instalado e configurado para uso automático pelo script abaixo. Caso precise executar manualmente com o servidor rodando na porta `3000`:
```powershell
cloudflared tunnel --url http://127.0.0.1:3000
```

### Iniciar a mesa em modo Produção (rápido para 5+ jogadores)
Na pasta `c:\Users\PC\rpg`, execute:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\iniciar-mesa-online.ps1
```

O script faz automaticamente:
1. Verifica/gera o build de produção (`npm run build`) — muito mais rápido e estável que `npm run dev` para 5+ conexões simultâneas.
2. Inicia o servidor Next.js em modo produção (`next start -H 0.0.0.0 -p 3000`).
3. Mostra:
   - Link local: `http://localhost:3000`
   - Link na mesma rede Wi-Fi: `http://192.168.0.5:3000`
   - Link público **HTTPS** via `cloudflared` (`https://....trycloudflare.com`) ou `npx localtunnel` (`https://....loca.lt`).

> **Importante sobre `localtunnel` (se não instalar `cloudflared`):**
> Na primeira visita de cada jogador, o Localtunnel mostra uma tela pedindo **"Tunnel Password"**. A senha é exatamente o **IP público do seu PC** (o próprio script busca e imprime esse IP na sua tela para você colar no WhatsApp junto com o link).

> **Limitação honesta do túnel no PC:**
> Se você fechar o terminal, desligar o computador ou deixá-lo hibernar, o link para de responder. Quando ligar de novo e rodar o script, **toda a história continua salva em `.data/chronicle-db.json`**, apenas será gerada uma nova URL temporária (no Cloudflare Try / Localtunnel sem domínio fixo).

---

## 5. Opção 2 — Link Sempre Ativo 24/7 na Nuvem COM Memória (Sem Reescrever Código)

Para ter um **link fixo 24/7** usando a persistência atual em `.data/chronicle-db.json`, você precisa de um serviço que rode **Node.js contínuo** (`npm run build` + `npm run start`) com **Volume / Disco Persistente** montado em `/app/.data`.

### Antes de subir para GitHub / Nuvem
1. Inicialize o Git e ignore arquivos locais/dados de teste (adicione `.data/` ao `.gitignore` para não enviar seu save local junto com o código):
   ```powershell
   Add-Content .gitignore "`n# Persistencia local de sessoes`n/.data/"
   git init
   git add .
   git commit -m "Dossie 1808 pronto para deploy"
   ```
2. Crie o repositório no GitHub e envie o código (`git remote add origin ... && git push -u origin main`).

### Comparativo honesto dos provedores Node.js com Disco

1. **Railway (mais fácil para começar, com Volume persistente)**
   - *Plano*: oferece trial inicial gratuito ($5 de crédito) e depois plano Hobby (~$5/mês). **Não é 100% gratuito indefinidamente.**
   - *Como configurar*:
     - Conecte o repositório do GitHub.
     - Build Command: `npm run build`
     - Start Command: `npm run start`
     - Adicione um **Volume** montado em `/app/.data` (ou `<workdir>/.data`).
     - Configure as variáveis desejadas (ex.: `GEMINI_API_KEY`).

2. **Render (Web Service Node.js)**
   - *Atenção ao Free Tier*: o plano **Free** do Render hiberna após ~15 min sem acessos **e NÃO possui Persistent Disk** (qualquer alteração em `.data/chronicle-db.json` é perdida a cada sleep/restart/redeploy).
   - Para memória persistente no Render usando arquivo JSON, é necessário usar o plano pago de instância + **Persistent Disk** montado na pasta `.data` do projeto (`Mount Path: /opt/render/project/src/.data`).

3. **Fly.io (VM + Volume persistente)**
   - Permite criar VM pequena + **Volume de 1 GB** montado em `/app/.data` (porém exige cadastro de cartão de crédito na conta e pode aplicar cobrança mínima caso exceda limites do free allowance vigente).
   - Comandos base após instalar `flyctl`: `fly launch --no-deploy`, criar volume `fly volumes create rpg_data --size 1`, montar `destination = "/app/.data"` no `fly.toml`, e `fly deploy`.

4. **VPS Linux (Oracle Cloud Always Free, Hetzner, DigitalOcean, etc.) — Melhor 24/7 Real**
   - Uma VPS Ubuntu com Node 20/22 + `pm2` + **Caddy** (HTTPS automático) mantém o servidor **100% ativo 24/7 sem hibernação** e grava diretamente em `.data/chronicle-db.json`:
     ```bash
     npm ci
     npm run build
     pm2 start npm --name "dossie-1808" -- run start
     pm2 save
     ```
     Com Caddy apontando para `localhost:3000`, você ganha domínio HTTPS permanente, microfone funcionando em todos os celulares e backup simples copiando `.data/chronicle-db.json`.

---

## 6. Opção 3 — Vercel + Supabase Postgres (24/7 Gratuito Serverless)

Se você quiser usar **Vercel (Free) + Supabase (Free)** com link 24/7 totalmente gratuito e banco Postgres escalável:
1. Crie um projeto no Supabase e execute `supabase/schema.sql` no SQL Editor.
2. Instale `@supabase/supabase-js` no projeto (`npm install @supabase/supabase-js`).
3. Implemente os métodos em `src/lib/repository/supabaseRepository.ts` (hoje eles lançam erro `"SupabaseRepository em modo esqueleto"`).
4. Configure na Vercel:
   - `NEXT_PUBLIC_USE_SUPABASE=true`
   - `NEXT_PUBLIC_SUPABASE_URL=...`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=...`
   - `GEMINI_API_KEY=...` (opcional)

---

## 7. Checklist Rápido para a Sessão com 5+ Jogadores

- **HTTPS é obrigatório para gravação de áudio (microfone):** o navegador só libera `navigator.mediaDevices.getUserMedia` em `https://...` ou `http://localhost:3000`. Pelo Wi-Fi (`http://192.168.x.x:3000`), celulares bloqueiam o microfone (mas turnos em texto, rolagens 3d6, mural, códice e músicas funcionam normalmente!). Usando o túnel HTTPS (`cloudflared` ou `localtunnel`) ou domínio na nuvem com HTTPS, o microfone funciona no celular de todos.
- **Link direto para mandar aos amigos:** `<SEU_LINK>/cronica/demo-1808-travessia` (ou crie uma crônica própria no Lobby e use o botão de copiar link de convite).
- **Backup da memória:** copie o arquivo `.data/chronicle-db.json` antes ou depois da sessão para guardar o histórico da campanha.
- **IA Histórica (Coxia do Mestre):** funciona mesmo sem `GEMINI_API_KEY` (modo simulado 1808). Para IA ao vivo, crie `.env.local` baseado em `.env.example` com sua chave do Google AI Studio e reinicie o servidor.
