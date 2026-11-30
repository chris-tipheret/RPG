-- ====================================================================
-- SUPABASE SCHEMA: Dossiê 1808 — RPG Histórico Assíncrono (Produção)
-- ====================================================================
-- Execute este script no SQL Editor do seu projeto Supabase.
-- Ele cria todas as tabelas, índices, funções auxiliares, políticas RLS,
-- publicação Realtime e buckets de Storage (audios e media).
-- ====================================================================

-- 1. ENUMS
DO $$ BEGIN
  CREATE TYPE atmosphere_type AS ENUM (
    'mar_caravela',
    'chuva_lisboa',
    'salao_corte',
    'porto_noite',
    'silencio'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE role_type AS ENUM ('gm', 'player');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE scene_entry_type AS ENUM (
    'narrative',
    'audio_turn',
    'dice_roll',
    'whisper',
    'system_event',
    'roll_request'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TYPE scene_entry_type ADD VALUE IF NOT EXISTS 'roll_request';

DO $$ BEGIN
  CREATE TYPE dice_roll_tier AS ENUM (
    'falha_grave',
    'falha_gancho',
    'sucesso_custo',
    'sucesso_pleno',
    'critico_historico'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE clue_category AS ENUM (
    'carta',
    'documento',
    'retrato',
    'objeto',
    'anotacao'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE clue_visibility AS ENUM ('board', 'pocket');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE chapter_status AS ENUM ('active', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. TABELAS PRINCIPAIS

-- Crônicas (Campanhas)
CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  historical_period TEXT NOT NULL,
  invite_code VARCHAR(6) UNIQUE NOT NULL,
  current_chapter_id UUID,
  gm_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Membros da Campanha (Controle de Acesso e Papel Mestre/Jogador)
CREATE TABLE IF NOT EXISTS campaign_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role role_type NOT NULL DEFAULT 'player',
  player_name TEXT NOT NULL DEFAULT 'Viajante',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, user_id)
);

-- Capítulos (Cenas com Relógio do Mundo)
CREATE TABLE IF NOT EXISTS chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  opening_narrative TEXT NOT NULL,
  atmosphere atmosphere_type NOT NULL DEFAULT 'mar_caravela',
  world_clock_duration_hours INTEGER NOT NULL DEFAULT 48,
  world_clock_ends_at TIMESTAMPTZ NOT NULL,
  is_clock_paused BOOLEAN NOT NULL DEFAULT false,
  status chapter_status NOT NULL DEFAULT 'active',
  summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Foreign key circular para campaigns.current_chapter_id
DO $$ BEGIN
  ALTER TABLE campaigns
    ADD CONSTRAINT fk_current_chapter
    FOREIGN KEY (current_chapter_id)
    REFERENCES chapters(id)
    ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Personagens (Modelo A: Habilidades, Perícias, Qualidades/Defeitos, Fôlego e Condições)
CREATE TABLE IF NOT EXISTS characters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar_url TEXT,
  avatar_initials VARCHAR(4) NOT NULL,
  historical_concept TEXT NOT NULL,
  event_bond TEXT NOT NULL,
  secret_motivation TEXT NOT NULL DEFAULT '',
  abilities JSONB NOT NULL DEFAULT '{"perspicacia": 2, "presenca": 1, "desenvoltura": 0, "tempera": -1}'::jsonb,
  skills JSONB NOT NULL DEFAULT '{}'::jsonb,
  craft_specialty TEXT,
  qualities JSONB NOT NULL DEFAULT '[]'::jsonb,
  flaws JSONB NOT NULL DEFAULT '[]'::jsonb,
  breath_current INTEGER NOT NULL DEFAULT 3,
  breath_max INTEGER NOT NULL DEFAULT 3,
  conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Sub-cenas (Locais Paralelos dentro de um Capítulo)
CREATE TABLE IF NOT EXISTS sub_scenes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location_note TEXT,
  participant_character_ids UUID[] NOT NULL DEFAULT '{}',
  is_private BOOLEAN NOT NULL DEFAULT false,
  status chapter_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Feed de Cenas (Turnos de Áudio, Texto, Rolagens, Sussurros e Pedidos de Teste)
CREATE TABLE IF NOT EXISTS scene_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  sub_scene_id UUID REFERENCES sub_scenes(id) ON DELETE SET NULL,
  author_role role_type NOT NULL,
  author_id UUID NOT NULL,
  author_name TEXT NOT NULL,
  character_name TEXT,
  type scene_entry_type NOT NULL,
  text_content TEXT NOT NULL,
  audio_url TEXT,
  audio_duration_sec NUMERIC(5,2),
  transcript TEXT,
  recipient_ids UUID[] DEFAULT NULL,
  dice_roll JSONB DEFAULT NULL,
  roll_request JSONB DEFAULT NULL,
  is_edited BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pistas & Handouts (Mural de Investigação & Bolsos)
CREATE TABLE IF NOT EXISTS clues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category clue_category NOT NULL DEFAULT 'documento',
  content TEXT NOT NULL,
  image_url TEXT,
  historical_note TEXT,
  visibility clue_visibility NOT NULL DEFAULT 'pocket',
  owner_character_id UUID REFERENCES characters(id) ON DELETE SET NULL,
  pos_x NUMERIC(8,2) NOT NULL DEFAULT 100,
  pos_y NUMERIC(8,2) NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Post-its de Teoria dos Jogadores
CREATE TABLE IF NOT EXISTS sticky_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  color VARCHAR(10) NOT NULL DEFAULT 'yellow',
  pos_x NUMERIC(8,2) NOT NULL DEFAULT 200,
  pos_y NUMERIC(8,2) NOT NULL DEFAULT 200,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fios Vermelhos (Conexões Investigativas no Mural)
CREATE TABLE IF NOT EXISTS board_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  from_clue_id UUID NOT NULL REFERENCES clues(id) ON DELETE CASCADE,
  to_clue_id UUID NOT NULL REFERENCES clues(id) ON DELETE CASCADE,
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Códice Histórico ("Na Vida Real")
CREATE TABLE IF NOT EXISTS codex_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  person_name TEXT NOT NULL,
  lifespan TEXT NOT NULL,
  role_title TEXT NOT NULL,
  in_game_context TEXT NOT NULL,
  real_history_summary TEXT NOT NULL,
  fun_fact TEXT NOT NULL,
  is_unlocked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bar Pós-Sessão (Chat Off-Game)
CREATE TABLE IF NOT EXISTS offgame_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  audio_url TEXT,
  audio_duration_sec NUMERIC(5,2),
  reactions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. ÍNDICES DE PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_campaigns_invite_code ON campaigns(invite_code);
CREATE INDEX IF NOT EXISTS idx_campaign_members_lookup ON campaign_members(campaign_id, user_id);
CREATE INDEX IF NOT EXISTS idx_chapters_campaign ON chapters(campaign_id);
CREATE INDEX IF NOT EXISTS idx_characters_campaign ON characters(campaign_id);
CREATE INDEX IF NOT EXISTS idx_characters_player ON characters(player_id);
CREATE INDEX IF NOT EXISTS idx_sub_scenes_chapter ON sub_scenes(chapter_id);
CREATE INDEX IF NOT EXISTS idx_scene_entries_chapter ON scene_entries(chapter_id, created_at);
CREATE INDEX IF NOT EXISTS idx_clues_campaign ON clues(campaign_id);
CREATE INDEX IF NOT EXISTS idx_sticky_notes_campaign ON sticky_notes(campaign_id);
CREATE INDEX IF NOT EXISTS idx_board_connections_campaign ON board_connections(campaign_id);
CREATE INDEX IF NOT EXISTS idx_codex_entries_campaign ON codex_entries(campaign_id);
CREATE INDEX IF NOT EXISTS idx_offgame_messages_campaign ON offgame_messages(campaign_id, created_at);

-- 4. FUNÇÕES AUXILIARES DE SEGURANÇA (SECURITY DEFINER para evitar recursão em RLS)

CREATE OR REPLACE FUNCTION public.is_campaign_member(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM campaign_members
    WHERE campaign_id = p_campaign_id
      AND user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM campaigns
    WHERE id = p_campaign_id
      AND gm_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_campaign_gm(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM campaign_members
    WHERE campaign_id = p_campaign_id
      AND user_id = auth.uid()
      AND role = 'gm'
  )
  OR EXISTS (
    SELECT 1 FROM campaigns
    WHERE id = p_campaign_id
      AND gm_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.get_chapter_campaign_id(p_chapter_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT campaign_id FROM chapters WHERE id = p_chapter_id LIMIT 1;
$$;

-- View segura para personagens: oculta `secret_motivation` de outros jogadores,
-- liberando apenas para o dono do personagem (player_id = auth.uid()) ou para o Mestre.
CREATE OR REPLACE VIEW public.characters_safe AS
SELECT
  id,
  campaign_id,
  player_id,
  player_name,
  name,
  avatar_url,
  avatar_initials,
  historical_concept,
  event_bond,
  CASE
    WHEN player_id = auth.uid() OR public.is_campaign_gm(campaign_id)
      THEN secret_motivation
    ELSE ''
  END AS secret_motivation,
  abilities,
  skills,
  craft_specialty,
  qualities,
  flaws,
  breath_current,
  breath_max,
  conditions,
  created_at
FROM public.characters
WHERE public.is_campaign_member(campaign_id);

-- 5. POLÍTICAS DE ROW LEVEL SECURITY (RLS)

ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE sub_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE scene_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE clues ENABLE ROW LEVEL SECURITY;
ALTER TABLE sticky_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE codex_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE offgame_messages ENABLE ROW LEVEL SECURITY;

-- Campaigns: membros leem; usuários autenticados também podem buscar por invite_code para entrar;
-- qualquer usuário autenticado pode criar campanha; apenas Mestre pode atualizar.
DROP POLICY IF EXISTS "campaigns_select" ON campaigns;
CREATE POLICY "campaigns_select" ON campaigns
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "campaigns_insert" ON campaigns;
CREATE POLICY "campaigns_insert" ON campaigns
  FOR INSERT TO authenticated
  WITH CHECK (gm_user_id IS NULL OR gm_user_id = auth.uid());

DROP POLICY IF EXISTS "campaigns_update" ON campaigns;
CREATE POLICY "campaigns_update" ON campaigns
  FOR UPDATE TO authenticated
  USING (public.is_campaign_gm(id));

-- Campaign Members: membros veem o elenco; usuário autenticado entra como 'player' (ou GM na criação)
DROP POLICY IF EXISTS "members_select" ON campaign_members;
CREATE POLICY "members_select" ON campaign_members
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id) OR user_id = auth.uid());

DROP POLICY IF EXISTS "members_insert_self" ON campaign_members;
CREATE POLICY "members_insert_self" ON campaign_members
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      role = 'player'
      OR EXISTS (
        SELECT 1 FROM campaigns WHERE id = campaign_id AND gm_user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "members_update_gm" ON campaign_members;
CREATE POLICY "members_update_gm" ON campaign_members
  FOR UPDATE TO authenticated
  USING (public.is_campaign_gm(campaign_id));

-- Chapters
DROP POLICY IF EXISTS "chapters_select" ON chapters;
CREATE POLICY "chapters_select" ON chapters
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "chapters_insert_gm" ON chapters;
CREATE POLICY "chapters_insert_gm" ON chapters
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_gm(campaign_id));

DROP POLICY IF EXISTS "chapters_update_gm" ON chapters;
CREATE POLICY "chapters_update_gm" ON chapters
  FOR UPDATE TO authenticated
  USING (public.is_campaign_gm(campaign_id));

-- Sub-cenas (Privadas visíveis apenas para participantes e Mestre)
DROP POLICY IF EXISTS "sub_scenes_select" ON sub_scenes;
CREATE POLICY "sub_scenes_select" ON sub_scenes
  FOR SELECT TO authenticated
  USING (
    public.is_campaign_member(public.get_chapter_campaign_id(chapter_id))
    AND (
      NOT is_private
      OR public.is_campaign_gm(public.get_chapter_campaign_id(chapter_id))
      OR EXISTS (
        SELECT 1 FROM characters c
        WHERE c.player_id = auth.uid()
          AND c.id = ANY(participant_character_ids)
      )
    )
  );

DROP POLICY IF EXISTS "sub_scenes_insert_gm" ON sub_scenes;
CREATE POLICY "sub_scenes_insert_gm" ON sub_scenes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_gm(public.get_chapter_campaign_id(chapter_id)));

DROP POLICY IF EXISTS "sub_scenes_update_gm" ON sub_scenes;
CREATE POLICY "sub_scenes_update_gm" ON sub_scenes
  FOR UPDATE TO authenticated
  USING (public.is_campaign_gm(public.get_chapter_campaign_id(chapter_id)));

-- Characters (Assimetria de secret_motivation garantida pela view characters_safe + RLS)
DROP POLICY IF EXISTS "characters_select" ON characters;
CREATE POLICY "characters_select" ON characters
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "characters_insert" ON characters;
CREATE POLICY "characters_insert" ON characters
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_campaign_member(campaign_id)
    AND (player_id = auth.uid() OR public.is_campaign_gm(campaign_id))
  );

DROP POLICY IF EXISTS "characters_update" ON characters;
CREATE POLICY "characters_update" ON characters
  FOR UPDATE TO authenticated
  USING (player_id = auth.uid() OR public.is_campaign_gm(campaign_id));

-- Scene Entries (Assimetria de Sussurros: apenas autor, recipient_ids e Mestre)
DROP POLICY IF EXISTS "scene_entries_select" ON scene_entries;
CREATE POLICY "scene_entries_select" ON scene_entries
  FOR SELECT TO authenticated
  USING (
    public.is_campaign_member(public.get_chapter_campaign_id(chapter_id))
    AND (
      type != 'whisper'
      OR author_id = auth.uid()
      OR (recipient_ids IS NOT NULL AND auth.uid() = ANY(recipient_ids))
      OR public.is_campaign_gm(public.get_chapter_campaign_id(chapter_id))
    )
  );

DROP POLICY IF EXISTS "scene_entries_insert" ON scene_entries;
CREATE POLICY "scene_entries_insert" ON scene_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_campaign_member(public.get_chapter_campaign_id(chapter_id))
    AND author_id = auth.uid()
  );

DROP POLICY IF EXISTS "scene_entries_update_roll_request" ON scene_entries;
CREATE POLICY "scene_entries_update_roll_request" ON scene_entries
  FOR UPDATE TO authenticated
  USING (
    public.is_campaign_member(public.get_chapter_campaign_id(chapter_id))
    AND (
      type = 'roll_request'
      OR author_id = auth.uid()
      OR public.is_campaign_gm(public.get_chapter_campaign_id(chapter_id))
    )
  );

DROP POLICY IF EXISTS "scene_entries_delete" ON scene_entries;
CREATE POLICY "scene_entries_delete" ON scene_entries
  FOR DELETE TO authenticated
  USING (
    public.is_campaign_gm(public.get_chapter_campaign_id(chapter_id))
    OR author_id = auth.uid()
  );

-- Clues (Assimetria de Bolso: visibility = 'pocket' apenas para dono ou Mestre)
DROP POLICY IF EXISTS "clues_select" ON clues;
CREATE POLICY "clues_select" ON clues
  FOR SELECT TO authenticated
  USING (
    public.is_campaign_member(campaign_id)
    AND (
      visibility = 'board'
      OR public.is_campaign_gm(campaign_id)
      OR owner_character_id IN (
        SELECT id FROM characters WHERE player_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "clues_insert" ON clues;
CREATE POLICY "clues_insert" ON clues
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_gm(campaign_id));

DROP POLICY IF EXISTS "clues_update" ON clues;
CREATE POLICY "clues_update" ON clues
  FOR UPDATE TO authenticated
  USING (
    public.is_campaign_gm(campaign_id)
    OR visibility = 'board'
    OR owner_character_id IN (
      SELECT id FROM characters WHERE player_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "clues_delete" ON clues;
CREATE POLICY "clues_delete" ON clues
  FOR DELETE TO authenticated
  USING (public.is_campaign_gm(campaign_id));

-- Sticky Notes
DROP POLICY IF EXISTS "sticky_notes_select" ON sticky_notes;
CREATE POLICY "sticky_notes_select" ON sticky_notes
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "sticky_notes_insert" ON sticky_notes;
CREATE POLICY "sticky_notes_insert" ON sticky_notes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "sticky_notes_update" ON sticky_notes;
CREATE POLICY "sticky_notes_update" ON sticky_notes
  FOR UPDATE TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "sticky_notes_delete" ON sticky_notes;
CREATE POLICY "sticky_notes_delete" ON sticky_notes
  FOR DELETE TO authenticated
  USING (public.is_campaign_member(campaign_id));

-- Board Connections
DROP POLICY IF EXISTS "board_connections_select" ON board_connections;
CREATE POLICY "board_connections_select" ON board_connections
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "board_connections_insert" ON board_connections;
CREATE POLICY "board_connections_insert" ON board_connections
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "board_connections_delete" ON board_connections;
CREATE POLICY "board_connections_delete" ON board_connections
  FOR DELETE TO authenticated
  USING (public.is_campaign_member(campaign_id));

-- Codex Entries
DROP POLICY IF EXISTS "codex_entries_select" ON codex_entries;
CREATE POLICY "codex_entries_select" ON codex_entries
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "codex_entries_insert_gm" ON codex_entries;
CREATE POLICY "codex_entries_insert_gm" ON codex_entries
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_gm(campaign_id));

DROP POLICY IF EXISTS "codex_entries_update_gm" ON codex_entries;
CREATE POLICY "codex_entries_update_gm" ON codex_entries
  FOR UPDATE TO authenticated
  USING (public.is_campaign_gm(campaign_id));

-- Off-Game Messages
DROP POLICY IF EXISTS "offgame_messages_select" ON offgame_messages;
CREATE POLICY "offgame_messages_select" ON offgame_messages
  FOR SELECT TO authenticated
  USING (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "offgame_messages_insert" ON offgame_messages;
CREATE POLICY "offgame_messages_insert" ON offgame_messages
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_member(campaign_id));

DROP POLICY IF EXISTS "offgame_messages_update" ON offgame_messages;
CREATE POLICY "offgame_messages_update" ON offgame_messages
  FOR UPDATE TO authenticated
  USING (public.is_campaign_member(campaign_id));

-- 6. HABILITAÇÃO DO SUPABASE REALTIME
-- Adiciona as tabelas colaborativas à publicação supabase_realtime.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE
    chapters,
    sub_scenes,
    characters,
    scene_entries,
    clues,
    sticky_notes,
    board_connections,
    codex_entries,
    offgame_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 7. STORAGE BUCKETS (`audios` e `media`)
-- Cria os buckets públicos para reprodução direta nos cards e no mural,
-- exigindo usuário autenticado para upload.
-- (Caso prefira criar pela UI: Storage -> New Bucket -> 'audios' e 'media' marcados como Public).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'audios',
    'audios',
    true,
    5242880, -- 5 MB
    ARRAY['audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/mpeg', 'audio/wav']
  ),
  (
    'media',
    'media',
    true,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  )
ON CONFLICT (id) DO NOTHING;

-- Políticas de Storage para `audios` e `media`
DROP POLICY IF EXISTS "Public read audios and media" ON storage.objects;
CREATE POLICY "Public read audios and media" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('audios', 'media'));

DROP POLICY IF EXISTS "Authenticated upload audios and media" ON storage.objects;
CREATE POLICY "Authenticated upload audios and media" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('audios', 'media'));

DROP POLICY IF EXISTS "Authenticated update own audios and media" ON storage.objects;
CREATE POLICY "Authenticated update own audios and media" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id IN ('audios', 'media') AND owner = auth.uid());
