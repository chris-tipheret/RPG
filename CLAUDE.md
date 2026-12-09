# Projeto ANANSI (RPG Histórico Assíncrono)

## Stack & Arquitetura
- Next.js (App Router) + TypeScript + Supabase (RLS ativo + RPCs).
- Repositório de dados centralizado em `src/lib/repository/supabaseRepository.ts`.
- Autorização de crônicas/campanhas em `src/lib/api/chronicleAccess.ts`.

## Estado Atual (Concluído)
- Hardening de segurança RLS concluído (`supabase/migrations/fase5_anansi.sql`, RPCs `lookup_campaign_by_invite` e `join_campaign_with_invite`).
- Rotas `/api/chronicle` e `/api/chronicle/[id]` protegidas por autenticação e papel.
- Novo componente de ficha criado em `src/components/character/CharacterSheet.tsx` (0 erros TypeScript), ainda não conectado às páginas.

## Próxima Tarefa Imediata
1. Localizar onde as fichas antigas são renderizadas/editadas no app.
2. Substituir pela nova `CharacterSheet.tsx`, conectando o `onSave` ao repositório real (`supabaseRepository`) e garantindo persistência e validação de permissão.
3. Remover/limpar componentes de ficha legados obsoletos e validar com `npm run build` / `tsc --noEmit`.
