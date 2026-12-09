import { NextRequest, NextResponse } from 'next/server';
import {
  Campaign,
  Chapter,
  Character,
  Clue,
  StickyNote,
} from '@/types/game';
import {
  createBoardConnection,
  createChapter,
  createCharacter,
  createClue,
  createOffGameMessage,
  createSceneEntry,
  createStickyNote,
  deleteBoardConnection,
  deleteClue,
  deleteStickyNote,
  getCampaign,
  getSnapshot,
  StoreNotFoundError,
  StoreValidationError,
  toggleCodexUnlock,
  toggleOffGameReaction,
  updateCampaign,
  updateChapter,
  updateCharacter,
  updateClue,
  updateStickyNote,
} from '@/lib/repository/serverStore';
import {
  authenticateChronicleApi,
  authFailureResponse,
  isLegacyChronicleApiDisabled,
  authorizeChronicleCampaign,
  filterChronicleSnapshot,
  GM_ONLY_CHRONICLE_ACTIONS,
} from '@/lib/api/chronicleAccess';

// omitKeys helper inline function
function omitKeys<T extends Record<string, unknown>>(obj: T, keys: string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!keys.includes(k)) {
      result[k] = v;
    }
  }
  return result;
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const authResult = await authenticateChronicleApi();
    if (!authResult.ok) return authFailureResponse(authResult);
    const auth = authResult.context;
    if (isLegacyChronicleApiDisabled()) return NextResponse.json({ error: 'API legada desativada em produção; use o repositório Supabase.' }, { status: 410, headers: NO_STORE_HEADERS });
    const campaignId = context.params.id;
    const access = await authorizeChronicleCampaign(auth, campaignId);
    if (!access.ok) return authFailureResponse(access);
    const snapshot = await getSnapshot(campaignId);
    if (!snapshot) {
      return NextResponse.json(
        { error: `Campanha não encontrada: ${campaignId}` },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(filterChronicleSnapshot(snapshot, auth, access.role), { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Erro em GET /api/chronicle/[id]:', error);
    return NextResponse.json(
      { error: 'Falha interna ao carregar snapshot da crônica.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const authResult = await authenticateChronicleApi();
    if (!authResult.ok) return authFailureResponse(authResult);
    const auth = authResult.context;
    if (isLegacyChronicleApiDisabled()) return NextResponse.json({ error: 'API legada desativada em produção; use o repositório Supabase.' }, { status: 410, headers: NO_STORE_HEADERS });
    try {
      const routeId = context.params.id;
      const isResolveMode = routeId === '_resolve';
      const expectedCampaignId = isResolveMode ? undefined : routeId;

      const body = (await req.json().catch(() => null)) as { action: string; payload?: Record<string, unknown> } | null;
      if (!body || typeof body !== 'object' || !body.action) {
        return NextResponse.json(
          { error: 'Corpo JSON ou campo "action" inválido.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const payload = (body.payload && typeof body.payload === 'object' ? body.payload : {}) as Record<
        string,
        unknown
      >;

      // Validate campaign exists when an explicit campaignId is provided in URL
      const campaign = expectedCampaignId ? await getCampaign(expectedCampaignId) : null;
      if (expectedCampaignId && !campaign) {
        return NextResponse.json(
          { error: `Campanha não encontrada: ${expectedCampaignId}` },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      // Validate campaignId in body does not diverge from URL
      if (payload.campaignId !== undefined && payload.campaignId !== expectedCampaignId) {
        return NextResponse.json({ error: 'campaignId do corpo diverge da campanha da URL.' }, { status: 400, headers: NO_STORE_HEADERS });
      }
      if (body.action === 'updateCampaign' && payload.id !== undefined && payload.id !== expectedCampaignId) {
        return NextResponse.json({ error: 'id do corpo diverge da campanha da URL.' }, { status: 400, headers: NO_STORE_HEADERS });
      }

      if (!expectedCampaignId) throw new Error('expectedCampaignId is required');
      const access = await authorizeChronicleCampaign(auth, expectedCampaignId!);
      if (!access.ok) return authFailureResponse(access);
      if (!auth.localDevelopment && GM_ONLY_CHRONICLE_ACTIONS.has(body.action) && access.role !== 'gm') {
        return NextResponse.json({ error: 'Ação restrita ao Mestre da campanha.' }, { status: 403, headers: NO_STORE_HEADERS });
      }

      switch (body.action) {
        case 'updateCampaign': {
          const targetId = expectedCampaignId;
          if (!targetId) {
            throw new StoreValidationError('ID da campanha é obrigatório.');
          }
          const payloadToUse: Record<string, unknown> = {};
          if (body.payload && typeof body.payload === 'object') {
            for (const [k, v] of Object.entries(body.payload)) {
              if (k !== 'campaignId') payloadToUse[k] = v;
            }
          }
          const updates =
            (payloadToUse.updates as Partial<Campaign> | undefined) ??
            (omitKeys(payloadToUse, ['id']) as Partial<Campaign>);
          const updated = await updateCampaign(targetId, updates);
          return NextResponse.json(
            { campaign: updated, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'createChapter': {
          const campaignId = (payload.campaignId as string) || expectedCampaignId;
          if (!campaignId) {
            throw new StoreValidationError('campaignId é obrigatório para criar capítulo.');
          }
          const chapterData = {
            ...(payload as unknown as Omit<Chapter, 'id'>),
            campaignId,
          };
          const chapter = await createChapter(chapterData);
          return NextResponse.json(
            { chapter, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'updateChapter': {
          const targetId =
            (payload.id as string) ||
            (payload.chapterId as string) ||
            campaign?.currentChapterId;
          if (!targetId) {
            throw new StoreValidationError('ID do capítulo é obrigatório.');
          }
          const updates =
            (payload.updates as Partial<Chapter> | undefined) ??
            (omitKeys(payload, ['id', 'chapterId']) as Partial<Chapter>);
          const chapter = await updateChapter(targetId, updates, expectedCampaignId);
          return NextResponse.json(
            { chapter, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'createCharacter': {
          if (!auth.localDevelopment && access.role === 'player' && payload.playerId !== auth.userId) {
            return NextResponse.json({ error: 'Jogadores só podem criar a própria ficha.' }, { status: 403, headers: NO_STORE_HEADERS });
          }
          const campaignId = expectedCampaignId;
          if (!campaignId) {
            throw new StoreValidationError('campaignId é obrigatório para criar personagem.');
          }
          const charData = {
            ...(payload as unknown as Omit<Character, 'id'>),
            campaignId,
          };
          const character = await createCharacter(charData);
          return NextResponse.json(
            { character, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'updateCharacter': {
          const targetId = (payload.id as string) || (payload.characterId as string);
          if (!targetId) {
            throw new StoreValidationError('ID do personagem é obrigatório.');
          }
          const snapshot = await getSnapshot(expectedCampaignId);
          if (!snapshot) throw new StoreValidationError('Snapshot não encontrado');
          const existingCharacter = snapshot.characters?.find((c: any) => c.id === targetId);
          if (!existingCharacter || existingCharacter.campaignId !== expectedCampaignId) {
            return NextResponse.json({ error: 'Personagem não encontrado nesta campanha.' }, { status: 404, headers: NO_STORE_HEADERS });
          }
          if (!auth.localDevelopment && access.role === 'player' && existingCharacter.playerId !== auth.userId) {
            return NextResponse.json({ error: 'Só o dono da ficha ou o Mestre pode alterá-la.' }, { status: 403, headers: NO_STORE_HEADERS });
          }
          const updates =
            (payload.updates as Partial<Character> | undefined) ??
            (omitKeys(payload, ['id', 'characterId']) as Partial<Character>);
          delete (updates as Partial<Character>).playerId;
          delete (updates as Partial<Character>).campaignId;
          const character = await updateCharacter(targetId, updates, expectedCampaignId);
          return NextResponse.json(
            { character, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'createSceneEntry': {
          const chapterId = (payload.chapterId as string) || campaign?.currentChapterId;
          if (!chapterId) {
            throw new StoreValidationError('chapterId é obrigatório para registrar turno na cena.');
          }
          const safePayload =
            auth.localDevelopment ? payload
              : { ...payload, authorId: auth.userId, authorRole: auth.role, authorName: auth.displayName };
          const sceneEntry = await createSceneEntry(
            {
              ...(safePayload as unknown as Omit<Parameters<typeof createSceneEntry>[0], 'chapterId'>),
              chapterId,
            },
            expectedCampaignId
          );
          return NextResponse.json(
            { sceneEntry, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'createClue': {
          const campaignId = expectedCampaignId;
          if (!campaignId) {
            throw new StoreValidationError('campaignId é obrigatório para criar pista.');
          }
          const clue = await createClue({
            ...(payload as unknown as Omit<Clue, 'id' | 'createdAt'>),
            campaignId,
          });
          return NextResponse.json(
            { clue, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'updateClue': {
          const targetId = (payload.id as string) || (payload.clueId as string);
          if (!targetId) {
            throw new StoreValidationError('ID da pista é obrigatório.');
          }
          const clue = await updateClue(targetId, payload.updates as Partial<Clue>, expectedCampaignId);
          return NextResponse.json(
            { clue, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'deleteClue': {
          const targetId = (payload.id as string) || (payload.clueId as string);
          if (!targetId) {
            throw new StoreValidationError('ID da pista é obrigatório para exclusão.');
          }
          await deleteClue(targetId, expectedCampaignId);
          return NextResponse.json(
            { ok: true, deletedId: targetId, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'createStickyNote': {
          const campaignId = expectedCampaignId;
          if (!campaignId) {
            throw new StoreValidationError('campaignId é obrigatório para criar post-it.');
          }
          const stickyNote = await createStickyNote({
            ...(payload as unknown as Omit<StickyNote, 'id'>),
            campaignId,
            ...(auth.localDevelopment ? {} : { authorName: auth.displayName }),
          });
          return NextResponse.json(
            { stickyNote, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'updateStickyNote': {
          const targetId = (payload.id as string) || (payload.stickyNoteId as string);
          if (!targetId) {
            throw new StoreValidationError('ID do post-it é obrigatório.');
          }
          const stickyNote = await updateStickyNote(targetId, payload.updates as Partial<StickyNote>, expectedCampaignId);
          return NextResponse.json(
            { stickyNote, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'deleteStickyNote': {
          const targetId = (payload.id as string) || (payload.stickyNoteId as string);
          if (!targetId) {
            throw new StoreValidationError('ID do post-it é obrigatório para exclusão.');
          }
          await deleteStickyNote(targetId, expectedCampaignId);
          return NextResponse.json(
            { ok: true, deletedId: targetId, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'createBoardConnection': {
          const campaignId = expectedCampaignId;
          if (!campaignId) {
            throw new StoreValidationError('campaignId é obrigatório para criar conexão.');
          }
          const boardConnection = await createBoardConnection({
            ...(payload as unknown as Parameters<typeof createBoardConnection>[0]),
            campaignId,
          });
          return NextResponse.json(
            { boardConnection, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'deleteBoardConnection': {
          const targetId = (payload.id as string) || (payload.connectionId as string);
          if (!targetId) {
            throw new StoreValidationError('ID da conexão é obrigatório para exclusão.');
          }
          await deleteBoardConnection(targetId, expectedCampaignId);
          return NextResponse.json(
            { ok: true, deletedId: targetId, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'toggleCodexUnlock': {
          const targetId = (payload.id as string) || (payload.codexId as string);
          if (!targetId || typeof payload.isUnlocked !== 'boolean') {
            throw new StoreValidationError('id e isUnlocked (boolean) são obrigatórios.');
          }
          const codexEntry = await toggleCodexUnlock(targetId, payload.isUnlocked, expectedCampaignId);
          return NextResponse.json(
            { codexEntry, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        case 'createOffGameMessage': {
          const campaignId = expectedCampaignId;
          if (!campaignId) {
            throw new StoreValidationError('campaignId é obrigatório para mensagem no Bar.');
          }
          const offGameMessage = await createOffGameMessage({
            ...(payload as unknown as Parameters<typeof createOffGameMessage>[0]),
            campaignId,
            ...(auth.localDevelopment ? {} : { authorName: auth.displayName }),
          });
          return NextResponse.json(
            { offGameMessage, serverTime: new Date().toISOString() },
            { status: 201, headers: NO_STORE_HEADERS }
          );
        }

        case 'toggleOffGameReaction': {
          const messageId = (payload.messageId as string) || (payload.id as string);
          const emoji = payload.emoji as string;
          const authorName = auth.localDevelopment ? (payload.authorName as string) : auth.displayName;
          if (!messageId || !emoji || !authorName) {
            throw new StoreValidationError(
              'messageId, emoji e authorName são obrigatórios para reagir.'
            );
          }
          const offGameMessage = await toggleOffGameReaction(
            messageId,
            emoji,
            authorName,
            expectedCampaignId
          );
          return NextResponse.json(
            { ok: true, offGameMessage, serverTime: new Date().toISOString() },
            { status: 200, headers: NO_STORE_HEADERS }
          );
        }

        default:
          return NextResponse.json(
            { error: `Ação desconhecida: ${String(body.action)}` },
            { status: 400, headers: NO_STORE_HEADERS }
          );
      }
    } catch (error) {
      if (error instanceof StoreValidationError) {
        return NextResponse.json(
          { error: error.message },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      if (error instanceof StoreNotFoundError) {
        return NextResponse.json(
          { error: error.message },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      console.error('Erro em POST /api/chronicle/[id]:', error);
      return NextResponse.json(
        { error: 'Falha interna ao executar mutação na crônica.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
  } catch (error) {
    console.error('Erro em POST /api/chronicle/[id]:', error);
    return NextResponse.json(
      { error: 'Falha interna ao executar mutação na crônica.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
