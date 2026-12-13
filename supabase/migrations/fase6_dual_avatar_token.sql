-- ============================================================================
-- ANANSI — Fase 6: Avatar do Personagem + Token Transparente do Mapa (MESA)
-- Script idempotente para execução no Supabase SQL Editor
-- ============================================================================

ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS map_token_url TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'campaign_npcs'
  ) THEN
    ALTER TABLE public.campaign_npcs
      ADD COLUMN IF NOT EXISTS map_token_url TEXT;
  END IF;
END $$;

DROP VIEW IF EXISTS public.characters_safe;

CREATE VIEW public.characters_safe AS
SELECT
  c.id,
  c.campaign_id,
  c.player_id,
  c.player_name,
  c.name,
  c.age,
  c.avatar_url,
  c.map_token_url,
  c.avatar_initials,
  c.historical_concept,
  c.event_bond,
  CASE
    WHEN c.player_id = auth.uid()::text OR public.is_campaign_gm(c.campaign_id)
      THEN c.secret_motivation
    ELSE ''
  END AS secret_motivation,
  c.abilities,
  c.skills,
  c.craft_specialty,
  c.qualities,
  c.flaws,
  c.breath_current,
  c.breath_max,
  c.wounds_current,
  c.wounds_max,
  c.inventory,
  c.conditions,
  c.voice_profile
FROM public.characters c;
