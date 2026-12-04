# LOOP_LOG — ANANSI (8 Ondas em Teia de Aranha)

- **Base inicial:** commit `6fc1aa1` (Dossiê 1808 Fases 1–4 concluídas).

## Status das Ondas
1. **Onda #1 (Rebrand ANANSI, Logo, 6 Épocas & Banner de Capa):** Concluída — Rebrand completo para ANANSI (`AnansiLogo`, `manifest.json`, `layout.tsx`, `login`, `entrar`, `page.tsx`, `TopBar`), catálogo de 6 épocas (`erasCatalog.ts`), upload de capas (`imageUpload.ts`), `CampaignBanner` na Sala da Crônica e schema/repositórios (`fase5_anansi.sql`, `supabaseRepository`, `localStorageRepository`, `serverStore`), validados com `npx tsc --noEmit` e `npm run build` (0 erros).
2. **Onda #2 (A Teia de Anansi — Pistas + NPCs + PJs + Menções no Turno):** Concluída — Teia polimórfica Pista/NPC/PJ (`ClueBoardCanvas.tsx`, `BottomNav.tsx`), fios Dourado/Carmesim/Âmbar com sigilo GM, menções clicáveis no `TurnComposer`/`SceneFeed` integradas em `cronica/[id]/page.tsx`, schema e repositórios (`fase5_anansi.sql`, `supabaseRepository`, `localStorageRepository`, `serverStore`), validados com `npx tsc --noEmit` e `npm run build` (0 erros).
3. **Onda #3 (Dados 3d6 Ultranaturais + Som Procedural + Rolagem Cega):** Concluída — `DiceTray3d6` CSS/SVG 60fps, quique sequencial 1→2→3, SFX orgânico madeira/osso, redação real de Blind Rolls e revelação pelo GM.
4. **Onda #4 (Menu Completo de Configurações da Campanha & Co-Mestres):** Concluída — `CampaignSettingsModal` (3 abas: Geral & Regras, Qualidades/Defeitos/Itens customizados, Narradores & Co-Mestres), propagação para `CharacterWizard`, `LiveSheetPanel` e `TurnComposer`, RLS e repositórios.
5. **Onda #5 (Oráculo de Anansi — Chat Co-Criador IA + Ações em 1 Clique):** Concluída — `OracleChatPanel` no Escudo GM ciente de época/elenco/pistas/teia, `/api/ai-assistant` (`oracle_chat` com fallback multi-época), e botões de 1 clique (Salvar NPC, Criar Fio na Teia, Adicionar Qualidade, Enviar ao Rascunho).
6. **Onda #6 (Camada Social — Reações Emoji, Soundboard SFX, Fala/Ação & Quem Já Agiu):** Concluída — Reações Emoji rápidas persistidas no feed (`toggleSceneEntryReaction`), `SoundboardBar` (7 efeitos Web Audio + barra "Quem já agiu" com lembrete WhatsApp) e atalhos Fala/Ação/Pensamento no `TurnComposer`.
7. **Onda #7 (Vozes PT-BR por Personagem/NPC + Google Cloud TTS + Modo "Ouvir Cena"):** Em andamento.
8. **Onda #8 (Auditoria Singleton Áudio, Migration Consolidada `fase5_anansi.sql` & QA Mobile):** Pendente.
