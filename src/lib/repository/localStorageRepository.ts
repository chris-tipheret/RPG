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
} from '@/types/game';
import { ChronicleSnapshot, IChronicleRepository } from './types';
import { createInitialSeedData } from './seedData';

const STORAGE_KEY = 'rpg_dossie_1808_store_v3';

interface StoredData {
  campaigns: Record<string, Campaign>;
  chapters: Record<string, Chapter>;
  subScenes: Record<string, SubScene[]>; // keyed by chapterId
  characters: Record<string, Character>;
  sceneEntries: Record<string, SceneEntry[]>; // keyed by chapterId
  clues: Record<string, Clue[]>; // keyed by campaignId
  stickyNotes: Record<string, StickyNote[]>; // keyed by campaignId
  boardConnections: Record<string, BoardConnection[]>; // keyed by campaignId
  codexEntries: Record<string, CodexEntry[]>; // keyed by campaignId
  offGameMessages: Record<string, OffGameMessage[]>; // keyed by campaignId
  npcs?: Record<string, CampaignNpc[]>; // keyed by campaignId
  gmNotes?: Record<string, string>; // keyed by campaignId
}

export class LocalStorageRepository implements IChronicleRepository {
  private inMemoryCache: StoredData | null = null;

  private isClient(): boolean {
    return typeof window !== 'undefined';
  }

  private getStore(): StoredData {
    if (this.inMemoryCache) {
      return this.inMemoryCache;
    }

    if (!this.isClient()) {
      const seed = createInitialSeedData();
      return this.buildInitialStore(seed);
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.inMemoryCache = JSON.parse(raw);
        return this.inMemoryCache!;
      }
    } catch (e) {
      console.warn('Erro ao ler localStorage, utilizando seed inicial:', e);
    }

    const seed = createInitialSeedData();
    const initialStore = this.buildInitialStore(seed);
    this.saveStore(initialStore);
    return initialStore;
  }

  private buildInitialStore(seed: ReturnType<typeof createInitialSeedData>): StoredData {
    const store: StoredData = {
      campaigns: { [seed.campaign.id]: seed.campaign },
      chapters: {},
      subScenes: { [seed.chapters[0].id]: seed.subScenes },
      characters: {},
      sceneEntries: { [seed.chapters[0].id]: seed.sceneEntries },
      clues: { [seed.campaign.id]: seed.clues },
      stickyNotes: { [seed.campaign.id]: seed.stickyNotes },
      boardConnections: { [seed.campaign.id]: seed.boardConnections },
      codexEntries: { [seed.campaign.id]: seed.codexEntries },
      offGameMessages: { [seed.campaign.id]: seed.offGameMessages },
    };

    for (const c of seed.chapters) {
      store.chapters[c.id] = c;
    }
    for (const ch of seed.characters) {
      store.characters[ch.id] = ch;
    }

    this.inMemoryCache = store;
    return store;
  }

  private saveStore(store: StoredData) {
    this.inMemoryCache = store;
    if (this.isClient()) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      } catch (e) {
        console.error('Falha ao gravar no localStorage:', e);
      }
    }
  }

  // Campanhas
  async getMyCampaigns(): Promise<Campaign[]> {
    const store = this.getStore();
    return Object.values(store.campaigns).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getCampaign(id: string): Promise<Campaign | null> {
    const store = this.getStore();
    return store.campaigns[id] || null;
  }

  async getCampaignByInviteCode(code: string): Promise<Campaign | null> {
    const store = this.getStore();
    const cleanCode = code.trim().toUpperCase();
    for (const c of Object.values(store.campaigns)) {
      if (c.inviteCode === cleanCode) return c;
    }
    return null;
  }

  async createCampaign(campaign: Omit<Campaign, 'id' | 'createdAt'>): Promise<Campaign> {
    const store = this.getStore();
    const id = 'camp-' + Math.random().toString(36).substring(2, 9);
    const newCamp: Campaign = {
      ...campaign,
      coverImageUrl: campaign.coverImageUrl?.trim() || undefined,
      eraPresetId: campaign.eraPresetId || undefined,
      id,
      createdAt: new Date().toISOString(),
    };
    store.campaigns[id] = newCamp;
    this.saveStore(store);
    return newCamp;
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign> {
    const store = this.getStore();
    const existing = store.campaigns[id];
    if (!existing) throw new Error('Campanha não encontrada: ' + id);
    const updated: Campaign = {
      ...existing,
      ...updates,
      id: existing.id,
      coverImageUrl:
        updates.coverImageUrl !== undefined
          ? updates.coverImageUrl?.trim() || undefined
          : existing.coverImageUrl,
      eraPresetId:
        updates.eraPresetId !== undefined
          ? updates.eraPresetId || undefined
          : existing.eraPresetId,
    };
    store.campaigns[id] = updated;
    this.saveStore(store);
    return updated;
  }

  async deleteCampaign(id: string): Promise<void> {
    const store = this.getStore();
    delete store.campaigns[id];
    for (const [chapId, chap] of Object.entries(store.chapters)) {
      if (chap.campaignId === id) {
        delete store.chapters[chapId];
        delete store.sceneEntries[chapId];
        if (store.subScenes) delete store.subScenes[chapId];
      }
    }
    for (const [charId, char] of Object.entries(store.characters)) {
      if (char.campaignId === id) {
        delete store.characters[charId];
      }
    }
    delete store.clues[id];
    delete store.stickyNotes[id];
    delete store.boardConnections[id];
    delete store.codexEntries[id];
    delete store.offGameMessages[id];
    if (store.npcs) delete store.npcs[id];
    if (store.gmNotes) delete store.gmNotes[id];
    this.saveStore(store);
  }

  async getSnapshot(campaignId: string): Promise<ChronicleSnapshot | null> {
    const store = this.getStore();
    const campaign = store.campaigns[campaignId];
    if (!campaign) return null;

    const chapter =
      (campaign.currentChapterId ? store.chapters[campaign.currentChapterId] : undefined) ||
      Object.values(store.chapters).find((c) => c.campaignId === campaignId) ||
      null;

    return {
      campaign,
      chapter,
      subScenes: chapter ? store.subScenes?.[chapter.id] || [] : [],
      characters: Object.values(store.characters).filter((c) => c.campaignId === campaignId),
      sceneEntries: chapter ? store.sceneEntries[chapter.id] || [] : [],
      clues: store.clues[campaignId] || [],
      stickyNotes: store.stickyNotes[campaignId] || [],
      boardConnections: store.boardConnections[campaignId] || [],
      codexEntries: store.codexEntries[campaignId] || [],
      offGameMessages: store.offGameMessages[campaignId] || [],
      serverTime: new Date().toISOString(),
    };
  }

  // Capítulos & Relógio do Mundo
  async getChapters(campaignId: string): Promise<Chapter[]> {
    const store = this.getStore();
    return Object.values(store.chapters)
      .filter((c) => c.campaignId === campaignId)
      .sort((a, b) => a.number - b.number);
  }

  async getChapter(id: string): Promise<Chapter | null> {
    const store = this.getStore();
    return store.chapters[id] || null;
  }

  async updateChapter(id: string, updates: Partial<Chapter>): Promise<Chapter> {
    const store = this.getStore();
    const existing = store.chapters[id];
    if (!existing) throw new Error('Capítulo não encontrado: ' + id);
    const updated = { ...existing, ...updates };
    store.chapters[id] = updated;

    if (existing.status !== 'closed' && updated.status === 'closed') {
      for (const char of Object.values(store.characters)) {
        if (char.campaignId === updated.campaignId) {
          char.breathCurrent = char.breathMax ?? 3;
          char.qualities = (char.qualities || []).map((q) => ({
            ...q,
            usedThisChapter: false,
          }));
          char.flaws = (char.flaws || []).map((f) => ({
            ...f,
            triggeredThisChapter: false,
          }));
        }
      }
    }

    this.saveStore(store);
    return updated;
  }

  async createChapter(chapter: Omit<Chapter, 'id'>): Promise<Chapter> {
    const store = this.getStore();
    const id = 'chap-' + Math.random().toString(36).substring(2, 9);
    const newChap: Chapter = { ...chapter, id };
    store.chapters[id] = newChap;
    this.saveStore(store);
    return newChap;
  }

  // Sub-cenas (Locais Paralelos)
  async getSubScenes(chapterId: string): Promise<SubScene[]> {
    const store = this.getStore();
    return (store.subScenes && store.subScenes[chapterId]) || [];
  }

  async createSubScene(subScene: Omit<SubScene, 'id' | 'createdAt'>): Promise<SubScene> {
    const store = this.getStore();
    if (!store.subScenes) store.subScenes = {};
    const id = 'sub-' + Math.random().toString(36).substring(2, 9);
    const newSub: SubScene = {
      ...subScene,
      id,
      createdAt: new Date().toISOString(),
    };
    const list = store.subScenes[subScene.chapterId] || [];
    store.subScenes[subScene.chapterId] = [...list, newSub];
    this.saveStore(store);
    return newSub;
  }

  async updateSubScene(id: string, updates: Partial<SubScene>): Promise<SubScene> {
    const store = this.getStore();
    if (!store.subScenes) store.subScenes = {};
    for (const [chapId, list] of Object.entries(store.subScenes)) {
      const idx = list.findIndex((s) => s.id === id);
      if (idx !== -1) {
        const updated = { ...list[idx], ...updates };
        const nextList = [...list];
        nextList[idx] = updated;
        store.subScenes[chapId] = nextList;
        this.saveStore(store);
        return updated;
      }
    }
    throw new Error('Sub-cena não encontrada: ' + id);
  }

  // Personagens
  async getCharacters(campaignId: string): Promise<Character[]> {
    const store = this.getStore();
    return Object.values(store.characters).filter((c) => c.campaignId === campaignId);
  }

  async getCharacter(id: string): Promise<Character | null> {
    const store = this.getStore();
    return store.characters[id] || null;
  }

  async createCharacter(character: Omit<Character, 'id'>): Promise<Character> {
    const store = this.getStore();
    const id = 'char-' + Math.random().toString(36).substring(2, 9);
    const newChar: Character = { ...character, id };
    store.characters[id] = newChar;
    this.saveStore(store);
    return newChar;
  }

  async updateCharacter(id: string, updates: Partial<Character>): Promise<Character> {
    const store = this.getStore();
    const existing = store.characters[id];
    if (!existing) throw new Error('Personagem não encontrado: ' + id);
    const updated = { ...existing, ...updates };
    store.characters[id] = updated;
    this.saveStore(store);
    return updated;
  }

  // Feed da Cena (Turnos)
  async getSceneEntries(chapterId: string): Promise<SceneEntry[]> {
    const store = this.getStore();
    return store.sceneEntries[chapterId] || [];
  }

  async createSceneEntry(entry: Omit<SceneEntry, 'id' | 'createdAt'>): Promise<SceneEntry> {
    const store = this.getStore();
    const id = 'entry-' + Math.random().toString(36).substring(2, 9);
    const newEntry: SceneEntry = {
      ...entry,
      linkedRefs: entry.linkedRefs?.length ? [...entry.linkedRefs] : undefined,
      id,
      createdAt: new Date().toISOString(),
    };
    if (!store.sceneEntries[entry.chapterId]) {
      store.sceneEntries[entry.chapterId] = [];
    }
    store.sceneEntries[entry.chapterId].push(newEntry);
    this.saveStore(store);
    return newEntry;
  }

  async updateSceneEntry(id: string, updates: Partial<SceneEntry>): Promise<SceneEntry> {
    const store = this.getStore();
    for (const [chapId, list] of Object.entries(store.sceneEntries)) {
      const idx = list.findIndex((e) => e.id === id);
      if (idx !== -1) {
        const updated = { ...list[idx], ...updates };
        const nextList = [...list];
        nextList[idx] = updated;
        store.sceneEntries[chapId] = nextList;
        this.saveStore(store);
        return updated;
      }
    }
    throw new Error('Entrada de cena não encontrada: ' + id);
  }

  async deleteSceneEntry(id: string): Promise<void> {
    const store = this.getStore();
    for (const [chapId, list] of Object.entries(store.sceneEntries)) {
      const filtered = list.filter((e) => e.id !== id);
      if (filtered.length !== list.length) {
        store.sceneEntries[chapId] = filtered;
        this.saveStore(store);
        return;
      }
    }
  }

  async toggleSceneEntryReaction(
    entryId: string,
    emoji: string,
    actorName: string
  ): Promise<void> {
    const store = this.getStore();
    for (const chapId of Object.keys(store.sceneEntries)) {
      const entry = store.sceneEntries[chapId].find((e) => e.id === entryId);
      if (entry) {
        if (!entry.reactions) entry.reactions = {};
        const list = entry.reactions[emoji] || [];
        if (list.includes(actorName)) {
          const remaining = list.filter((u) => u !== actorName);
          if (remaining.length === 0) {
            delete entry.reactions[emoji];
          } else {
            entry.reactions[emoji] = remaining;
          }
        } else {
          entry.reactions[emoji] = [...list, actorName];
        }
        this.saveStore(store);
        return;
      }
    }
  }

  // Mural de Pistas e Bolso
  async getClues(campaignId: string): Promise<Clue[]> {
    const store = this.getStore();
    return store.clues[campaignId] || [];
  }

  async createClue(clue: Omit<Clue, 'id' | 'createdAt'>): Promise<Clue> {
    const store = this.getStore();
    const id = 'clue-' + Math.random().toString(36).substring(2, 9);
    const newClue: Clue = {
      ...clue,
      id,
      createdAt: new Date().toISOString(),
    };
    if (!store.clues[clue.campaignId]) {
      store.clues[clue.campaignId] = [];
    }
    store.clues[clue.campaignId].push(newClue);
    this.saveStore(store);
    return newClue;
  }

  async updateClue(id: string, updates: Partial<Clue>): Promise<Clue> {
    const store = this.getStore();
    for (const campId of Object.keys(store.clues)) {
      const idx = store.clues[campId].findIndex((c) => c.id === id);
      if (idx !== -1) {
        const updated = { ...store.clues[campId][idx], ...updates };
        store.clues[campId][idx] = updated;
        this.saveStore(store);
        return updated;
      }
    }
    throw new Error('Pista não encontrada: ' + id);
  }

  async deleteClue(id: string): Promise<void> {
    const store = this.getStore();
    for (const campId of Object.keys(store.clues)) {
      store.clues[campId] = store.clues[campId].filter((c) => c.id !== id);
    }
    // Remove conexões associadas a esta pista
    for (const campId of Object.keys(store.boardConnections)) {
      store.boardConnections[campId] = store.boardConnections[campId].filter(
        (c) =>
          !((!c.fromType || c.fromType === 'clue') && c.fromId === id) &&
          !((!c.toType || c.toType === 'clue') && c.toId === id)
      );
    }
    this.saveStore(store);
  }

  // Post-its de Teoria
  async getStickyNotes(campaignId: string): Promise<StickyNote[]> {
    const store = this.getStore();
    return store.stickyNotes[campaignId] || [];
  }

  async createStickyNote(note: Omit<StickyNote, 'id'>): Promise<StickyNote> {
    const store = this.getStore();
    const id = 'sticky-' + Math.random().toString(36).substring(2, 9);
    const newNote: StickyNote = { ...note, id };
    if (!store.stickyNotes[note.campaignId]) {
      store.stickyNotes[note.campaignId] = [];
    }
    store.stickyNotes[note.campaignId].push(newNote);
    this.saveStore(store);
    return newNote;
  }

  async updateStickyNote(id: string, updates: Partial<StickyNote>): Promise<StickyNote> {
    const store = this.getStore();
    for (const campId of Object.keys(store.stickyNotes)) {
      const idx = store.stickyNotes[campId].findIndex((n) => n.id === id);
      if (idx !== -1) {
        const updated = { ...store.stickyNotes[campId][idx], ...updates };
        store.stickyNotes[campId][idx] = updated;
        this.saveStore(store);
        return updated;
      }
    }
    throw new Error('Post-it não encontrado: ' + id);
  }

  async deleteStickyNote(id: string): Promise<void> {
    const store = this.getStore();
    for (const campId of Object.keys(store.stickyNotes)) {
      store.stickyNotes[campId] = store.stickyNotes[campId].filter((n) => n.id !== id);
    }
    this.saveStore(store);
  }

  // Fios Vermelhos (Conexões)
  async getBoardConnections(campaignId: string): Promise<BoardConnection[]> {
    const store = this.getStore();
    return store.boardConnections[campaignId] || [];
  }

  async createBoardConnection(conn: Omit<BoardConnection, 'id'>): Promise<BoardConnection> {
    const store = this.getStore();
    const id = 'conn-' + Math.random().toString(36).substring(2, 9);
    const newConn: BoardConnection = {
      ...conn,
      fromType: conn.fromType || 'clue',
      toType: conn.toType || 'clue',
      threadColor: conn.threadColor || 'crimson',
      isSecret: Boolean(conn.isSecret),
      id,
    };
    if (!store.boardConnections[conn.campaignId]) {
      store.boardConnections[conn.campaignId] = [];
    }
    store.boardConnections[conn.campaignId].push(newConn);
    this.saveStore(store);
    return newConn;
  }

  async deleteBoardConnection(id: string): Promise<void> {
    const store = this.getStore();
    for (const campId of Object.keys(store.boardConnections)) {
      store.boardConnections[campId] = store.boardConnections[campId].filter((c) => c.id !== id);
    }
    this.saveStore(store);
  }

  // Códice Histórico ("Na Vida Real")
  async getCodexEntries(campaignId: string): Promise<CodexEntry[]> {
    const store = this.getStore();
    return store.codexEntries[campaignId] || [];
  }

  async toggleCodexUnlock(id: string, isUnlocked: boolean): Promise<CodexEntry> {
    const store = this.getStore();
    for (const campId of Object.keys(store.codexEntries)) {
      const idx = store.codexEntries[campId].findIndex((e) => e.id === id);
      if (idx !== -1) {
        store.codexEntries[campId][idx].isUnlocked = isUnlocked;
        this.saveStore(store);
        return store.codexEntries[campId][idx];
      }
    }
    throw new Error('Entrada do Códice não encontrada: ' + id);
  }

  // Bar Pós-Sessão (Off-game)
  async getOffGameMessages(campaignId: string): Promise<OffGameMessage[]> {
    const store = this.getStore();
    return store.offGameMessages[campaignId] || [];
  }

  async createOffGameMessage(msg: Omit<OffGameMessage, 'id' | 'createdAt'>): Promise<OffGameMessage> {
    const store = this.getStore();
    const id = 'off-' + Math.random().toString(36).substring(2, 9);
    const newMsg: OffGameMessage = {
      ...msg,
      id,
      createdAt: new Date().toISOString(),
      reactions: {},
    };
    if (!store.offGameMessages[msg.campaignId]) {
      store.offGameMessages[msg.campaignId] = [];
    }
    store.offGameMessages[msg.campaignId].push(newMsg);
    this.saveStore(store);
    return newMsg;
  }

  async toggleOffGameReaction(messageId: string, emoji: string, authorName: string): Promise<void> {
    const store = this.getStore();
    for (const campId of Object.keys(store.offGameMessages)) {
      const msg = store.offGameMessages[campId].find((m) => m.id === messageId);
      if (msg) {
        if (!msg.reactions) msg.reactions = {};
        const currentUsers = msg.reactions[emoji] || [];
        if (currentUsers.includes(authorName)) {
          msg.reactions[emoji] = currentUsers.filter((u) => u !== authorName);
          if (msg.reactions[emoji].length === 0) {
            delete msg.reactions[emoji];
          }
        } else {
          msg.reactions[emoji] = [...currentUsers, authorName];
        }
        this.saveStore(store);
        return;
      }
    }
  }

  // Escudo do Mestre: NPCs e Rascunho Privado
  async getNpcs(campaignId: string): Promise<CampaignNpc[]> {
    const store = this.getStore();
    if (!store.npcs) {
      store.npcs = {
        [campaignId]:
          campaignId === 'demo-1808-travessia'
            ? [
                {
                  id: 'npc-vandelli',
                  campaignId,
                  name: 'Dr. Eusébio Vandelli',
                  titleRole: 'Naturalista e Emissário Disfarçado',
                  appearance: 'Óculos redondos de latão, casaca verde-garrafa e estojo de bronze.',
                  hiddenGoal: 'Entregar o caixote nº 9 ao agente britânico no desembarque.',
                  status: 'active',
                  createdAt: new Date().toISOString(),
                },
                {
                  id: 'npc-diogo',
                  campaignId,
                  name: 'Mestre Diogo',
                  titleRole: 'Contramestre da Nau Príncipe Real',
                  appearance: 'Capa ensopada de breu, cicatriz no queixo e lanterna de óleo na cintura.',
                  hiddenGoal: 'Evitar que os fidalgos descubram o desvio das pipas de água doce.',
                  status: 'active',
                  createdAt: new Date().toISOString(),
                },
              ]
            : [],
      };
      this.saveStore(store);
    }
    return store.npcs[campaignId] || [];
  }

  async createNpc(npc: Omit<CampaignNpc, 'id' | 'createdAt'>): Promise<CampaignNpc> {
    const store = this.getStore();
    if (!store.npcs) store.npcs = {};
    const newNpc: CampaignNpc = {
      ...npc,
      id: 'npc-' + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
    };
    const list = store.npcs[npc.campaignId] || [];
    store.npcs[npc.campaignId] = [newNpc, ...list];
    this.saveStore(store);
    return newNpc;
  }

  async updateNpc(id: string, updates: Partial<CampaignNpc>): Promise<CampaignNpc> {
    const store = this.getStore();
    if (!store.npcs) store.npcs = {};
    for (const [campId, list] of Object.entries(store.npcs)) {
      const idx = list.findIndex((n) => n.id === id);
      if (idx !== -1) {
        const updated = { ...list[idx], ...updates };
        const nextList = [...list];
        nextList[idx] = updated;
        store.npcs[campId] = nextList;
        this.saveStore(store);
        return updated;
      }
    }
    throw new Error('NPC não encontrado: ' + id);
  }

  async getGmNotes(campaignId: string): Promise<string> {
    const store = this.getStore();
    return store.gmNotes?.[campaignId] || '';
  }

  async saveGmNotes(campaignId: string, notes: string): Promise<void> {
    const store = this.getStore();
    if (!store.gmNotes) store.gmNotes = {};
    store.gmNotes[campaignId] = notes;
    this.saveStore(store);
  }

  async getCampaignMembers(campaignId: string): Promise<CampaignMemberInfo[]> {
    const store = this.getStore();
    const camp = store.campaigns[campaignId];
    const chars = Object.values(store.characters).filter((c) => c.campaignId === campaignId);
    const members: CampaignMemberInfo[] = [
      {
        userId: camp?.gmUserId || 'gm-user-id',
        role: 'gm',
        displayName: 'Mestre (Narrador)',
        isLeadGm: true,
      },
    ];
    for (const c of chars) {
      if (!members.some((m) => m.userId === c.playerId)) {
        members.push({
          userId: c.playerId,
          role: 'player',
          displayName: `${c.playerName} (${c.name})`,
          isLeadGm: false,
        });
      }
    }
    return members;
  }

  async updateCampaignMemberRole(): Promise<void> {
    // No-op em modo demo local
  }

  async transferLeadGm(campaignId: string, newLeadUserId: string): Promise<void> {
    await this.updateCampaign(campaignId, { gmUserId: newLeadUserId });
  }

  // Resetar Dados Demo
  async getMyPlayerProfile(): Promise<PlayerProfile | null> {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem('anansi_demo_player_profile');
    if (raw) {
      try {
        return JSON.parse(raw) as PlayerProfile;
      } catch {
        // ignore
      }
    }
    return {
      userId: 'demo-user',
      displayName: 'Viajante Demo',
      bio: 'Explorando crônicas no modo demonstração.',
      playstyleTags: ['Investigação', 'Interpretação'],
      openToTables: true,
    };
  }

  async upsertMyPlayerProfile(
    profile: Partial<PlayerProfile>
  ): Promise<PlayerProfile> {
    const current = await this.getMyPlayerProfile();
    const next: PlayerProfile = {
      userId: current?.userId ?? 'demo-user',
      displayName: profile.displayName ?? current?.displayName ?? 'Viajante Demo',
      avatarUrl: profile.avatarUrl ?? current?.avatarUrl,
      bio: profile.bio ?? current?.bio ?? '',
      playstyleTags: profile.playstyleTags ?? current?.playstyleTags ?? [],
      openToTables: profile.openToTables ?? current?.openToTables ?? true,
      updatedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('anansi_demo_player_profile', JSON.stringify(next));
    }
    return next;
  }

  async getPlayerProfilesByIds(userIds: string[]): Promise<PlayerProfile[]> {
    const mine = await this.getMyPlayerProfile();
    return mine && userIds.includes(mine.userId) ? [mine] : [];
  }

  async getMyCampaignMembership(
    _campaignId: string
  ): Promise<CampaignMemberInfo | null> {
    return {
      userId: 'demo-user',
      role: 'gm',
      displayName: 'Viajante Demo',
      isLeadGm: true,
      status: 'approved',
    };
  }

  async requestCampaignJoin(
    _campaignId: string,
    requestNote = ''
  ): Promise<CampaignMemberInfo> {
    return {
      userId: 'demo-user',
      role: 'player',
      displayName: 'Viajante Demo',
      isLeadGm: false,
      status: 'approved',
      requestNote,
    };
  }

  async updateCampaignMemberStatus(
    _campaignId: string,
    _userId: string,
    _status: CampaignMemberStatus
  ): Promise<void> {
    // No-op in demo mode
  }

  async getCampaignMaps(campaignId: string): Promise<CampaignMap[]> {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(`anansi_maps_${campaignId}`);
      return raw ? (JSON.parse(raw) as CampaignMap[]) : [];
    } catch {
      return [];
    }
  }

  async saveCampaignMap(
    map: Omit<CampaignMap, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<CampaignMap> {
    const existing = await this.getCampaignMaps(map.campaignId);
    const now = new Date().toISOString();
    const id = map.id ?? `map_${Date.now()}`;
    const saved: CampaignMap = {
      ...map,
      id,
      createdAt: now,
      updatedAt: now,
    };
    const next = existing.some((m) => m.id === id)
      ? existing.map((m) => (m.id === id ? saved : m))
      : [saved, ...existing];
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`anansi_maps_${map.campaignId}`, JSON.stringify(next));
    }
    return saved;
  }

  async getMapTokens(mapId: string): Promise<MapToken[]> {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(`anansi_map_tokens_${mapId}`);
      return raw ? (JSON.parse(raw) as MapToken[]) : [];
    } catch {
      return [];
    }
  }

  async upsertMapToken(
    token: Omit<MapToken, 'id' | 'updatedAt'> & { id?: string }
  ): Promise<MapToken> {
    const existing = await this.getMapTokens(token.mapId);
    const id = token.id ?? `tok_${token.kind}_${token.refId}`;
    const saved: MapToken = {
      ...token,
      id,
      updatedAt: new Date().toISOString(),
    };
    const next = existing.some((t) => t.id === id || (t.kind === token.kind && t.refId === token.refId))
      ? existing.map((t) => (t.id === id || (t.kind === token.kind && t.refId === token.refId) ? saved : t))
      : [...existing, saved];
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`anansi_map_tokens_${token.mapId}`, JSON.stringify(next));
    }
    return saved;
  }

  async deleteMapToken(tokenId: string): Promise<void> {
    if (typeof window === 'undefined') return;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('anansi_map_tokens_')) {
        try {
          const list = JSON.parse(window.localStorage.getItem(key) || '[]') as MapToken[];
          const filtered = list.filter((t) => t.id !== tokenId);
          window.localStorage.setItem(key, JSON.stringify(filtered));
        } catch {
          // ignore
        }
      }
    }
  }

  async resetDemoData(): Promise<void> {
    const seed = createInitialSeedData();
    const freshStore = this.buildInitialStore(seed);
    this.saveStore(freshStore);
  }
}
