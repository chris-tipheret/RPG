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

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

type ChronicleMutationAction =
  | 'updateCampaign'
  | 'createChapter'
  | 'updateChapter'
  | 'createCharacter'
  | 'updateCharacter'
  | 'createSceneEntry'
  | 'createClue'
  | 'updateClue'
  | 'deleteClue'
  | 'createStickyNote'
  | 'updateStickyNote'
  | 'deleteStickyNote'
  | 'createBoardConnection'
  | 'deleteBoardConnection'
  | 'toggleCodexUnlock'
  | 'createOffGameMessage'
  | 'toggleOffGameReaction';

interface MutationRequestBody {
  action: ChronicleMutationAction;
  payload?: Record<string, unknown>;
}

function omitKeys<T extends Record<string, unknown>>(obj: T, keys: string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!keys.includes(k)) {
      result[k] = v;
    }
  }
  return result;
}

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const campaignId = context.params.id;
    const snapshot = await getSnapshot(campaignId);
    if (!snapshot) {
      return NextResponse.json(
        { error: `Campanha não encontrada: ${campaignId}` },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(snapshot, { status: 200, headers: NO_STORE_HEADERS });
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
    const routeId = context.params.id;
    const isResolveMode = routeId === '_resolve';
    const expectedCampaignId = isResolveMode ? undefined : routeId;

    const body = (await req.json().catch(() => null)) as MutationRequestBody | null;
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

    switch (body.action) {
      case 'updateCampaign': {
        const targetId = (payload.id as string) || expectedCampaignId;
        if (!targetId) {
          throw new StoreValidationError('ID da campanha é obrigatório.');
        }
        const updates =
          (payload.updates as Partial<Campaign> | undefined) ??
          (omitKeys(payload, ['id']) as Partial<Campaign>);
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
        const campaignId = (payload.campaignId as string) || expectedCampaignId;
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
        const updates =
          (payload.updates as Partial<Character> | undefined) ??
          (omitKeys(payload, ['id', 'characterId']) as Partial<Character>);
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
        const sceneEntry = await createSceneEntry(
          {
            ...(payload as unknown as Omit<Parameters<typeof createSceneEntry>[0], 'chapterId'>),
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
        const campaignId = (payload.campaignId as string) || expectedCampaignId;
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
        const updates =
          (payload.updates as Partial<Clue> | undefined) ??
          (omitKeys(payload, ['id', 'clueId']) as Partial<Clue>);
        const clue = await updateClue(targetId, updates, expectedCampaignId);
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
        const campaignId = (payload.campaignId as string) || expectedCampaignId;
        if (!campaignId) {
          throw new StoreValidationError('campaignId é obrigatório para criar post-it.');
        }
        const stickyNote = await createStickyNote({
          ...(payload as unknown as Omit<StickyNote, 'id'>),
          campaignId,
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
        const updates =
          (payload.updates as Partial<StickyNote> | undefined) ??
          (omitKeys(payload, ['id', 'stickyNoteId']) as Partial<StickyNote>);
        const stickyNote = await updateStickyNote(targetId, updates, expectedCampaignId);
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
        const campaignId = (payload.campaignId as string) || expectedCampaignId;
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
        const codexEntry = await toggleCodexUnlock(
          targetId,
          payload.isUnlocked,
          expectedCampaignId
        );
        return NextResponse.json(
          { codexEntry, serverTime: new Date().toISOString() },
          { status: 200, headers: NO_STORE_HEADERS }
        );
      }

      case 'createOffGameMessage': {
        const campaignId = (payload.campaignId as string) || expectedCampaignId;
        if (!campaignId) {
          throw new StoreValidationError('campaignId é obrigatório para mensagem no Bar.');
        }
        const offGameMessage = await createOffGameMessage({
          ...(payload as unknown as Parameters<typeof createOffGameMessage>[0]),
          campaignId,
        });
        return NextResponse.json(
          { offGameMessage, serverTime: new Date().toISOString() },
          { status: 201, headers: NO_STORE_HEADERS }
        );
      }

      case 'toggleOffGameReaction': {
        const messageId = (payload.messageId as string) || (payload.id as string);
        const emoji = payload.emoji as string;
        const authorName = payload.authorName as string;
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
}
