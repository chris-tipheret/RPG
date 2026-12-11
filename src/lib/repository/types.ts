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

export interface ChronicleSnapshot {
  campaign: Campaign;
  chapter: Chapter | null;
  subScenes: SubScene[];
  characters: Character[];
  sceneEntries: SceneEntry[];
  clues: Clue[];
  stickyNotes: StickyNote[];
  boardConnections: BoardConnection[];
  codexEntries: CodexEntry[];
  offGameMessages: OffGameMessage[];
  serverTime: string;
}

export interface IChronicleRepository {
  // Campanhas
  getMyCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | null>;
  getCampaignByInviteCode(code: string): Promise<Campaign | null>;
  createCampaign(campaign: Omit<Campaign, 'id' | 'createdAt'>): Promise<Campaign>;
  updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign>;
  deleteCampaign?(id: string): Promise<void>;
  getSnapshot(campaignId: string): Promise<ChronicleSnapshot | null>;

  // Capítulos & Relógio do Mundo
  getChapters(campaignId: string): Promise<Chapter[]>;
  getChapter(id: string): Promise<Chapter | null>;
  updateChapter(id: string, updates: Partial<Chapter>): Promise<Chapter>;
  createChapter(chapter: Omit<Chapter, 'id'>): Promise<Chapter>;

  // Sub-cenas (Locais Paralelos)
  getSubScenes(chapterId: string): Promise<SubScene[]>;
  createSubScene(subScene: Omit<SubScene, 'id' | 'createdAt'>): Promise<SubScene>;
  updateSubScene(id: string, updates: Partial<SubScene>): Promise<SubScene>;

  // Personagens
  getCharacters(campaignId: string): Promise<Character[]>;
  getCharacter(id: string): Promise<Character | null>;
  createCharacter(character: Omit<Character, 'id'>): Promise<Character>;
  updateCharacter(id: string, updates: Partial<Character>): Promise<Character>;

  // Feed da Cena (Turnos)
  getSceneEntries(chapterId: string): Promise<SceneEntry[]>;
  createSceneEntry(entry: Omit<SceneEntry, 'id' | 'createdAt'>): Promise<SceneEntry>;
  updateSceneEntry(id: string, updates: Partial<SceneEntry>): Promise<SceneEntry>;
  deleteSceneEntry(id: string): Promise<void>;
  toggleSceneEntryReaction?(entryId: string, emoji: string, actorName: string): Promise<void>;

  // Mural de Pistas e Bolso
  getClues(campaignId: string): Promise<Clue[]>;
  createClue(clue: Omit<Clue, 'id' | 'createdAt'>): Promise<Clue>;
  updateClue(id: string, updates: Partial<Clue>): Promise<Clue>;
  deleteClue(id: string): Promise<void>;

  // Post-its de Teoria
  getStickyNotes(campaignId: string): Promise<StickyNote[]>;
  createStickyNote(note: Omit<StickyNote, 'id'>): Promise<StickyNote>;
  updateStickyNote(id: string, updates: Partial<StickyNote>): Promise<StickyNote>;
  deleteStickyNote(id: string): Promise<void>;

  // Fios Vermelhos (Conexões)
  getBoardConnections(campaignId: string): Promise<BoardConnection[]>;
  createBoardConnection(conn: Omit<BoardConnection, 'id'>): Promise<BoardConnection>;
  deleteBoardConnection(id: string): Promise<void>;

  // Códice Histórico ("Na Vida Real")
  getCodexEntries(campaignId: string): Promise<CodexEntry[]>;
  toggleCodexUnlock(id: string, isUnlocked: boolean): Promise<CodexEntry>;

  // Bar Pós-Sessão (Off-game)
  getOffGameMessages(campaignId: string): Promise<OffGameMessage[]>;
  createOffGameMessage(msg: Omit<OffGameMessage, 'id' | 'createdAt'>): Promise<OffGameMessage>;
  toggleOffGameReaction(messageId: string, emoji: string, authorName: string): Promise<void>;

  // Escudo do Mestre: NPCs e Rascunho Privado
  getNpcs(campaignId: string): Promise<CampaignNpc[]>;
  createNpc(npc: Omit<CampaignNpc, 'id' | 'createdAt'>): Promise<CampaignNpc>;
  updateNpc(id: string, updates: Partial<CampaignNpc>): Promise<CampaignNpc>;
  getGmNotes(campaignId: string): Promise<string>;
  saveGmNotes(campaignId: string, notes: string): Promise<void>;

  // Membros e Co-Mestres
  getCampaignMembers?(campaignId: string): Promise<CampaignMemberInfo[]>;
  getMyCampaignMembership?(campaignId: string): Promise<CampaignMemberInfo | null>;
  requestCampaignJoin?(campaignId: string, requestNote?: string): Promise<CampaignMemberInfo>;
  updateCampaignMemberStatus?(
    campaignId: string,
    userId: string,
    status: CampaignMemberStatus
  ): Promise<void>;
  updateCampaignMemberRole?(
    campaignId: string,
    userId: string,
    role: RoleType
  ): Promise<void>;
  transferLeadGm?(campaignId: string, newLeadUserId: string): Promise<void>;

  // Perfis de Jogador
  getMyPlayerProfile?(): Promise<PlayerProfile | null>;
  upsertMyPlayerProfile?(profile: Partial<PlayerProfile>): Promise<PlayerProfile>;
  getPlayerProfilesByIds?(userIds: string[]): Promise<PlayerProfile[]>;

  // Mapas com Desbloqueio Progressivo & Tokens
  getCampaignMaps?(campaignId: string): Promise<CampaignMap[]>;
  saveCampaignMap?(map: Omit<CampaignMap, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<CampaignMap>;
  getMapTokens?(mapId: string): Promise<MapToken[]>;
  upsertMapToken?(token: Omit<MapToken, 'id' | 'updatedAt'> & { id?: string }): Promise<MapToken>;
  deleteMapToken?(tokenId: string): Promise<void>;

  // Utilitário de demonstração
  resetDemoData(): Promise<void>;
}
