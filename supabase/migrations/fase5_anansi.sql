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

COMMIT;
