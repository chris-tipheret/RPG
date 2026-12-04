# PROJECT_MAP — ANANSI (Teia de Crônicas)

> Mapa enxuto da arquitetura (atualizado a cada Onda).

## Núcleo & Identidade
- `src/app/layout.tsx`, `public/manifest.json`: Metadados PWA ANANSI.
- `src/components/brand/AnansiLogo.tsx`: SVG dourado (teia + d6) + suporte `/public/logo-anansi.png`.
- `src/lib/rules/erasCatalog.ts`: 6 presets históricos brasileiros + época livre.
- `src/types/game.ts`, `src/types/character.ts`: Contratos TypeScript centrais.

## Páginas & Autenticação (Preservado)
- `src/app/page.tsx`: Lobby ANANSI, Minhas Crônicas, Entrar por código, Forjar Nova Campanha.
- `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/entrar/[inviteCode]/page.tsx`: Auth Supabase + convites.
- `src/app/cronica/[id]/page.tsx`: Sala principal (Cena, Teia, Personagens, Códice, Taverna, Escudo GM).

## Dados & Supabase
- `src/lib/repository/supabaseRepository.ts`, `localStorageRepository.ts`, `serverStore.ts`: Camada unificada.
- `supabase/schema.sql`, `supabase/migrations/fase5_anansi.sql`: Banco Postgres + RLS + Storage (`media`, `audios`, `tts-audio`).

## Sala de Jogo & Imersão
- `src/components/layout/`: `TopBar`, `CampaignBanner`, `WorldClockBanner`, `BottomNav`, `AudioMixerPopover`.
- `src/components/scene/`: `SceneFeed`, `TurnComposer`, `DiceRoller3d6Modal`, `QuickRollPanel`, `DiceResultBlock`, `AudioRecorder`, `AudioPlayer`.
- `src/components/board/`: `ClueBoardCanvas` (Teia de Anansi), `ClueCard`, `StickyNoteModal`.
- `src/components/character/`: `CharacterWizard`, `CharacterSheetCard`, `LiveSheetPanel`, `PortraitSelector`.
- `src/components/gm/`: `GMPanelDrawer` (+ Oráculo IA + Configs nas Ondas 4–5).
- `src/lib/audio/`: `WebAudioAtmosphereEngine.ts` (singleton áudio/SFX), `presets.ts`.
- `src/lib/media/imageUpload.ts`: Compressão e upload (`media` bucket: `clues`, `avatars`, `covers`).
