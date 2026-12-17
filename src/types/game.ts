export type AtmosphereType =
  | 'mar_caravela'
  | 'chuva_lisboa'
  | 'salao_corte'
  | 'porto_noite'
  | 'igreja_convento'
  | 'tensao_perseguicao'
  | 'silencio';

export type RoleType = 'gm' | 'player';

export type SceneEntryType =
  | 'narrative'
  | 'audio_turn'
  | 'dice_roll'
  | 'whisper'
  | 'system_event'
  | 'roll_request';

export interface SubScene {
  id: string;
  chapterId: string;
  name: string;
  locationNote?: string;
  participantCharacterIds: string[];
  isPrivate: boolean;
  status: 'active' | 'closed';
  createdAt?: string;
}

export interface RollRequestData {
  targetCharacterId: string;
  targetCharacterName: string;
  targetPlayerId: string;
  abilityId: AbilityId;
  skillId?: SkillId;
  situationalMod: number;
  challengeDescription: string;
  status: 'pending' | 'resolved';
  resolvedEntryId?: string;
  resolvedTotal?: number;
  resolvedTier?: DiceRollTier;
}

export type AbilityId = 'perspicacia' | 'presenca' | 'desenvoltura' | 'tempera';

export type SkillId =
  | 'escrutinio'
  | 'erudicao'
  | 'oficios'
  | 'saberes_mitos'
  | 'labia'
  | 'etiqueta'
  | 'empatia'
  | 'ruas'
  | 'sombra'
  | 'sertao_mata_mar'
  | 'prontidao'
  | 'confronto';

export type SkillCategory = 'investigacao' | 'social' | 'acao';

export type QualityId =
  | 'iniciado_tradicao'
  | 'olho_clinico'
  | 'transito_bastidores'
  | 'rosto_comum'
  | 'oficina_portatil'
  | 'sangue_frio'
  | 'lingua_solta'
  | (string & {});

export type FlawId =
  | 'marcado_poder'
  | 'segredo_comprometedor'
  | 'curiosidade_obsessiva'
  | 'voto_tabu'
  | 'divida_honra'
  | 'marca_corpo'
  | (string & {});

export interface CharacterCondition {
  id: string;
  label: string; // ex: "Ferido", "Perturbado", "Visado pela Guarda"
  note?: string;
  createdAt: string;
}

export interface CharacterQualityEntry {
  id: QualityId;
  specialization?: string; // ex: "Benzedura e Ervas Populares"
  usedThisChapter?: boolean;
}

export interface CharacterFlawEntry {
  id: FlawId;
  detail: string;
  triggeredThisChapter?: boolean;
}

export type InventoryCategory = 'arma' | 'documento' | 'utensilio' | 'pertence';

export interface CharacterInventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  quantity: number;
  note?: string;
}

export type DiceRollTier =
  | 'falha_grave'
  | 'falha_gancho'
  | 'sucesso_custo'
  | 'sucesso_pleno'
  | 'critico_historico';

export interface DiceRoll3d6 {
  dice: [number, number, number];
  rerolledDieIndex?: 0 | 1 | 2;
  previousDieValue?: number;
  baseSum: number;
  abilityId: AbilityId;
  abilityBonus: number;
  skillId?: SkillId;
  skillBonus: number;
  qualityBonus: number; // 0 ou +1
  breathSpentBefore: boolean; // +1 se true
  breathSpentReroll: boolean;
  conditionPenalty: number; // 0, -1, -2 ou -3
  situationalMod: number; // -2 a +2
  isRitualRoll?: boolean; // marca rolagens sob a Regra do Véu Histórico
  total: number;
  intent: string;
  tier: DiceRollTier;
  isNaturalExtreme?: 'disaster' | 'critical' | null;
  isTriple?: boolean;
  tripleInsight?: string;
  rollMode?: 'integrated' | 'quick';
  quickLabel?: string;
  isPure3d6?: boolean;
  isBlind?: boolean;
  isRevealed?: boolean;
}

export type HistoricalEraPresetId =
  | 'brasil_colonia_xvi'
  | 'ciclo_ouro_xviii'
  | 'corte_rio_1808'
  | 'imperio_regencia_xix'
  | 'cangaco_republica_velha'
  | 'epoca_livre';

export interface CustomRuleItem {
  id: string;
  name: string;
  shortDesc: string;
  oncePerChapter?: boolean;
  requiresSpecialization?: boolean;
  specializationPlaceholder?: string;
  detailPlaceholder?: string;
}

export interface CustomInventoryPreset {
  name: string;
  category: InventoryCategory;
  note: string;
}

export interface VoiceProfile {
  voiceName: string;
  speakingRate?: number;
  pitch?: number;
}

export interface CampaignSettings {
  breathLabel?: string;
  minActionChars?: number;
  defaultClockHours?: 24 | 48;
  allowPlayerBlindRolls?: boolean;
  gmVoiceProfile?: VoiceProfile;
  customQualities?: CustomRuleItem[];
  customFlaws?: CustomRuleItem[];
  customInventoryPresets?: CustomInventoryPreset[];
}

export type CampaignMemberStatus = 'pending' | 'approved' | 'rejected';

export interface PlayerProfile {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  mapTokenUrl?: string;
  bio: string;
  playstyleTags: string[];
  openToTables: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CampaignMap {
  id: string;
  campaignId: string;
  chapterId?: string;
  title: string;
  imageUrl: string;
  gridCols: number;
  gridRows: number;
  revealedCells: number[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MapToken {
  id: string;
  mapId: string;
  campaignId: string;
  kind: 'character' | 'npc';
  refId: string;
  label: string;
  avatarUrl?: string;
  mapTokenUrl?: string;
  initials: string;
  xPercent: number;
  yPercent: number;
  visibleToPlayers: boolean;
  updatedAt?: string;
}

export interface CampaignMemberInfo {
  userId: string;
  role: RoleType;
  displayName: string;
  isLeadGm: boolean;
  status?: CampaignMemberStatus;
  requestNote?: string;
}

export interface Campaign {
  id: string;
  title: string;
  historicalPeriod: string;
  eraPresetId?: HistoricalEraPresetId;
  coverImageUrl?: string;
  gmUserId?: string;
  settings?: CampaignSettings;
  inviteCode: string; // 6 uppercase alphanumeric
  currentChapterId: string;
  createdAt: string;
}

export interface Chapter {
  id: string;
  campaignId: string;
  number: number;
  title: string;
  openingNarrative: string;
  atmosphere: AtmosphereType;
  worldClockDurationHours: number;
  worldClockEndsAt: string; // ISO string
  isClockPaused: boolean;
  status: 'active' | 'closed';
  summary?: string;
  customMusicUrl?: string;
  customMusicTitle?: string;
}

export type BandeiraSkillLevel = 1 | 2 | 3;
export type BandeiraDefenseType = 'passiva' | 'ativa' | '';

export interface BandeiraSkillEntry {
  nome: string;
  nivel: BandeiraSkillLevel | null;
}

export interface BandeiraWeaponEntry {
  nome: string;
  dano: string;
}

export interface BandeiraSheetData {
  nome: string;
  idade: number | null;
  caracteristicas: string[];
  historico: string;
  resistenciaMarcada: number;
  danoCriticoMarcado: number;
  defesa: BandeiraDefenseType;
  energia: string;
  pontosAGastar: string;
  habilidades: BandeiraSkillEntry[];
  dinheiroEBens: string;
  armas: BandeiraWeaponEntry[];
}

export interface Character {
  id: string;
  campaignId: string;
  playerId: string;
  playerName: string;
  name: string;
  age: number;
  avatarUrl?: string;
  mapTokenUrl?: string;
  avatarInitials: string;

  // Bloco 1: Identidade & Ancoragem Histórica
  historicalConcept: string; // ex: "Aprendiz de Tipógrafo"
  eventBond: string; // vínculo com o fato real
  secretMotivation: string; // privado (jogador + Mestre)

  // Bloco 2: 4 Habilidades Base (valores únicos de [+2, +1, 0, -1])
  abilities: Record<AbilityId, -1 | 0 | 1 | 2>;

  // Bloco 3: 12 Perícias (1 com +2, 3 com +1, demais 0)
  skills: Record<SkillId, 0 | 1 | 2>;
  craftSpecialty?: string; // especialidade da perícia "Ofícios & Técnica"

  // Bloco 4: Qualidades & Defeitos
  qualities: CharacterQualityEntry[]; // 2 (com 1 defeito) ou 3 (com 2 defeitos)
  flaws: CharacterFlawEntry[]; // 1 ou 2

  // Bloco 5: Estado do Personagem (Ficha Viva)
  breathCurrent: number; // 0 a 3
  breathMax: number; // padrão 3
  woundsCurrent?: number; // 0 a 3
  woundsMax?: number; // padrão 3
  inventory?: CharacterInventoryItem[];
  conditions: CharacterCondition[]; // máximo 3
  voiceProfile?: VoiceProfile;
  sheetData?: BandeiraSheetData;
}

export interface SceneMentionRef {
  id: string;
  type: 'clue' | 'npc' | 'character';
  label: string;
}

export interface SceneEntry {
  id: string;
  chapterId: string;
  subSceneId?: string;
  authorRole: RoleType;
  authorId: string;
  authorName: string;
  characterName?: string;
  type: SceneEntryType;
  textContent: string;
  audioDataUrl?: string; // base64 data url or Storage public url for voice turns
  audioDurationSec?: number;
  ttsAudioUrl?: string;
  transcript?: string;
  recipientIds?: string[]; // for private whispers (target user IDs or 'gm')
  diceRoll?: DiceRoll3d6;
  rollRequest?: RollRequestData;
  linkedRefs?: SceneMentionRef[];
  reactions?: Record<string, string[]>; // emoji -> array of authorNames
  isEdited?: boolean;
  createdAt: string;
}

export type ClueCategory = 'carta' | 'documento' | 'retrato' | 'objeto' | 'anotacao';

export interface Clue {
  id: string;
  campaignId: string;
  title: string;
  category: ClueCategory;
  content: string;
  imageUrl?: string;
  historicalNote?: string;
  visibility: 'board' | 'pocket';
  ownerCharacterId?: string; // who has it in pocket
  posX: number;
  posY: number;
  createdAt: string;
}

export interface StickyNote {
  id: string;
  campaignId: string;
  authorName: string;
  text: string;
  color: 'yellow' | 'blue';
  posX: number;
  posY: number;
}

export type WebNodeType = 'clue' | 'npc' | 'character';
export type WebThreadColor = 'gold' | 'crimson' | 'amber';

export interface BoardConnection {
  id: string;
  campaignId: string;
  fromId: string;
  toId: string;
  fromType?: WebNodeType;
  toType?: WebNodeType;
  threadColor?: WebThreadColor;
  isSecret?: boolean;
  label?: string; // e.g., "Mesma caligrafia?"
}

export interface CodexEntry {
  id: string;
  campaignId: string;
  personName: string;
  lifespan: string; // e.g., "1781–1838"
  roleTitle: string;
  inGameContext: string;
  realHistorySummary: string;
  funFact: string;
  isUnlocked: boolean;
}

export interface CampaignNpc {
  id: string;
  campaignId: string;
  name: string;
  titleRole: string;
  appearance: string;
  hiddenGoal: string;
  avatarUrl?: string;
  mapTokenUrl?: string;
  voiceProfile?: VoiceProfile;
  status: 'active' | 'archived';
  createdAt?: string;
}

export interface OffGameReaction {
  emoji: string;
  count: number;
  users: string[];
}

export interface OffGameMessage {
  id: string;
  campaignId: string;
  authorName: string;
  text: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  createdAt: string;
  reactions?: Record<string, string[]>; // emoji -> array of authorNames
}

// Active User Context (for role switching during demo/local mode)
export interface ActiveUserSession {
  role: RoleType;
  playerId: string;
  playerName: string;
  characterId?: string;
  characterName?: string;
}
