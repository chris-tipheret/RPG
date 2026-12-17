-- ============================================================================
-- ANANSI — Fase 8: Ficha A Bandeira Nativa (sheet_data), Hardening RLS & RPCs
-- Script 100% idempotente para execução no Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Colunas nativas da ficha A Bandeira e Token em public.characters
ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS age INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sheet_data JSONB DEFAULT NULL,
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

-- 2. Funções auxiliares de segurança (SECURITY DEFINER + search_path fixo)
CREATE OR REPLACE FUNCTION public.is_campaign_gm(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaign_members cm
    WHERE cm.campaign_id = p_campaign_id
      AND cm.user_id = auth.uid()
      AND cm.role = 'gm'
      AND COALESCE(cm.status, 'approved') = 'approved'
  )
  OR EXISTS (
    SELECT 1
    FROM public.campaigns c
    WHERE c.id = p_campaign_id
      AND c.gm_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_campaign_member(p_campaign_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaign_members cm
    WHERE cm.campaign_id = p_campaign_id
      AND cm.user_id = auth.uid()
      AND COALESCE(cm.status, 'approved') = 'approved'
  )
  OR EXISTS (
    SELECT 1
    FROM public.campaigns c
    WHERE c.id = p_campaign_id
      AND c.gm_user_id = auth.uid()
  );
$$;

-- 3. Recria view segura characters_safe com security_invoker e colunas completas
DROP VIEW IF EXISTS public.characters_safe;

CREATE VIEW public.characters_safe
WITH (security_invoker = true)
AS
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
    WHEN c.player_id = auth.uid() OR public.is_campaign_gm(c.campaign_id)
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
  c.voice_profile,
  c.sheet_data,
  c.created_at
FROM public.characters c
WHERE public.is_campaign_member(c.campaign_id)
   OR public.is_campaign_gm(c.campaign_id);

-- 4. RPCs oficiais de convite e papel na campanha
CREATE OR REPLACE FUNCTION public.lookup_campaign_by_invite(p_invite_code TEXT)
RETURNS SETOF public.campaigns
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.*
  FROM public.campaigns c
  WHERE auth.uid() IS NOT NULL
    AND UPPER(TRIM(c.invite_code)) = UPPER(TRIM(p_invite_code))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_campaign_by_invite(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_campaign_by_invite(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.join_campaign_with_invite(
  p_campaign_id UUID,
  p_invite_code TEXT,
  p_player_name TEXT DEFAULT 'Viajante'
)
RETURNS TABLE (role TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_gm_user_id UUID;
  v_target_role public.role_type;
  v_clean_name TEXT := COALESCE(NULLIF(TRIM(p_player_name), ''), 'Viajante');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  SELECT c.gm_user_id
    INTO v_gm_user_id
  FROM public.campaigns c
  WHERE c.id = p_campaign_id
    AND UPPER(TRIM(c.invite_code)) = UPPER(TRIM(p_invite_code))
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código de convite inválido para esta crônica.';
  END IF;

  IF v_gm_user_id = v_user_id THEN
    v_target_role := 'gm'::public.role_type;
  ELSE
    v_target_role := 'player'::public.role_type;
  END IF;

  INSERT INTO public.campaign_members (campaign_id, user_id, role, player_name, status)
  VALUES (p_campaign_id, v_user_id, v_target_role, v_clean_name, 'approved')
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET status = 'approved',
        player_name = COALESCE(NULLIF(TRIM(EXCLUDED.player_name), ''), public.campaign_members.player_name),
        role = CASE
          WHEN v_target_role = 'gm'::public.role_type THEN 'gm'::public.role_type
          ELSE public.campaign_members.role
        END;

  RETURN QUERY
  SELECT cm.role::TEXT
  FROM public.campaign_members cm
  WHERE cm.campaign_id = p_campaign_id
    AND cm.user_id = v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.join_campaign_with_invite(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_campaign_with_invite(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_campaign_role(p_campaign_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN NULL
    WHEN public.is_campaign_gm(p_campaign_id) THEN 'gm'
    WHEN public.is_campaign_member(p_campaign_id) THEN 'player'
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION public.get_campaign_role(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_campaign_role(UUID) TO authenticated;

-- 5. Hardening de RLS em codex_entries e board_connections
DROP POLICY IF EXISTS "codex_entries_select" ON public.codex_entries;
CREATE POLICY "codex_entries_select" ON public.codex_entries
  FOR SELECT TO authenticated
  USING (
    public.is_campaign_member(campaign_id)
    AND (is_unlocked = true OR public.is_campaign_gm(campaign_id))
  );

DROP POLICY IF EXISTS "board_connections_select" ON public.board_connections;
CREATE POLICY "board_connections_select" ON public.board_connections
  FOR SELECT TO authenticated
  USING (
    public.is_campaign_member(campaign_id)
    AND (NOT COALESCE(is_secret, false) OR public.is_campaign_gm(campaign_id))
  );

-- 6. Unicidade de tokens no mapa (remove eventuais duplicatas antigas mantendo o mais recente)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'map_tokens'
  ) THEN
    DELETE FROM public.map_tokens a
    USING public.map_tokens b
    WHERE a.map_id = b.map_id
      AND a.kind = b.kind
      AND a.ref_id = b.ref_id
      AND (
        a.updated_at < b.updated_at
        OR (a.updated_at = b.updated_at AND a.ctid < b.ctid)
      );

    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'uq_map_tokens_map_kind_ref'
    ) THEN
      ALTER TABLE public.map_tokens
        ADD CONSTRAINT uq_map_tokens_map_kind_ref UNIQUE (map_id, kind, ref_id);
    END IF;
  END IF;
END $$;

COMMIT;
