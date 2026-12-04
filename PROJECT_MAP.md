# PROJECT_MAP — ANANSI (Teia de Crônicas)

> Mapa enxuto da arquitetura (atualizado em Onda #8).

## Núcleo & Identidade
- `src/app/layout.tsx`, `public/manifest.json`: Metadados PWA ANANSI.
- `src/components/brand/AnansiLogo.tsx`: SVG dourado (teia + d6) + suporte `/public/logo-anansi.png`.
- `src/lib/rules/erasCatalog.ts`: 6 presets históricos brasileiros + época livre.
- `src/types/game.ts`, `src/types/character.ts`: Contratos TypeScript (Teia, Blind Rolls, Settings, Voz PT-BR).

## Páginas, Auth & APIs
- `src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/entrar/[inviteCode]/page.tsx`, `src/app/auth/callback/route.ts`: Lobby, Auth e Convites.
- `src/app/cronica/[id]/page.tsx`: Sala principal (Cena, Teia, Ficha, Códice, Taverna, Escudo GM).
- `src/app/api/ai-assistant/route.ts`, `src/app/api/tts/route.ts`, `src/app/api/transcribe/route.ts`: IA Oráculo, Google Cloud TTS e transcrição.

## Dados & Supabase
- `src/lib/repository/supabaseRepository.ts`, `localStorageRepository.ts`, `serverStore.ts`: Camada unificada com fallbacks seguros.
- `supabase/schema.sql`, `supabase/migrations/fase5_anansi.sql`: Postgres + RLS + Storage (`media`, `audios`, `tts-audio`).

## Sala de Jogo, Teia, Dados & Áudio
- `src/components/layout/`: `TopBar`, `CampaignBanner`, `WorldClockBanner`, `BottomNav`, `AtmosphereMiniPlayer`.
- `src/components/scene/`: `SceneFeed`, `TurnComposer`, `DiceTray3d6`, `DiceRoller3d6Modal`, `QuickRollPanel`, `SoundboardBar`, `ListenSceneBar`.
- `src/components/board/`: `ClueBoardCanvas` (Teia de Anansi polimórfica Pista/NPC/PJ + Lista 360px).
- `src/components/character/`: `CharacterWizard`, `CharacterSheetCard`, `LiveSheetPanel` (+ seletor Voz PT-BR).
- `src/components/gm/`: `GMPanelDrawer`, `CampaignSettingsModal`, `OracleChatPanel`.
- `src/lib/audio/`: `WebAudioAtmosphereEngine.ts` (singleton único + Soundboard), `ttsCatalog.ts`.
- `src/lib/media/imageUpload.ts`: Compressão e upload (`media` bucket: `clues`, `avatars`, `covers`).
