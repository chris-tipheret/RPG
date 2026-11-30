import { NextRequest, NextResponse } from 'next/server';
import {
  createCampaignWithInitialChapter,
  getCampaign,
  getCampaignByInviteCode,
  getChapter,
  getCharacter,
  getSceneEntries,
  listCampaigns,
  resetDemoData,
  StoreNotFoundError,
  StoreValidationError,
} from '@/lib/repository/serverStore';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const inviteCode = searchParams.get('inviteCode');
    const list = searchParams.get('list');
    const campaignId = searchParams.get('id');
    const chapterId = searchParams.get('chapterId');
    const characterId = searchParams.get('characterId');
    const sceneEntriesChapterId = searchParams.get('sceneEntriesChapterId');

    if (inviteCode !== null) {
      const campaign = await getCampaignByInviteCode(inviteCode);
      if (!campaign) {
        return NextResponse.json(
          { campaign: null, error: 'Código de convite não encontrado.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json({ campaign }, { status: 200, headers: NO_STORE_HEADERS });
    }

    if (campaignId) {
      const campaign = await getCampaign(campaignId);
      if (!campaign) {
        return NextResponse.json(
          { campaign: null, error: 'Campanha não encontrada.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json({ campaign }, { status: 200, headers: NO_STORE_HEADERS });
    }

    if (chapterId) {
      const chapter = await getChapter(chapterId);
      if (!chapter) {
        return NextResponse.json(
          { chapter: null, error: 'Capítulo não encontrado.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json({ chapter }, { status: 200, headers: NO_STORE_HEADERS });
    }

    if (characterId) {
      const character = await getCharacter(characterId);
      if (!character) {
        return NextResponse.json(
          { character: null, error: 'Personagem não encontrado.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json({ character }, { status: 200, headers: NO_STORE_HEADERS });
    }

    if (sceneEntriesChapterId) {
      const sceneEntries = await getSceneEntries(sceneEntriesChapterId);
      return NextResponse.json({ sceneEntries }, { status: 200, headers: NO_STORE_HEADERS });
    }

    if (list === 'true' || searchParams.size === 0) {
      const campaigns = await listCampaigns();
      return NextResponse.json({ campaigns }, { status: 200, headers: NO_STORE_HEADERS });
    }

    return NextResponse.json(
      { error: 'Parâmetros de consulta inválidos.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Erro em GET /api/chronicle:', error);
    return NextResponse.json(
      { error: 'Falha interna ao consultar crônicas.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Corpo JSON inválido.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const action = body.action;

    if (action === 'createCampaign') {
      const raw = body.payload && typeof body.payload === 'object' ? body.payload : body;
      const result = await createCampaignWithInitialChapter({
        title: raw.title,
        historicalPeriod: raw.historicalPeriod,
        inviteCode: raw.inviteCode,
        currentChapterId: raw.currentChapterId,
        chapterTitle: raw.chapterTitle,
        openingNarrative: raw.openingNarrative,
        atmosphere: raw.atmosphere,
        worldClockDurationHours: raw.worldClockDurationHours,
        initialSceneText: raw.initialSceneText,
      });

      return NextResponse.json(
        {
          campaign: result.campaign,
          chapter: result.chapter,
          serverTime: new Date().toISOString(),
        },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'resetDemo') {
      await resetDemoData({ resetAll: Boolean(body.resetAll) });
      return NextResponse.json(
        { ok: true, serverTime: new Date().toISOString() },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { error: `Ação desconhecida em /api/chronicle: ${String(action)}` },
      { status: 400, headers: NO_STORE_HEADERS }
    );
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
    console.error('Erro em POST /api/chronicle:', error);
    return NextResponse.json(
      { error: 'Falha interna ao processar ação em /api/chronicle.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
