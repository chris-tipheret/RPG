-- ============================================================================
-- ANANSI — Fase 7: Mapas com Desbloqueio Progressivo (Fog of War) & Mini Avatares
-- Script idempotente para execução no Supabase SQL Editor
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.campaign_maps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Mapa da Crônica',
  image_url TEXT NOT NULL,
  grid_cols INTEGER NOT NULL DEFAULT 5 CHECK (grid_cols BETWEEN 2 AND 10),
  grid_rows INTEGER NOT NULL DEFAULT 5 CHECK (grid_rows BETWEEN 2 AND 10),
  revealed_cells INTEGER[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.map_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  map_id UUID NOT NULL REFERENCES public.campaign_maps(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('character', 'npc')),
  ref_id TEXT NOT NULL,
  label TEXT NOT NULL,
  avatar_url TEXT,
  initials TEXT NOT NULL DEFAULT 'PJ',
  x_percent NUMERIC(5,2) NOT NULL DEFAULT 50,
  y_percent NUMERIC(5,2) NOT NULL DEFAULT 50,
  visible_to_players BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.campaign_maps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_tokens ENABLE ROW LEVEL SECURITY;

-- Políticas de campaign_maps
DROP POLICY IF EXISTS "campaign_maps_select_member" ON public.campaign_maps;
CREATE POLICY "campaign_maps_select_member"
  ON public.campaign_maps
  FOR SELECT
  TO authenticated
  USING (
    public.is_campaign_member(campaign_id)
    OR public.is_campaign_gm(campaign_id)
  );

DROP POLICY IF EXISTS "campaign_maps_write_gm" ON public.campaign_maps;
CREATE POLICY "campaign_maps_write_gm"
  ON public.campaign_maps
  FOR ALL
  TO authenticated
  USING (public.is_campaign_gm(campaign_id))
  WITH CHECK (public.is_campaign_gm(campaign_id));

-- Políticas de map_tokens
DROP POLICY IF EXISTS "map_tokens_select_member" ON public.map_tokens;
CREATE POLICY "map_tokens_select_member"
  ON public.map_tokens
  FOR SELECT
  TO authenticated
  USING (
    public.is_campaign_gm(campaign_id)
    OR (
      public.is_campaign_member(campaign_id)
      AND (kind = 'character' OR visible_to_players = true)
    )
  );

DROP POLICY IF EXISTS "map_tokens_write_gm_or_own" ON public.map_tokens;
CREATE POLICY "map_tokens_write_gm_or_own"
  ON public.map_tokens
  FOR ALL
  TO authenticated
  USING (
    public.is_campaign_gm(campaign_id)
    OR public.is_campaign_member(campaign_id)
  )
  WITH CHECK (
    public.is_campaign_gm(campaign_id)
    OR public.is_campaign_member(campaign_id)
  );

-- Realtime (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'campaign_maps'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.campaign_maps;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'map_tokens'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.map_tokens;
  END IF;
END $$;
