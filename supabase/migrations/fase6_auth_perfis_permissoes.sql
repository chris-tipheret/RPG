-- ============================================================================
-- ANANSI — Fase 6: Perfis de Jogador, Permissões de Entrada e Auth Definitiva
-- Script idempotente para execução no Supabase SQL Editor
-- ============================================================================

-- 1. Tabela public.player_profiles
CREATE TABLE IF NOT EXISTS public.player_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT DEFAULT '',
  playstyle_tags TEXT[] DEFAULT '{}',
  open_to_tables BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.player_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "player_profiles_select_authenticated" ON public.player_profiles;
CREATE POLICY "player_profiles_select_authenticated"
  ON public.player_profiles
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "player_profiles_insert_own" ON public.player_profiles;
CREATE POLICY "player_profiles_insert_own"
  ON public.player_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "player_profiles_update_own" ON public.player_profiles;
CREATE POLICY "player_profiles_update_own"
  ON public.player_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Permissão de entrada em public.campaign_members
ALTER TABLE public.campaign_members
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS request_note TEXT DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'campaign_members_status_check'
  ) THEN
    ALTER TABLE public.campaign_members
      ADD CONSTRAINT campaign_members_status_check
      CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- Garante que membros existentes continuem aprovados
UPDATE public.campaign_members
SET status = 'approved'
WHERE status IS NULL OR status = '';

-- 3. Atualiza is_campaign_gm(uuid) e is_campaign_member(uuid)
CREATE OR REPLACE FUNCTION public.is_campaign_gm(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaigns c
    WHERE c.id = p_campaign_id
      AND c.gm_user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.campaign_members cm
    WHERE cm.campaign_id = p_campaign_id
      AND cm.user_id = auth.uid()
      AND cm.role = 'gm'
      AND cm.status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_campaign_member(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaign_members cm
    WHERE cm.campaign_id = p_campaign_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'approved'
  );
$$;

-- 4. Políticas RLS de campaign_members
DROP POLICY IF EXISTS "campaign_members_select_own_or_gm" ON public.campaign_members;
CREATE POLICY "campaign_members_select_own_or_gm"
  ON public.campaign_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_campaign_gm(campaign_id)
  );

DROP POLICY IF EXISTS "campaign_members_insert_request_or_gm" ON public.campaign_members;
CREATE POLICY "campaign_members_insert_request_or_gm"
  ON public.campaign_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      user_id = auth.uid()
      AND role = 'player'
      AND status IN ('pending', 'approved')
    )
    OR public.is_campaign_gm(campaign_id)
  );

DROP POLICY IF EXISTS "campaign_members_update_gm" ON public.campaign_members;
CREATE POLICY "campaign_members_update_gm"
  ON public.campaign_members
  FOR UPDATE
  TO authenticated
  USING (public.is_campaign_gm(campaign_id))
  WITH CHECK (public.is_campaign_gm(campaign_id));

DROP POLICY IF EXISTS "campaign_members_delete_gm_or_own" ON public.campaign_members;
CREATE POLICY "campaign_members_delete_gm_or_own"
  ON public.campaign_members
  FOR DELETE
  TO authenticated
  USING (
    public.is_campaign_gm(campaign_id)
    OR user_id = auth.uid()
  );
