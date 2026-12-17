'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Campaign,
  CampaignMap,
  Chapter,
  SubScene,
  Character,
  SceneEntry,
  Clue,
  StickyNote,
  BoardConnection,
  CodexEntry,
  OffGameMessage,
  ActiveUserSession,
  DiceRoll3d6,
  RollRequestData,
  CampaignNpc,
  WebNodeType,
  WebThreadColor,
  SceneMentionRef,
} from '@/types/game';
import { getChronicleRepository, isSupabaseConfigured, SupabaseRepository } from '@/lib/repository';
import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import { DEMO_CHARACTERS } from '@/lib/repository/seedData';
import { TopBar } from '@/components/layout/TopBar';
import { CampaignBanner } from '@/components/layout/CampaignBanner';
import { BottomNav, MainTabType } from '@/components/layout/BottomNav';
import { AtmosphereMiniPlayer } from '@/components/layout/AtmosphereMiniPlayer';
import { WorldClockBanner } from '@/components/layout/WorldClockBanner';
import { RoleOnboardingModal } from '@/components/layout/RoleOnboardingModal';
import { SceneFeed } from '@/components/scene/SceneFeed';
import { SoundboardBar } from '@/components/scene/SoundboardBar';
import { ListenSceneBar } from '@/components/scene/ListenSceneBar';
import { TurnComposer } from '@/components/scene/TurnComposer';
import { QuickRollPanel } from '@/components/scene/QuickRollPanel';
import { DiceRoller3d6Modal, DiceRollPrefill } from '@/components/scene/DiceRoller3d6Modal';
import { ChapterDiaryModal } from '@/components/scene/ChapterDiaryModal';
import { RecapModal } from '@/components/scene/RecapModal';
import { ClueBoardCanvas } from '@/components/board/ClueBoardCanvas';
import FichaBandeiraVazia, { type DadosFichaBandeira } from '@/components/FichaBandeiraVazia';
import { CharacterAvatarPanel } from '@/components/character/CharacterAvatarPanel';
import { CampaignMapBoard } from '@/components/map/CampaignMapBoard';
import { CharacterWizard } from '@/components/character/CharacterWizard';
import { LiveSheetPanel } from '@/components/character/LiveSheetPanel';
import { CodexGrid } from '@/components/codex/CodexGrid';
import { TavernChat } from '@/components/offgame/TavernChat';
import { GMPanelDrawer } from '@/components/gm/GMPanelDrawer';
import { CampaignSettingsModal } from '@/components/gm/CampaignSettingsModal';
import { CreateClueModal } from '@/components/gm/CreateClueModal';
import { RollRequestModal } from '@/components/gm/RollRequestModal';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { getSignatureSkill } from '@/lib/rules/catalogs';
import { getTierDescription, redactBlindEntriesForViewer } from '@/lib/dice/roll3d6';
import { buildWhatsAppAlertText } from '@/lib/utils/whatsappAlert';
import { Plus, Users, Compass, BookOpen, MapPin, Lock, Share2, Check, BookMarked, AlertCircle, Feather, Dices, Backpack, X, History } from 'lucide-react';

export default function ChronicleRoomPage() {
  const params = useParams();
  const router = useRouter();
  const campaignId = (params?.id as string) || '';

  const repo = getChronicleRepository();

  // Estados principais de dados da crônica
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [subScenes, setSubScenes] = useState<SubScene[]>([]);
  const [selectedSubSceneId, setSelectedSubSceneId] = useState<string>('all');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [sceneEntries, setSceneEntries] = useState<SceneEntry[]>([]);
  const [clues, setClues] = useState<Clue[]>([]);
  const [stickyNotes, setStickyNotes] = useState<StickyNote[]>([]);
  const [boardConnections, setBoardConnections] = useState<BoardConnection[]>([]);
  const [codexEntries, setCodexEntries] = useState<CodexEntry[]>([]);
  const [offGameMessages, setOffGameMessages] = useState<OffGameMessage[]>([]);
  const [npcs, setNpcs] = useState<CampaignNpc[]>([]);
  const [gmNotes, setGmNotes] = useState<string>('');

  // Navegação e Controle de Telas
  const [currentTab, setCurrentTab] = useState<MainTabType>('cena');
  const [highlightedWebNodeId, setHighlightedWebNodeId] = useState<string | null>(null);
  const [sceneComposerMode, setSceneComposerMode] = useState<'action' | 'quick_roll'>('action');
  const [showGMPanel, setShowGMPanel] = useState(false);
  const [showCampaignSettings, setShowCampaignSettings] = useState(false);
  const [showDiceModal, setShowDiceModal] = useState(false);
  const [dicePrefill, setDicePrefill] = useState<DiceRollPrefill | null>(null);
  const [showRollRequestModal, setShowRollRequestModal] = useState(false);
  const [showDiaryModal, setShowDiaryModal] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [showLiveSheetDrawer, setShowLiveSheetDrawer] = useState(false);
  const [whatsappCopied, setWhatsappCopied] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const showToast = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showCharacterWizard, setShowCharacterWizard] = useState(false);
  const [showCreateClueModal, setShowCreateClueModal] = useState(false);
  const [showRoleOnboarding, setShowRoleOnboarding] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'live' | 'syncing' | 'offline'>('live');
  const isAnyModalOpenRef = useRef(false);
  const pendingRealtimeSyncRef = useRef(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const appendSceneEntryUnique = (list: SceneEntry[], entry: SceneEntry) =>
    list.some((item) => item.id === entry.id) ? list : [...list, entry];

  // Sessão Ativa de Usuário
  const [activeSession, setActiveSession] = useState<ActiveUserSession>({
    role: 'gm',
    playerId: 'gm-user-id',
    playerName: 'Mestre (Narrador)',
  });

  // Atualizar sessão e persistir no navegador local para manter identidade após F5
  const handleSessionChange = (newSession: ActiveUserSession) => {
    setActiveSession(newSession);
    if (typeof window !== 'undefined' && campaignId) {
      localStorage.setItem(`dossie_identity_${campaignId}`, JSON.stringify(newSession));
    }
  };

  // Carregar identidade salva do jogador (Modo Demo) ou sessão autenticada (Supabase)
  useEffect(() => {
    if (!campaignId) return;

    if (!isSupabaseConfigured()) {
      if (typeof window !== 'undefined') {
        const savedKey = `dossie_identity_${campaignId}`;
        const saved = localStorage.getItem(savedKey);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed && parsed.role) {
              setActiveSession(parsed);
              return;
            }
          } catch {}
        }
        // Primeiro acesso deste dispositivo nesta crônica (Demo): abre o Dossiê de Acolhimento
        setShowRoleOnboarding(true);
      }
      return;
    }

    // Modo Multiplayer Real (Supabase Auth)
    const syncAuthSession = async () => {
      try {
        const supabase = getBrowserSupabaseClient();
        const { data: userData } = await supabase.auth.getUser();
        const user = userData.user;

        if (!user) {
          router.replace(`/login?next=${encodeURIComponent(`/cronica/${campaignId}`)}`);
          return;
        }
        setUserEmail(user.email || null);

        const supaRepo = repo as SupabaseRepository;
        const [membership, chars, camp] = await Promise.all([
          supaRepo.getUserMembership(campaignId),
          repo.getCharacters(campaignId),
          repo.getCampaign(campaignId),
        ]);

        if (!membership && camp) {
          router.replace(`/entrar/${camp.inviteCode}`);
          return;
        }

        const myChar = chars.find((c) => c.playerId === user.id);
        const role = membership?.role || 'player';
        const fallbackName =
          membership?.playerName || user.email?.split('@')[0] || 'Viajante';

        setActiveSession({
          role,
          playerId: user.id,
          playerName: myChar?.playerName || fallbackName,
          characterId: myChar?.id,
          characterName: myChar?.name,
        });

        if (role === 'player' && !myChar) {
          setShowCharacterWizard(true);
        }
      } catch (err) {
        console.error('Erro ao verificar sessão Supabase:', err);
      }
    };

    syncAuthSession();
  }, [campaignId]);

  // Carregar todos os dados da campanha
  const loadAllData = async () => {
    setIsInitialLoading(true);
    setLoadError(null);
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Tempo limite excedido ao abrir a crônica (8s).')), 8000)
      );
      const camp = await Promise.race([repo.getCampaign(campaignId), timeoutPromise]);
      if (!camp) {
        setNotFound(true);
        return;
      }
      setNotFound(false);
      setCampaign(camp);

      const [
        chaptersRes,
        chapterRes,
        charsRes,
        cluesRes,
        notesRes,
        connsRes,
        codexRes,
        mapsRes,
        offRes,
      ] = await Promise.allSettled([
        repo.getChapters(campaignId),
        camp.currentChapterId ? repo.getChapter(camp.currentChapterId) : Promise.resolve(null),
        repo.getCharacters(campaignId),
        repo.getClues(campaignId),
        repo.getStickyNotes(campaignId),
        repo.getBoardConnections(campaignId),
        repo.getCodexEntries(campaignId),
        repo.getCampaignMaps ? repo.getCampaignMaps(campaignId) : Promise.resolve([]),
        repo.getOffGameMessages(campaignId),
      ]);

      const allChapters = chaptersRes.status === 'fulfilled' ? chaptersRes.value : [];
      setChapters(allChapters);

      const ch =
        (chapterRes.status === 'fulfilled' ? chapterRes.value : null) ??
        allChapters[0] ??
        null;
      if (ch) {
        setChapter(ch);
        const [entriesRes, subsRes] = await Promise.allSettled([
          repo.getSceneEntries(ch.id),
          repo.getSubScenes(ch.id),
        ]);
        setSceneEntries(entriesRes.status === 'fulfilled' ? entriesRes.value : []);
        setSubScenes(subsRes.status === 'fulfilled' ? subsRes.value : []);
      }

      setCharacters(charsRes.status === 'fulfilled' ? charsRes.value : []);
      setClues(cluesRes.status === 'fulfilled' ? cluesRes.value : []);
      setStickyNotes(notesRes.status === 'fulfilled' ? notesRes.value : []);
      setBoardConnections(connsRes.status === 'fulfilled' ? connsRes.value : []);
      setCodexEntries(codexRes.status === 'fulfilled' ? codexRes.value : []);
      setCampaignMaps(mapsRes.status === 'fulfilled' ? mapsRes.value : []);
      setOffGameMessages(offRes.status === 'fulfilled' ? offRes.value : []);
    } catch (e) {
      console.error('Erro ao carregar dados da crônica:', e);
      setLoadError(
        e instanceof Error ? e.message : 'Não foi possível carregar os dados da crônica.'
      );
    } finally {
      setIsInitialLoading(false);
    }
  };

  useEffect(() => {
    if (campaignId) {
      loadAllData();
    }
  }, [campaignId]);

  // Carregar dados do Escudo do Mestre apenas quando for GM
  useEffect(() => {
    if (campaignId && activeSession.role === 'gm') {
      Promise.all([
        repo.getNpcs(campaignId).catch(() => []),
        repo.getGmNotes(campaignId).catch(() => ''),
      ]).then(([loadedNpcs, loadedNotes]) => {
        setNpcs(loadedNpcs);
        setGmNotes(loadedNotes);
      });
    } else {
      setNpcs([]);
      setGmNotes('');
    }
  }, [campaignId, activeSession.role]);

  const refreshSnapshot = useCallback(async (force = false) => {
    if (!campaignId) return;
    if (!force && isAnyModalOpenRef.current) {
      pendingRealtimeSyncRef.current = true;
      return;
    }

    setSyncStatus('syncing');
    try {
      const snap = await repo.getSnapshot(campaignId);
      if (snap) {
        setCampaign(snap.campaign);
        if (snap.chapter) setChapter(snap.chapter);
        setSubScenes(snap.subScenes || []);
        setCharacters(snap.characters);
        setSceneEntries(snap.sceneEntries);
        setClues(snap.clues);
        setStickyNotes(snap.stickyNotes);
        setBoardConnections(snap.boardConnections);
        setCodexEntries(snap.codexEntries);
        setOffGameMessages(snap.offGameMessages);
        pendingRealtimeSyncRef.current = false;
      }
      setSyncStatus('live');
    } catch {
      setSyncStatus('offline');
    }
  }, [campaignId, repo]);

  useEffect(() => {
    const anyModalOpen =
      showGMPanel || showCharacterWizard || showCreateClueModal || showDiceModal;
    isAnyModalOpenRef.current = anyModalOpen;
    if (!anyModalOpen && pendingRealtimeSyncRef.current) {
      pendingRealtimeSyncRef.current = false;
      refreshSnapshot(true);
    }
  }, [showGMPanel, showCharacterWizard, showCreateClueModal, showDiceModal, refreshSnapshot]);

  // Sincronização em Tempo Real: Supabase Realtime com debounce + catch-up ao voltar à aba
  useEffect(() => {
    if (!campaignId) return;

    const scheduleRealtimeSync = () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(() => {
        refreshSnapshot(false);
      }, 320);
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshSnapshot(false);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisibilityOrFocus);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }

    if (isSupabaseConfigured()) {
      const supaRepo = repo as SupabaseRepository;
      const unsubscribe = supaRepo.subscribeToChronicle(
        campaignId,
        chapter?.id,
        scheduleRealtimeSync
      );
      return () => {
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        if (typeof window !== 'undefined') {
          window.removeEventListener('focus', handleVisibilityOrFocus);
          document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
        }
        unsubscribe();
      };
    }

    const syncInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      refreshSnapshot(false);
    }, 3500);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisibilityOrFocus);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      }
      clearInterval(syncInterval);
    };
  }, [campaignId, chapter?.id, refreshSnapshot, repo]);

  // Personagem ativo baseado na sessão atual
  const [campaignMaps, setCampaignMaps] = useState<CampaignMap[]>([]);
  const [gmSelectedCharacterId, setGmSelectedCharacterId] = useState<string>('');
  const [fichaSubTab, setFichaSubTab] = useState<'ficha' | 'avatar'>('ficha');
  const [isSavingFicha, setIsSavingFicha] = useState(false);
  const [fichaSaveStatus, setFichaSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [fichaSaveError, setFichaSaveError] = useState<string | null>(null);

  const activeCharacter = characters.find((c) => c.id === activeSession.characterId);
  const displayedFichaCharacter =
    activeSession.role === 'gm'
      ? characters.find((c) => c.id === gmSelectedCharacterId) ?? activeCharacter ?? characters[0]
      : activeCharacter ?? characters.find((c) => c.playerId === activeSession.playerId);

  const characterToFichaBandeira = (char: Character): Partial<DadosFichaBandeira> => {
    if (char.sheetData) {
      return char.sheetData;
    }
    const savedEntry = char.inventory?.find((item) => item.id === '__ficha_bandeira__');
    if (savedEntry?.note) {
      try {
        return JSON.parse(savedEntry.note) as Partial<DadosFichaBandeira>;
      } catch {
        // Fallback para campos padrão se o JSON estiver inválido
      }
    }
    return {
      nome: char.name ?? '',
      idade: char.age ?? null,
      caracteristicas: [char.eventBond ?? '', '', ''],
      historico: char.historicalConcept ?? '',
      resistenciaMarcada: char.breathCurrent ?? 0,
      danoCriticoMarcado: char.woundsCurrent ?? 0,
      defesa: '',
      energia: '',
      pontosAGastar: '',
      habilidades: [],
      dinheiroEBens: '',
      armas: [],
    };
  };

  const handleSaveFichaBandeira = async (targetChar: Character, ficha: DadosFichaBandeira) => {
    setIsSavingFicha(true);
    setFichaSaveStatus('idle');
    setFichaSaveError(null);
    try {
      const otherInventory = (targetChar.inventory ?? []).filter(
        (item) => item.id !== '__ficha_bandeira__'
      );
      const updated = await repo.updateCharacter(targetChar.id, {
        name: ficha.nome || targetChar.name,
        age: ficha.idade ?? targetChar.age,
        historicalConcept: ficha.historico,
        breathCurrent: ficha.resistenciaMarcada,
        woundsCurrent: ficha.danoCriticoMarcado,
        inventory: otherInventory,
        sheetData: ficha,
      });
      setCharacters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setFichaSaveStatus('saved');
    } catch (err) {
      setFichaSaveStatus('error');
      setFichaSaveError(err instanceof Error ? err.message : 'Erro ao salvar ficha');
    } finally {
      setIsSavingFicha(false);
    }
  };

  // Quantidade de pistas no bolso do personagem ativo que ainda não estão no mural
  const pocketUnreadCount = clues.filter(
    (c) => c.visibility === 'pocket' && c.ownerCharacterId === activeSession.characterId
  ).length;

  // Enviar Turno no Feed
  const handleSendTurn = async (payload: {
    textContent: string;
    type: 'narrative' | 'audio_turn' | 'whisper';
    audioDataUrl?: string;
    audioDurationSec?: number;
    transcript?: string;
    recipientIds?: string[];
    linkedRefs?: SceneMentionRef[];
  }) => {
    if (!chapter) return;

    const newEntry = await repo.createSceneEntry({
      chapterId: chapter.id,
      subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
      authorRole: activeSession.role,
      authorId: activeSession.playerId,
      authorName: activeSession.playerName,
      characterName: activeSession.characterName,
      type: payload.type,
      textContent: payload.textContent,
      audioDataUrl: payload.audioDataUrl,
      audioDurationSec: payload.audioDurationSec,
      transcript: payload.transcript,
      recipientIds: payload.recipientIds,
      linkedRefs: payload.linkedRefs,
    });

    setSceneEntries((prev) => appendSceneEntryUnique(prev, newEntry));
  };

  // Publicar Ação Descrita + Rolagem 3d6 Integrada em um único card no Feed Central
  const handleSendActionWithRoll = async (payload: {
    textContent: string;
    diceRoll: DiceRoll3d6;
    breathSpent: number;
    audioDataUrl?: string;
    audioDurationSec?: number;
    transcript?: string;
    linkedRefs?: SceneMentionRef[];
  }) => {
    if (!chapter) return;

    const newEntry = await repo.createSceneEntry({
      chapterId: chapter.id,
      subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
      authorRole: activeSession.role,
      authorId: activeSession.playerId,
      authorName: activeSession.playerName,
      characterName: activeSession.characterName,
      type: 'dice_roll',
      textContent: payload.textContent,
      audioDataUrl: payload.audioDataUrl,
      audioDurationSec: payload.audioDurationSec,
      transcript: payload.transcript,
      diceRoll: payload.diceRoll,
      linkedRefs: payload.linkedRefs,
    });

    setSceneEntries((prev) => appendSceneEntryUnique(prev, newEntry));

    if (activeCharacter && payload.breathSpent > 0) {
      const nextBreath = Math.max(0, (activeCharacter.breathCurrent ?? 3) - payload.breathSpent);
      const updatedChar = await repo.updateCharacter(activeCharacter.id, {
        breathCurrent: nextBreath,
      });
      setCharacters((prev) => prev.map((c) => (c.id === updatedChar.id ? updatedChar : c)));
    }

    const tierMeta = getTierDescription(payload.diceRoll.tier);
    showToast(`Ação publicada • ${tierMeta.label}: ${payload.diceRoll.total}`);
  };

  // Publicar Rolagem Solta (Quick Roll) compacta para o Feed Central
  const handlePublishQuickRoll = async (roll: DiceRoll3d6) => {
    if (!chapter) return;

    const newEntry = await repo.createSceneEntry({
      chapterId: chapter.id,
      subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
      authorRole: activeSession.role,
      authorId: activeSession.playerId,
      authorName: activeSession.playerName,
      characterName: activeSession.characterName,
      type: 'dice_roll',
      textContent: roll.quickLabel || roll.intent || 'Rolagem Solta 3d6',
      diceRoll: roll,
    });

    setSceneEntries((prev) => appendSceneEntryUnique(prev, newEntry));

    const tierMeta = getTierDescription(roll.tier);
    showToast(`Rolagem solta: ${roll.total} (${tierMeta.label})`);
  };

  // Confirmar Rolagem 3d6 e postar no feed (descontando Fôlego gasto e resolvendo pedido do Mestre se houver)
  const handleConfirmDiceRoll = async (roll: DiceRoll3d6, totalBreathSpent = 0) => {
    if (!chapter) return;

    try {
      const newEntry = await repo.createSceneEntry({
        chapterId: chapter.id,
        subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
        authorRole: activeSession.role,
        authorId: activeSession.playerId,
        authorName: activeSession.playerName,
        characterName: activeSession.characterName,
        type: 'dice_roll',
        textContent: `Rolagem de 3d6: "${roll.intent}"`,
        diceRoll: roll,
      });

      setSceneEntries((prev) => appendSceneEntryUnique(prev, newEntry));

      if (dicePrefill?.requestEntryId) {
        const targetReqEntry = sceneEntries.find(
          (e) => e.id === dicePrefill.requestEntryId
        );
        if (targetReqEntry?.rollRequest) {
          const updatedReqEntry = await repo.updateSceneEntry(targetReqEntry.id, {
            rollRequest: {
              ...targetReqEntry.rollRequest,
              status: 'resolved',
              resolvedEntryId: newEntry.id,
              resolvedTotal: roll.total,
              resolvedTier: roll.tier,
            },
          });
          setSceneEntries((prev) =>
            prev.map((e) => (e.id === updatedReqEntry.id ? updatedReqEntry : e))
          );
        }
        setDicePrefill(null);
      }

      if (activeCharacter && totalBreathSpent > 0) {
        const nextBreath = Math.max(0, (activeCharacter.breathCurrent ?? 3) - totalBreathSpent);
        const updatedChar = await repo.updateCharacter(activeCharacter.id, {
          breathCurrent: nextBreath,
        });
        setCharacters((prev) => prev.map((c) => (c.id === updatedChar.id ? updatedChar : c)));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao publicar rolagem 3d6.', 'error');
    }
  };

  // Publicar Pedido de Teste 3d6 pelo Mestre
  const handleSubmitRollRequest = async (reqData: RollRequestData) => {
    if (!chapter) return;
    const newEntry = await repo.createSceneEntry({
      chapterId: chapter.id,
      subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
      authorRole: 'gm',
      authorId: activeSession.playerId,
      authorName: activeSession.playerName,
      type: 'roll_request',
      textContent: `Pedido de Teste para ${reqData.targetCharacterName}: ${reqData.challengeDescription}`,
      rollRequest: reqData,
    });
    setSceneEntries((prev) => [...prev, newEntry]);
  };

  // Sub-cenas (Criar / Encerrar)
  const handleCreateSubScene = async (subScene: Omit<SubScene, 'id' | 'createdAt'>) => {
    try {
      const created = await repo.createSubScene(subScene);
      setSubScenes((prev) => [...prev, created]);
      showToast(`Sub-cena "${created.name}" criada.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar sub-cena.', 'error');
      throw err;
    }
  };

  const handleToggleSubSceneStatus = async (id: string, nextStatus: 'active' | 'closed') => {
    try {
      const updated = await repo.updateSubScene(id, { status: nextStatus });
      setSubScenes((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      showToast(
        nextStatus === 'closed'
          ? `Sub-cena "${updated.name}" encerrada.`
          : `Sub-cena "${updated.name}" reaberta.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar sub-cena.', 'error');
    }
  };

  // Copiar Alerta formatado para WhatsApp
  const handleCopyWhatsAppAlert = () => {
    if (!campaign || !chapter || typeof window === 'undefined') return;
    const text = buildWhatsAppAlertText({
      campaign,
      chapter,
      entries: sceneEntries,
      url: window.location.href,
    });
    navigator.clipboard.writeText(text);
    setWhatsappCopied(true);
    setTimeout(() => setWhatsappCopied(false), 3000);
    showToast('Alerta copiado — cole no grupo do WhatsApp');
  };

  // Edição e exclusão de turnos do feed
  const handleEditEntry = async (entryId: string, newText: string) => {
    try {
      const updated = await repo.updateSceneEntry(entryId, {
        textContent: newText,
        isEdited: true,
      });
      setSceneEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      showToast('Registro atualizado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao editar registro.', 'error');
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      await repo.deleteSceneEntry(entryId);
      setSceneEntries((prev) => prev.filter((e) => e.id !== entryId));
      showToast('Registro excluído da cena.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir registro.', 'error');
    }
  };

  const handleRevealBlindRoll = async (entryId: string) => {
    const entry = sceneEntries.find((e) => e.id === entryId);
    if (!entry?.diceRoll) return;
    try {
      const updated = await repo.updateSceneEntry(entryId, {
        diceRoll: { ...entry.diceRoll, isRevealed: true },
      });
      setSceneEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      showToast('Rolagem cega revelada à mesa.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao revelar rolagem cega.',
        'error'
      );
    }
  };

  // Edição e exclusão de pistas / post-its
  const handleUpdateClue = async (clueId: string, updates: Partial<Clue>) => {
    try {
      const updated = await repo.updateClue(clueId, updates);
      setClues((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast('Pista atualizada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar pista.', 'error');
    }
  };

  const handleDeleteClue = async (clueId: string) => {
    try {
      await repo.deleteClue(clueId);
      setClues((prev) => prev.filter((c) => c.id !== clueId));
      showToast('Pista removida do dossiê.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao remover pista.', 'error');
    }
  };

  const handleUpdateStickyNote = async (noteId: string, updates: Partial<StickyNote>) => {
    try {
      const updated = await repo.updateStickyNote(noteId, updates);
      setStickyNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      showToast('Nota atualizada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar nota.', 'error');
    }
  };

  // Encerrar Capítulo Atual e Abrir Próximo Capítulo (com reset de Fôlego e flags)
  const handleCloseAndOpenNextChapter = async (payload: {
    summary: string;
    nextChapter: {
      title: string;
      openingNarrative: string;
      atmosphere: Chapter['atmosphere'];
      worldClockDurationHours: 24 | 48;
    };
  }) => {
    if (!chapter || !campaign) return;
    try {
      const closed = await repo.updateChapter(chapter.id, {
        summary: payload.summary,
        status: 'closed',
      });

      const nextChap = await repo.createChapter({
        campaignId: campaign.id,
        number: chapter.number + 1,
        title: payload.nextChapter.title,
        openingNarrative: payload.nextChapter.openingNarrative,
        atmosphere: payload.nextChapter.atmosphere,
        worldClockDurationHours: payload.nextChapter.worldClockDurationHours,
        worldClockEndsAt: new Date(
          Date.now() + payload.nextChapter.worldClockDurationHours * 60 * 60 * 1000
        ).toISOString(),
        isClockPaused: false,
        status: 'active',
      });

      const updatedCampaign = await repo.updateCampaign(campaign.id, {
        currentChapterId: nextChap.id,
      });
      setCampaign(updatedCampaign);
      setChapter(nextChap);
      setChapters((prev) => [...prev.map((c) => (c.id === closed.id ? closed : c)), nextChap]);
      setSubScenes([]);
      setSelectedSubSceneId('all');
      setSceneEntries([]);

      const refreshedChars = await repo.getCharacters(campaign.id);
      setCharacters(refreshedChars);
      showToast(`Capítulo ${nextChap.number} aberto e Fôlego restaurado!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao encerrar capítulo.',
        'error'
      );
      throw err;
    }
  };

  // Atualizar ficha do personagem (Fôlego, Ferimentos, Inventário, Condições, Qualidades/Defeitos)
  const handleUpdateCharacter = async (characterId: string, updates: Partial<Character>) => {
    try {
      const updated = await repo.updateCharacter(characterId, updates);
      setCharacters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar ficha.', 'error');
    }
  };

  // Emitir evento discreto de sistema no Feed Central (ex.: uso de item ou ferimentos)
  const handleEmitSystemLog = async (message: string) => {
    if (!chapter) return;
    try {
      const sysEntry = await repo.createSceneEntry({
        chapterId: chapter.id,
        subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
        authorRole: activeSession.role,
        authorId: activeSession.playerId,
        authorName: 'Sistema da Mesa',
        type: 'system_event',
        textContent: message,
      });
      setSceneEntries((prev) => appendSceneEntryUnique(prev, sysEntry));
      showToast(message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao registrar log na cena.', 'error');
    }
  };

  // Publicar aviso na cena quando um Defeito é acionado (+1 Fôlego)
  const handleTriggerFlaw = async (
    character: Character,
    flawName: string,
    flawDetail: string
  ) => {
    if (!chapter) return;
    const sysEntry = await repo.createSceneEntry({
      chapterId: chapter.id,
      authorRole: activeSession.role,
      authorId: activeSession.playerId,
      authorName: 'Sistema da Mesa',
      type: 'system_event',
      textContent: `${character.name} complicou a cena com "${flawName}" (${flawDetail}) e recuperou 1 de Fôlego.`,
    });
    setSceneEntries((prev) => [...prev, sysEntry]);
  };

  // Fixar pista do bolso no mural público
  const handlePinClueToBoard = async (clueId: string) => {
    const updated = await repo.updateClue(clueId, { visibility: 'board' });
    setClues((prev) => prev.map((c) => (c.id === clueId ? updated : c)));

    // Emitir evento do sistema no feed
    if (chapter) {
      const systemMsg = `${
        activeSession.characterName || activeSession.playerName
      } fixou uma nova evidência no Mural do Grupo: "${updated.title}"`;
      const sysEntry = await repo.createSceneEntry({
        chapterId: chapter.id,
        authorRole: activeSession.role,
        authorId: activeSession.playerId,
        authorName: 'Sistema da Mesa',
        type: 'system_event',
        textContent: systemMsg,
      });
      setSceneEntries((prev) => [...prev, sysEntry]);
    }
  };

  // Criar Post-it de Teoria
  const handleCreateStickyNote = async (text: string, color: 'yellow' | 'blue') => {
    const note = await repo.createStickyNote({
      campaignId,
      authorName: activeSession.characterName || activeSession.playerName,
      text,
      color,
      posX: Math.floor(Math.random() * 200) + 100,
      posY: Math.floor(Math.random() * 200) + 100,
    });
    setStickyNotes((prev) => [...prev, note]);
  };

  // Deletar Post-it
  const handleDeleteStickyNote = async (noteId: string) => {
    await repo.deleteStickyNote(noteId);
    setStickyNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  // Conectar duas pontas na Teia de Anansi
  const handleCreateConnection = async (
    fromId: string,
    toId: string,
    label?: string,
    meta?: {
      fromType?: WebNodeType;
      toType?: WebNodeType;
      threadColor?: WebThreadColor;
      isSecret?: boolean;
    }
  ) => {
    const conn = await repo.createBoardConnection({
      campaignId,
      fromId,
      toId,
      label,
      fromType: meta?.fromType,
      toType: meta?.toType,
      threadColor: meta?.threadColor,
      isSecret: meta?.isSecret,
    });
    setBoardConnections((prev) => [...prev, conn]);
  };

  // Deletar Fio Vermelho
  const handleDeleteConnection = async (connId: string) => {
    await repo.deleteBoardConnection(connId);
    setBoardConnections((prev) => prev.filter((c) => c.id !== connId));
  };

  // Criar Nova Pista (pelo Mestre)
  const handleCreateClue = async (clueData: Omit<Clue, 'id' | 'createdAt'>) => {
    try {
      const newClue = await repo.createClue(clueData);
      setClues((prev) => [...prev, newClue]);

      if (newClue.visibility === 'board' && chapter) {
        const sysEntry = await repo.createSceneEntry({
          chapterId: chapter.id,
          authorRole: 'gm',
          authorId: activeSession.playerId,
          authorName: 'Mestre (Narrador)',
          type: 'system_event',
          textContent: `O Mestre disponibilizou uma nova evidência no Mural: "${newClue.title}"`,
        });
        setSceneEntries((prev) => [...prev, sysEntry]);
        showToast(`Evidência "${newClue.title}" publicada no Mural!`);
      } else {
        const targetName =
          characters.find((c) => c.id === newClue.ownerCharacterId)?.name || 'jogador';
        showToast(`Pista secreta enviada para o bolso de ${targetName}!`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar pista.', 'error');
      throw err;
    }
  };

  // Desbloquear entrada no Códice
  const handleToggleCodexUnlock = async (id: string, isUnlocked: boolean) => {
    const updated = await repo.toggleCodexUnlock(id, isUnlocked);
    setCodexEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));

    if (isUnlocked && chapter) {
      const sysEntry = await repo.createSceneEntry({
        chapterId: chapter.id,
        authorRole: 'gm',
        authorId: activeSession.playerId,
        authorName: 'Códice Histórico',
        type: 'system_event',
        textContent: `Novo Registro Histórico Desbloqueado: "${updated.personName} (${updated.roleTitle})" agora está acessível no Códice.`,
      });
      setSceneEntries((prev) => [...prev, sysEntry]);
    }
  };

  // Chat Off-game
  const handleSendOffGameMessage = async (
    text: string,
    audio?: { url: string; duration: number }
  ) => {
    const msg = await repo.createOffGameMessage({
      campaignId,
      authorName: activeSession.characterName
        ? `${activeSession.characterName} (${activeSession.playerName})`
        : activeSession.playerName,
      text,
      audioDataUrl: audio?.url,
      audioDurationSec: audio?.duration,
    });
    setOffGameMessages((prev) => [...prev, msg]);
  };

  const handleToggleOffGameReaction = async (messageId: string, emoji: string) => {
    const myName = activeSession.playerName;
    await repo.toggleOffGameReaction(messageId, emoji, myName);
    const updatedList = await repo.getOffGameMessages(campaignId);
    setOffGameMessages(updatedList);
  };

  // Pausar/retomar relógio do mundo
  const handleTogglePauseClock = async () => {
    if (!chapter) return;
    const updated = await repo.updateChapter(chapter.id, {
      isClockPaused: !chapter.isClockPaused,
    });
    setChapter(updated);
  };

  // Atualizar capítulo
  const handleUpdateChapter = async (updates: Partial<Chapter>) => {
    if (!chapter) return;
    const updated = await repo.updateChapter(chapter.id, updates);
    setChapter(updated);

    if (updates.status === 'closed') {
      const refreshedChars = await repo.getCharacters(campaignId);
      setCharacters(refreshedChars);
    }

    if (updates.atmosphere) {
      getAtmosphereEngine().play(updates.atmosphere);
    }
  };

  // Resetar Demonstração
  const handleResetDemo = async () => {
    await repo.resetDemoData();
    await loadAllData();
  };

  // Escudo do Mestre: NPCs & Rascunho Privado
  const handleCreateNpc = async (npc: Omit<CampaignNpc, 'id' | 'createdAt'>) => {
    try {
      const created = await repo.createNpc(npc);
      setNpcs((prev) => [created, ...prev]);
      showToast(`NPC "${created.name}" adicionado ao Escudo.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar NPC.', 'error');
      throw err;
    }
  };

  const handleUpdateNpc = async (id: string, updates: Partial<CampaignNpc>) => {
    try {
      const updated = await repo.updateNpc(id, updates);
      setNpcs((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      showToast('NPC atualizado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar NPC.', 'error');
      throw err;
    }
  };

  const handleIntroduceNpc = async (npc: CampaignNpc) => {
    if (!chapter) return;
    const rolePart = npc.titleRole ? `, ${npc.titleRole}` : '';
    const lookPart = npc.appearance ? ` — ${npc.appearance}` : '';
    try {
      const entry = await repo.createSceneEntry({
        chapterId: chapter.id,
        subSceneId: selectedSubSceneId !== 'all' ? selectedSubSceneId : undefined,
        authorRole: 'gm',
        authorId: activeSession.playerId,
        authorName: activeSession.playerName,
        type: 'narrative',
        textContent: `Entra em cena ${npc.name}${rolePart}${lookPart}`,
      });
      setSceneEntries((prev) => [...prev, entry]);
      showToast(`${npc.name} apresentado na cena!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao apresentar NPC.', 'error');
    }
  };

  const handleSaveGmNotes = async (notes: string) => {
    setGmNotes(notes);
    await repo.saveGmNotes(campaignId, notes);
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured()) {
      const supabase = getBrowserSupabaseClient();
      await supabase.auth.signOut();
      router.replace('/login');
    }
  };

  if (notFound) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-center p-4 text-parchment-200 text-center space-y-3">
        <Compass className="w-10 h-10 text-gold-500/60" />
        <h2 className="font-serif text-lg font-bold">Crônica não encontrada</h2>
        <p className="text-xs text-parchment-300/70 max-w-sm">
          Este link pode estar incorreto ou a crônica não existe neste ambiente.
        </p>
        <button
          type="button"
          onClick={() => router.push('/')}
          className="px-4 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl"
        >
          Voltar ao Lobby
        </button>
      </div>
    );
  }

  if (loadError || (!isInitialLoading && (!campaign || !chapter))) {
    return (
      <div className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-obsidian-900 border border-crimson-700/60 rounded-2xl p-6 text-center space-y-4">
          <h2 className="font-serif text-lg font-bold text-parchment-100">
            Não foi possível abrir a crônica
          </h2>
          <p className="text-xs text-parchment-300 leading-relaxed">
            {loadError ||
              'A crônica ou seu capítulo inicial ainda não está acessível para sua conta.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void loadAllData()}
              className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => router.push('/')}
              className="px-4 py-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-600 text-parchment-200 font-serif text-xs"
            >
              Voltar para o Início
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!campaign || !chapter) {
    return (
      <div className="min-h-screen bg-obsidian-950 text-parchment-200 flex flex-col">
        <div className="h-14 bg-obsidian-900 border-b border-obsidian-800 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-obsidian-800 animate-pulse" />
            <div className="space-y-1.5">
              <div className="w-36 h-3.5 bg-obsidian-800 rounded animate-pulse" />
              <div className="w-24 h-2.5 bg-obsidian-800 rounded animate-pulse" />
            </div>
          </div>
          <div className="w-20 h-7 bg-obsidian-800 rounded-lg animate-pulse" />
        </div>
        <div className="flex-1 max-w-3xl w-full mx-auto p-4 space-y-4">
          <div className="h-10 bg-obsidian-900 rounded-2xl border border-obsidian-800 animate-pulse" />
          <div className="h-32 bg-obsidian-900 rounded-2xl border border-obsidian-800 animate-pulse" />
          <div className="h-28 bg-obsidian-900 rounded-2xl border border-obsidian-800 animate-pulse" />
          <p className="text-center text-xs font-serif text-gold-400/70 pt-2">
            Abrindo Dossiê da Crônica...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian-950 text-parchment-200 flex flex-col pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))] print:hidden">
      {/* TopBar com Role Switcher (apenas Demo), Clima e Painel do Mestre */}
      <TopBar
        campaignTitle={campaign.title}
        historicalPeriod={campaign.historicalPeriod}
        inviteCode={campaign.inviteCode}
        activeSession={activeSession}
        onRoleChange={handleSessionChange}
        availableCharacters={characters.map((c) => ({
          id: c.id,
          name: c.name,
          concept: c.historicalConcept,
          playerId: c.playerId,
        }))}
        onOpenGMPanel={() => setShowGMPanel(true)}
        currentAtmosphere={chapter.atmosphere}
        onResetDemo={handleResetDemo}
        userEmail={userEmail}
        onSignOut={handleSignOut}
        syncStatus={syncStatus}
        onManualSync={() => refreshSnapshot(true)}
      />

      {/* Faixa Imersiva de Capa / Época da Crônica */}
      <CampaignBanner
        campaign={campaign}
        activeChapterTitle={chapter ? `Cap. ${chapter.number}: ${chapter.title}` : undefined}
        isGM={activeSession.role === 'gm'}
        onOpenCoverSettings={() => setShowCampaignSettings(true)}
      />

      {/* Relógio do Mundo com Alertas e Pausa */}
      <WorldClockBanner
        chapter={chapter}
        userRole={activeSession.role}
        onTogglePauseClock={handleTogglePauseClock}
        onCloseChapter={() => setShowGMPanel(true)}
      />

      {/* Container Principal de Conteúdo */}
      <main className="flex-1 max-w-5xl xl:max-w-6xl w-full mx-auto p-3 sm:p-6">
        {/* ABA 1: CENA & FEED ASSÍNCRONO */}
        {currentTab === 'cena' && (() => {
          const visibleSubScenes = subScenes.filter(
            (s) =>
              activeSession.role === 'gm' ||
              !s.isPrivate ||
              (activeCharacter && s.participantCharacterIds.includes(activeCharacter.id))
          );

          const visibleSubSceneIds = new Set(visibleSubScenes.map((s) => s.id));
          const filteredEntries = sceneEntries.filter((e) => {
            if (e.subSceneId) {
              const subObj = subScenes.find((s) => s.id === e.subSceneId);
              if (subObj?.isPrivate && !visibleSubSceneIds.has(e.subSceneId)) {
                return false;
              }
            }
            if (selectedSubSceneId === 'all') return true;
            return e.subSceneId === selectedSubSceneId;
          });

          const activeSubScene =
            selectedSubSceneId !== 'all'
              ? visibleSubScenes.find((s) => s.id === selectedSubSceneId)
              : undefined;

          const liveRefChar = activeCharacter || characters[0];

          return (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] gap-5 items-start">
              <div className="space-y-4 min-w-0">
              {/* Barra de Sub-cenas + Ficha Viva Mobile + Diário + Alerta WhatsApp */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-obsidian-900/80 border border-obsidian-750 rounded-2xl px-3 py-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedSubSceneId('all')}
                    className={`px-3 py-1.5 rounded-full text-xs font-serif font-semibold shrink-0 transition-colors border ${
                      selectedSubSceneId === 'all'
                        ? 'bg-gold-500 text-obsidian-950 border-gold-400 shadow-sm'
                        : 'bg-obsidian-800 text-parchment-300 border-obsidian-700 hover:bg-obsidian-750'
                    }`}
                  >
                    Todos / Convés Principal
                  </button>

                  {visibleSubScenes.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubSceneId(sub.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-serif font-semibold shrink-0 flex items-center gap-1.5 transition-colors border ${
                        selectedSubSceneId === sub.id
                          ? 'bg-gold-500 text-obsidian-950 border-gold-400 shadow-sm'
                          : 'bg-obsidian-800 text-parchment-300 border-obsidian-700 hover:bg-obsidian-750'
                      }`}
                    >
                      {sub.isPrivate ? (
                        <Lock className="w-3 h-3 shrink-0" />
                      ) : (
                        <MapPin className="w-3 h-3 shrink-0" />
                      )}
                      <span>{sub.name}</span>
                      {sub.status === 'closed' && (
                        <span className="text-[9px] opacity-70">(Encerrada)</span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowLiveSheetDrawer(true)}
                    className="xl:hidden px-2.5 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 text-gold-300 text-[11px] font-serif font-bold rounded-xl flex items-center gap-1.5 transition-colors"
                    title="Abrir Ficha Viva (Fôlego, Ferimentos e Inventário)"
                  >
                    <Backpack className="w-3.5 h-3.5 text-gold-400" />
                    <span>Ficha Viva</span>
                    {liveRefChar && (
                      <span className="text-[10px] font-mono text-parchment-200 bg-obsidian-950 px-1.5 py-0.5 rounded">
                        {liveRefChar.breathCurrent ?? 3}F/{liveRefChar.woundsCurrent ?? 0}D
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRecapModal(true)}
                    className="px-2.5 sm:px-3 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 text-gold-300 text-[11px] font-serif font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                    title="Gerar resumo estruturado do que aconteceu recentemente"
                  >
                    <History className="w-3.5 h-3.5 text-gold-400" />
                    <span className="hidden sm:inline">Resumir o que perdi</span>
                    <span className="sm:hidden">Recap</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const allChaps = await repo.getChapters(campaignId);
                      setChapters(allChaps);
                      setShowDiaryModal(true);
                    }}
                    className="px-3 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-300 text-[11px] font-serif font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                    title="Abrir Diário da Crônica com capítulos encerrados"
                  >
                    <BookMarked className="w-3.5 h-3.5 text-gold-400" />
                    <span>Diário</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyWhatsAppAlert}
                    className="px-3 py-1.5 bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-600/50 text-emerald-300 text-[11px] font-serif font-bold rounded-xl flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                    title="Copiar resumo e link da cena para colar no WhatsApp"
                  >
                    {whatsappCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Alertar Grupo (WhatsApp)</span>
                        <span className="sm:hidden">WhatsApp</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {activeSubScene?.locationNote && (
                <div className="bg-obsidian-900/70 border-l-2 border-gold-500/70 px-3 py-2 rounded-r-xl text-xs text-parchment-300 italic font-serif flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                  <span>{activeSubScene.locationNote}</span>
                </div>
              )}

              {/* Seletor entre Ação na Cena (+3d6) e Rolagens Soltas */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5 bg-obsidian-900 border border-obsidian-700 p-1.5 rounded-2xl shadow-sm">
                  <button
                    type="button"
                    onClick={() => setSceneComposerMode('action')}
                    className={`py-2 px-3 rounded-xl text-xs font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                      sceneComposerMode === 'action'
                        ? 'bg-gold-500 text-obsidian-950 shadow-gold-glow'
                        : 'text-parchment-200 hover:bg-obsidian-800'
                    }`}
                  >
                    <Feather className="w-3.5 h-3.5 shrink-0" />
                    <span>Ação na Cena (+3d6)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSceneComposerMode('quick_roll')}
                    className={`py-2 px-3 rounded-xl text-xs font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                      sceneComposerMode === 'quick_roll'
                        ? 'bg-gold-500 text-obsidian-950 shadow-gold-glow'
                        : 'text-parchment-200 hover:bg-obsidian-800'
                    }`}
                  >
                    <Dices className="w-3.5 h-3.5 shrink-0" />
                    <span>Rolagens Soltas</span>
                  </button>
                </div>

                {sceneComposerMode === 'action' ? (
                  <TurnComposer
                    campaignId={campaignId}
                    activeSession={activeSession}
                    activeCharacter={activeCharacter}
                    availableCharacters={characters}
                    clues={clues}
                    npcs={npcs}
                    campaignSettings={campaign.settings}
                    onSendTurn={handleSendTurn}
                    onSendActionWithRoll={handleSendActionWithRoll}
                    onOpenRollRequest={() => setShowRollRequestModal(true)}
                  />
                ) : (
                  <QuickRollPanel
                    activeCharacter={activeCharacter}
                    onPublishQuickRoll={handlePublishQuickRoll}
                  />
                )}
              </div>

              {/* Barra Compacta: Quem já agiu + Soundboard SFX */}
              <SoundboardBar
                characters={characters}
                entries={filteredEntries}
                campaignTitle={campaign.title}
                inviteCode={campaign.inviteCode}
              />

              {/* Modo "Ouvir Cena" (Audiolivro Sequencial PT-BR) */}
              <ListenSceneBar
                campaignId={campaignId}
                entries={redactBlindEntriesForViewer(
                  filteredEntries,
                  activeSession.role === 'gm'
                )}
                characters={characters}
                gmVoiceProfile={campaign.settings?.gmVoiceProfile}
                onEntryTtsCached={(entryId, ttsAudioUrl) => {
                  setSceneEntries((prev) =>
                    prev.map((e) => (e.id === entryId ? { ...e, ttsAudioUrl } : e))
                  );
                }}
              />

              {/* Feed Histórico */}
              <SceneFeed
                entries={redactBlindEntriesForViewer(
                  filteredEntries,
                  activeSession.role === 'gm'
                )}
                subScenes={visibleSubScenes}
                characters={characters}
                currentUserId={activeSession.playerId}
                currentUserRole={activeSession.role}
                currentActorName={activeSession.characterName || activeSession.playerName}
                campaignId={campaignId}
                gmVoiceProfile={campaign.settings?.gmVoiceProfile}
                openingNarrative={chapter.openingNarrative}
                chapterTitle={chapter.title}
                activeSubSceneName={activeSubScene?.name}
                onRespondRollRequest={(entry) => {
                  if (!entry.rollRequest) return;
                  setDicePrefill({
                    intent: entry.rollRequest.challengeDescription,
                    abilityId: entry.rollRequest.abilityId,
                    skillId: entry.rollRequest.skillId,
                    situationalMod: entry.rollRequest.situationalMod,
                    requestEntryId: entry.id,
                  });
                  setShowDiceModal(true);
                }}
                onEditEntry={handleEditEntry}
                onDeleteEntry={handleDeleteEntry}
                onRevealBlindRoll={handleRevealBlindRoll}
                onToggleReaction={async (entryId, emoji) => {
                  const actor = activeSession.characterName || activeSession.playerName;
                  setSceneEntries((prev) =>
                    prev.map((e) => {
                      if (e.id !== entryId) return e;
                      const curr = { ...(e.reactions || {}) };
                      const list = curr[emoji] ? [...curr[emoji]] : [];
                      const idx = list.indexOf(actor);
                      if (idx >= 0) list.splice(idx, 1);
                      else list.push(actor);
                      if (list.length === 0) delete curr[emoji];
                      else curr[emoji] = list;
                      return { ...e, reactions: curr };
                    })
                  );
                  try {
                    await repo.toggleSceneEntryReaction?.(entryId, emoji, actor);
                  } catch {}
                }}
                onSelectMentionRef={(ref) => {
                  setHighlightedWebNodeId(ref.id);
                  setCurrentTab('mural');
                }}
              />
              </div>

              {/* Barra Lateral Desktop: Ficha Viva Persistente */}
              <aside className="hidden xl:block sticky top-20">
                <LiveSheetPanel
                  characters={characters}
                  activeCharacter={activeCharacter}
                  userRole={activeSession.role}
                  currentUserId={activeSession.playerId}
                  onUpdateCharacter={handleUpdateCharacter}
                  onEmitSystemLog={handleEmitSystemLog}
                  campaignSettings={campaign.settings}
                />
              </aside>
            </div>
          );
        })()}

        {/* ABA 2: MURAL DE PISTAS & BOLSO SECRETO */}
        {currentTab === 'mural' && (
          <ClueBoardCanvas
            clues={clues}
            npcs={npcs}
            characters={characters}
            highlightedNodeId={highlightedWebNodeId}
            stickyNotes={stickyNotes}
            boardConnections={boardConnections}
            activeSession={activeSession}
            onPinClueToBoard={handlePinClueToBoard}
            onUpdateClue={handleUpdateClue}
            onDeleteClue={handleDeleteClue}
            onCreateStickyNote={handleCreateStickyNote}
            onUpdateStickyNote={handleUpdateStickyNote}
            onDeleteStickyNote={handleDeleteStickyNote}
            onCreateConnection={handleCreateConnection}
            onDeleteConnection={handleDeleteConnection}
            onOpenCreateClueModal={() => setShowCreateClueModal(true)}
          />
        )}

        {/* ABA MESA: MAPA DE FUNDO, NÉVOA & MINI AVATARES */}
        {currentTab === 'mesa' && (
          <CampaignMapBoard
            campaignId={campaign.id}
            chapterId={chapter?.id}
            isGm={activeSession.role === 'gm'}
            activeCharacterId={activeCharacter?.id}
            characters={characters}
            npcs={npcs}
            maps={campaignMaps}
            onSaveMap={async (map) => {
              if (!repo.saveCampaignMap) {
                throw new Error('Repositório de mapas indisponível.');
              }
              const saved = await repo.saveCampaignMap(map);
              setCampaignMaps((prev) =>
                prev.some((m) => m.id === saved.id)
                  ? prev.map((m) => (m.id === saved.id ? saved : m))
                  : [saved, ...prev]
              );
              return saved;
            }}
            onLoadTokens={async (mapId) =>
              repo.getMapTokens ? repo.getMapTokens(mapId) : []
            }
            onUpsertToken={async (token) => {
              if (!repo.upsertMapToken) {
                throw new Error('Repositório de tokens indisponível.');
              }
              return repo.upsertMapToken(token);
            }}
            onDeleteToken={async (tokenId) => {
              if (repo.deleteMapToken) {
                await repo.deleteMapToken(tokenId);
              }
            }}
          />
        )}

        {/* ABA 3: FICHA DE PERSONAGEM & WIZARD */}
        {currentTab === 'ficha' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif font-bold text-base sm:text-lg text-parchment-100">
                Personagem em Ação
              </h2>
              <button
                onClick={() => setShowCharacterWizard(true)}
                className="px-3 py-1.5 bg-obsidian-850 hover:bg-obsidian-800 border border-gold-600/50 text-gold-400 font-serif text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Criar Novo Personagem</span>
              </button>
            </div>

            {activeSession.role === 'gm' && characters.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 bg-obsidian-900/80 border border-obsidian-750 p-3 rounded-xl">
                <span className="text-xs font-serif text-parchment-300 mr-1">
                  Ficha em visualização (Mestre):
                </span>
                {characters.map((char) => {
                  const isSelected = displayedFichaCharacter?.id === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        setGmSelectedCharacterId(char.id);
                        setFichaSaveStatus('idle');
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-serif transition-colors border ${
                        isSelected
                          ? 'bg-gold-600/20 border-gold-500 text-gold-300 font-semibold'
                          : 'bg-obsidian-850 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                      }`}
                    >
                      {char.name} ({char.playerName})
                    </button>
                  );
                })}
              </div>
            )}

            {displayedFichaCharacter ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFichaSubTab('ficha')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-serif font-bold border transition-colors ${
                      fichaSubTab === 'ficha'
                        ? 'bg-gold-500 text-obsidian-950 border-gold-400'
                        : 'bg-obsidian-900 text-parchment-300 border-obsidian-750 hover:border-obsidian-600'
                    }`}
                  >
                    Ficha
                  </button>
                  <button
                    type="button"
                    onClick={() => setFichaSubTab('avatar')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-serif font-bold border transition-colors ${
                      fichaSubTab === 'avatar'
                        ? 'bg-gold-500 text-obsidian-950 border-gold-400'
                        : 'bg-obsidian-900 text-parchment-300 border-obsidian-750 hover:border-obsidian-600'
                    }`}
                  >
                    Avatar
                  </button>
                </div>

                {fichaSubTab === 'avatar' ? (
                  <CharacterAvatarPanel
                    characterName={displayedFichaCharacter.name}
                    avatarUrl={displayedFichaCharacter.avatarUrl}
                    mapTokenUrl={displayedFichaCharacter.mapTokenUrl}
                    initials={displayedFichaCharacter.avatarInitials}
                    onChangeAvatarUrl={async (url) => {
                      const updated = await repo.updateCharacter(displayedFichaCharacter.id, {
                        avatarUrl: url || undefined,
                      });
                      setCharacters((prev) =>
                        prev.map((c) => (c.id === updated.id ? updated : c))
                      );
                    }}
                    onChangeMapTokenUrl={async (url) => {
                      const updated = await repo.updateCharacter(displayedFichaCharacter.id, {
                        mapTokenUrl: url || undefined,
                      });
                      setCharacters((prev) =>
                        prev.map((c) => (c.id === updated.id ? updated : c))
                      );
                    }}
                  />
                ) : (
                  <FichaBandeiraVazia
                    key={displayedFichaCharacter.id}
                    characterKey={displayedFichaCharacter.id}
                    chronicleName={campaign.title}
                    initialData={characterToFichaBandeira(displayedFichaCharacter)}
                    onSave={(ficha) => handleSaveFichaBandeira(displayedFichaCharacter, ficha)}
                    onSkillClick={(skillName, _level, bonus) => {
                      setDicePrefill({
                        intent: skillName,
                        situationalMod: bonus,
                      });
                      setShowDiceModal(true);
                    }}
                    isSaving={isSavingFicha}
                    saveStatus={fichaSaveStatus}
                    saveError={fichaSaveError}
                    titulo={`Ficha de ${displayedFichaCharacter.name}`}
                  />
                )}
              </div>
            ) : (
              <div className="bg-obsidian-900 border border-obsidian-750 p-6 rounded-2xl text-center space-y-3">
                <Users className="w-8 h-8 text-gold-500 mx-auto" />
                <h3 className="font-serif text-base font-bold text-parchment-100">
                  {activeSession.role === 'gm'
                    ? 'Você está no papel de Mestre (Narrador)'
                    : 'Você ainda não possui ficha nesta crônica'}
                </h3>
                <p className="text-xs text-parchment-300 max-w-md mx-auto leading-relaxed">
                  {activeSession.role === 'gm'
                    ? isSupabaseConfigured()
                      ? 'Gerencie NPCs, pistas secretas e o andamento do capítulo no Escudo do Mestre, ou crie uma ficha se quiser atuar como personagem.'
                      : 'Utilize o seletor de papéis no topo para assumir a visão de um personagem da mesa demo ou crie uma nova ficha.'
                    : 'Escolha um personagem já pronto abaixo ou crie sua própria ficha agora para participar da mesa.'}
                </p>
                {activeSession.role === 'player' &&
                  characters.some(
                    (c) => !isSupabaseConfigured() || c.playerId === activeSession.playerId
                  ) && (
                    <div className="max-w-lg mx-auto space-y-2 pt-2 text-left">
                      <p className="text-[11px] font-serif font-bold text-gold-300 uppercase tracking-wider text-center">
                        Escolher personagem já pronto
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {characters
                          .filter(
                            (char) =>
                              !isSupabaseConfigured() || char.playerId === activeSession.playerId
                          )
                          .map((char) => (
                            <button
                              key={char.id}
                              type="button"
                              onClick={() =>
                                setActiveSession((prev) => ({
                                  ...prev,
                                  characterId: char.id,
                                  characterName: char.name,
                                }))
                              }
                              className="flex items-center justify-between gap-2 bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 hover:border-gold-500/60 rounded-xl px-3 py-2 text-left transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-serif font-bold text-parchment-100 truncate">
                                  {char.name}
                                </p>
                                <p className="text-[10px] text-parchment-400 truncate">
                                  {char.historicalConcept || char.playerName}
                                </p>
                              </div>
                              <span className="text-[10px] font-serif font-bold text-gold-400 shrink-0">
                                Assumir
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {activeSession.role === 'gm' && (
                    <button
                      type="button"
                      onClick={() => setShowGMPanel(true)}
                      className="px-4 py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 text-gold-300 font-serif font-bold text-xs rounded-xl transition-colors"
                    >
                      Abrir Escudo do Mestre
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCharacterWizard(true)}
                    className="px-4 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl transition-colors shadow-gold-glow"
                  >
                    Criar Minha Ficha
                  </button>
                </div>
              </div>
            )}

            {/* Relação de todos os personagens da mesa */}
            <div className="space-y-3 pt-4 border-t border-obsidian-750">
              <h3 className="font-serif font-bold text-sm text-parchment-300">
                Membros da Comitiva ({characters.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {characters.map((char) => (
                  <div
                    key={char.id}
                    onClick={() => {
                      if (!isSupabaseConfigured()) {
                        handleSessionChange({
                          role: 'player',
                          playerId: char.playerId,
                          playerName: char.name,
                          characterId: char.id,
                          characterName: char.name,
                        });
                      }
                    }}
                    className={`p-3 rounded-xl border transition-all flex items-center gap-3 ${
                      !isSupabaseConfigured() ? 'cursor-pointer' : ''
                    } ${
                      activeSession.characterId === char.id
                        ? 'bg-gold-500/10 border-gold-500 shadow-gold-glow'
                        : 'bg-obsidian-850 border-obsidian-750 hover:bg-obsidian-800'
                    }`}
                  >
                    {char.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={char.avatarUrl}
                        alt={char.name}
                        className="w-10 h-11 rounded-full object-cover border border-gold-500/70 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-11 rounded-full bg-obsidian-800 border border-gold-600/40 flex items-center justify-center font-serif font-bold text-xs text-gold-300 shrink-0">
                        {char.avatarInitials || char.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif font-bold text-sm text-parchment-100 truncate">
                          {char.name}
                        </span>
                        {(() => {
                          const sig = getSignatureSkill(char);
                          return sig ? (
                            <span className="text-[11px] text-gold-400 font-mono font-bold shrink-0">
                              {sig.name} (+{sig.level})
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <p className="text-xs text-parchment-300/80 mt-0.5 truncate">
                        {char.historicalConcept}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ABA 4: CÓDICE HISTÓRICO ("NA VIDA REAL") */}
        {currentTab === 'codice' && (
          <CodexGrid
            entries={codexEntries}
            userRole={activeSession.role}
            onToggleUnlock={handleToggleCodexUnlock}
          />
        )}

        {/* ABA 5: BAR PÓS-SESSÃO (CHAT OFF-GAME) */}
        {currentTab === 'bar' && (
          <TavernChat
            campaignId={campaignId}
            messages={offGameMessages}
            activeSession={activeSession}
            onSendMessage={handleSendOffGameMessage}
            onToggleReaction={handleToggleOffGameReaction}
          />
        )}
      </main>

      {/* Mini-Player Discreto e Persistente de Trilha & Atmosfera */}
      <AtmosphereMiniPlayer
        campaignId={campaignId}
        defaultAtmosphere={chapter.atmosphere}
        roomCustomMusicUrl={chapter.customMusicUrl}
        roomCustomMusicTitle={chapter.customMusicTitle}
        isGm={activeSession.role === 'gm'}
        onSyncRoomAudio={async (updates) => {
          await handleUpdateChapter({
            atmosphere: updates.atmosphere,
            customMusicUrl: updates.customMusicUrl,
            customMusicTitle: updates.customMusicTitle,
          });
          showToast('Trilha & atmosfera sincronizadas para toda a sala!');
        }}
      />

      {/* Bottom Navigation Bar (5 Abas Mobile-First) */}
      <BottomNav
        currentTab={currentTab}
        onTabChange={(tab) => setCurrentTab(tab)}
        pocketUnreadCount={pocketUnreadCount}
      />

      {/* MODAIS E DRAWERS GLOBAIS */}

      {/* Drawer Mobile da Ficha Viva (Fôlego, Ferimentos e Inventário) */}
      {showLiveSheetDrawer && (
        <div
          onClick={() => setShowLiveSheetDrawer(false)}
          className="xl:hidden fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-2.5 sm:p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl relative shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowLiveSheetDrawer(false)}
              aria-label="Fechar Ficha Viva"
              className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 text-parchment-200 border border-obsidian-650"
            >
              <X className="w-4 h-4" />
            </button>
            <LiveSheetPanel
              characters={characters}
              activeCharacter={activeCharacter}
              userRole={activeSession.role}
              currentUserId={activeSession.playerId}
              onUpdateCharacter={handleUpdateCharacter}
              onEmitSystemLog={handleEmitSystemLog}
              campaignSettings={campaign.settings}
              compact
            />
          </div>
        </div>
      )}

      {/* Modal de Resumo Automático ("Resumir o que perdi") */}
      <RecapModal
        isOpen={showRecapModal}
        onClose={() => setShowRecapModal(false)}
        campaign={campaign}
        chapter={chapter}
        entries={sceneEntries}
        clues={clues}
      />

      {/* Rolador 3d6 */}
      <DiceRoller3d6Modal
        isOpen={showDiceModal}
        onClose={() => {
          setShowDiceModal(false);
          setDicePrefill(null);
        }}
        activeCharacter={activeCharacter}
        prefill={dicePrefill}
        onConfirmRoll={handleConfirmDiceRoll}
      />

      {/* Modal de Pedido de Teste 3d6 (para o Mestre) */}
      <RollRequestModal
        isOpen={showRollRequestModal}
        onClose={() => setShowRollRequestModal(false)}
        characters={characters}
        onSubmitRollRequest={handleSubmitRollRequest}
      />

      {/* Toast Global de Feedback */}
      {toast && (
        <div
          className={`fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full shadow-2xl text-xs font-serif font-semibold flex items-center gap-2 border max-w-[90vw] animate-in fade-in slide-in-from-bottom-2 ${
            toast.tone === 'error'
              ? 'bg-red-950 border-crimson-500 text-red-200'
              : 'bg-emerald-950 border-emerald-500 text-emerald-200'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="truncate">{toast.text}</span>
        </div>
      )}

      {/* Wizard de Criação de Personagem (5 Passos) */}
      <CharacterWizard
        isOpen={showCharacterWizard}
        onClose={() => setShowCharacterWizard(false)}
        campaignId={campaignId}
        campaignSettings={campaign.settings}
        onCharacterCreated={async (newChar) => {
          let payload = newChar;
          if (isSupabaseConfigured()) {
            const supabase = getBrowserSupabaseClient();
            const { data } = await supabase.auth.getUser();
            if (!data.user) {
              throw new Error('Sessão expirada. Faça login novamente antes de salvar a ficha.');
            }
            payload = { ...newChar, playerId: data.user.id };
          }
          const created = await repo.createCharacter(payload);
          setCharacters((prev) => [...prev, created]);
          if (isSupabaseConfigured()) {
            setActiveSession((prev) => ({
              ...prev,
              characterId: created.id,
              characterName: created.name,
            }));
          } else {
            handleSessionChange({
              role: 'player',
              playerId: created.playerId,
              playerName: created.name,
              characterId: created.id,
              characterName: created.name,
            });
          }
        }}
      />

      {/* Modal de Criação de Pista Rápida (para o Mestre) */}
      <CreateClueModal
        isOpen={showCreateClueModal}
        onClose={() => setShowCreateClueModal(false)}
        campaignId={campaignId}
        characters={characters}
        onCreateClue={handleCreateClue}
      />

      {/* Configurações Completas da Campanha & Co-Mestres */}
      <CampaignSettingsModal
        isOpen={showCampaignSettings}
        onClose={() => setShowCampaignSettings(false)}
        campaign={campaign}
        currentUserId={activeSession.playerId}
        onSaveCampaign={async (updates) => {
          const updated = await repo.updateCampaign(campaign.id, updates);
          setCampaign(updated);
          showToast('Configurações da campanha salvas!');
        }}
        onLoadMembers={
          repo.getCampaignMembers ? () => repo.getCampaignMembers!(campaign.id) : undefined
        }
        onUpdateMemberRole={
          repo.updateCampaignMemberRole
            ? (userId, role) => repo.updateCampaignMemberRole!(campaign.id, userId, role)
            : undefined
        }
        onUpdateMemberStatus={
          repo.updateCampaignMemberStatus
            ? (userId, status) => repo.updateCampaignMemberStatus!(campaign.id, userId, status)
            : undefined
        }
        onTransferLeadGm={
          repo.transferLeadGm
            ? async (userId) => {
                await repo.transferLeadGm!(campaign.id, userId);
                setCampaign((prev) => (prev ? { ...prev, gmUserId: userId } : prev));
                showToast('Mestre Principal transferido com sucesso.');
              }
            : undefined
        }
      />

      {/* Painel do Mestre & Coxia com IA */}
      <GMPanelDrawer
        isOpen={showGMPanel}
        onClose={() => setShowGMPanel(false)}
        onOpenCampaignSettings={() => {
          setShowGMPanel(false);
          setShowCampaignSettings(true);
        }}
        chapter={chapter}
        subScenes={subScenes}
        characters={characters}
        entries={sceneEntries}
        clues={clues}
        campaignTitle={campaign.title}
        campaignHistoricalPeriod={campaign.historicalPeriod}
        onUpdateChapter={handleUpdateChapter}
        onCreateClue={handleCreateClue}
        onTriggerCodexEvent={async (title) => {}}
        onCreateSubScene={handleCreateSubScene}
        onToggleSubSceneStatus={handleToggleSubSceneStatus}
        onOpenRollRequest={() => setShowRollRequestModal(true)}
        onCopyWhatsAppAlert={handleCopyWhatsAppAlert}
        onCloseAndOpenNextChapter={handleCloseAndOpenNextChapter}
        npcs={npcs}
        onCreateNpc={handleCreateNpc}
        onUpdateNpc={handleUpdateNpc}
        onIntroduceNpc={handleIntroduceNpc}
        initialGmNotes={gmNotes}
        onSaveGmNotes={handleSaveGmNotes}
        eraPresetId={campaign.eraPresetId}
        connectionsCount={boardConnections.length}
        onCreateWebThread={async (fromId, toId, label, meta) => {
          await handleCreateConnection(fromId, toId, label, meta);
          showToast('Fio adicionado à Teia pelo Oráculo!');
        }}
        onAddCustomQuality={async (quality) => {
          const existing = campaign.settings?.customQualities || [];
          const updated = await repo.updateCampaign(campaign.id, {
            settings: {
              ...campaign.settings,
              customQualities: [...existing, quality],
            },
          });
          setCampaign(updated);
          showToast(`Qualidade "${quality.name}" adicionada à campanha!`);
        }}
      />

      {/* Diário da Crônica (Arquivo de Capítulos Encerrados) */}
      <ChapterDiaryModal
        isOpen={showDiaryModal}
        onClose={() => setShowDiaryModal(false)}
        chapters={chapters}
        clues={clues}
        currentUserId={activeSession.playerId}
        currentUserRole={activeSession.role}
        onLoadChapterEntries={(chapId) => repo.getSceneEntries(chapId)}
      />
      {/* Modal de Acolhimento e Escolha de Papel (1º Acesso ou Convite) */}
      <RoleOnboardingModal
        isOpen={showRoleOnboarding}
        onClose={() => setShowRoleOnboarding(false)}
        campaignTitle={campaign.title}
        characters={characters}
        onSelectCharacter={(char) => {
          handleSessionChange({
            role: 'player',
            playerId: char.playerId,
            playerName: char.name,
            characterId: char.id,
            characterName: char.name,
          });
          setShowRoleOnboarding(false);
        }}
        onOpenCreateWizard={() => {
          setShowRoleOnboarding(false);
          setShowCharacterWizard(true);
        }}
        onSelectGM={() => {
          handleSessionChange({
            role: 'gm',
            playerId: 'gm-user-id',
            playerName: 'Mestre (Narrador)',
          });
          setShowRoleOnboarding(false);
        }}
      />
    </div>
  );
}
