-- ====================================================================
-- MIGRAÇÃO FASE 4: Ficha Viva, Inventário, Assistente & Exportação
-- ====================================================================
-- Script 100% idempotente. Execute no SQL Editor do seu projeto Supabase.
-- ====================================================================

-- 1. Colunas de Ficha Viva (Ferimentos e Inventário de Época) em characters
ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS wounds_current INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wounds_max INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS inventory JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Atualiza a view segura characters_safe mantendo sigilo de secret_motivation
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
  wounds_current,
  wounds_max,
  inventory,
  conditions,
  created_at
FROM public.characters
WHERE public.is_campaign_member(campaign_id);
