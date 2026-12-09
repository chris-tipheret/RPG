import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import type { ChronicleSnapshot } from '@/lib/repository/types';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type ChronicleRole = 'gm' | 'player';
export type ChronicleAuthContext = {
  userId: string;
  displayName: string;
  role?: ChronicleRole;
  supabase: SupabaseClient | null;
  localDevelopment: boolean;
};
type Failure = { ok: false; status: 401 | 403 | 503; error: string };

export async function authenticateChronicleApi(): Promise<
  { ok: true; context: ChronicleAuthContext } | Failure
> {
  const supabase = createServerSupabaseClient();
  if (!supabase) {
    const localDevelopment =
      process.env.NODE_ENV !== 'production' &&
      process.env.RPG_API_ALLOW_UNAUTHENTICATED_LOCAL === 'true';
    if (localDevelopment) {
      return {
        ok: true,
        context: {
          userId: 'local-development',
          displayName: 'Mestre local',
          role: 'gm',
          supabase: null,
          localDevelopment: true,
        },
      };
    }
    return { ok: false, status: 503, error: 'Autenticação indisponível; operação negada.' };
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return { ok: false, status: 401, error: 'Sessão ausente ou inválida.' };
  }
  const user = data.user;
  const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
  const emailName = user.email?.split('@')[0];
  const displayName = String(metadataName || emailName || 'Membro').trim().slice(0, 80);
  return {
    ok: true,
    context: {
      userId: user.id,
      displayName: displayName || 'Membro',
      supabase,
      localDevelopment: false,
    },
  };
}

export function authFailureResponse(failure: Failure) {
  return NextResponse.json(
    { error: failure.error },
    {
      status: failure.status,
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    }
  );
}

export function isLegacyChronicleApiDisabled(): boolean {
  return process.env.NODE_ENV === 'production' &&
    process.env.RPG_ENABLE_LEGACY_CHRONICLE_API !== 'true';
}

export async function authorizeChronicleCampaign(
  context: ChronicleAuthContext,
  campaignId: string
): Promise<{ ok: true; role: ChronicleRole } | Failure> {
  if (!campaignId) return { ok: false, status: 403, error: 'Campanha inválida.' };
  if (context.localDevelopment) return { ok: true, role: 'gm' };
  if (!context.supabase) {
    return { ok: false, status: 503, error: 'Autorização indisponível; operação negada.' };
  }
  const { data, error } = await context.supabase.rpc('get_campaign_role', {
    p_campaign_id: campaignId,
  });
  if (error) {
    console.error('Falha ao consultar papel da campanha:', error.message);
    return { ok: false, status: 503, error: 'Não foi possível validar o acesso à campanha.' };
  }
  const rawRole = Array.isArray(data) ? data[0]?.role : data;
  if (rawRole !== 'gm' && rawRole !== 'player') {
    return { ok: false, status: 403, error: 'Você não tem acesso a esta campanha.' };
  }
  return { ok: true, role: rawRole };
}

export async function getAccessibleChronicleIds(
  context: ChronicleAuthContext
): Promise<{ ok: true; ids: Set<string> | null } | Failure> {
  if (context.localDevelopment) return { ok: true, ids: null };
  if (!context.supabase) {
    return { ok: false, status: 503, error: 'Autorização indisponível; operação negada.' };
  }
  const { data, error } = await context.supabase.from('campaigns').select('id');
  if (error) {
    console.error('Falha ao listar campanhas autorizadas:', error.message);
    return { ok: false, status: 503, error: 'Não foi possível validar suas campanhas.' };
  }
  return { ok: true, ids: new Set((data || []).map((row) => row.id as string)) };
}

export function filterChronicleSnapshot(
  snapshot: ChronicleSnapshot,
  context: ChronicleAuthContext,
  role: ChronicleRole
): ChronicleSnapshot {
  if (context.localDevelopment || role === 'gm') return snapshot;
  const ownCharacterIds = new Set(
    snapshot.characters.filter((character) => character.playerId === context.userId).map((c) => c.id)
  );
  return {
    ...snapshot,
    characters: snapshot.characters.map((character) =>
      character.playerId === context.userId
        ? character
        : { ...character, secretMotivation: '' }
    ),
    subScenes: snapshot.subScenes.filter(
      (scene) =>
        !scene.isPrivate ||
        scene.participantCharacterIds.some((characterId) => ownCharacterIds.has(characterId))
    ),
    sceneEntries: snapshot.sceneEntries.filter(
      (entry) =>
        entry.type !== 'whisper' ||
        entry.authorId === context.userId ||
        (entry.recipientIds || []).includes(context.userId)
    ),
    clues: snapshot.clues.filter(
      (clue) =>
        clue.visibility !== 'pocket' ||
        Boolean(clue.ownerCharacterId && ownCharacterIds.has(clue.ownerCharacterId))
    ),
    boardConnections: snapshot.boardConnections.filter((connection) => !connection.isSecret),
  };
}

export const GM_ONLY_CHRONICLE_ACTIONS = new Set<string>([
  'updateCampaign',
  'createChapter',
  'updateChapter',
  'createClue',
  'updateClue',
  'deleteClue',
  'toggleCodexUnlock',
]);
