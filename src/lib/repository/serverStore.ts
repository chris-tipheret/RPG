import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import {
  Campaign,
  Chapter,
  Character,
  SceneEntry,
  Clue,
  StickyNote,
  BoardConnection,
  CodexEntry,
  OffGameMessage,
  HistoricalEraPresetId,
} from '@/types/game';
import { ChronicleSnapshot } from './types';
import { createInitialSeedData } from './seedData';

export interface ChronicleDbData {
  campaigns: Record<string, Campaign>;
  chapters: Record<string, Chapter>;
  characters: Record<string, Character>;
  sceneEntries: Record<string, SceneEntry[]>; // keyed by chapterId
  clues: Record<string, Clue[]>; // keyed by campaignId
  stickyNotes: Record<string, StickyNote[]>; // keyed by campaignId
  boardConnections: Record<string, BoardConnection[]>; // keyed by campaignId
  codexEntries: Record<string, CodexEntry[]>; // keyed by campaignId
  offGameMessages: Record<string, OffGameMessage[]>; // keyed by campaignId
}

export class StoreNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoreNotFoundError';
  }
}

export class StoreValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoreValidationError';
  }
}

export interface CreateCampaignInput {
  title: string;
  historicalPeriod?: string;
  eraPresetId?: HistoricalEraPresetId;
  coverImageUrl?: string;
  inviteCode?: string;
  currentChapterId?: string;
  chapterTitle?: string;
  openingNarrative?: string;
  atmosphere?: Chapter['atmosphere'];
  worldClockDurationHours?: 24 | 48;
  initialSceneText?: string;
}

const PRIMARY_DB_PATH = path.join(process.cwd(), '.data', 'chronicle-db.json');
const FALLBACK_DB_PATH =
  process.platform === 'win32'
    ? path.join(os.tmpdir(), 'chronicle-db.json')
    : '/tmp/chronicle-db.json';

interface GlobalChronicleStoreState {
  data: ChronicleDbData | null;
  dbPath: string | null;
  writeQueue: Promise<void>;
  initPromise: Promise<ChronicleDbData> | null;
}

const globalForChronicleStore = globalThis as typeof globalThis & {
  __chronicleServerStore?: GlobalChronicleStoreState;
};

function getGlobalState(): GlobalChronicleStoreState {
  if (!globalForChronicleStore.__chronicleServerStore) {
    globalForChronicleStore.__chronicleServerStore = {
      data: null,
      dbPath: null,
      writeQueue: Promise.resolve(),
      initPromise: null,
    };
  }
  return globalForChronicleStore.__chronicleServerStore;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function generateInviteCode(existingCampaigns: Record<string, Campaign>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const existingCodes = new Set(Object.values(existingCampaigns).map((c) => c.inviteCode));

  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function buildInitialStoreFromSeed(): ChronicleDbData {
  const seed = createInitialSeedData();
  const data: ChronicleDbData = {
    campaigns: { [seed.campaign.id]: seed.campaign },
    chapters: {},
    characters: {},
    sceneEntries: { [seed.chapters[0].id]: [...seed.sceneEntries] },
    clues: { [seed.campaign.id]: [...seed.clues] },
    stickyNotes: { [seed.campaign.id]: [...seed.stickyNotes] },
    boardConnections: { [seed.campaign.id]: [...seed.boardConnections] },
    codexEntries: { [seed.campaign.id]: [...seed.codexEntries] },
    offGameMessages: { [seed.campaign.id]: [...seed.offGameMessages] },
  };

  for (const ch of seed.chapters) {
    data.chapters[ch.id] = ch;
  }
  for (const char of seed.characters) {
    data.characters[char.id] = char;
  }
  return data;
}

function isValidDbShape(value: unknown): value is ChronicleDbData {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Partial<ChronicleDbData>;
  return (
    !!obj.campaigns &&
    typeof obj.campaigns === 'object' &&
    !!obj.chapters &&
    typeof obj.chapters === 'object' &&
    !!obj.characters &&
    typeof obj.characters === 'object' &&
    !!obj.sceneEntries &&
    typeof obj.sceneEntries === 'object'
  );
}

function normalizeDbData(raw: ChronicleDbData): ChronicleDbData {
  return {
    campaigns: raw.campaigns || {},
    chapters: raw.chapters || {},
    characters: raw.characters || {},
    sceneEntries: raw.sceneEntries || {},
    clues: raw.clues || {},
    stickyNotes: raw.stickyNotes || {},
    boardConnections: raw.boardConnections || {},
    codexEntries: raw.codexEntries || {},
    offGameMessages: raw.offGameMessages || {},
  };
}

async function tryReadDbFile(filePath: string): Promise<ChronicleDbData | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    if (!raw.trim()) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidDbShape(parsed)) return null;
    const hasLegacyChar = Object.values((parsed as ChronicleDbData).characters || {}).some(
      (c: unknown) => !c || typeof c !== 'object' || !('abilities' in c)
    );
    if (hasLegacyChar) return null;
    return normalizeDbData(parsed);
  } catch {
    return null;
  }
}

async function writeFileAtomic(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, content, 'utf8');
  try {
    await fs.rename(tmpPath, targetPath);
  } catch {
    try {
      await fs.writeFile(targetPath, content, 'utf8');
    } finally {
      await fs.unlink(tmpPath).catch(() => undefined);
    }
  }
}

async function persistData(data: ChronicleDbData): Promise<void> {
  const state = getGlobalState();
  const serialized = JSON.stringify(data);
  const preferredPath = state.dbPath || PRIMARY_DB_PATH;

  try {
    await writeFileAtomic(preferredPath, serialized);
    state.dbPath = preferredPath;
    return;
  } catch (primaryErr) {
    if (preferredPath !== FALLBACK_DB_PATH) {
      try {
        await writeFileAtomic(FALLBACK_DB_PATH, serialized);
        state.dbPath = FALLBACK_DB_PATH;
        console.warn(
          `[serverStore] Diretório primário indisponível (${preferredPath}); persistindo em ${FALLBACK_DB_PATH}.`,
          primaryErr
        );
        return;
      } catch (fallbackErr) {
        console.warn(
          `[serverStore] Falha ao persistir em ${FALLBACK_DB_PATH}; mantendo dados em memória globalThis.`,
          fallbackErr
        );
        return;
      }
    }
    console.warn(
      `[serverStore] Falha ao persistir em ${preferredPath}; mantendo dados em memória globalThis.`,
      primaryErr
    );
  }
}

async function ensureLoaded(): Promise<ChronicleDbData> {
  const state = getGlobalState();
  if (state.data) {
    return state.data;
  }
  if (state.initPromise) {
    return state.initPromise;
  }

  state.initPromise = (async () => {
    const fromPrimary = await tryReadDbFile(PRIMARY_DB_PATH);
    if (fromPrimary && Object.keys(fromPrimary.campaigns).length > 0) {
      state.data = fromPrimary;
      state.dbPath = PRIMARY_DB_PATH;
      return fromPrimary;
    }

    const fromFallback = await tryReadDbFile(FALLBACK_DB_PATH);
    if (fromFallback && Object.keys(fromFallback.campaigns).length > 0) {
      state.data = fromFallback;
      state.dbPath = FALLBACK_DB_PATH;
      return fromFallback;
    }

    const seeded = buildInitialStoreFromSeed();
    state.data = seeded;
    state.dbPath = PRIMARY_DB_PATH;
    await persistData(seeded);
    return seeded;
  })();

  try {
    return await state.initPromise;
  } finally {
    state.initPromise = null;
  }
}

function enqueueOp<T>(fn: () => Promise<T>): Promise<T> {
  const state = getGlobalState();
  const run = state.writeQueue.then(fn, fn);
  state.writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readStore(): Promise<ChronicleDbData> {
  await ensureLoaded();
  return enqueueOp(async () => ensureLoaded());
}

async function mutateStore<T>(mutator: (data: ChronicleDbData) => T): Promise<T> {
  return enqueueOp(async () => {
    const data = await ensureLoaded();
    const result = mutator(data);
    await persistData(data);
    return result;
  });
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function assertCampaignExists(data: ChronicleDbData, campaignId: string): Campaign {
  const camp = data.campaigns[campaignId];
  if (!camp) {
    throw new StoreNotFoundError(`Campanha não encontrada: ${campaignId}`);
  }
  return camp;
}

export async function getServerStoreDbPath(): Promise<string> {
  await readStore();
  return getGlobalState().dbPath || PRIMARY_DB_PATH;
}

export async function listCampaigns(): Promise<Campaign[]> {
  const data = await readStore();
  return clone(
    Object.values(data.campaigns).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  );
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const data = await readStore();
  const camp = data.campaigns[id];
  return camp ? clone(camp) : null;
}

export async function getCampaignByInviteCode(code: string): Promise<Campaign | null> {
  const data = await readStore();
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return null;
  for (const camp of Object.values(data.campaigns)) {
    if (camp.inviteCode.toUpperCase() === cleanCode) {
      return clone(camp);
    }
  }
  return null;
}

export async function getChapter(id: string): Promise<Chapter | null> {
  const data = await readStore();
  const ch = data.chapters[id];
  return ch ? clone(ch) : null;
}

export async function getCharacter(id: string): Promise<Character | null> {
  const data = await readStore();
  const char = data.characters[id];
  return char ? clone(char) : null;
}

export async function getSceneEntries(chapterId: string): Promise<SceneEntry[]> {
  const data = await readStore();
  return clone(data.sceneEntries[chapterId] || []);
}

export async function getSnapshot(campaignId: string): Promise<ChronicleSnapshot | null> {
  const data = await readStore();
  const campaign = data.campaigns[campaignId];
  if (!campaign) return null;

  const chapter =
    (campaign.currentChapterId ? data.chapters[campaign.currentChapterId] : undefined) ||
    Object.values(data.chapters).find((c) => c.campaignId === campaignId) ||
    null;

  return {
    campaign: clone(campaign),
    chapter: chapter ? clone(chapter) : null,
    subScenes: [],
    characters: clone(
      Object.values(data.characters).filter((c) => c.campaignId === campaignId)
    ),
    sceneEntries: chapter ? clone(data.sceneEntries[chapter.id] || []) : [],
    clues: clone(data.clues[campaignId] || []),
    stickyNotes: clone(data.stickyNotes[campaignId] || []),
    boardConnections: clone(data.boardConnections[campaignId] || []),
    codexEntries: clone(data.codexEntries[campaignId] || []),
    offGameMessages: clone(data.offGameMessages[campaignId] || []),
    serverTime: new Date().toISOString(),
  };
}

export async function createCampaignWithInitialChapter(
  input: CreateCampaignInput
): Promise<{ campaign: Campaign; chapter: Chapter }> {
  const title = input.title?.trim();
  if (!title) {
    throw new StoreValidationError('O título da campanha é obrigatório.');
  }

  return mutateStore((data) => {
    const campaignId = makeId('camp');
    const chapterId = makeId('chap');
    const nowIso = new Date().toISOString();
    const durationHours: 24 | 48 = input.worldClockDurationHours === 24 ? 24 : 48;

    const requestedCode = input.inviteCode?.trim().toUpperCase();
    const inviteCode =
      requestedCode && requestedCode.length > 0
        ? requestedCode
        : generateInviteCode(data.campaigns);

    const chapter: Chapter = {
      id: chapterId,
      campaignId,
      number: 1,
      title: input.chapterTitle?.trim() || 'Capítulo 1: O Primeiro Encontro',
      openingNarrative:
        input.openingNarrative?.trim() ||
        'A trama tem início com a chegada dos primeiros mensageiros...',
      atmosphere: input.atmosphere || 'porto_noite',
      worldClockDurationHours: durationHours,
      worldClockEndsAt: new Date(Date.now() + durationHours * 60 * 60 * 1000).toISOString(),
      isClockPaused: false,
      status: 'active',
    };

    const campaign: Campaign = {
      id: campaignId,
      title,
      historicalPeriod: input.historicalPeriod?.trim() || 'Período Histórico Personalizado',
      eraPresetId: input.eraPresetId || undefined,
      coverImageUrl: input.coverImageUrl?.trim() || undefined,
      inviteCode,
      currentChapterId: chapterId,
      createdAt: nowIso,
    };

    const initialEntry: SceneEntry = {
      id: makeId('entry'),
      chapterId,
      authorRole: 'gm',
      authorId: 'gm-user-id',
      authorName: 'Mestre (Narrador)',
      type: 'narrative',
      textContent:
        input.initialSceneText?.trim() ||
        'Sejam bem-vindos a esta crônica histórica. O relógio do mundo já está correndo.',
      createdAt: nowIso,
    };

    data.campaigns[campaignId] = campaign;
    data.chapters[chapterId] = chapter;
    data.sceneEntries[chapterId] = [initialEntry];
    data.clues[campaignId] = [];
    data.stickyNotes[campaignId] = [];
    data.boardConnections[campaignId] = [];
    data.codexEntries[campaignId] = [];
    data.offGameMessages[campaignId] = [];

    return {
      campaign: clone(campaign),
      chapter: clone(chapter),
    };
  });
}

export async function updateCampaign(
  id: string,
  updates: Partial<Campaign>
): Promise<Campaign> {
  return mutateStore((data) => {
    const existing = assertCampaignExists(data, id);
    const sanitizedUpdates: Partial<Campaign> = { ...updates };
    delete sanitizedUpdates.id;
    delete sanitizedUpdates.createdAt;
    if (typeof sanitizedUpdates.inviteCode === 'string') {
      sanitizedUpdates.inviteCode = sanitizedUpdates.inviteCode.trim().toUpperCase();
    }
    if ('coverImageUrl' in sanitizedUpdates) {
      sanitizedUpdates.coverImageUrl = sanitizedUpdates.coverImageUrl?.trim() || undefined;
    }
    if ('eraPresetId' in sanitizedUpdates) {
      sanitizedUpdates.eraPresetId = sanitizedUpdates.eraPresetId || undefined;
    }

    const updated: Campaign = { ...existing, ...sanitizedUpdates };
    data.campaigns[id] = updated;
    return clone(updated);
  });
}

export async function createChapter(chapter: Omit<Chapter, 'id'>): Promise<Chapter> {
  return mutateStore((data) => {
    const campaign = assertCampaignExists(data, chapter.campaignId);
    const id = makeId('chap');
    const newChapter: Chapter = { ...chapter, id };
    data.chapters[id] = newChapter;
    if (!data.sceneEntries[id]) {
      data.sceneEntries[id] = [];
    }
    if (!campaign.currentChapterId) {
      data.campaigns[campaign.id] = { ...campaign, currentChapterId: id };
    }
    return clone(newChapter);
  });
}

export async function updateChapter(
  id: string,
  updates: Partial<Chapter>,
  expectedCampaignId?: string
): Promise<Chapter> {
  return mutateStore((data) => {
    const existing = data.chapters[id];
    if (!existing) {
      throw new StoreNotFoundError(`Capítulo não encontrado: ${id}`);
    }
    if (expectedCampaignId && existing.campaignId !== expectedCampaignId) {
      throw new StoreNotFoundError(`Capítulo ${id} não pertence à campanha ${expectedCampaignId}`);
    }
    const sanitized: Partial<Chapter> = { ...updates };
    delete sanitized.id;
    delete sanitized.campaignId;
    const updated: Chapter = { ...existing, ...sanitized };
    data.chapters[id] = updated;

    // Ao encerrar um capítulo, restaura Fôlego e reseta usos de Qualidades/Defeitos 1x/Capítulo
    if (existing.status !== 'closed' && updated.status === 'closed') {
      for (const char of Object.values(data.characters)) {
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

    return clone(updated);
  });
}

export async function createCharacter(character: Omit<Character, 'id'>): Promise<Character> {
  return mutateStore((data) => {
    assertCampaignExists(data, character.campaignId);
    const id = makeId('char');
    const newChar: Character = { ...character, id };
    data.characters[id] = newChar;
    return clone(newChar);
  });
}

export async function updateCharacter(
  id: string,
  updates: Partial<Character>,
  expectedCampaignId?: string
): Promise<Character> {
  return mutateStore((data) => {
    const existing = data.characters[id];
    if (!existing) {
      throw new StoreNotFoundError(`Personagem não encontrado: ${id}`);
    }
    if (expectedCampaignId && existing.campaignId !== expectedCampaignId) {
      throw new StoreNotFoundError(`Personagem ${id} não pertence à campanha ${expectedCampaignId}`);
    }
    const sanitized: Partial<Character> = { ...updates };
    delete sanitized.id;
    delete sanitized.campaignId;
    const updated: Character = { ...existing, ...sanitized };
    data.characters[id] = updated;
    return clone(updated);
  });
}

export async function createSceneEntry(
  entry: Omit<SceneEntry, 'id' | 'createdAt'>,
  expectedCampaignId?: string
): Promise<SceneEntry> {
  return mutateStore((data) => {
    const chapter = data.chapters[entry.chapterId];
    if (!chapter) {
      throw new StoreNotFoundError(`Capítulo não encontrado para cena: ${entry.chapterId}`);
    }
    if (expectedCampaignId && chapter.campaignId !== expectedCampaignId) {
      throw new StoreNotFoundError(
        `Capítulo ${entry.chapterId} não pertence à campanha ${expectedCampaignId}`
      );
    }
    const newEntry: SceneEntry = {
      ...entry,
      linkedRefs: entry.linkedRefs?.length ? [...entry.linkedRefs] : undefined,
      id: makeId('entry'),
      createdAt: new Date().toISOString(),
    };
    if (!data.sceneEntries[entry.chapterId]) {
      data.sceneEntries[entry.chapterId] = [];
    }
    data.sceneEntries[entry.chapterId].push(newEntry);
    return clone(newEntry);
  });
}

export async function createClue(clue: Omit<Clue, 'id' | 'createdAt'>): Promise<Clue> {
  return mutateStore((data) => {
    assertCampaignExists(data, clue.campaignId);
    const newClue: Clue = {
      ...clue,
      id: makeId('clue'),
      createdAt: new Date().toISOString(),
    };
    if (!data.clues[clue.campaignId]) {
      data.clues[clue.campaignId] = [];
    }
    data.clues[clue.campaignId].push(newClue);
    return clone(newClue);
  });
}

export async function updateClue(
  id: string,
  updates: Partial<Clue>,
  expectedCampaignId?: string
): Promise<Clue> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId ? [expectedCampaignId] : Object.keys(data.clues);
    for (const campId of campaignKeys) {
      const list = data.clues[campId] || [];
      const idx = list.findIndex((c) => c.id === id);
      if (idx !== -1) {
        const sanitized: Partial<Clue> = { ...updates };
        delete sanitized.id;
        delete sanitized.campaignId;
        const updated: Clue = { ...list[idx], ...sanitized };
        list[idx] = updated;
        return clone(updated);
      }
    }
    throw new StoreNotFoundError(`Pista não encontrada: ${id}`);
  });
}

export async function deleteClue(id: string, expectedCampaignId?: string): Promise<void> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId ? [expectedCampaignId] : Object.keys(data.clues);
    let found = false;
    for (const campId of campaignKeys) {
      const list = data.clues[campId] || [];
      const filtered = list.filter((c) => c.id !== id);
      if (filtered.length !== list.length) {
        found = true;
        data.clues[campId] = filtered;
      }
      if (data.boardConnections[campId]) {
        data.boardConnections[campId] = data.boardConnections[campId].filter(
          (conn) =>
            !((!conn.fromType || conn.fromType === 'clue') && conn.fromId === id) &&
            !((!conn.toType || conn.toType === 'clue') && conn.toId === id)
        );
      }
    }
    if (!found) {
      throw new StoreNotFoundError(`Pista não encontrada: ${id}`);
    }
  });
}

export async function createStickyNote(note: Omit<StickyNote, 'id'>): Promise<StickyNote> {
  return mutateStore((data) => {
    assertCampaignExists(data, note.campaignId);
    const newNote: StickyNote = {
      ...note,
      id: makeId('sticky'),
    };
    if (!data.stickyNotes[note.campaignId]) {
      data.stickyNotes[note.campaignId] = [];
    }
    data.stickyNotes[note.campaignId].push(newNote);
    return clone(newNote);
  });
}

export async function updateStickyNote(
  id: string,
  updates: Partial<StickyNote>,
  expectedCampaignId?: string
): Promise<StickyNote> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId
      ? [expectedCampaignId]
      : Object.keys(data.stickyNotes);
    for (const campId of campaignKeys) {
      const list = data.stickyNotes[campId] || [];
      const idx = list.findIndex((n) => n.id === id);
      if (idx !== -1) {
        const sanitized: Partial<StickyNote> = { ...updates };
        delete sanitized.id;
        delete sanitized.campaignId;
        const updated: StickyNote = { ...list[idx], ...sanitized };
        list[idx] = updated;
        return clone(updated);
      }
    }
    throw new StoreNotFoundError(`Post-it não encontrado: ${id}`);
  });
}

export async function deleteStickyNote(id: string, expectedCampaignId?: string): Promise<void> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId
      ? [expectedCampaignId]
      : Object.keys(data.stickyNotes);
    let found = false;
    for (const campId of campaignKeys) {
      const list = data.stickyNotes[campId] || [];
      const filtered = list.filter((n) => n.id !== id);
      if (filtered.length !== list.length) {
        found = true;
        data.stickyNotes[campId] = filtered;
      }
    }
    if (!found) {
      throw new StoreNotFoundError(`Post-it não encontrado: ${id}`);
    }
  });
}

export async function createBoardConnection(
  conn: Omit<BoardConnection, 'id'>
): Promise<BoardConnection> {
  return mutateStore((data) => {
    assertCampaignExists(data, conn.campaignId);
    const newConn: BoardConnection = {
      ...conn,
      fromType: conn.fromType || 'clue',
      toType: conn.toType || 'clue',
      threadColor: conn.threadColor || 'crimson',
      isSecret: Boolean(conn.isSecret),
      id: makeId('conn'),
    };
    if (!data.boardConnections[conn.campaignId]) {
      data.boardConnections[conn.campaignId] = [];
    }
    data.boardConnections[conn.campaignId].push(newConn);
    return clone(newConn);
  });
}

export async function deleteBoardConnection(
  id: string,
  expectedCampaignId?: string
): Promise<void> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId
      ? [expectedCampaignId]
      : Object.keys(data.boardConnections);
    let found = false;
    for (const campId of campaignKeys) {
      const list = data.boardConnections[campId] || [];
      const filtered = list.filter((c) => c.id !== id);
      if (filtered.length !== list.length) {
        found = true;
        data.boardConnections[campId] = filtered;
      }
    }
    if (!found) {
      throw new StoreNotFoundError(`Conexão do mural não encontrada: ${id}`);
    }
  });
}

export async function toggleCodexUnlock(
  id: string,
  isUnlocked: boolean,
  expectedCampaignId?: string
): Promise<CodexEntry> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId
      ? [expectedCampaignId]
      : Object.keys(data.codexEntries);
    for (const campId of campaignKeys) {
      const list = data.codexEntries[campId] || [];
      const idx = list.findIndex((e) => e.id === id);
      if (idx !== -1) {
        const updated: CodexEntry = { ...list[idx], isUnlocked };
        list[idx] = updated;
        return clone(updated);
      }
    }
    throw new StoreNotFoundError(`Entrada do Códice não encontrada: ${id}`);
  });
}

export async function createOffGameMessage(
  msg: Omit<OffGameMessage, 'id' | 'createdAt'>
): Promise<OffGameMessage> {
  return mutateStore((data) => {
    assertCampaignExists(data, msg.campaignId);
    const newMsg: OffGameMessage = {
      ...msg,
      id: makeId('off'),
      createdAt: new Date().toISOString(),
      reactions: msg.reactions || {},
    };
    if (!data.offGameMessages[msg.campaignId]) {
      data.offGameMessages[msg.campaignId] = [];
    }
    data.offGameMessages[msg.campaignId].push(newMsg);
    return clone(newMsg);
  });
}

export async function toggleOffGameReaction(
  messageId: string,
  emoji: string,
  authorName: string,
  expectedCampaignId?: string
): Promise<OffGameMessage> {
  return mutateStore((data) => {
    const campaignKeys = expectedCampaignId
      ? [expectedCampaignId]
      : Object.keys(data.offGameMessages);
    for (const campId of campaignKeys) {
      const list = data.offGameMessages[campId] || [];
      const msg = list.find((m) => m.id === messageId);
      if (msg) {
        if (!msg.reactions) msg.reactions = {};
        const currentUsers = msg.reactions[emoji] || [];
        if (currentUsers.includes(authorName)) {
          const remaining = currentUsers.filter((u) => u !== authorName);
          if (remaining.length === 0) {
            delete msg.reactions[emoji];
          } else {
            msg.reactions[emoji] = remaining;
          }
        } else {
          msg.reactions[emoji] = [...currentUsers, authorName];
        }
        return clone(msg);
      }
    }
    throw new StoreNotFoundError(`Mensagem off-game não encontrada: ${messageId}`);
  });
}

export async function resetDemoData(options?: { resetAll?: boolean }): Promise<void> {
  return mutateStore((data) => {
    const freshSeed = buildInitialStoreFromSeed();
    const demoCampaignId = Object.keys(freshSeed.campaigns)[0];

    if (options?.resetAll) {
      data.campaigns = freshSeed.campaigns;
      data.chapters = freshSeed.chapters;
      data.characters = freshSeed.characters;
      data.sceneEntries = freshSeed.sceneEntries;
      data.clues = freshSeed.clues;
      data.stickyNotes = freshSeed.stickyNotes;
      data.boardConnections = freshSeed.boardConnections;
      data.codexEntries = freshSeed.codexEntries;
      data.offGameMessages = freshSeed.offGameMessages;
      return;
    }

    // Remove previous demo chapters & their scene entries
    for (const [chapId, chap] of Object.entries(data.chapters)) {
      if (chap.campaignId === demoCampaignId) {
        delete data.chapters[chapId];
        delete data.sceneEntries[chapId];
      }
    }

    // Remove previous demo characters
    for (const [charId, char] of Object.entries(data.characters)) {
      if (char.campaignId === demoCampaignId) {
        delete data.characters[charId];
      }
    }

    // Reinstall fresh demo seed
    data.campaigns[demoCampaignId] = freshSeed.campaigns[demoCampaignId];
    Object.assign(data.chapters, freshSeed.chapters);
    Object.assign(data.characters, freshSeed.characters);
    Object.assign(data.sceneEntries, freshSeed.sceneEntries);
    data.clues[demoCampaignId] = freshSeed.clues[demoCampaignId];
    data.stickyNotes[demoCampaignId] = freshSeed.stickyNotes[demoCampaignId];
    data.boardConnections[demoCampaignId] = freshSeed.boardConnections[demoCampaignId];
    data.codexEntries[demoCampaignId] = freshSeed.codexEntries[demoCampaignId];
    data.offGameMessages[demoCampaignId] = freshSeed.offGameMessages[demoCampaignId];
  });
}
