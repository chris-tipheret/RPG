-- ====================================================================
-- MIGRAÇÃO FASE 3: Rolagens Avançadas & Trilhas de Época ("Dossiê 1808")
-- ====================================================================
-- Script 100% idempotente. Execute no SQL Editor do seu projeto Supabase.
-- ====================================================================

-- 1. Novas atmosferas históricas para o motor sonoro (1808)
ALTER TYPE public.atmosphere_type ADD VALUE IF NOT EXISTS 'igreja_convento';
ALTER TYPE public.atmosphere_type ADD VALUE IF NOT EXISTS 'tensao_perseguicao';

-- 2. Campos opcionais para trilha externa configurada pelo Mestre no capítulo
ALTER TABLE public.chapters
  ADD COLUMN IF NOT EXISTS custom_music_url TEXT,
  ADD COLUMN IF NOT EXISTS custom_music_title TEXT;
