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
} from '@/types/game';
import { ChronicleSnapshot, IChronicleRepository } from './types';

export class ApiRepository implements IChronicleRepository {
  private readonly baseUrl: string;
  private lastCampaignId: string | null = null;
  private readonly chapterToCampaign = new Map<string, string>();
  private readonly entityToCampaign = new Map<string, string>();

  constructor(baseUrl = '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  private rememberSnapshot(snapshot: ChronicleSnapshot): void {
    const campId = snapshot.campaign.id;
    this.lastCampaignId = campId;
    if (snapshot.chapter) {
      this.chapterToCampaign.set(snapshot.chapter.id, campId);
    }
    for (const ch of snapshot.characters) {
      this.entityToCampaign.set(ch.id, campId);
    }
    for (const clue of snapshot.clues) {
      this.entityToCampaign.set(clue.id, campId);
    }
    for (const note of snapshot.stickyNotes) {
      this.entityToCampaign.set(note.id, campId);
    }
    for (const conn of snapshot.boardConnections) {
      this.entityToCampaign.set(conn.id, campId);
    }
    for (const codex of snapshot.codexEntries) {
      this.entityToCampaign.set(codex.id, campId);
    }
    for (const msg of snapshot.offGameMessages) {
      this.entityToCampaign.set(msg.id, campId);
    }
  }

  private resolveTargetCampaignId(entityId?: string, chapterId?: string): string {
    if (entityId && this.entityToCampaign.has(entityId)) {
      return this.entityToCampaign.get(entityId)!;
    }
    if (chapterId && this.chapterToCampaign.has(chapterId)) {
      return this.chapterToCampaign.get(chapterId)!;
    }
    if (this.lastCampaignId) {
      return this.lastCampaignId;
    }
    return '_resolve';
  }

  private async getJson<T>(path: string, allow404 = false): Promise<T | null> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      cache: 'no-store',
    });

    if (allow404 && res.status === 404) {
      return null;
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        (data && typeof data === 'object' && 'error' in data && String(data.error)) ||
        `Erro HTTP ${res.status} em ${path}`;
      throw new Error(msg);
    }

    return data as T;
  }

  private async postJson<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        (data && typeof data === 'object' && 'error' in data && String(data.error)) ||
        `Erro HTTP ${res.status} em ${path}`;
      throw new Error(msg);
    }

    return data as T;
  }

  // Campanhas
  async getMyCampaigns(): Promise<Campaign[]> {
    return [];
  }

  async getCampaign(id: string): Promise<Campaign | null> {
    const snapshot = await this.getSnapshot(id);
    return snapshot ? snapshot.campaign : null;
  }

  async getCampaignByInviteCode(code: string): Promise<Campaign | null> {
    const clean = encodeURIComponent(code.trim().toUpperCase());
    const res = await this.getJson<{ campaign: Campaign | null }>(
      `/api/chronicle?inviteCode=${clean}`,
      true
    );
    if (res?.campaign) {
      this.lastCampaignId = res.campaign.id;
      if (res.campaign.currentChapterId) {
        this.chapterToCampaign.set(res.campaign.currentChapterId, res.campaign.id);
      }
      return res.campaign;
    }
    return null;
  }

  async createCampaign(campaign: Omit<Campaign, 'id' | 'createdAt'>): Promise<Campaign> {
    const res = await this.postJson<{ campaign: Campaign; chapter?: Chapter }>(
      '/api/chronicle',
      {
        action: 'createCampaign',
        ...campaign,
      }
    );
    this.lastCampaignId = res.campaign.id;
    if (res.chapter) {
      this.chapterToCampaign.set(res.chapter.id, res.campaign.id);
    }
    return res.campaign;
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign> {
    const res = await this.postJson<{ campaign: Campaign }>(
      `/api/chronicle/${encodeURIComponent(id)}`,
      {
        action: 'updateCampaign',
        payload: { id, updates },
      }
    );
    this.lastCampaignId = res.campaign.id;
    if (res.campaign.currentChapterId) {
      this.chapterToCampaign.set(res.campaign.currentChapterId, res.campaign.id);
    }
    return res.campaign;
  }

  async getSnapshot(campaignId: string): Promise<ChronicleSnapshot | null> {
    const snapshot = await this.getJson<ChronicleSnapshot>(
      `/api/chronicle/${encodeURIComponent(campaignId)}`,
      true
    );
    if (snapshot) {
      this.rememberSnapshot(snapshot);
    }
    return snapshot;
  }

  // Capítulos & Relógio do Mundo
  async getChapters(campaignId: string): Promise<Chapter[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot?.chapter ? [snapshot.chapter] : [];
  }

  async getChapter(id: string): Promise<Chapter | null> {
    const res = await this.getJson<{ chapter: Chapter | null }>(
      `/api/chronicle?chapterId=${encodeURIComponent(id)}`,
      true
    );
    if (res?.chapter) {
      this.chapterToCampaign.set(res.chapter.id, res.chapter.campaignId);
      return res.chapter;
    }
    return null;
  }

  async updateChapter(id: string, updates: Partial<Chapter>): Promise<Chapter> {
    const targetCampaignId = this.resolveTargetCampaignId(undefined, id);
    const res = await this.postJson<{ chapter: Chapter }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'updateChapter',
        payload: { id, updates },
      }
    );
    this.chapterToCampaign.set(res.chapter.id, res.chapter.campaignId);
    return res.chapter;
  }

  async createChapter(chapter: Omit<Chapter, 'id'>): Promise<Chapter> {
    const res = await this.postJson<{ chapter: Chapter }>(
      `/api/chronicle/${encodeURIComponent(chapter.campaignId)}`,
      {
        action: 'createChapter',
        payload: chapter,
      }
    );
    this.chapterToCampaign.set(res.chapter.id, res.chapter.campaignId);
    return res.chapter;
  }

  // Personagens
  async getCharacters(campaignId: string): Promise<Character[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot ? snapshot.characters : [];
  }

  async getCharacter(id: string): Promise<Character | null> {
    const res = await this.getJson<{ character: Character | null }>(
      `/api/chronicle?characterId=${encodeURIComponent(id)}`,
      true
    );
    if (res?.character) {
      this.entityToCampaign.set(res.character.id, res.character.campaignId);
      return res.character;
    }
    return null;
  }

  async createCharacter(character: Omit<Character, 'id'>): Promise<Character> {
    const res = await this.postJson<{ character: Character }>(
      `/api/chronicle/${encodeURIComponent(character.campaignId)}`,
      {
        action: 'createCharacter',
        payload: character,
      }
    );
    this.entityToCampaign.set(res.character.id, res.character.campaignId);
    return res.character;
  }

  async updateCharacter(id: string, updates: Partial<Character>): Promise<Character> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    const res = await this.postJson<{ character: Character }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'updateCharacter',
        payload: { id, updates },
      }
    );
    this.entityToCampaign.set(res.character.id, res.character.campaignId);
    return res.character;
  }

  // Sub-cenas (Locais Paralelos)
  async getSubScenes(chapterId: string): Promise<SubScene[]> {
    const targetCampaignId = this.resolveTargetCampaignId(undefined, chapterId);
    const snapshot = targetCampaignId !== '_resolve' ? await this.getSnapshot(targetCampaignId) : null;
    return snapshot?.subScenes || [];
  }

  async createSubScene(subScene: Omit<SubScene, 'id' | 'createdAt'>): Promise<SubScene> {
    return {
      ...subScene,
      id: 'sub-' + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
    };
  }

  async updateSubScene(id: string, updates: Partial<SubScene>): Promise<SubScene> {
    return {
      id,
      chapterId: updates.chapterId || '',
      name: updates.name || '',
      participantCharacterIds: updates.participantCharacterIds || [],
      isPrivate: Boolean(updates.isPrivate),
      status: updates.status || 'active',
      ...updates,
    };
  }

  // Feed da Cena (Turnos)
  async getSceneEntries(chapterId: string): Promise<SceneEntry[]> {
    const res = await this.getJson<{ sceneEntries: SceneEntry[] }>(
      `/api/chronicle?sceneEntriesChapterId=${encodeURIComponent(chapterId)}`
    );
    return res?.sceneEntries || [];
  }

  async createSceneEntry(entry: Omit<SceneEntry, 'id' | 'createdAt'>): Promise<SceneEntry> {
    const targetCampaignId = this.resolveTargetCampaignId(undefined, entry.chapterId);
    const res = await this.postJson<{ sceneEntry: SceneEntry }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'createSceneEntry',
        payload: entry,
      }
    );
    return res.sceneEntry;
  }

  async updateSceneEntry(id: string, updates: Partial<SceneEntry>): Promise<SceneEntry> {
    return {
      id,
      chapterId: updates.chapterId || '',
      authorRole: updates.authorRole || 'player',
      authorId: updates.authorId || '',
      authorName: updates.authorName || '',
      type: updates.type || 'roll_request',
      textContent: updates.textContent || '',
      createdAt: updates.createdAt || new Date().toISOString(),
      ...updates,
    };
  }

  async deleteSceneEntry(_id: string): Promise<void> {
    // No-op stub para compatibilidade de interface
  }

  // Mural de Pistas e Bolso
  async getClues(campaignId: string): Promise<Clue[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot ? snapshot.clues : [];
  }

  async createClue(clue: Omit<Clue, 'id' | 'createdAt'>): Promise<Clue> {
    const res = await this.postJson<{ clue: Clue }>(
      `/api/chronicle/${encodeURIComponent(clue.campaignId)}`,
      {
        action: 'createClue',
        payload: clue,
      }
    );
    this.entityToCampaign.set(res.clue.id, res.clue.campaignId);
    return res.clue;
  }

  async updateClue(id: string, updates: Partial<Clue>): Promise<Clue> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    const res = await this.postJson<{ clue: Clue }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'updateClue',
        payload: { id, updates },
      }
    );
    this.entityToCampaign.set(res.clue.id, res.clue.campaignId);
    return res.clue;
  }

  async deleteClue(id: string): Promise<void> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    await this.postJson<{ ok: boolean }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'deleteClue',
        payload: { id },
      }
    );
    this.entityToCampaign.delete(id);
  }

  // Post-its de Teoria
  async getStickyNotes(campaignId: string): Promise<StickyNote[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot ? snapshot.stickyNotes : [];
  }

  async createStickyNote(note: Omit<StickyNote, 'id'>): Promise<StickyNote> {
    const res = await this.postJson<{ stickyNote: StickyNote }>(
      `/api/chronicle/${encodeURIComponent(note.campaignId)}`,
      {
        action: 'createStickyNote',
        payload: note,
      }
    );
    this.entityToCampaign.set(res.stickyNote.id, res.stickyNote.campaignId);
    return res.stickyNote;
  }

  async updateStickyNote(id: string, updates: Partial<StickyNote>): Promise<StickyNote> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    const res = await this.postJson<{ stickyNote: StickyNote }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'updateStickyNote',
        payload: { id, updates },
      }
    );
    this.entityToCampaign.set(res.stickyNote.id, res.stickyNote.campaignId);
    return res.stickyNote;
  }

  async deleteStickyNote(id: string): Promise<void> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    await this.postJson<{ ok: boolean }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'deleteStickyNote',
        payload: { id },
      }
    );
    this.entityToCampaign.delete(id);
  }

  // Fios Vermelhos (Conexões)
  async getBoardConnections(campaignId: string): Promise<BoardConnection[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot ? snapshot.boardConnections : [];
  }

  async createBoardConnection(conn: Omit<BoardConnection, 'id'>): Promise<BoardConnection> {
    const res = await this.postJson<{ boardConnection: BoardConnection }>(
      `/api/chronicle/${encodeURIComponent(conn.campaignId)}`,
      {
        action: 'createBoardConnection',
        payload: conn,
      }
    );
    this.entityToCampaign.set(res.boardConnection.id, res.boardConnection.campaignId);
    return res.boardConnection;
  }

  async deleteBoardConnection(id: string): Promise<void> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    await this.postJson<{ ok: boolean }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'deleteBoardConnection',
        payload: { id },
      }
    );
    this.entityToCampaign.delete(id);
  }

  // Códice Histórico ("Na Vida Real")
  async getCodexEntries(campaignId: string): Promise<CodexEntry[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot ? snapshot.codexEntries : [];
  }

  async toggleCodexUnlock(id: string, isUnlocked: boolean): Promise<CodexEntry> {
    const targetCampaignId = this.resolveTargetCampaignId(id);
    const res = await this.postJson<{ codexEntry: CodexEntry }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'toggleCodexUnlock',
        payload: { id, isUnlocked },
      }
    );
    this.entityToCampaign.set(res.codexEntry.id, res.codexEntry.campaignId);
    return res.codexEntry;
  }

  // Bar Pós-Sessão (Off-game)
  async getOffGameMessages(campaignId: string): Promise<OffGameMessage[]> {
    const snapshot = await this.getSnapshot(campaignId);
    return snapshot ? snapshot.offGameMessages : [];
  }

  async createOffGameMessage(
    msg: Omit<OffGameMessage, 'id' | 'createdAt'>
  ): Promise<OffGameMessage> {
    const res = await this.postJson<{ offGameMessage: OffGameMessage }>(
      `/api/chronicle/${encodeURIComponent(msg.campaignId)}`,
      {
        action: 'createOffGameMessage',
        payload: msg,
      }
    );
    this.entityToCampaign.set(res.offGameMessage.id, res.offGameMessage.campaignId);
    return res.offGameMessage;
  }

  async toggleOffGameReaction(
    messageId: string,
    emoji: string,
    authorName: string
  ): Promise<void> {
    const targetCampaignId = this.resolveTargetCampaignId(messageId);
    await this.postJson<{ ok: boolean }>(
      `/api/chronicle/${encodeURIComponent(targetCampaignId)}`,
      {
        action: 'toggleOffGameReaction',
        payload: { messageId, emoji, authorName },
      }
    );
  }

  // Escudo do Mestre (Stubs)
  async getNpcs(_campaignId: string): Promise<CampaignNpc[]> {
    return [];
  }

  async createNpc(npc: Omit<CampaignNpc, 'id' | 'createdAt'>): Promise<CampaignNpc> {
    return {
      ...npc,
      id: 'npc-' + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
    };
  }

  async updateNpc(id: string, updates: Partial<CampaignNpc>): Promise<CampaignNpc> {
    return {
      id,
      campaignId: updates.campaignId || '',
      name: updates.name || '',
      titleRole: updates.titleRole || '',
      appearance: updates.appearance || '',
      hiddenGoal: updates.hiddenGoal || '',
      status: updates.status || 'active',
      ...updates,
    };
  }

  async getGmNotes(_campaignId: string): Promise<string> {
    return '';
  }

  async saveGmNotes(_campaignId: string, _notes: string): Promise<void> {}

  // Utilitário de demonstração
  async resetDemoData(): Promise<void> {
    await this.postJson<{ ok: boolean }>('/api/chronicle', {
      action: 'resetDemo',
    });
  }
}
