import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import {
  Campaign,
  Chapter,
  SubScene,
  Character,
  SceneEntry,
  Clue,
  StickyNote,
  BoardConnection,
  CodexEntry,
  OffGameMessage,
  CampaignNpc,
  CampaignMap,
  CampaignMemberInfo,
  CampaignMemberStatus,
  MapToken,
  PlayerProfile,
  RoleType,
  BandeiraSheetData,
} from '@/types/game';
import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import { ChronicleSnapshot, IChronicleRepository } from './types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(val?: string | null): val is string {
  return Boolean(val && UUID_REGEX.test(val));
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null,
  columnHints: string[]
): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  const msg = (error.message || '').toLowerCase();
  return (
    msg.includes('schema cache') ||
    msg.includes('42703') ||
    msg.includes('pgrst204') ||
    columnHints.some((hint) => msg.includes(hint.toLowerCase()))
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapCampaign(row: any): Campaign {
  return {
    id: row.id,
    title: row.title,
    historicalPeriod: row.historical_period,
    eraPresetId: row.era_preset_id || undefined,
    coverImageUrl: row.cover_image_url || undefined,
    gmUserId: row.gm_user_id || undefined,
    settings: row.settings || undefined,
    inviteCode: row.invite_code,
    currentChapterId: row.current_chapter_id || '',
    createdAt: row.created_at,
  };
}

function mapChapter(row: any): Chapter {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    number: Number(row.number),
    title: row.title,
    openingNarrative: row.opening_narrative,
    atmosphere: row.atmosphere,
    worldClockDurationHours: Number(row.world_clock_duration_hours) || 48,
    worldClockEndsAt: row.world_clock_ends_at,
    isClockPaused: Boolean(row.is_clock_paused),
    status: row.status,
    summary: row.summary || undefined,
    customMusicUrl: row.custom_music_url || undefined,
    customMusicTitle: row.custom_music_title || undefined,
  };
}

function readLiveSheetFallback(charId: string): {
  age?: number;
  mapTokenUrl?: string;
  woundsCurrent?: number;
  woundsMax?: number;
  inventory?: Character['inventory'];
  sheetData?: BandeiraSheetData;
} {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`dossie1808_live_sheet_${charId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLiveSheetFallback(charId: string, updates: Partial<Character>) {
  if (typeof window === 'undefined') return;
  try {
    const prev = readLiveSheetFallback(charId);
    const next = {
      age: updates.age ?? prev.age,
      mapTokenUrl: updates.mapTokenUrl ?? prev.mapTokenUrl,
      woundsCurrent: updates.woundsCurrent ?? prev.woundsCurrent,
      woundsMax: updates.woundsMax ?? prev.woundsMax,
      inventory: updates.inventory ?? prev.inventory,
      sheetData: updates.sheetData ?? prev.sheetData,
    };
    localStorage.setItem(`dossie1808_live_sheet_${charId}`, JSON.stringify(next));
  } catch {}
}

function mapCharacter(row: any): Character {
  const hasDbLiveCols =
    row.wounds_current !== undefined || row.inventory !== undefined;
  const fallbackAll = readLiveSheetFallback(row.id);
  const fallback = hasDbLiveCols ? {} : fallbackAll;

  return {
    id: row.id,
    campaignId: row.campaign_id,
    playerId: row.player_id,
    playerName: row.player_name,
    name: row.name,
    age: Number(row.age ?? fallbackAll.age ?? 0),
    avatarUrl: row.avatar_url || undefined,
    mapTokenUrl: row.map_token_url || fallbackAll.mapTokenUrl || undefined,
    avatarInitials: row.avatar_initials,
    historicalConcept: row.historical_concept,
    eventBond: row.event_bond,
    secretMotivation: row.secret_motivation || '',
    abilities: row.abilities || {
      perspicacia: 2,
      presenca: 1,
      desenvoltura: 0,
      tempera: -1,
    },
    skills: row.skills || {},
    craftSpecialty: row.craft_specialty || undefined,
    qualities: row.qualities || [],
    flaws: row.flaws || [],
    breathCurrent: Number(row.breath_current ?? 3),
    breathMax: Number(row.breath_max ?? 3),
    woundsCurrent: Number(
      row.wounds_current ?? fallback.woundsCurrent ?? 0
    ),
    woundsMax: Number(row.wounds_max ?? fallback.woundsMax ?? 3),
    inventory: Array.isArray(row.inventory)
      ? row.inventory
      : Array.isArray(fallback.inventory)
      ? fallback.inventory
      : [],
    conditions: row.conditions || [],
    voiceProfile: row.voice_profile || undefined,
    sheetData:
      (row.sheet_data as BandeiraSheetData | null | undefined) ??
      fallbackAll.sheetData ??
      undefined,
  };
}

function mapSubScene(row: any): SubScene {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    name: row.name,
    locationNote: row.location_note || undefined,
    participantCharacterIds: row.participant_character_ids || [],
    isPrivate: Boolean(row.is_private),
    status: row.status === 'closed' ? 'closed' : 'active',
    createdAt: row.created_at,
  };
}

function mapSceneEntry(row: any): SceneEntry {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    subSceneId: row.sub_scene_id || undefined,
    authorRole: row.author_role,
    authorId: row.author_id,
    authorName: row.author_name,
    characterName: row.character_name || undefined,
    type: row.type,
    textContent: row.text_content,
    audioDataUrl: row.audio_url || undefined,
    audioDurationSec:
      row.audio_duration_sec !== null && row.audio_duration_sec !== undefined
        ? Number(row.audio_duration_sec)
        : undefined,
    ttsAudioUrl: row.tts_audio_url || undefined,
    transcript: row.transcript || undefined,
    recipientIds: row.recipient_ids || undefined,
    diceRoll: row.dice_roll || undefined,
    rollRequest: row.roll_request || undefined,
    linkedRefs:
      Array.isArray(row.linked_refs) && row.linked_refs.length > 0
        ? row.linked_refs
        : undefined,
    reactions: row.reactions || undefined,
    isEdited: Boolean(row.is_edited),
    createdAt: row.created_at,
  };
}

function mapClue(row: any): Clue {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    title: row.title,
    category: row.category,
    content: row.content,
    imageUrl: row.image_url || undefined,
    historicalNote: row.historical_note || undefined,
    visibility: row.visibility,
    ownerCharacterId: row.owner_character_id || undefined,
    posX: Number(row.pos_x ?? 100),
    posY: Number(row.pos_y ?? 100),
    createdAt: row.created_at,
  };
}

function mapStickyNote(row: any): StickyNote {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    authorName: row.author_name,
    text: row.text,
    color: row.color === 'blue' ? 'blue' : 'yellow',
    posX: Number(row.pos_x ?? 200),
    posY: Number(row.pos_y ?? 200),
  };
}

function mapBoardConnection(row: any): BoardConnection {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    fromId: row.from_clue_id,
    toId: row.to_clue_id,
    fromType: row.from_type || 'clue',
    toType: row.to_type || 'clue',
    threadColor: row.thread_color || 'crimson',
    isSecret: row.is_secret === undefined ? false : Boolean(row.is_secret),
    label: row.label || undefined,
  };
}

function mapCodexEntry(row: any): CodexEntry {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    personName: row.person_name,
    lifespan: row.lifespan,
    roleTitle: row.role_title,
    inGameContext: row.in_game_context,
    realHistorySummary: row.real_history_summary,
    funFact: row.fun_fact,
    isUnlocked: Boolean(row.is_unlocked),
  };
}

function mapOffGameMessage(row: any): OffGameMessage {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    authorName: row.author_name,
    text: row.text,
    audioDataUrl: row.audio_url || undefined,
    audioDurationSec:
      row.audio_duration_sec !== null && row.audio_duration_sec !== undefined
        ? Number(row.audio_duration_sec)
        : undefined,
    createdAt: row.created_at,
    reactions: row.reactions || {},
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class SupabaseRepository implements IChronicleRepository {
  private clientOverride: SupabaseClient | null = null;

  constructor(supabaseClient?: SupabaseClient) {
    this.clientOverride = supabaseClient || null;
  }

  private get db(): SupabaseClient {
    return this.clientOverride || getBrowserSupabaseClient();
  }

  private async getCurrentUserId(): Promise<string | null> {
    const { data } = await this.db.auth.getUser();
    return data.user?.id || null;
  }

  // ==================== CAMPANHAS ====================

  async getMyCampaigns(): Promise<Campaign[]> {
    const { data, error } = await this.db
      .from('campaigns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []).map(mapCampaign);
  }

  async getCampaign(id: string): Promise<Campaign | null> {
    if (!isUuid(id)) return null;
    const { data, error } = await this.db
      .from('campaigns')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapCampaign(data) : null;
  }

  async getCampaignByInviteCode(code: string): Promise<Campaign | null> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;

    const { data, error } = await this.db.rpc('lookup_campaign_by_invite', {
      p_invite_code: normalized,
    });
    const rpcRow = Array.isArray(data) ? data[0] : null;
    if (!error && rpcRow) {
      return mapCampaign(rpcRow);
    }

    const { data: fallbackRow, error: fallbackError } = await this.db
      .from('campaigns')
      .select('*')
      .ilike('invite_code', normalized)
      .maybeSingle();

    if (fallbackError && error) {
      throw new Error(fallbackError.message || error.message);
    }
    return fallbackRow ? mapCampaign(fallbackRow) : null;
  }

  async createCampaign(
    campaign: Omit<Campaign, 'id' | 'createdAt'>
  ): Promise<Campaign> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      throw new Error('Faça login antes de criar uma crônica.');
    }

    const basePayload = {
      title: campaign.title,
      historical_period: campaign.historicalPeriod,
      invite_code: campaign.inviteCode.toUpperCase(),
      current_chapter_id: isUuid(campaign.currentChapterId)
        ? campaign.currentChapterId
        : null,
      gm_user_id: userId,
    };

    const extendedPayload = {
      ...basePayload,
      cover_image_url: campaign.coverImageUrl || null,
      era_preset_id: campaign.eraPresetId || null,
      settings: campaign.settings || {},
    };

    let usedFallback = false;
    let { data, error } = await this.db
      .from('campaigns')
      .insert(extendedPayload)
      .select('*')
      .single();

    if (
      error &&
      isMissingColumnError(error, ['cover_image_url', 'era_preset_id', 'settings'])
    ) {
      usedFallback = true;
      const retry = await this.db
        .from('campaigns')
        .insert(basePayload)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.message.includes('relation') && error.message.includes('does not exist')) {
        throw new Error(
          'Tabelas ainda não criadas no Supabase. Execute o script supabase/schema.sql no SQL Editor.'
        );
      }
      throw new Error(`Erro ao criar crônica: ${error.message}`);
    }

    // Garante registro do criador como Mestre em campaign_members
    const { error: memberError } = await this.db.from('campaign_members').upsert(
      {
        campaign_id: data.id,
        user_id: userId,
        role: 'gm',
        player_name: 'Mestre (Narrador)',
      },
      { onConflict: 'campaign_id,user_id' }
    );

    if (memberError) {
      throw new Error(
        `Crônica criada, mas falhou ao registrar o Mestre: ${memberError.message}`
      );
    }

    const created = mapCampaign(data);
    if (usedFallback) {
      return {
        ...created,
        ...(campaign.coverImageUrl ? { coverImageUrl: campaign.coverImageUrl } : {}),
        ...(campaign.eraPresetId ? { eraPresetId: campaign.eraPresetId } : {}),
      };
    }
    return created;
  }

  async updateCampaign(
    id: string,
    updates: Partial<Campaign>
  ): Promise<Campaign> {
    const payload: Record<string, unknown> = {};
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.historicalPeriod !== undefined)
      payload.historical_period = updates.historicalPeriod;
    if (updates.inviteCode !== undefined)
      payload.invite_code = updates.inviteCode.toUpperCase();
    if (updates.currentChapterId !== undefined)
      payload.current_chapter_id = updates.currentChapterId || null;
    if (updates.coverImageUrl !== undefined)
      payload.cover_image_url = updates.coverImageUrl || null;
    if (updates.eraPresetId !== undefined)
      payload.era_preset_id = updates.eraPresetId || null;
    if (updates.settings !== undefined)
      payload.settings = updates.settings;
    if (updates.gmUserId !== undefined)
      payload.gm_user_id = updates.gmUserId;

    let usedFallback = false;
    let { data, error } = await this.db
      .from('campaigns')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (
      error &&
      isMissingColumnError(error, ['cover_image_url', 'era_preset_id', 'settings'])
    ) {
      usedFallback = true;
      const fallbackPayload = { ...payload };
      delete fallbackPayload.cover_image_url;
      delete fallbackPayload.era_preset_id;
      delete fallbackPayload.settings;

      if (Object.keys(fallbackPayload).length > 0) {
        const retry = await this.db
          .from('campaigns')
          .update(fallbackPayload)
          .eq('id', id)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const current = await this.getCampaign(id);
        if (current) {
          return {
            ...current,
            ...(updates.coverImageUrl !== undefined
              ? { coverImageUrl: updates.coverImageUrl || undefined }
              : {}),
            ...(updates.eraPresetId !== undefined
              ? { eraPresetId: updates.eraPresetId || undefined }
              : {}),
          };
        }
      }
    }

    if (error) throw new Error(error.message);
    const updated = mapCampaign(data);
    if (usedFallback) {
      return {
        ...updated,
        ...(updates.coverImageUrl !== undefined
          ? { coverImageUrl: updates.coverImageUrl || undefined }
          : {}),
        ...(updates.eraPresetId !== undefined
          ? { eraPresetId: updates.eraPresetId || undefined }
          : {}),
      };
    }
    return updated;
  }

  async deleteCampaign(id: string): Promise<void> {
    const { error } = await this.db.from('campaigns').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async getSnapshot(campaignId: string): Promise<ChronicleSnapshot | null> {
    const campaign = await this.getCampaign(campaignId);
    if (!campaign) return null;

    const [
      chapter,
      characters,
      clues,
      stickyNotes,
      boardConnections,
      codexEntries,
      offGameMessages,
    ] = await Promise.all([
      campaign.currentChapterId
        ? this.getChapter(campaign.currentChapterId)
        : Promise.resolve(null),
      this.getCharacters(campaignId),
      this.getClues(campaignId),
      this.getStickyNotes(campaignId),
      this.getBoardConnections(campaignId),
      this.getCodexEntries(campaignId),
      this.getOffGameMessages(campaignId),
    ]);

    const [subScenes, sceneEntries] = chapter
      ? await Promise.all([
          this.getSubScenes(chapter.id),
          this.getSceneEntries(chapter.id),
        ])
      : [[], []];

    return {
      campaign,
      chapter,
      subScenes,
      characters,
      sceneEntries,
      clues,
      stickyNotes,
      boardConnections,
      codexEntries,
      offGameMessages,
      serverTime: new Date().toISOString(),
    };
  }

  // ==================== CAPÍTULOS ====================

  async getChapters(campaignId: string): Promise<Chapter[]> {
    if (!isUuid(campaignId)) return [];
    const { data, error } = await this.db
      .from('chapters')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('number', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapChapter);
  }

  async getChapter(id: string): Promise<Chapter | null> {
    if (!isUuid(id)) return null;
    const { data, error } = await this.db
      .from('chapters')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapChapter(data) : null;
  }

  async updateChapter(id: string, updates: Partial<Chapter>): Promise<Chapter> {
    const payload: Record<string, unknown> = {};
    if (updates.number !== undefined) payload.number = updates.number;
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.openingNarrative !== undefined)
      payload.opening_narrative = updates.openingNarrative;
    if (updates.atmosphere !== undefined) payload.atmosphere = updates.atmosphere;
    if (updates.worldClockDurationHours !== undefined)
      payload.world_clock_duration_hours = updates.worldClockDurationHours;
    if (updates.worldClockEndsAt !== undefined)
      payload.world_clock_ends_at = updates.worldClockEndsAt;
    if (updates.isClockPaused !== undefined)
      payload.is_clock_paused = updates.isClockPaused;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.summary !== undefined) payload.summary = updates.summary;
    if (updates.customMusicUrl !== undefined) {
      payload.custom_music_url = updates.customMusicUrl || null;
    }
    if (updates.customMusicTitle !== undefined) {
      payload.custom_music_title = updates.customMusicTitle || null;
    }

    let { data, error } = await this.db
      .from('chapters')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (
      error &&
      (error.message.includes('custom_music_') ||
        error.message.includes('atmosphere_type'))
    ) {
      const fallbackPayload = { ...payload };
      delete fallbackPayload.custom_music_url;
      delete fallbackPayload.custom_music_title;
      if (
        error.message.includes('atmosphere_type') &&
        (fallbackPayload.atmosphere === 'igreja_convento' ||
          fallbackPayload.atmosphere === 'tensao_perseguicao')
      ) {
        fallbackPayload.atmosphere = 'porto_noite';
      }
      const retry = await this.db
        .from('chapters')
        .update(fallbackPayload)
        .eq('id', id)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw new Error(error.message);
    const updated = mapChapter(data);

    // Ao encerrar capítulo, restaura Fôlego e reseta flags de Qualidades/Defeitos
    if (updates.status === 'closed') {
      const chars = await this.getCharacters(updated.campaignId);
      await Promise.all(
        chars.map((c) =>
          this.updateCharacter(c.id, {
            breathCurrent: c.breathMax ?? 3,
            qualities: (c.qualities || []).map((q) => ({
              ...q,
              usedThisChapter: false,
            })),
            flaws: (c.flaws || []).map((f) => ({
              ...f,
              triggeredThisChapter: false,
            })),
          })
        )
      );
    }

    return updated;
  }

  async createChapter(chapter: Omit<Chapter, 'id'>): Promise<Chapter> {
    const insertPayload: Record<string, unknown> = {
      campaign_id: chapter.campaignId,
      number: chapter.number,
      title: chapter.title,
      opening_narrative: chapter.openingNarrative,
      atmosphere: chapter.atmosphere,
      world_clock_duration_hours: chapter.worldClockDurationHours,
      world_clock_ends_at: chapter.worldClockEndsAt,
      is_clock_paused: chapter.isClockPaused,
      status: chapter.status,
      summary: chapter.summary || null,
      custom_music_url: chapter.customMusicUrl || null,
      custom_music_title: chapter.customMusicTitle || null,
    };

    let { data, error } = await this.db
      .from('chapters')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error && error.message.includes('custom_music_')) {
      const fallbackInsert = { ...insertPayload };
      delete fallbackInsert.custom_music_url;
      delete fallbackInsert.custom_music_title;
      const retry = await this.db
        .from('chapters')
        .insert(fallbackInsert)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw new Error(error.message);
    return mapChapter(data);
  }

  // ==================== SUB-CENAS ====================

  async getSubScenes(chapterId: string): Promise<SubScene[]> {
    if (!isUuid(chapterId)) return [];
    const { data, error } = await this.db
      .from('sub_scenes')
      .select('*')
      .eq('chapter_id', chapterId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapSubScene);
  }

  async createSubScene(
    subScene: Omit<SubScene, 'id' | 'createdAt'>
  ): Promise<SubScene> {
    const validParticipants = (subScene.participantCharacterIds || []).filter((id) =>
      isUuid(id)
    );
    const { data, error } = await this.db
      .from('sub_scenes')
      .insert({
        chapter_id: subScene.chapterId,
        name: subScene.name,
        location_note: subScene.locationNote || null,
        participant_character_ids: validParticipants,
        is_private: Boolean(subScene.isPrivate),
        status: subScene.status || 'active',
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapSubScene(data);
  }

  async updateSubScene(
    id: string,
    updates: Partial<SubScene>
  ): Promise<SubScene> {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.locationNote !== undefined)
      payload.location_note = updates.locationNote;
    if (updates.participantCharacterIds !== undefined)
      payload.participant_character_ids = updates.participantCharacterIds.filter(
        (cid) => isUuid(cid)
      );
    if (updates.isPrivate !== undefined) payload.is_private = updates.isPrivate;
    if (updates.status !== undefined) payload.status = updates.status;

    const { data, error } = await this.db
      .from('sub_scenes')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapSubScene(data);
  }

  // ==================== PERSONAGENS ====================

  async getCharacters(campaignId: string): Promise<Character[]> {
    if (!isUuid(campaignId)) return [];
    const { data, error } = await this.db
      .from('characters_safe')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapCharacter);
  }

  async getCharacter(id: string): Promise<Character | null> {
    const { data, error } = await this.db
      .from('characters_safe')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapCharacter(data) : null;
  }

  async createCharacter(
    character: Omit<Character, 'id'>
  ): Promise<Character> {
    const userId = await this.getCurrentUserId();
    const resolvedPlayerId = isUuid(character.playerId)
      ? character.playerId
      : userId;

    if (!resolvedPlayerId) {
      throw new Error('Usuário não autenticado para criar personagem.');
    }

    const insertPayload: Record<string, unknown> = {
      campaign_id: character.campaignId,
      player_id: resolvedPlayerId,
      player_name: character.playerName,
      name: character.name,
      age: character.age ?? 0,
      avatar_url: character.avatarUrl || null,
      map_token_url: character.mapTokenUrl || null,
      avatar_initials: character.avatarInitials,
      historical_concept: character.historicalConcept,
      event_bond: character.eventBond,
      secret_motivation: character.secretMotivation || '',
      abilities: character.abilities,
      skills: character.skills,
      craft_specialty: character.craftSpecialty || null,
      qualities: character.qualities,
      flaws: character.flaws,
      breath_current: character.breathCurrent ?? 3,
      breath_max: character.breathMax ?? 3,
      wounds_current: character.woundsCurrent ?? 0,
      wounds_max: character.woundsMax ?? 3,
      inventory: character.inventory || [],
      conditions: character.conditions || [],
      voice_profile: character.voiceProfile ?? null,
      sheet_data: character.sheetData ?? null,
    };

    let usedInsertFallback = false;
    let { data, error } = await this.db
      .from('characters')
      .insert(insertPayload)
      .select('id')
      .single();

    if (
      error &&
      isMissingColumnError(error, [
        'age',
        'sheet_data',
        'map_token_url',
        'wounds_current',
        'wounds_max',
        'inventory',
        'voice_profile',
      ])
    ) {
      usedInsertFallback = true;
      const fallbackPayload = { ...insertPayload };
      delete fallbackPayload.age;
      delete fallbackPayload.sheet_data;
      delete fallbackPayload.map_token_url;
      delete fallbackPayload.wounds_current;
      delete fallbackPayload.wounds_max;
      delete fallbackPayload.inventory;
      delete fallbackPayload.voice_profile;
      const retry = await this.db
        .from('characters')
        .insert(fallbackPayload)
        .select('id')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw new Error(error.message);
    if (!data) throw new Error('Ficha criada, mas dados não retornados');
    if (usedInsertFallback) {
      saveLiveSheetFallback(data.id, character);
    }
    const created = await this.getCharacter(data.id);
    if (!created) throw new Error('Ficha criada, mas não foi possível relê-la pela view segura.');
    return created;
  }

  async updateCharacter(
    id: string,
    updates: Partial<Character>
  ): Promise<Character> {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.age !== undefined) payload.age = updates.age;
    if (updates.playerName !== undefined) payload.player_name = updates.playerName;
    if (updates.avatarUrl !== undefined) payload.avatar_url = updates.avatarUrl;
    if (updates.mapTokenUrl !== undefined) payload.map_token_url = updates.mapTokenUrl || null;
    if (updates.avatarInitials !== undefined)
      payload.avatar_initials = updates.avatarInitials;
    if (updates.historicalConcept !== undefined)
      payload.historical_concept = updates.historicalConcept;
    if (updates.eventBond !== undefined) payload.event_bond = updates.eventBond;
    if (updates.secretMotivation !== undefined)
      payload.secret_motivation = updates.secretMotivation;
    if (updates.abilities !== undefined) payload.abilities = updates.abilities;
    if (updates.skills !== undefined) payload.skills = updates.skills;
    if (updates.craftSpecialty !== undefined)
      payload.craft_specialty = updates.craftSpecialty;
    if (updates.qualities !== undefined) payload.qualities = updates.qualities;
    if (updates.flaws !== undefined) payload.flaws = updates.flaws;
    if (updates.breathCurrent !== undefined)
      payload.breath_current = updates.breathCurrent;
    if (updates.breathMax !== undefined) payload.breath_max = updates.breathMax;
    if (updates.woundsCurrent !== undefined)
      payload.wounds_current = updates.woundsCurrent;
    if (updates.woundsMax !== undefined) payload.wounds_max = updates.woundsMax;
    if (updates.inventory !== undefined) payload.inventory = updates.inventory;
    if (updates.conditions !== undefined) payload.conditions = updates.conditions;
    if (updates.voiceProfile !== undefined) payload.voice_profile = updates.voiceProfile;
    if (updates.sheetData !== undefined) payload.sheet_data = updates.sheetData;

    let { data, error } = await this.db
      .from('characters')
      .update(payload)
      .eq('id', id)
      .select('id')
      .single();

    if (
      error &&
      isMissingColumnError(error, [
        'age',
        'sheet_data',
        'map_token_url',
        'wounds_current',
        'wounds_max',
        'inventory',
        'voice_profile',
      ])
    ) {
      saveLiveSheetFallback(id, updates);
      const fallbackPayload = { ...payload };
      delete fallbackPayload.age;
      delete fallbackPayload.sheet_data;
      delete fallbackPayload.map_token_url;
      delete fallbackPayload.wounds_current;
      delete fallbackPayload.wounds_max;
      delete fallbackPayload.inventory;
      delete fallbackPayload.voice_profile;

      if (Object.keys(fallbackPayload).length > 0) {
        const retry = await this.db
          .from('characters')
          .update(fallbackPayload)
          .eq('id', id)
          .select('id')
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const current = await this.getCharacter(id);
        if (!current) {
          throw new Error('Dados não disponíveis para atualização');
        }
        return {
          ...current,
          age: updates.age ?? current.age,
          mapTokenUrl: updates.mapTokenUrl ?? current.mapTokenUrl,
          woundsCurrent: updates.woundsCurrent ?? current.woundsCurrent,
          woundsMax: updates.woundsMax ?? current.woundsMax,
          inventory: updates.inventory ?? current.inventory,
          voiceProfile: updates.voiceProfile ?? current.voiceProfile,
          sheetData: updates.sheetData ?? current.sheetData,
        };
      }
    }

    if (error) throw new Error(error.message);
    if (!data) throw new Error('Dados não disponíveis');
    const updatedCharacter = await this.getCharacter(data.id);
    if (!updatedCharacter) throw new Error('Ficha atualizada, mas não foi possível relê-la pela view segura.');
    return updatedCharacter;
  }

  // ==================== FEED DA CENA ====================

  async getSceneEntries(chapterId: string): Promise<SceneEntry[]> {
    if (!isUuid(chapterId)) return [];
    const { data, error } = await this.db
      .from('scene_entries')
      .select('*')
      .eq('chapter_id', chapterId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapSceneEntry);
  }

  async createSceneEntry(
    entry: Omit<SceneEntry, 'id' | 'createdAt'>
  ): Promise<SceneEntry> {
    const userId = await this.getCurrentUserId();
    const authorId = userId || (isUuid(entry.authorId) ? entry.authorId : null);
    if (!authorId) {
      throw new Error('Usuário não autenticado para enviar turno.');
    }

    // Filtra IDs válidos de UUID (ex: 'gm' não é UUID e o Mestre já lê todos os sussurros via RLS)
    const validRecipientIds = (entry.recipientIds || []).filter((id) =>
      isUuid(id)
    );

    const baseInsertPayload = {
      chapter_id: entry.chapterId,
      sub_scene_id: isUuid(entry.subSceneId) ? entry.subSceneId : null,
      author_role: entry.authorRole,
      author_id: authorId,
      author_name: entry.authorName,
      character_name: entry.characterName || null,
      type: entry.type,
      text_content: entry.textContent,
      audio_url: entry.audioDataUrl || null,
      audio_duration_sec: entry.audioDurationSec ?? null,
      transcript: entry.transcript || null,
      recipient_ids: validRecipientIds.length > 0 ? validRecipientIds : null,
      dice_roll: entry.diceRoll || null,
      roll_request: entry.rollRequest || null,
    };

    const extendedInsertPayload = {
      ...baseInsertPayload,
      linked_refs: entry.linkedRefs || [],
    };

    let usedFallback = false;
    let { data, error } = await this.db
      .from('scene_entries')
      .insert(extendedInsertPayload)
      .select('*')
      .single();

    if (error && isMissingColumnError(error, ['linked_refs'])) {
      usedFallback = true;
      const retry = await this.db
        .from('scene_entries')
        .insert(baseInsertPayload)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw new Error(error.message);
    const created = mapSceneEntry(data);
    if (usedFallback && entry.linkedRefs?.length) {
      return { ...created, linkedRefs: entry.linkedRefs };
    }
    return created;
  }

  async updateSceneEntry(
    id: string,
    updates: Partial<SceneEntry>
  ): Promise<SceneEntry> {
    const payload: Record<string, unknown> = {};
    if (updates.textContent !== undefined) payload.text_content = updates.textContent;
    if (updates.rollRequest !== undefined) payload.roll_request = updates.rollRequest;
    if (updates.diceRoll !== undefined) payload.dice_roll = updates.diceRoll;
    if (updates.transcript !== undefined) payload.transcript = updates.transcript;
    if (updates.linkedRefs !== undefined) payload.linked_refs = updates.linkedRefs;
    if (updates.isEdited !== undefined) payload.is_edited = updates.isEdited;

    let usedFallback = false;
    let { data, error } = await this.db
      .from('scene_entries')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error && isMissingColumnError(error, ['linked_refs'])) {
      usedFallback = true;
      const fallbackPayload = { ...payload };
      delete fallbackPayload.linked_refs;

      if (Object.keys(fallbackPayload).length > 0) {
        const retry = await this.db
          .from('scene_entries')
          .update(fallbackPayload)
          .eq('id', id)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const current = await this.db
          .from('scene_entries')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (current.data) {
          return {
            ...mapSceneEntry(current.data),
            ...(updates.linkedRefs !== undefined
              ? { linkedRefs: updates.linkedRefs }
              : {}),
          };
        }
      }
    }

    if (error) throw new Error(error.message);
    const updated = mapSceneEntry(data);
    if (usedFallback && updates.linkedRefs !== undefined) {
      return { ...updated, linkedRefs: updates.linkedRefs };
    }
    return updated;
  }

  async deleteSceneEntry(id: string): Promise<void> {
    const { error } = await this.db.from('scene_entries').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  // ==================== PISTAS & MURAL ====================

  async getClues(campaignId: string): Promise<Clue[]> {
    const { data, error } = await this.db
      .from('clues')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapClue);
  }

  async createClue(clue: Omit<Clue, 'id' | 'createdAt'>): Promise<Clue> {
    const { data, error } = await this.db
      .from('clues')
      .insert({
        campaign_id: clue.campaignId,
        title: clue.title,
        category: clue.category,
        content: clue.content,
        image_url: clue.imageUrl || null,
        historical_note: clue.historicalNote || null,
        visibility: clue.visibility,
        owner_character_id: isUuid(clue.ownerCharacterId)
          ? clue.ownerCharacterId
          : null,
        pos_x: clue.posX,
        pos_y: clue.posY,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapClue(data);
  }

  async updateClue(id: string, updates: Partial<Clue>): Promise<Clue> {
    const payload: Record<string, unknown> = {};
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.content !== undefined) payload.content = updates.content;
    if (updates.imageUrl !== undefined) payload.image_url = updates.imageUrl;
    if (updates.historicalNote !== undefined)
      payload.historical_note = updates.historicalNote;
    if (updates.visibility !== undefined) payload.visibility = updates.visibility;
    if (updates.ownerCharacterId !== undefined)
      payload.owner_character_id = isUuid(updates.ownerCharacterId)
        ? updates.ownerCharacterId
        : null;
    if (updates.posX !== undefined) payload.pos_x = updates.posX;
    if (updates.posY !== undefined) payload.pos_y = updates.posY;

    const { data, error } = await this.db
      .from('clues')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapClue(data);
  }

  async deleteClue(id: string): Promise<void> {
    const { error } = await this.db.from('clues').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  // ==================== POST-ITS ====================

  async getStickyNotes(campaignId: string): Promise<StickyNote[]> {
    const { data, error } = await this.db
      .from('sticky_notes')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapStickyNote);
  }

  async createStickyNote(note: Omit<StickyNote, 'id'>): Promise<StickyNote> {
    const { data, error } = await this.db
      .from('sticky_notes')
      .insert({
        campaign_id: note.campaignId,
        author_name: note.authorName,
        text: note.text,
        color: note.color,
        pos_x: note.posX,
        pos_y: note.posY,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapStickyNote(data);
  }

  async updateStickyNote(
    id: string,
    updates: Partial<StickyNote>
  ): Promise<StickyNote> {
    const payload: Record<string, unknown> = {};
    if (updates.text !== undefined) payload.text = updates.text;
    if (updates.color !== undefined) payload.color = updates.color;
    if (updates.posX !== undefined) payload.pos_x = updates.posX;
    if (updates.posY !== undefined) payload.pos_y = updates.posY;

    const { data, error } = await this.db
      .from('sticky_notes')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapStickyNote(data);
  }

  async deleteStickyNote(id: string): Promise<void> {
    const { error } = await this.db.from('sticky_notes').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  // ==================== FIOS VERMELHOS ====================

  async getBoardConnections(campaignId: string): Promise<BoardConnection[]> {
    const { data, error } = await this.db
      .from('board_connections')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapBoardConnection);
  }

  async createBoardConnection(
    conn: Omit<BoardConnection, 'id'>
  ): Promise<BoardConnection> {
    const basePayload = {
      campaign_id: conn.campaignId,
      from_clue_id: conn.fromId,
      to_clue_id: conn.toId,
      label: conn.label || null,
    };

    const extendedPayload = {
      ...basePayload,
      from_type: conn.fromType || 'clue',
      to_type: conn.toType || 'clue',
      thread_color: conn.threadColor || 'crimson',
      is_secret: Boolean(conn.isSecret),
    };

    let usedFallback = false;
    let { data, error } = await this.db
      .from('board_connections')
      .insert(extendedPayload)
      .select('*')
      .single();

    if (
      error &&
      isMissingColumnError(error, [
        'from_type',
        'to_type',
        'thread_color',
        'is_secret',
      ])
    ) {
      usedFallback = true;
      const retry = await this.db
        .from('board_connections')
        .insert(basePayload)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw new Error(error.message);
    const created = mapBoardConnection(data);
    if (usedFallback) {
      return {
        ...created,
        fromType: conn.fromType || created.fromType,
        toType: conn.toType || created.toType,
        threadColor: conn.threadColor || created.threadColor,
        isSecret: conn.isSecret ?? created.isSecret,
      };
    }
    return created;
  }

  async deleteBoardConnection(id: string): Promise<void> {
    const { error } = await this.db
      .from('board_connections')
      .delete()
      .eq('id', id);
    if (error) throw new Error(error.message);
  }

  // ==================== CÓDICE HISTÓRICO ====================

  async getCodexEntries(campaignId: string): Promise<CodexEntry[]> {
    const { data, error } = await this.db
      .from('codex_entries')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapCodexEntry);
  }

  async toggleCodexUnlock(
    id: string,
    isUnlocked: boolean
  ): Promise<CodexEntry> {
    const { data, error } = await this.db
      .from('codex_entries')
      .update({ is_unlocked: isUnlocked })
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapCodexEntry(data);
  }

  // ==================== BAR PÓS-SESSÃO ====================

  async getOffGameMessages(campaignId: string): Promise<OffGameMessage[]> {
    const { data, error } = await this.db
      .from('offgame_messages')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []).map(mapOffGameMessage);
  }

  async createOffGameMessage(
    msg: Omit<OffGameMessage, 'id' | 'createdAt'>
  ): Promise<OffGameMessage> {
    const { data, error } = await this.db
      .from('offgame_messages')
      .insert({
        campaign_id: msg.campaignId,
        author_name: msg.authorName,
        text: msg.text,
        audio_url: msg.audioDataUrl || null,
        audio_duration_sec: msg.audioDurationSec ?? null,
        reactions: msg.reactions || {},
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return mapOffGameMessage(data);
  }

  async toggleOffGameReaction(
    messageId: string,
    emoji: string,
    authorName: string
  ): Promise<void> {
    const { data: current, error: fetchError } = await this.db
      .from('offgame_messages')
      .select('reactions')
      .eq('id', messageId)
      .single();

    if (fetchError) throw new Error(fetchError.message);

    const reactions: Record<string, string[]> = {
      ...(current?.reactions || {}),
    };
    const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
    const idx = list.indexOf(authorName);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(authorName);
    }

    if (list.length === 0) {
      delete reactions[emoji];
    } else {
      reactions[emoji] = list;
    }

    const { error: updateError } = await this.db
      .from('offgame_messages')
      .update({ reactions })
      .eq('id', messageId);

    if (updateError) throw new Error(updateError.message);
  }

  async toggleSceneEntryReaction(
    entryId: string,
    emoji: string,
    actorName: string
  ): Promise<void> {
    const { data: current, error: fetchError } = await this.db
      .from('scene_entries')
      .select('reactions')
      .eq('id', entryId)
      .single();

    if (fetchError) {
      if (isMissingColumnError(fetchError, ['reactions'])) return;
      throw new Error(fetchError.message);
    }

    const reactions: Record<string, string[]> = {
      ...(current?.reactions || {}),
    };
    const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
    const idx = list.indexOf(actorName);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(actorName);
    }

    if (list.length === 0) {
      delete reactions[emoji];
    } else {
      reactions[emoji] = list;
    }

    const { error: updateError } = await this.db
      .from('scene_entries')
      .update({ reactions })
      .eq('id', entryId);

    if (updateError && !isMissingColumnError(updateError, ['reactions'])) {
      throw new Error(updateError.message);
    }
  }

  // ==================== UTILITÁRIO DEMO ====================

  async resetDemoData(): Promise<void> {
    // Em produção Supabase, não reseta dados reais do banco.
  }

  // ==================== ESCUDO DO MESTRE: NPCs & RASCUNHO ====================

  private isMissingTableError(msg: string): boolean {
    const lower = msg.toLowerCase();
    return (
      (lower.includes('relation') && lower.includes('does not exist')) ||
      lower.includes('could not find the table') ||
      lower.includes('schema cache')
    );
  }

  async getNpcs(campaignId: string): Promise<CampaignNpc[]> {
    if (!isUuid(campaignId)) return [];
    const { data, error } = await this.db
      .from('campaign_npcs')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: false });

    if (error) {
      if (this.isMissingTableError(error.message) && typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(`dossie_gm_npcs_${campaignId}`);
          return raw ? JSON.parse(raw) : [];
        } catch {
          return [];
        }
      }
      throw new Error(error.message);
    }

    return (data || []).map((row) => ({
      id: row.id,
      campaignId: row.campaign_id,
      name: row.name,
      titleRole: row.title_role || '',
      appearance: row.appearance || '',
      hiddenGoal: row.hidden_goal || '',
      avatarUrl: row.avatar_url || undefined,
      mapTokenUrl: row.map_token_url || undefined,
      voiceProfile: row.voice_profile || undefined,
      status: row.status === 'archived' ? 'archived' : 'active',
      createdAt: row.created_at,
    }));
  }

  async createNpc(npc: Omit<CampaignNpc, 'id' | 'createdAt'>): Promise<CampaignNpc> {
    const { data, error } = await this.db
      .from('campaign_npcs')
      .insert({
        campaign_id: npc.campaignId,
        name: npc.name,
        title_role: npc.titleRole,
        appearance: npc.appearance,
        hidden_goal: npc.hiddenGoal,
        avatar_url: npc.avatarUrl || null,
        map_token_url: npc.mapTokenUrl || null,
        status: npc.status || 'active',
      })
      .select('*')
      .single();

    if (error) {
      if (this.isMissingTableError(error.message) && typeof window !== 'undefined') {
        const fallbackNpc: CampaignNpc = {
          ...npc,
          id: 'npc-' + Math.random().toString(36).substring(2, 9),
          createdAt: new Date().toISOString(),
        };
        const existing = await this.getNpcs(npc.campaignId);
        localStorage.setItem(
          `dossie_gm_npcs_${npc.campaignId}`,
          JSON.stringify([fallbackNpc, ...existing])
        );
        return fallbackNpc;
      }
      throw new Error(error.message);
    }

    return {
      id: data.id,
      campaignId: data.campaign_id,
      name: data.name,
      titleRole: data.title_role || '',
      appearance: data.appearance || '',
      hiddenGoal: data.hidden_goal || '',
      avatarUrl: data.avatar_url || undefined,
      mapTokenUrl: data.map_token_url || undefined,
      status: data.status === 'archived' ? 'archived' : 'active',
      createdAt: data.created_at,
    };
  }

  async updateNpc(id: string, updates: Partial<CampaignNpc>): Promise<CampaignNpc> {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.titleRole !== undefined) payload.title_role = updates.titleRole;
    if (updates.appearance !== undefined) payload.appearance = updates.appearance;
    if (updates.hiddenGoal !== undefined) payload.hidden_goal = updates.hiddenGoal;
    if (updates.avatarUrl !== undefined) payload.avatar_url = updates.avatarUrl || null;
    if (updates.mapTokenUrl !== undefined) payload.map_token_url = updates.mapTokenUrl || null;
    if (updates.status !== undefined) payload.status = updates.status;

    if (!isUuid(id) && typeof window !== 'undefined' && updates.campaignId) {
      const existing = await this.getNpcs(updates.campaignId);
      const next = existing.map((n) => (n.id === id ? { ...n, ...updates } : n));
      localStorage.setItem(`dossie_gm_npcs_${updates.campaignId}`, JSON.stringify(next));
      const found = next.find((n) => n.id === id);
      if (found) return found;
    }

    const { data, error } = await this.db
      .from('campaign_npcs')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return {
      id: data.id,
      campaignId: data.campaign_id,
      name: data.name,
      titleRole: data.title_role || '',
      appearance: data.appearance || '',
      hiddenGoal: data.hidden_goal || '',
      avatarUrl: data.avatar_url || undefined,
      mapTokenUrl: data.map_token_url || undefined,
      status: data.status === 'archived' ? 'archived' : 'active',
      createdAt: data.created_at,
    };
  }

  async getGmNotes(campaignId: string): Promise<string> {
    if (!isUuid(campaignId)) return '';
    const { data, error } = await this.db
      .from('campaign_gm_secrets')
      .select('notes')
      .eq('campaign_id', campaignId)
      .maybeSingle();

    if (error) {
      if (this.isMissingTableError(error.message) && typeof window !== 'undefined') {
        return localStorage.getItem(`dossie_gm_notes_${campaignId}`) || '';
      }
      throw new Error(error.message);
    }
    return data?.notes || '';
  }

  async saveGmNotes(campaignId: string, notes: string): Promise<void> {
    if (!isUuid(campaignId)) return;
    const { error } = await this.db.from('campaign_gm_secrets').upsert(
      {
        campaign_id: campaignId,
        notes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'campaign_id' }
    );

    if (error) {
      if (this.isMissingTableError(error.message) && typeof window !== 'undefined') {
        localStorage.setItem(`dossie_gm_notes_${campaignId}`, notes);
        return;
      }
      throw new Error(error.message);
    }
  }

  // ==================== HELPERS DE MEMBRO & REALTIME ====================

  async joinCampaignAsPlayer(
    campaignId: string,
    playerName: string,
    inviteCode: string
  ): Promise<{ role: 'gm' | 'player' }> {
    const userId = await this.getCurrentUserId();
    if (!userId) throw new Error('Usuário não autenticado.');
    const { data, error } = await this.db.rpc('join_campaign_with_invite', {
      p_campaign_id: campaignId,
      p_invite_code: inviteCode.trim().toUpperCase(),
      p_player_name: playerName || 'Viajante',
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : null;
    if (!row || (row.role !== 'gm' && row.role !== 'player')) {
      throw new Error('O convite não autorizou a entrada na campanha.');
    }
    return { role: row.role };
  }

  async getUserMembership(
    campaignId: string
  ): Promise<{ role: 'gm' | 'player'; playerName: string } | null> {
    const userId = await this.getCurrentUserId();
    if (!userId) return null;

    const { data } = await this.db
      .from('campaign_members')
      .select('role, player_name')
      .eq('campaign_id', campaignId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!data) return null;
    return {
      role: data.role as 'gm' | 'player',
      playerName: data.player_name,
    };
  }

  async getCampaignMembers(campaignId: string): Promise<CampaignMemberInfo[]> {
    const [{ data: campRow }, { data: membersRows, error }, { data: charRows }] =
      await Promise.all([
        this.db.from('campaigns').select('gm_user_id').eq('id', campaignId).maybeSingle(),
        this.db
          .from('campaign_members')
          .select('user_id, role, player_name, status, request_note')
          .eq('campaign_id', campaignId),
        this.db
          .from('characters_safe')
          .select('player_id, name')
          .eq('campaign_id', campaignId),
      ]);

    if (error) throw new Error(error.message);

    const charNameByUser = new Map<string, string>();
    for (const c of charRows || []) {
      if (c.player_id && c.name && !charNameByUser.has(c.player_id)) {
        charNameByUser.set(c.player_id, c.name);
      }
    }

    const leadGmId = campRow?.gm_user_id || '';
    const map = new Map<string, CampaignMemberInfo>();
    for (const m of membersRows || []) {
      const charLabel = charNameByUser.get(m.user_id);
      const displayName = charLabel
        ? `${m.player_name || 'Jogador'} (${charLabel})`
        : m.player_name || 'Viajante';
      map.set(m.user_id, {
        userId: m.user_id,
        role: m.user_id === leadGmId ? 'gm' : (m.role as RoleType),
        displayName,
        isLeadGm: m.user_id === leadGmId,
        status: (m.status as CampaignMemberStatus) || 'approved',
        requestNote: m.request_note || '',
      });
    }

    if (leadGmId && !map.has(leadGmId)) {
      map.set(leadGmId, {
        userId: leadGmId,
        role: 'gm',
        displayName: 'Mestre Principal',
        isLeadGm: true,
      });
    }

    return Array.from(map.values());
  }

  async getMyCampaignMembership(
    campaignId: string
  ): Promise<CampaignMemberInfo | null> {
    const {
      data: { user },
    } = await this.db.auth.getUser();
    if (!user) return null;

    const [{ data: campRow }, { data: memberRow }] = await Promise.all([
      this.db
        .from('campaigns')
        .select('gm_user_id')
        .eq('id', campaignId)
        .maybeSingle(),
      this.db
        .from('campaign_members')
        .select('user_id, role, player_name, status, request_note')
        .eq('campaign_id', campaignId)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    if (campRow?.gm_user_id === user.id) {
      return {
        userId: user.id,
        role: 'gm',
        displayName: memberRow?.player_name || 'Mestre Principal',
        isLeadGm: true,
        status: 'approved',
        requestNote: memberRow?.request_note || '',
      };
    }

    if (!memberRow) return null;

    return {
      userId: memberRow.user_id,
      role: memberRow.role as RoleType,
      displayName: memberRow.player_name || 'Viajante',
      isLeadGm: false,
      status: (memberRow.status as CampaignMemberStatus) || 'approved',
      requestNote: memberRow.request_note || '',
    };
  }

  async requestCampaignJoin(
    campaignId: string,
    requestNote = ''
  ): Promise<CampaignMemberInfo> {
    const {
      data: { user },
    } = await this.db.auth.getUser();
    if (!user) {
      throw new Error('Faça login para pedir permissão para jogar.');
    }

    const profile = await this.getMyPlayerProfile();
    const displayName =
      profile?.displayName ||
      (user.user_metadata?.display_name as string) ||
      user.email?.split('@')[0] ||
      'Viajante';

    const { error } = await this.db.from('campaign_members').upsert(
      {
        campaign_id: campaignId,
        user_id: user.id,
        role: 'player',
        player_name: displayName,
        status: 'pending',
        request_note: requestNote.trim(),
      },
      { onConflict: 'campaign_id,user_id' }
    );

    if (error) throw new Error(error.message);

    return {
      userId: user.id,
      role: 'player',
      displayName,
      isLeadGm: false,
      status: 'pending',
      requestNote: requestNote.trim(),
    };
  }

  async updateCampaignMemberStatus(
    campaignId: string,
    userId: string,
    status: CampaignMemberStatus
  ): Promise<void> {
    const { error } = await this.db
      .from('campaign_members')
      .update({ status })
      .eq('campaign_id', campaignId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async getMyPlayerProfile(): Promise<PlayerProfile | null> {
    const {
      data: { user },
    } = await this.db.auth.getUser();
    if (!user) return null;

    const { data, error } = await this.db
      .from('player_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) return null;
    if (!data) {
      // Auto-cria perfil a partir dos metadados do cadastro se existir
      const fallbackName =
        (user.user_metadata?.display_name as string) ||
        (user.user_metadata?.full_name as string) ||
        user.email?.split('@')[0] ||
        'Viajante';
      try {
        return await this.upsertMyPlayerProfile({
          displayName: fallbackName,
          bio: '',
          playstyleTags: [],
          openToTables: true,
        });
      } catch {
        return {
          userId: user.id,
          displayName: fallbackName,
          bio: '',
          playstyleTags: [],
          openToTables: true,
        };
      }
    }

    return {
      userId: data.user_id,
      displayName: data.display_name,
      avatarUrl: data.avatar_url ?? undefined,
      bio: data.bio ?? '',
      playstyleTags: Array.isArray(data.playstyle_tags) ? data.playstyle_tags : [],
      openToTables: data.open_to_tables ?? true,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async upsertMyPlayerProfile(
    profile: Partial<PlayerProfile>
  ): Promise<PlayerProfile> {
    const {
      data: { user },
    } = await this.db.auth.getUser();
    if (!user) throw new Error('Usuário não autenticado.');

    const payload = {
      user_id: user.id,
      display_name:
        profile.displayName?.trim() ||
        (user.user_metadata?.display_name as string) ||
        user.email?.split('@')[0] ||
        'Viajante',
      avatar_url: profile.avatarUrl ?? null,
      bio: profile.bio ?? '',
      playstyle_tags: profile.playstyleTags ?? [],
      open_to_tables: profile.openToTables ?? true,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.db
      .from('player_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*')
      .single();

    if (error) throw new Error(error.message);

    return {
      userId: data.user_id,
      displayName: data.display_name,
      avatarUrl: data.avatar_url ?? undefined,
      bio: data.bio ?? '',
      playstyleTags: Array.isArray(data.playstyle_tags) ? data.playstyle_tags : [],
      openToTables: data.open_to_tables ?? true,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async getPlayerProfilesByIds(userIds: string[]): Promise<PlayerProfile[]> {
    const unique = Array.from(new Set(userIds.filter(Boolean)));
    if (unique.length === 0) return [];

    const { data, error } = await this.db
      .from('player_profiles')
      .select('*')
      .in('user_id', unique);

    if (error || !data) return [];

    return data.map((row) => ({
      userId: row.user_id,
      displayName: row.display_name,
      avatarUrl: row.avatar_url ?? undefined,
      bio: row.bio ?? '',
      playstyleTags: Array.isArray(row.playstyle_tags) ? row.playstyle_tags : [],
      openToTables: row.open_to_tables ?? true,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async getCampaignMaps(campaignId: string): Promise<CampaignMap[]> {
    const { data, error } = await this.db
      .from('campaign_maps')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('updated_at', { ascending: false });

    if (error || !data) {
      if (typeof window !== 'undefined') {
        try {
          const raw = window.localStorage.getItem(`anansi_maps_${campaignId}`);
          return raw ? (JSON.parse(raw) as CampaignMap[]) : [];
        } catch {
          return [];
        }
      }
      return [];
    }

    return data.map((row) => ({
      id: row.id,
      campaignId: row.campaign_id,
      chapterId: row.chapter_id ?? undefined,
      title: row.title,
      imageUrl: row.image_url,
      gridCols: row.grid_cols ?? 5,
      gridRows: row.grid_rows ?? 5,
      revealedCells: Array.isArray(row.revealed_cells) ? row.revealed_cells : [],
      isActive: row.is_active ?? true,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async saveCampaignMap(
    map: Omit<CampaignMap, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<CampaignMap> {
    const payload: Record<string, unknown> = {
      campaign_id: map.campaignId,
      chapter_id: map.chapterId ?? null,
      title: map.title,
      image_url: map.imageUrl,
      grid_cols: map.gridCols,
      grid_rows: map.gridRows,
      revealed_cells: map.revealedCells,
      is_active: map.isActive,
      updated_at: new Date().toISOString(),
    };
    if (map.id && !map.id.startsWith('map_')) {
      payload.id = map.id;
    }

    const { data, error } = await this.db
      .from('campaign_maps')
      .upsert(payload)
      .select('*')
      .single();

    if (error || !data) {
      // Fallback local se a tabela ainda não existir
      const id = map.id ?? `map_${Date.now()}`;
      const saved: CampaignMap = {
        ...map,
        id,
        updatedAt: new Date().toISOString(),
      };
      if (typeof window !== 'undefined') {
        const current = await this.getCampaignMaps(map.campaignId);
        const next = current.some((m) => m.id === id)
          ? current.map((m) => (m.id === id ? saved : m))
          : [saved, ...current];
        window.localStorage.setItem(`anansi_maps_${map.campaignId}`, JSON.stringify(next));
      }
      return saved;
    }

    return {
      id: data.id,
      campaignId: data.campaign_id,
      chapterId: data.chapter_id ?? undefined,
      title: data.title,
      imageUrl: data.image_url,
      gridCols: data.grid_cols ?? 5,
      gridRows: data.grid_rows ?? 5,
      revealedCells: Array.isArray(data.revealed_cells) ? data.revealed_cells : [],
      isActive: data.is_active ?? true,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async getMapTokens(mapId: string): Promise<MapToken[]> {
    const { data, error } = await this.db
      .from('map_tokens')
      .select('*')
      .eq('map_id', mapId);

    if (error || !data) {
      if (typeof window !== 'undefined') {
        try {
          const raw = window.localStorage.getItem(`anansi_map_tokens_${mapId}`);
          return raw ? (JSON.parse(raw) as MapToken[]) : [];
        } catch {
          return [];
        }
      }
      return [];
    }

    return data.map((row) => ({
      id: row.id,
      mapId: row.map_id,
      campaignId: row.campaign_id,
      kind: row.kind as 'character' | 'npc',
      refId: row.ref_id,
      label: row.label,
      avatarUrl: row.avatar_url ?? undefined,
      initials: row.initials ?? 'PJ',
      xPercent: Number(row.x_percent ?? 50),
      yPercent: Number(row.y_percent ?? 50),
      visibleToPlayers: row.visible_to_players ?? true,
      updatedAt: row.updated_at,
    }));
  }

  async upsertMapToken(
    token: Omit<MapToken, 'id' | 'updatedAt'> & { id?: string }
  ): Promise<MapToken> {
    const payload: Record<string, unknown> = {
      map_id: token.mapId,
      campaign_id: token.campaignId,
      kind: token.kind,
      ref_id: token.refId,
      label: token.label,
      avatar_url: token.avatarUrl ?? null,
      initials: token.initials,
      x_percent: token.xPercent,
      y_percent: token.yPercent,
      visible_to_players: token.visibleToPlayers,
      updated_at: new Date().toISOString(),
    };
    if (token.id && !token.id.startsWith('tok_')) {
      payload.id = token.id;
    }

    const { data, error } = await this.db
      .from('map_tokens')
      .upsert(payload)
      .select('*')
      .single();

    if (error || !data) {
      const id = token.id ?? `tok_${token.kind}_${token.refId}`;
      const saved: MapToken = {
        ...token,
        id,
        updatedAt: new Date().toISOString(),
      };
      if (typeof window !== 'undefined') {
        const current = await this.getMapTokens(token.mapId);
        const next = current.some((t) => t.id === id)
          ? current.map((t) => (t.id === id ? saved : t))
          : [...current, saved];
        window.localStorage.setItem(`anansi_map_tokens_${token.mapId}`, JSON.stringify(next));
      }
      return saved;
    }

    return {
      id: data.id,
      mapId: data.map_id,
      campaignId: data.campaign_id,
      kind: data.kind as 'character' | 'npc',
      refId: data.ref_id,
      label: data.label,
      avatarUrl: data.avatar_url ?? undefined,
      initials: data.initials ?? 'PJ',
      xPercent: Number(data.x_percent ?? 50),
      yPercent: Number(data.y_percent ?? 50),
      visibleToPlayers: data.visible_to_players ?? true,
      updatedAt: data.updated_at,
    };
  }

  async deleteMapToken(tokenId: string): Promise<void> {
    await this.db.from('map_tokens').delete().eq('id', tokenId);
  }

  async updateCampaignMemberRole(
    campaignId: string,
    userId: string,
    role: RoleType
  ): Promise<void> {
    const { error } = await this.db
      .from('campaign_members')
      .update({ role })
      .eq('campaign_id', campaignId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async transferLeadGm(campaignId: string, newLeadUserId: string): Promise<void> {
    const { error: campErr } = await this.db
      .from('campaigns')
      .update({ gm_user_id: newLeadUserId })
      .eq('id', campaignId);
    if (campErr) throw new Error(campErr.message);

    await this.db
      .from('campaign_members')
      .update({ role: 'gm' })
      .eq('campaign_id', campaignId)
      .eq('user_id', newLeadUserId);
  }

  subscribeToChronicle(
    campaignId: string,
    chapterId: string | undefined,
    onSyncNeeded: () => void
  ): () => void {
    const channel: RealtimeChannel = this.db
      .channel(`chronicle-${campaignId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'clues',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sticky_notes',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'board_connections',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chapters',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'offgame_messages',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'characters',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'campaign_maps',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'map_tokens',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'codex_entries',
          filter: `campaign_id=eq.${campaignId}`,
        },
        onSyncNeeded
      );

    if (chapterId && isUuid(chapterId)) {
      channel
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'scene_entries',
            filter: `chapter_id=eq.${chapterId}`,
          },
          onSyncNeeded
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'sub_scenes',
            filter: `chapter_id=eq.${chapterId}`,
          },
          onSyncNeeded
        );
    }

    channel.subscribe();

    return () => {
      this.db.removeChannel(channel);
    };
  }
}
