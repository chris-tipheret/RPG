-- ====================================================================
-- MIGRAÇÃO FASE 5: ANANSI — Teia de Crônicas
-- ====================================================================
-- Script 100% idempotente. Execute no SQL Editor do seu projeto Supabase.
-- ====================================================================

BEGIN;

-- === ONDA #1: Capa & Época da Campanha ===

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS era_preset_id TEXT;

-- Garante bucket público `media` para capas de campanha, pistas e avatares
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'media',
  'media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read media fase5'
  ) THEN
    CREATE POLICY "Public read media fase5" ON storage.objects
      FOR SELECT TO public
      USING (bucket_id = 'media');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated upload media fase5'
  ) THEN
    CREATE POLICY "Authenticated upload media fase5" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'media');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated update own media fase5'
  ) THEN
    CREATE POLICY "Authenticated update own media fase5" ON storage.objects
      FOR UPDATE TO authenticated
      USING (bucket_id = 'media' AND owner = auth.uid());
  END IF;
END $$;

-- === ONDA #2: A Teia de Anansi & Menções ===

ALTER TABLE public.board_connections
  DROP CONSTRAINT IF EXISTS board_connections_from_clue_id_fkey,
  DROP CONSTRAINT IF EXISTS board_connections_to_clue_id_fkey;

ALTER TABLE public.board_connections
  ADD COLUMN IF NOT EXISTS from_type TEXT DEFAULT 'clue',
  ADD COLUMN IF NOT EXISTS to_type TEXT DEFAULT 'clue',
  ADD COLUMN IF NOT EXISTS thread_color TEXT DEFAULT 'crimson',
  ADD COLUMN IF NOT EXISTS is_secret BOOLEAN DEFAULT false;

ALTER TABLE public.scene_entries
  ADD COLUMN IF NOT EXISTS linked_refs JSONB DEFAULT '[]'::jsonb;

-- === ONDA #4: Configurações da Campanha & Co-Mestres ===

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'campaigns'
      AND policyname = 'campaigns_update_gm_or_cogm_fase5'
  ) THEN
    CREATE POLICY "campaigns_update_gm_or_cogm_fase5" ON public.campaigns
      FOR UPDATE TO authenticated
      USING (public.is_campaign_gm(id))
      WITH CHECK (public.is_campaign_gm(id));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'campaign_members'
      AND policyname = 'campaign_members_select_member_fase5'
  ) THEN
    CREATE POLICY "campaign_members_select_member_fase5" ON public.campaign_members
      FOR SELECT TO authenticated
      USING (public.is_campaign_member(campaign_id));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'campaign_members'
      AND policyname = 'campaign_members_update_gm_fase5'
  ) THEN
    CREATE POLICY "campaign_members_update_gm_fase5" ON public.campaign_members
      FOR UPDATE TO authenticated
      USING (public.is_campaign_gm(campaign_id))
      WITH CHECK (public.is_campaign_gm(campaign_id));
  END IF;
END $$;

-- === ONDA #6: Reações Emoji no Feed da Cena ===

ALTER TABLE public.scene_entries
  ADD COLUMN IF NOT EXISTS reactions JSONB DEFAULT '{}'::jsonb;

-- === ONDA #7: Perfis de Voz PT-BR & Google Cloud TTS Cache ===

ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS voice_profile JSONB DEFAULT NULL;

ALTER TABLE public.campaign_npcs
  ADD COLUMN IF NOT EXISTS voice_profile JSONB DEFAULT NULL;

ALTER TABLE public.scene_entries
  ADD COLUMN IF NOT EXISTS tts_audio_url TEXT;

DROP VIEW IF EXISTS public.characters_safe;
CREATE VIEW public.characters_safe AS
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
  wounds_current,
  wounds_max,
  inventory,
  conditions,
  voice_profile,
  created_at
FROM public.characters
WHERE public.is_campaign_member(campaign_id);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tts-audio',
  'tts-audio',
  true,
  10485760,
  ARRAY['audio/mpeg', 'audio/mp3']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read tts-audio fase5'
  ) THEN
    CREATE POLICY "Public read tts-audio fase5" ON storage.objects
      FOR SELECT TO public
      USING (bucket_id = 'tts-audio');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated upload tts-audio fase5'
  ) THEN
    CREATE POLICY "Authenticated upload tts-audio fase5" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'tts-audio');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'campaigns'
      AND policyname = 'campaigns_select_public_fase5'
  ) THEN
    CREATE POLICY "campaigns_select_public_fase5" ON public.campaigns
      FOR SELECT TO public
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'campaigns'
      AND policyname = 'campaigns_delete_gm_fase5'
  ) THEN
    CREATE POLICY "campaigns_delete_gm_fase5" ON public.campaigns
      FOR DELETE TO authenticated
      USING (public.is_campaign_gm(id) OR gm_user_id = auth.uid());
  END IF;
END $$;

COMMIT;
