-- ====================================================================
-- MIGRAÇÃO FASE 2: Escudo do Mestre & Imersão ("Dossiê Histórico")
-- ====================================================================
-- Script 100% idempotente. Execute no SQL Editor do seu projeto Supabase.
-- ====================================================================

-- 1. Tabela de NPCs da Crônica (visível apenas para o Mestre via RLS)
CREATE TABLE IF NOT EXISTS public.campaign_npcs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  title_role TEXT NOT NULL DEFAULT '',
  appearance TEXT NOT NULL DEFAULT '',
  hidden_goal TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_npcs_campaign
  ON public.campaign_npcs(campaign_id);

ALTER TABLE public.campaign_npcs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "campaign_npcs_gm_all" ON public.campaign_npcs;
CREATE POLICY "campaign_npcs_gm_all" ON public.campaign_npcs
  FOR ALL TO authenticated
  USING (public.is_campaign_gm(campaign_id))
  WITH CHECK (public.is_campaign_gm(campaign_id));

-- 2. Bloco de Rascunho Privado do Mestre (visível apenas para o Mestre via RLS)
CREATE TABLE IF NOT EXISTS public.campaign_gm_secrets (
  campaign_id UUID PRIMARY KEY REFERENCES public.campaigns(id) ON DELETE CASCADE,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.campaign_gm_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "campaign_gm_secrets_gm_all" ON public.campaign_gm_secrets;
CREATE POLICY "campaign_gm_secrets_gm_all" ON public.campaign_gm_secrets
  FOR ALL TO authenticated
  USING (public.is_campaign_gm(campaign_id))
  WITH CHECK (public.is_campaign_gm(campaign_id));

-- 3. Colunas adicionais em tabelas existentes (idempotentes)
ALTER TABLE public.clues
  ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE public.scene_entries
  ADD COLUMN IF NOT EXISTS is_edited BOOLEAN NOT NULL DEFAULT false;

-- 4. Garantia do bucket público `media` para retratos e pistas
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'media',
  'media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read media fase2" ON storage.objects;
CREATE POLICY "Public read media fase2" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'media');

DROP POLICY IF EXISTS "Authenticated upload media fase2" ON storage.objects;
CREATE POLICY "Authenticated upload media fase2" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'media');
