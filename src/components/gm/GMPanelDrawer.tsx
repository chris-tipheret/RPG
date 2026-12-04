'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Chapter,
  AtmosphereType,
  Character,
  SceneEntry,
  Clue,
  SubScene,
  CampaignNpc,
  CustomRuleItem,
  HistoricalEraPresetId,
  WebNodeType,
  WebThreadColor,
} from '@/types/game';
import { CreateClueModal } from './CreateClueModal';
import { ChapterSummaryModal } from './ChapterSummaryModal';
import { ExportDossierModal } from './ExportDossierModal';
import { OracleChatPanel } from './OracleChatPanel';
import { PortraitSelector } from '../character/PortraitSelector';
import { HISTORICAL_ATMOSPHERE_PRESETS } from '@/lib/audio/presets';
import {
  generate1808GmOutput,
  LocationKind1808,
  SocialClass1808,
} from '@/lib/ai/generators1808';
import {
  X,
  Sliders,
  Sparkles,
  BookOpen,
  Volume2,
  Clock,
  Send,
  MessageSquare,
  FilePlus,
  Users,
  Compass,
  CheckCircle,
  MapPin,
  Dices,
  Share2,
  Lock,
  Plus,
  Archive,
  Pencil,
  Eye,
  FileText,
  Check,
  Pause,
  Play,
  Copy,
  Wand2,
  FileDown,
  Settings,
} from 'lucide-react';

interface GMPanelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  chapter: Chapter;
  subScenes: SubScene[];
  characters: Character[];
  entries: SceneEntry[];
  clues: Clue[];
  campaignTitle?: string;
  campaignHistoricalPeriod: string;
  onUpdateChapter: (updates: Partial<Chapter>) => Promise<void>;
  onCreateClue: (clue: Omit<Clue, 'id' | 'createdAt'>) => Promise<void>;
  onTriggerCodexEvent: (title: string) => Promise<void>;
  onCreateSubScene: (subScene: Omit<SubScene, 'id' | 'createdAt'>) => Promise<void>;
  onToggleSubSceneStatus: (id: string, nextStatus: 'active' | 'closed') => Promise<void>;
  onOpenRollRequest: () => void;
  onCopyWhatsAppAlert: () => void;
  onCloseAndOpenNextChapter?: (payload: {
    summary: string;
    nextChapter: {
      title: string;
      openingNarrative: string;
      atmosphere: AtmosphereType;
      worldClockDurationHours: 24 | 48;
    };
  }) => Promise<void>;
  npcs: CampaignNpc[];
  onCreateNpc: (npc: Omit<CampaignNpc, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateNpc: (id: string, updates: Partial<CampaignNpc>) => Promise<void>;
  onIntroduceNpc: (npc: CampaignNpc) => Promise<void>;
  initialGmNotes: string;
  onSaveGmNotes: (notes: string) => Promise<void>;
  onOpenCampaignSettings?: () => void;
  eraPresetId?: HistoricalEraPresetId;
  connectionsCount?: number;
  onCreateWebThread?: (
    fromId: string,
    toId: string,
    label: string,
    meta: {
      fromType: WebNodeType;
      toType: WebNodeType;
      threadColor: WebThreadColor;
      isSecret?: boolean;
    }
  ) => Promise<void>;
  onAddCustomQuality?: (quality: CustomRuleItem) => Promise<void>;
}

export const GMPanelDrawer: React.FC<GMPanelDrawerProps> = ({
  isOpen,
  onClose,
  chapter,
  subScenes,
  characters,
  entries,
  clues,
  campaignTitle = 'Dossiê Histórico 1808',
  campaignHistoricalPeriod,
  onUpdateChapter,
  onCreateClue,
  onCreateSubScene,
  onToggleSubSceneStatus,
  onOpenRollRequest,
  onCopyWhatsAppAlert,
  onCloseAndOpenNextChapter,
  npcs,
  onCreateNpc,
  onUpdateNpc,
  onIntroduceNpc,
  initialGmNotes,
  onSaveGmNotes,
  onOpenCampaignSettings,
  eraPresetId,
  connectionsCount = 0,
  onCreateWebThread,
  onAddCustomQuality,
}) => {
  const [activeTab, setActiveTab] = useState<
    'control' | 'npcs' | 'notes' | 'historian' | 'handout_factory'
  >('control');

  // Gestão de NPCs do Escudo
  const [npcFilter, setNpcFilter] = useState<'active' | 'archived'>('active');
  const [npcSearch, setNpcSearch] = useState('');
  const [editingNpcId, setEditingNpcId] = useState<string | null>(null);
  const [npcFormName, setNpcFormName] = useState('');
  const [npcFormTitle, setNpcFormTitle] = useState('');
  const [npcFormAppearance, setNpcFormAppearance] = useState('');
  const [npcFormGoal, setNpcFormGoal] = useState('');
  const [npcFormAvatar, setNpcFormAvatar] = useState('');
  const [isSavingNpc, setIsSavingNpc] = useState(false);

  // Rascunho Privado com Auto-Save
  const [gmNotesDraft, setGmNotesDraft] = useState(initialGmNotes);
  const [notesSaveStatus, setNotesSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Envio Rápido de Pista Secreta ("Meu Bolso")
  const [pocketClueTitle, setPocketClueTitle] = useState('');
  const [pocketClueType, setPocketClueType] = useState<'anotacao' | 'carta' | 'documento' | 'objeto'>('anotacao');
  const [pocketClueTargetId, setPocketClueTargetId] = useState(characters[0]?.id || '');
  const [pocketClueContent, setPocketClueContent] = useState('');
  const [isSendingPocketClue, setIsSendingPocketClue] = useState(false);

  // Relógio Customizado
  const [customClockHours, setCustomClockHours] = useState('12');

  useEffect(() => {
    if (!pocketClueTargetId && characters.length > 0) {
      setPocketClueTargetId(characters[0].id);
    }
  }, [characters, pocketClueTargetId]);

  useEffect(() => {
    setGmNotesDraft(initialGmNotes);
  }, [initialGmNotes]);

  const handleGmNotesChange = (val: string) => {
    setGmNotesDraft(val);
    setNotesSaveStatus('saving');
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(async () => {
      try {
        await onSaveGmNotes(val);
        setNotesSaveStatus('saved');
      } catch {
        setNotesSaveStatus('error');
      }
    }, 650);
  };
  const [newSubName, setNewSubName] = useState('');
  const [newSubNote, setNewSubNote] = useState('');
  const [newSubPrivate, setNewSubPrivate] = useState(false);
  const [newSubParticipants, setNewSubParticipants] = useState<string[]>([]);
  const [isCreatingSub, setIsCreatingSub] = useState(false);

  // Sub-abas de IA na Coxia (Oráculo de Anansi, Geradores e Historiador)
  const [aiSubMode, setAiSubMode] = useState<'oracle' | 'generators' | 'chat'>('oracle');
  const [genSocialClass, setGenSocialClass] = useState<SocialClass1808>('nobreza');
  const [genLocationKind, setGenLocationKind] = useState<LocationKind1808>('cais');
  const [genOutput, setGenOutput] = useState<{
    title: string;
    content: string;
    npcDraft?: { name: string; titleRole: string; appearance: string; hiddenGoal: string };
  } | null>(null);
  const [isGenerating1808, setIsGenerating1808] = useState(false);
  const [copiedGen, setCopiedGen] = useState(false);

  const [historianQuery, setHistorianQuery] = useState('');
  const [historianChat, setHistorianChat] = useState<Array<{ role: 'gm' | 'ai'; text: string; isSimulated?: boolean }>>([
    {
      role: 'ai',
      text: 'Saudações, Mestre. Sou seu consultor de época nos bastidores de 1808. Pergunte-me sobre costumes luso-brasileiros, moedas, títulos de nobreza, condições a bordo ou termos oitocentistas.',
    },
  ]);
  const [isLoadingHistorian, setIsLoadingHistorian] = useState(false);

  // Fábrica de Handouts com IA
  const [handoutPrompt, setHandoutPrompt] = useState('');
  const [generatedHandoutText, setGeneratedHandoutText] = useState('');
  const [generatedHandoutStructured, setGeneratedHandoutStructured] = useState<{
    title: string;
    category: 'carta' | 'documento' | 'retrato' | 'objeto' | 'anotacao';
    content: string;
    historicalNote: string;
    imagePrompt?: string;
  } | null>(null);
  const [isLoadingHandout, setIsLoadingHandout] = useState(false);
  const [showCreateClueModal, setShowCreateClueModal] = useState(false);
  const [initialClueData, setInitialClueData] = useState<Partial<Clue> | undefined>(undefined);

  // NPC Coleira Curta
  const [npcName, setNpcName] = useState('Contramestre Diogo');
  const [npcRole, setNpcRole] = useState('Marinheiro encarregado das pipas de água');
  const [npcGoal, setNpcGoal] = useState('Dispensar o jogador sem criar motim');
  const [npcLimit, setNpcLimit] = useState('Não admitir que o caixote 9 foi remanejado');
  const [npcPrompt, setNpcPrompt] = useState('O jogador pergunta por que as chaves do porão estavam caídas perto do mastro.');
  const [npcResponse, setNpcResponse] = useState('');
  const [isLoadingNPC, setIsLoadingNPC] = useState(false);

  // Modal de Resumo do Capítulo & Exportação
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [showExportDossierModal, setShowExportDossierModal] = useState(false);

  if (!isOpen) return null;

  const handleRunGmGenerator = async (
    generatorType: 'names' | 'location' | 'rumor',
    subType?: string
  ) => {
    setIsGenerating1808(true);
    setCopiedGen(false);
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'gm_generator',
          generatorType,
          generatorSubType: subType,
          historicalPeriod: campaignHistoricalPeriod,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.generated) {
          setGenOutput(data.generated);
          return;
        }
      }
      setGenOutput(generate1808GmOutput(generatorType, subType));
    } catch {
      setGenOutput(generate1808GmOutput(generatorType, subType));
    } finally {
      setIsGenerating1808(false);
    }
  };

  // Consultar Historiador IA
  const handleAskHistorian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historianQuery.trim() || isLoadingHistorian) return;

    const q = historianQuery.trim();
    setHistorianQuery('');
    setHistorianChat((prev) => [...prev, { role: 'gm', text: q }]);
    setIsLoadingHistorian(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'historian',
          prompt: q,
          historicalPeriod: campaignHistoricalPeriod,
        }),
      });
      const data = await res.json();
      setHistorianChat((prev) => [
        ...prev,
        { role: 'ai', text: data.content, isSimulated: data.isSimulated },
      ]);
    } catch (err) {
      console.error(err);
      setHistorianChat((prev) => [
        ...prev,
        { role: 'ai', text: 'Não foi possível consultar o arquivo no momento.' },
      ]);
    } finally {
      setIsLoadingHistorian(false);
    }
  };

  // Gerar Handout de Época com IA
  const handleGenerateHandout = async () => {
    if (!handoutPrompt.trim() || isLoadingHandout) return;

    setIsLoadingHandout(true);
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'handout',
          prompt: handoutPrompt.trim(),
          historicalPeriod: campaignHistoricalPeriod,
        }),
      });
      const data = await res.json();
      setGeneratedHandoutText(data.content);
      setGeneratedHandoutStructured(data.structured || null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingHandout(false);
    }
  };

  // Simular NPC em Coleira Curta
  const handleSimulateNPC = async () => {
    if (!npcPrompt.trim() || isLoadingNPC) return;

    setIsLoadingNPC(true);
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'npc_helper',
          prompt: npcPrompt.trim(),
          historicalPeriod: campaignHistoricalPeriod,
          npcContext: {
            name: npcName,
            role: npcRole,
            goal: npcGoal,
            limit: npcLimit,
          },
        }),
      });
      const data = await res.json();
      setNpcResponse(data.content);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingNPC(false);
    }
  };

  // Abrir Modal de Criação com os dados gerados pela IA
  const handleSendAsClue = () => {
    if (generatedHandoutStructured) {
      setInitialClueData({
        title: generatedHandoutStructured.title,
        category: generatedHandoutStructured.category,
        content: generatedHandoutStructured.content,
        historicalNote: generatedHandoutStructured.historicalNote,
      });
    } else {
      setInitialClueData({
        title: 'Despacho Oitocentista Forjado',
        category: 'documento',
        content: generatedHandoutText.replace(/###.*/g, '').trim(),
        historicalNote: 'Documento confidencial gerado pela coxia histórica.',
      });
    }
    setShowCreateClueModal(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end animate-in fade-in">
      <div className="w-full max-w-xl bg-obsidian-900 border-l border-gold-600/60 h-full flex flex-col shadow-2xl">
        {/* Cabeçalho do Drawer */}
        <div className="p-4 border-b border-obsidian-750 flex items-center justify-between bg-obsidian-850">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gold-500/10 border border-gold-500/40 flex items-center justify-center text-gold-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-sm sm:text-base text-parchment-100">
                Escudo do Mestre &amp; Coxia com IA
              </h2>
              <p className="text-[11px] text-parchment-300">
                Exclusivo do Narrador • Segredos ocultos dos jogadores.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas do Escudo do Mestre */}
        <div className="flex overflow-x-auto no-scrollbar border-b border-obsidian-750 bg-obsidian-950 text-xs font-serif font-bold shrink-0">
          <button
            onClick={() => setActiveTab('control')}
            className={`px-3 py-2.5 whitespace-nowrap transition-colors border-b-2 ${
              activeTab === 'control'
                ? 'border-gold-500 text-gold-400 bg-obsidian-850'
                : 'border-transparent text-parchment-300 hover:text-parchment-100'
            }`}
          >
            Cena &amp; Relógio
          </button>
          <button
            onClick={() => setActiveTab('npcs')}
            className={`px-3 py-2.5 whitespace-nowrap transition-colors border-b-2 flex items-center gap-1 ${
              activeTab === 'npcs'
                ? 'border-gold-500 text-gold-400 bg-obsidian-850'
                : 'border-transparent text-parchment-300 hover:text-parchment-100'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-gold-400" />
            <span>NPCs ({npcs.filter((n) => n.status === 'active').length})</span>
          </button>
          <button
            onClick={() => setActiveTab('notes')}
            className={`px-3 py-2.5 whitespace-nowrap transition-colors border-b-2 flex items-center gap-1 ${
              activeTab === 'notes'
                ? 'border-gold-500 text-gold-400 bg-obsidian-850'
                : 'border-transparent text-parchment-300 hover:text-parchment-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-gold-400" />
            <span>Rascunho</span>
          </button>
          <button
            onClick={() => setActiveTab('historian')}
            className={`px-3 py-2.5 whitespace-nowrap transition-colors border-b-2 flex items-center gap-1 ${
              activeTab === 'historian'
                ? 'border-gold-500 text-gold-400 bg-obsidian-850'
                : 'border-transparent text-parchment-300 hover:text-parchment-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-400" />
            <span>Consultor IA</span>
          </button>
          <button
            onClick={() => setActiveTab('handout_factory')}
            className={`px-3 py-2.5 whitespace-nowrap transition-colors border-b-2 flex items-center gap-1 ${
              activeTab === 'handout_factory'
                ? 'border-gold-500 text-gold-400 bg-obsidian-850'
                : 'border-transparent text-parchment-300 hover:text-parchment-100'
            }`}
          >
            <FilePlus className="w-3.5 h-3.5 text-gold-400" />
            <span>Handouts</span>
          </button>
        </div>

        {/* CONTEÚDO DAS ABAS */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ABA 1: CONTROLE DE CENA */}
          {activeTab === 'control' && (
            <div className="space-y-4 text-xs">
              {onOpenCampaignSettings && (
                <button
                  type="button"
                  onClick={() => onOpenCampaignSettings()}
                  className="w-full p-3 rounded-xl bg-gradient-to-r from-gold-500/15 via-obsidian-850 to-gold-500/10 hover:from-gold-500/25 hover:to-gold-500/20 border border-gold-500/50 text-gold-200 flex items-center justify-between gap-2 transition-all shadow-sm"
                >
                  <span className="flex items-center gap-2 min-w-0 font-serif font-bold text-xs sm:text-sm">
                    <Settings className="w-4 h-4 text-gold-400 shrink-0" />
                    <span className="truncate">Configurações da Campanha &amp; Co-Mestres</span>
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-gold-300 bg-obsidian-900/80 border border-gold-500/30 px-2 py-0.5 rounded shrink-0">
                    Abrir
                  </span>
                </button>
              )}

              {/* Título do Capítulo */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2">
                <label className="block font-serif font-bold text-parchment-100">
                  Título do Capítulo Atual
                </label>
                <input
                  type="text"
                  value={chapter.title}
                  onChange={(e) => onUpdateChapter({ title: e.target.value })}
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-parchment-100 focus:outline-none focus:border-gold-500"
                />
              </div>

              {/* Atmosfera Sonora em Execução */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100">
                  <Volume2 className="w-4 h-4 text-gold-500" />
                  <span>Atmosfera Sonora Procedural</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ...HISTORICAL_ATMOSPHERE_PRESETS.map((p) => ({
                      id: p.id,
                      name: p.shortLabel,
                    })),
                    { id: 'silencio', name: 'Silêncio' },
                  ].map((atm) => (
                    <button
                      key={atm.id}
                      onClick={() => onUpdateChapter({ atmosphere: atm.id as AtmosphereType })}
                      className={`p-2 rounded-lg border text-left font-serif transition-colors ${
                        chapter.atmosphere === atm.id
                          ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                          : 'bg-obsidian-800 border-obsidian-700 text-parchment-300 hover:bg-obsidian-750'
                      }`}
                    >
                      {atm.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Relógio do Turno (Pausar, Retomar, 24h, 48h ou Customizado) */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100">
                    <Clock className="w-4 h-4 text-gold-500" />
                    <span>Relógio de Turno (24h / 48h)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateChapter({ isClockPaused: !chapter.isClockPaused })
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-serif font-bold flex items-center gap-1 transition-colors ${
                      chapter.isClockPaused
                        ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-300'
                        : 'bg-amber-950/60 border-amber-600/60 text-amber-300'
                    }`}
                  >
                    {chapter.isClockPaused ? (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Retomar</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pausar</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex gap-2">
                  {[24, 48].map((hours) => (
                    <button
                      key={hours}
                      type="button"
                      onClick={() => {
                        const newEnd = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
                        onUpdateChapter({
                          worldClockDurationHours: hours,
                          worldClockEndsAt: newEnd,
                          isClockPaused: false,
                        });
                      }}
                      className={`flex-1 py-2 rounded-lg border font-mono font-bold transition-colors ${
                        chapter.worldClockDurationHours === hours && !chapter.isClockPaused
                          ? 'bg-gold-500 text-obsidian-950 border-gold-400'
                          : 'bg-obsidian-800 text-parchment-300 border-obsidian-700 hover:bg-obsidian-750'
                      }`}
                    >
                      Iniciar {hours}h
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={customClockHours}
                    onChange={(e) => setCustomClockHours(e.target.value)}
                    className="w-20 bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 font-mono text-parchment-100 text-center focus:outline-none focus:border-gold-500"
                    aria-label="Horas customizadas"
                  />
                  <span className="text-[11px] text-parchment-300/70">horas</span>
                  <button
                    type="button"
                    onClick={() => {
                      const hrs = Math.max(1, Math.min(168, Number(customClockHours) || 24));
                      const newEnd = new Date(Date.now() + hrs * 60 * 60 * 1000).toISOString();
                      onUpdateChapter({
                        worldClockDurationHours: hrs,
                        worldClockEndsAt: newEnd,
                        isClockPaused: false,
                      });
                    }}
                    className="ml-auto px-3 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-300 font-serif font-semibold rounded-lg transition-colors"
                  >
                    Aplicar Prazo Customizado
                  </button>
                </div>
              </div>

              {/* Envio Rápido de Pista Secreta para o Bolso de um Jogador */}
              <div className="bg-crimson-950/30 border border-crimson-700/60 p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-serif font-bold text-crimson-300">
                    <Lock className="w-4 h-4 text-crimson-400" />
                    <span>Enviar Pista Secreta (&ldquo;Meu Bolso&rdquo;)</span>
                  </div>
                  <span className="text-[10px] font-mono text-parchment-300/70">
                    {clues.filter((c) => c.visibility === 'pocket').length} em bolsos
                  </span>
                </div>

                {characters.length === 0 ? (
                  <p className="text-[11px] text-parchment-300/60 italic">
                    Aguarde pelo menos um jogador criar ficha nesta crônica para enviar pistas secretas.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={pocketClueTargetId}
                        onChange={(e) => setPocketClueTargetId(e.target.value)}
                        className="bg-obsidian-850 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-crimson-500"
                      >
                        {characters.map((c) => (
                          <option key={c.id} value={c.id}>
                            Para: {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={pocketClueType}
                        onChange={(e) => setPocketClueType(e.target.value as 'anotacao' | 'carta' | 'documento' | 'objeto')}
                        className="bg-obsidian-850 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-crimson-500"
                      >
                        <option value="anotacao">Bilhete Rápido</option>
                        <option value="carta">Carta Lacrada</option>
                        <option value="documento">Documento Oficial</option>
                        <option value="objeto">Objeto Secreto</option>
                      </select>
                    </div>

                    <input
                      type="text"
                      value={pocketClueTitle}
                      onChange={(e) => setPocketClueTitle(e.target.value)}
                      placeholder="Título secreto da pista *"
                      className="w-full bg-obsidian-850 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-crimson-500"
                    />

                    <textarea
                      rows={2}
                      value={pocketClueContent}
                      onChange={(e) => setPocketClueContent(e.target.value)}
                      placeholder="Conteúdo que só você e o jogador destinatário verão..."
                      className="w-full bg-obsidian-850 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-crimson-500 resize-none"
                    />

                    <button
                      type="button"
                      disabled={
                        isSendingPocketClue ||
                        !pocketClueTargetId ||
                        !pocketClueTitle.trim() ||
                        !pocketClueContent.trim()
                      }
                      onClick={async () => {
                        if (!pocketClueTargetId || !pocketClueTitle.trim() || !pocketClueContent.trim()) return;
                        setIsSendingPocketClue(true);
                        try {
                          await onCreateClue({
                            campaignId: chapter.campaignId,
                            title: pocketClueTitle.trim(),
                            category: pocketClueType,
                            content: pocketClueContent.trim(),
                            visibility: 'pocket',
                            ownerCharacterId: pocketClueTargetId,
                            posX: Math.floor(Math.random() * 160) + 60,
                            posY: Math.floor(Math.random() * 160) + 60,
                          });
                          setPocketClueTitle('');
                          setPocketClueContent('');
                        } finally {
                          setIsSendingPocketClue(false);
                        }
                      }}
                      className="w-full py-2 bg-crimson-800 hover:bg-crimson-700 text-parchment-100 font-serif font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSendingPocketClue ? 'Enviando...' : 'Enviar para o Bolso'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Ritmo Assíncrono: Solicitar Teste 3d6 & Alerta WhatsApp */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100">
                  <Dices className="w-4 h-4 text-gold-500" />
                  <span>Ritmo Assíncrono & Chamada</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRollRequest();
                    }}
                    className="py-2 px-2.5 bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/50 text-gold-300 font-serif font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>Solicitar Teste 3d6</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCopyWhatsAppAlert}
                    className="py-2 px-2.5 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-600/50 text-emerald-300 font-serif font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Alertar WhatsApp</span>
                  </button>
                </div>
              </div>

              {/* Sub-cenas (Locais Paralelos) */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-3">
                <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100">
                  <MapPin className="w-4 h-4 text-gold-500" />
                  <span>Sub-cenas (Locais Paralelos)</span>
                </div>

                {subScenes.length > 0 && (
                  <div className="space-y-1.5">
                    {subScenes.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-2 bg-obsidian-800 border border-obsidian-700 px-2.5 py-2 rounded-lg"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100 truncate">
                            {sub.isPrivate && <Lock className="w-3 h-3 text-crimson-400 shrink-0" />}
                            <span className="truncate">{sub.name}</span>
                          </div>
                          <span className="text-[10px] text-parchment-300/70 block truncate">
                            {sub.participantCharacterIds.length} participante(s) •{' '}
                            {sub.status === 'active' ? 'Ativa' : 'Encerrada'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleSubSceneStatus(
                              sub.id,
                              sub.status === 'active' ? 'closed' : 'active'
                            )
                          }
                          className="px-2 py-1 text-[10px] rounded bg-obsidian-750 hover:bg-obsidian-700 text-parchment-200 border border-obsidian-600 shrink-0"
                        >
                          {sub.status === 'active' ? 'Encerrar' : 'Reabrir'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-obsidian-750">
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="Nome do local (ex: Câmara do Capitão)"
                    className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                  />
                  <input
                    type="text"
                    value={newSubNote}
                    onChange={(e) => setNewSubNote(e.target.value)}
                    placeholder="Nota de ambiente (opcional)"
                    className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                  />
                  <label className="flex items-center gap-2 text-[11px] text-parchment-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newSubPrivate}
                      onChange={(e) => setNewSubPrivate(e.target.checked)}
                      className="rounded border-obsidian-600"
                    />
                    <span>Sub-cena privada (apenas participantes e Mestre enxergam)</span>
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {characters.map((c) => {
                      const selected = newSubParticipants.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setNewSubParticipants((prev) =>
                              selected
                                ? prev.filter((id) => id !== c.id)
                                : [...prev, c.id]
                            )
                          }
                          className={`px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                            selected
                              ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-semibold'
                              : 'bg-obsidian-800 border-obsidian-700 text-parchment-300/70'
                          }`}
                        >
                          {c.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={!newSubName.trim() || isCreatingSub}
                    onClick={async () => {
                      if (!newSubName.trim()) return;
                      setIsCreatingSub(true);
                      try {
                        await onCreateSubScene({
                          chapterId: chapter.id,
                          name: newSubName.trim(),
                          locationNote: newSubNote.trim() || undefined,
                          participantCharacterIds: newSubParticipants,
                          isPrivate: newSubPrivate,
                          status: 'active',
                        });
                        setNewSubName('');
                        setNewSubNote('');
                        setNewSubPrivate(false);
                        setNewSubParticipants([]);
                      } finally {
                        setIsCreatingSub(false);
                      }
                    }}
                    className="w-full py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/50 text-gold-300 font-serif font-bold rounded-lg flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isCreatingSub ? 'Criando...' : 'Criar Sub-cena'}</span>
                  </button>
                </div>
              </div>

              {/* Encerrar Capítulo e Gerar Resumo */}
              <div className="bg-gradient-to-br from-gold-950/40 to-obsidian-850 border border-gold-600/50 p-4 rounded-xl space-y-2">
                <div className="flex items-center gap-1.5 font-serif font-bold text-gold-300">
                  <CheckCircle className="w-4 h-4" />
                  <span>Conclusão & Diário da Crônica</span>
                </div>
                <p className="text-[11px] text-parchment-300 leading-relaxed">
                  Compila automaticamente os turnos mais impactantes, rolagens críticas e evidências desenterradas em um belo pergaminho de fechamento.
                </p>
                <button
                  onClick={() => setShowSummaryModal(true)}
                  className="w-full py-2.5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold rounded-lg shadow-gold-glow transition-all"
                >
                  Encerrar Capítulo & Ver Resumo Oficial
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportDossierModal(true)}
                  className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/50 text-gold-300 font-serif font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Exportar Dossiê (Markdown / PDF)</span>
                </button>
              </div>
            </div>
          )}

          {/* ABA: NPCS DA CRÔNICA */}
          {activeTab === 'npcs' && (
            <div className="space-y-4 text-xs">
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-parchment-100">
                    {editingNpcId ? 'Editar NPC' : 'Novo NPC da Crônica'}
                  </span>
                  {editingNpcId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNpcId(null);
                        setNpcFormName('');
                        setNpcFormTitle('');
                        setNpcFormAppearance('');
                        setNpcFormGoal('');
                        setNpcFormAvatar('');
                      }}
                      className="text-[11px] text-parchment-300 underline"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={npcFormName}
                    onChange={(e) => setNpcFormName(e.target.value)}
                    placeholder="Nome do NPC *"
                    className="bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                  <input
                    type="text"
                    value={npcFormTitle}
                    onChange={(e) => setNpcFormTitle(e.target.value)}
                    placeholder="Título / Ocupação"
                    className="bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                </div>
                <textarea
                  rows={2}
                  value={npcFormAppearance}
                  onChange={(e) => setNpcFormAppearance(e.target.value)}
                  placeholder="Aparência e trejeitos (usado ao apresentar na cena)..."
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-gold-500 resize-none"
                />
                <textarea
                  rows={2}
                  value={npcFormGoal}
                  onChange={(e) => setNpcFormGoal(e.target.value)}
                  placeholder="Objetivo oculto / segredo (só você vê)..."
                  className="w-full bg-crimson-950/30 border border-crimson-800/60 rounded-lg px-2.5 py-1.5 text-red-100 focus:outline-none focus:border-crimson-500 resize-none"
                />
                <PortraitSelector
                  value={npcFormAvatar}
                  onChange={setNpcFormAvatar}
                  campaignId={chapter.campaignId}
                  compact
                />
                <button
                  type="button"
                  disabled={!npcFormName.trim() || isSavingNpc}
                  onClick={async () => {
                    if (!npcFormName.trim()) return;
                    setIsSavingNpc(true);
                    try {
                      if (editingNpcId) {
                        await onUpdateNpc(editingNpcId, {
                          campaignId: chapter.campaignId,
                          name: npcFormName.trim(),
                          titleRole: npcFormTitle.trim(),
                          appearance: npcFormAppearance.trim(),
                          hiddenGoal: npcFormGoal.trim(),
                          avatarUrl: npcFormAvatar || undefined,
                        });
                        setEditingNpcId(null);
                      } else {
                        await onCreateNpc({
                          campaignId: chapter.campaignId,
                          name: npcFormName.trim(),
                          titleRole: npcFormTitle.trim(),
                          appearance: npcFormAppearance.trim(),
                          hiddenGoal: npcFormGoal.trim(),
                          avatarUrl: npcFormAvatar || undefined,
                          status: 'active',
                        });
                      }
                      setNpcFormName('');
                      setNpcFormTitle('');
                      setNpcFormAppearance('');
                      setNpcFormGoal('');
                      setNpcFormAvatar('');
                    } finally {
                      setIsSavingNpc(false);
                    }
                  }}
                  className="w-full py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold rounded-lg transition-colors disabled:opacity-40"
                >
                  {isSavingNpc
                    ? 'Salvando...'
                    : editingNpcId
                    ? 'Atualizar NPC'
                    : 'Adicionar NPC ao Escudo'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={npcSearch}
                  onChange={(e) => setNpcSearch(e.target.value)}
                  placeholder="Filtrar NPCs..."
                  className="flex-1 bg-obsidian-850 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-gold-500"
                />
                <div className="flex bg-obsidian-950 rounded-lg p-0.5 border border-obsidian-800">
                  {(['active', 'archived'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNpcFilter(st)}
                      className={`px-2.5 py-1 rounded text-[11px] font-serif ${
                        npcFilter === st
                          ? 'bg-gold-500 text-obsidian-950 font-bold'
                          : 'text-parchment-300/70'
                      }`}
                    >
                      {st === 'active' ? 'Ativos' : 'Arquivados'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {npcs
                  .filter(
                    (n) =>
                      n.status === npcFilter &&
                      (!npcSearch.trim() ||
                        n.name.toLowerCase().includes(npcSearch.toLowerCase()) ||
                        n.titleRole.toLowerCase().includes(npcSearch.toLowerCase()))
                  )
                  .map((npc) => (
                    <div
                      key={npc.id}
                      className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {npc.avatarUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={npc.avatarUrl}
                              alt={npc.name}
                              className="w-9 h-9 rounded-full object-cover border border-gold-500/60 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <h4 className="font-serif font-bold text-sm text-parchment-100 truncate">
                              {npc.name}
                            </h4>
                            {npc.titleRole && (
                              <span className="text-[11px] text-gold-400 block truncate">
                                {npc.titleRole}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNpcId(npc.id);
                              setNpcFormName(npc.name);
                              setNpcFormTitle(npc.titleRole);
                              setNpcFormAppearance(npc.appearance);
                              setNpcFormGoal(npc.hiddenGoal);
                              setNpcFormAvatar(npc.avatarUrl || '');
                            }}
                            className="p-1.5 rounded bg-obsidian-800 hover:bg-obsidian-750 text-parchment-300"
                            title="Editar NPC"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateNpc(npc.id, {
                                campaignId: chapter.campaignId,
                                status: npc.status === 'active' ? 'archived' : 'active',
                              })
                            }
                            className="p-1.5 rounded bg-obsidian-800 hover:bg-obsidian-750 text-parchment-300"
                            title={npc.status === 'active' ? 'Arquivar NPC' : 'Reativar NPC'}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {npc.appearance && (
                        <p className="text-[11px] text-parchment-200/80 leading-relaxed">
                          <strong className="text-parchment-100">Aparência:</strong> {npc.appearance}
                        </p>
                      )}
                      {npc.hiddenGoal && (
                        <p className="text-[11px] text-red-200/90 bg-crimson-950/40 border border-crimson-800/50 rounded-lg px-2.5 py-1.5">
                          <strong>Objetivo Oculto:</strong> {npc.hiddenGoal}
                        </p>
                      )}

                      {npc.status === 'active' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await onIntroduceNpc(npc);
                            onClose();
                          }}
                          className="w-full py-1.5 bg-obsidian-800 hover:bg-gold-500 hover:text-obsidian-950 border border-gold-600/40 text-gold-300 font-serif font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Apresentar na Cena (1 clique)</span>
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ABA: RASCUNHO PRIVADO DO MESTRE */}
          {activeTab === 'notes' && (
            <div className="space-y-3 text-xs h-full flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif font-bold text-sm text-gold-400">
                    Bloco de Rascunho Privado
                  </h3>
                  <p className="text-[11px] text-parchment-300/70">
                    Invisível para jogadores. Ideal para cenas futuras, segredos e ganchos.
                  </p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-obsidian-850 border border-obsidian-700 text-parchment-300 flex items-center gap-1 shrink-0">
                  {notesSaveStatus === 'saving' && 'Salvando...'}
                  {notesSaveStatus === 'saved' && (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-300">Salvo</span>
                    </>
                  )}
                  {notesSaveStatus === 'error' && (
                    <span className="text-crimson-400">Erro ao salvar</span>
                  )}
                  {notesSaveStatus === 'idle' && 'Auto-save ativo'}
                </span>
              </div>

              <textarea
                value={gmNotesDraft}
                onChange={(e) => handleGmNotesChange(e.target.value)}
                placeholder="Anote aqui segredos da trama, ideias de sub-cenas, pistas que pretende soltar no próximo capítulo..."
                className="flex-1 min-h-[320px] w-full bg-obsidian-850 border border-gold-600/40 focus:border-gold-500 rounded-xl p-3.5 text-xs sm:text-sm text-parchment-100 leading-relaxed focus:outline-none resize-none"
              />
            </div>
          )}

          {/* ABA 2: ASSISTENTE DO MESTRE & ORÁCULO DE ANANSI */}
          {activeTab === 'historian' && (
            <div className="flex flex-col h-full space-y-3">
              {/* Sub-navegação entre Oráculo, Geradores e Chat Historiador */}
              <div className="grid grid-cols-3 gap-1 bg-obsidian-950 border border-obsidian-750 p-1 rounded-xl text-[11px] font-serif font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => setAiSubMode('oracle')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1 ${
                    aiSubMode === 'oracle'
                      ? 'bg-gold-500 text-obsidian-950'
                      : 'text-parchment-300 hover:bg-obsidian-850'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Oráculo IA</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiSubMode('generators')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1 ${
                    aiSubMode === 'generators'
                      ? 'bg-gold-500 text-obsidian-950'
                      : 'text-parchment-300 hover:bg-obsidian-850'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Geradores</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiSubMode('chat')}
                  className={`py-1.5 px-2 rounded-lg transition-colors flex items-center justify-center gap-1 ${
                    aiSubMode === 'chat'
                      ? 'bg-gold-500 text-obsidian-950'
                      : 'text-parchment-300 hover:bg-obsidian-850'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Historiador</span>
                </button>
              </div>

              {aiSubMode === 'oracle' ? (
                <OracleChatPanel
                  campaignId={chapter.campaignId}
                  campaignTitle={campaignTitle}
                  historicalPeriod={campaignHistoricalPeriod}
                  eraPresetId={eraPresetId}
                  characters={characters}
                  npcs={npcs}
                  clues={clues}
                  connectionsCount={connectionsCount}
                  onCreateNpc={onCreateNpc}
                  onCreateWebThread={onCreateWebThread}
                  onAddCustomQuality={onAddCustomQuality}
                  onAppendToGmNotes={async (noteText) => {
                    const updatedNotes = gmNotesDraft
                      ? `${gmNotesDraft}\n\n${noteText}`
                      : noteText;
                    setGmNotesDraft(updatedNotes);
                    await onSaveGmNotes(updatedNotes);
                    setNotesSaveStatus('saved');
                  }}
                />
              ) : aiSubMode === 'generators' ? (
                <div className="space-y-3 text-xs">
                  {/* 1. Gerador de Nomes Oitocentistas */}
                  <div className="bg-obsidian-850 border border-obsidian-750 p-3 rounded-xl space-y-2">
                    <span className="font-serif font-bold text-gold-300 block">
                      1. Nomes Oitocentistas (Rio &amp; Lisboa, 1808)
                    </span>
                    <div className="flex gap-2">
                      <select
                        value={genSocialClass}
                        onChange={(e) => setGenSocialClass(e.target.value as SocialClass1808)}
                        className="flex-1 bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-gold-500"
                      >
                        <option value="nobreza">Nobreza &amp; Corte</option>
                        <option value="clero">Clero &amp; Conventos</option>
                        <option value="povo">Marinheiros &amp; Povo</option>
                        <option value="estrangeiros">Estrangeiros &amp; Emissários</option>
                      </select>
                      <button
                        type="button"
                        disabled={isGenerating1808}
                        onClick={() => handleRunGmGenerator('names', genSocialClass)}
                        className="px-3 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold shrink-0 disabled:opacity-50"
                      >
                        Gerar Nomes
                      </button>
                    </div>
                  </div>

                  {/* 2. Gerador de Locais de 1808 */}
                  <div className="bg-obsidian-850 border border-obsidian-750 p-3 rounded-xl space-y-2">
                    <span className="font-serif font-bold text-gold-300 block">
                      2. Descrições Sensoriais de Locais (1808)
                    </span>
                    <div className="flex gap-2">
                      <select
                        value={genLocationKind}
                        onChange={(e) => setGenLocationKind(e.target.value as LocationKind1808)}
                        className="flex-1 bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-parchment-100 focus:outline-none focus:border-gold-500"
                      >
                        <option value="cais">Cais / Porto</option>
                        <option value="taverna">Taverna / Estalagem</option>
                        <option value="corte">Salão da Corte</option>
                        <option value="viela">Viela Colonial</option>
                        <option value="convento">Igreja / Convento</option>
                      </select>
                      <button
                        type="button"
                        disabled={isGenerating1808}
                        onClick={() => handleRunGmGenerator('location', genLocationKind)}
                        className="px-3 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold shrink-0 disabled:opacity-50"
                      >
                        Gerar Local
                      </button>
                    </div>
                  </div>

                  {/* 3. Gerador de Ganchos de NPCs / Rumores */}
                  <div className="bg-obsidian-850 border border-obsidian-750 p-3 rounded-xl flex items-center justify-between gap-2">
                    <div>
                      <span className="font-serif font-bold text-gold-300 block">
                        3. Ganchos de NPCs &amp; Rumores
                      </span>
                      <span className="text-[11px] text-parchment-300/75">
                        Conspirações de alfândega, cifras e contatos na cidade.
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isGenerating1808}
                      onClick={() => handleRunGmGenerator('rumor')}
                      className="px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-gold-500/60 text-gold-300 font-serif font-bold shrink-0 disabled:opacity-50"
                    >
                      Gerar Gancho
                    </button>
                  </div>

                  {/* Resultado Gerado + Ações de 1 Clique */}
                  {isGenerating1808 && (
                    <div className="p-3 bg-obsidian-850 rounded-xl text-xs text-gold-400 font-serif animate-pulse text-center">
                      Consultando almanaques do Rio de Janeiro e Lisboa (1808)...
                    </div>
                  )}

                  {!isGenerating1808 && genOutput && (
                    <div className="bg-obsidian-950 border border-gold-600/50 rounded-xl p-3.5 space-y-2.5 shadow-md">
                      <span className="text-[11px] font-serif font-bold uppercase tracking-wider text-gold-400 block">
                        {genOutput.title}
                      </span>
                      <p className="text-xs text-parchment-100 whitespace-pre-line leading-relaxed">
                        {genOutput.content}
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-obsidian-800">
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== 'undefined') {
                              navigator.clipboard.writeText(
                                `${genOutput.title}\n\n${genOutput.content}`
                              );
                              setCopiedGen(true);
                              setTimeout(() => setCopiedGen(false), 2000);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-600 text-parchment-100 font-serif font-bold text-[11px] flex items-center gap-1"
                        >
                          {copiedGen ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedGen ? 'Copiado!' : 'Copiar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const appended = `${gmNotesDraft ? `${gmNotesDraft.trimEnd()}\n\n` : ''}[${genOutput.title}]\n${genOutput.content}`;
                            handleGmNotesChange(appended);
                            setActiveTab('notes');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-gold-600/40 text-gold-300 font-serif font-bold text-[11px] flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Enviar p/ Rascunho</span>
                        </button>

                        {genOutput.npcDraft && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNpcId(null);
                              setNpcFormName(genOutput.npcDraft!.name);
                              setNpcFormTitle(genOutput.npcDraft!.titleRole);
                              setNpcFormAppearance(genOutput.npcDraft!.appearance);
                              setNpcFormGoal(genOutput.npcDraft!.hiddenGoal);
                              setNpcFormAvatar('');
                              setActiveTab('npcs');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-[11px] flex items-center gap-1"
                          >
                            <Users className="w-3 h-3" />
                            <span>Criar NPC</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[400px] pr-1">
                    {historianChat.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl text-xs leading-relaxed ${
                          msg.role === 'gm'
                            ? 'bg-obsidian-800 border border-gold-600/40 text-parchment-100 ml-4'
                            : 'bg-obsidian-850 border border-obsidian-750 text-parchment-200 mr-4 font-serif'
                        }`}
                      >
                        <div className="font-bold text-[10px] text-gold-400 uppercase tracking-wider mb-1">
                          {msg.role === 'gm' ? 'Você (Mestre)' : 'Historiador da Coxia'}
                        </div>
                        <p className="whitespace-pre-line">{msg.text}</p>
                        {msg.isSimulated && (
                          <span className="block text-[9px] text-parchment-300/40 mt-1 italic">
                            Resposta histórica de época (modo simulado)
                          </span>
                        )}
                      </div>
                    ))}
                    {isLoadingHistorian && (
                      <div className="p-3 bg-obsidian-850 rounded-xl text-xs text-gold-400 font-serif animate-pulse">
                        Consultando anais do Tejo e documentos de 1808...
                      </div>
                    )}
                  </div>

                  {/* Sugestões de Dúvidas Rápidas */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {['Moeda em 1808?', 'Como era o selo de cera?', 'Comida e água na travessia?'].map(
                      (sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => setHistorianQuery(sug)}
                          className="px-2 py-1 text-[10px] bg-obsidian-800 hover:bg-obsidian-750 text-parchment-300 rounded border border-obsidian-700 transition-colors"
                        >
                          {sug}
                        </button>
                      )
                    )}
                  </div>

                  {/* Input de Pergunta */}
                  <form onSubmit={handleAskHistorian} className="flex gap-2 pt-2 border-t border-obsidian-750">
                    <input
                      type="text"
                      value={historianQuery}
                      onChange={(e) => setHistorianQuery(e.target.value)}
                      placeholder="Ex: Como se tratava um nobre fidalgo em 1808?"
                      className="flex-1 bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500 placeholder-parchment-300/40"
                    />
                    <button
                      type="submit"
                      disabled={!historianQuery.trim() || isLoadingHistorian}
                      className="px-3 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 rounded-lg font-serif font-bold text-xs shadow-gold-glow disabled:opacity-40"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* ABA 3: FÁBRICA DE HANDOUTS & NPCS EM COLEIRA CURTA */}
          {activeTab === 'handout_factory' && (
            <div className="space-y-5 text-xs">
              {/* Seção 1: Redação de Handout de Época */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100">
                  <FilePlus className="w-4 h-4 text-gold-500" />
                  <span>Gerador de Handouts Históricos</span>
                </div>
                <textarea
                  rows={2}
                  value={handoutPrompt}
                  onChange={(e) => setHandoutPrompt(e.target.value)}
                  placeholder="Ex: Bilhete apressado de um marinheiro alertando sobre caixas trocadas no porão..."
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg p-2.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500 resize-none"
                />
                <button
                  onClick={handleGenerateHandout}
                  disabled={isLoadingHandout || !handoutPrompt.trim()}
                  className="w-full py-2 bg-obsidian-750 hover:bg-obsidian-700 border border-gold-600/40 text-gold-400 font-serif font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isLoadingHandout ? 'Redigindo em estilo oitocentista...' : 'Redigir Documento com IA'}</span>
                </button>

                {generatedHandoutText && (
                  <div className="mt-3 bg-parchment-100 text-parchment-900 p-3 rounded-xl border border-gold-600 space-y-2">
                    <pre className="font-serif text-[11px] whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                      {generatedHandoutText}
                    </pre>
                    <button
                      onClick={handleSendAsClue}
                      className="w-full py-1.5 bg-crimson-700 hover:bg-crimson-600 text-parchment-100 font-serif font-bold rounded-lg text-xs transition-colors"
                    >
                      Transferir direto para Nova Pista
                    </button>
                  </div>
                )}
              </div>

              {/* Seção 2: Atuação de NPC em Coleira Curta */}
              <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-center gap-1.5 font-serif font-bold text-parchment-100">
                  <Users className="w-4 h-4 text-gold-500" />
                  <span>NPC em Coleira Curta (Assistente de Interpretação)</span>
                </div>
                <p className="text-[11px] text-parchment-300">
                  Simula uma fala rápida respeitando rigidamente os limites impostos pelo Mestre.
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-parchment-300 block mb-0.5">Nome do NPC</label>
                    <input
                      type="text"
                      value={npcName}
                      onChange={(e) => setNpcName(e.target.value)}
                      className="w-full bg-obsidian-800 border border-obsidian-600 rounded p-1.5 text-[11px] text-parchment-100"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-parchment-300 block mb-0.5">Papel / Ofício</label>
                    <input
                      type="text"
                      value={npcRole}
                      onChange={(e) => setNpcRole(e.target.value)}
                      className="w-full bg-obsidian-800 border border-obsidian-600 rounded p-1.5 text-[11px] text-parchment-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-crimson-400 block mb-0.5">Limite Inviolável do NPC</label>
                  <input
                    type="text"
                    value={npcLimit}
                    onChange={(e) => setNpcLimit(e.target.value)}
                    placeholder="Ex: Não revelar quem tem a chave do caixote"
                    className="w-full bg-crimson-950/60 border border-crimson-800 rounded p-1.5 text-[11px] text-red-200"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-parchment-300 block mb-0.5">Ação do Jogador</label>
                  <input
                    type="text"
                    value={npcPrompt}
                    onChange={(e) => setNpcPrompt(e.target.value)}
                    className="w-full bg-obsidian-800 border border-obsidian-600 rounded p-1.5 text-[11px] text-parchment-100"
                  />
                </div>

                <button
                  onClick={handleSimulateNPC}
                  disabled={isLoadingNPC}
                  className="w-full py-1.5 bg-obsidian-750 hover:bg-obsidian-700 border border-obsidian-600 text-parchment-200 rounded font-serif text-xs transition-colors"
                >
                  {isLoadingNPC ? 'Operando NPC...' : 'Gerar Fala de Época do NPC'}
                </button>

                {npcResponse && (
                  <div className="bg-obsidian-900 border border-gold-600/40 p-3 rounded-lg text-xs font-serif leading-relaxed text-parchment-100 whitespace-pre-line">
                    {npcResponse}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Criação de Pistas Preenchido ou Manual */}
      <CreateClueModal
        isOpen={showCreateClueModal}
        onClose={() => setShowCreateClueModal(false)}
        campaignId={chapter.campaignId}
        characters={characters}
        initialData={initialClueData}
        onCreateClue={onCreateClue}
      />

      {/* Modal de Síntese Oficial do Capítulo */}
      <ChapterSummaryModal
        isOpen={showSummaryModal}
        onClose={() => setShowSummaryModal(false)}
        campaignTitle={campaignTitle}
        historicalPeriod={campaignHistoricalPeriod}
        chapter={chapter}
        characters={characters}
        entries={entries}
        clues={clues}
        onCloseAndOpenNextChapter={onCloseAndOpenNextChapter}
      />

      {/* Modal de Exportação do Dossiê (Markdown / PDF) */}
      <ExportDossierModal
        isOpen={showExportDossierModal}
        onClose={() => setShowExportDossierModal(false)}
        campaignTitle={campaignTitle}
        historicalPeriod={campaignHistoricalPeriod}
        chapter={chapter}
        characters={characters}
        entries={entries}
        clues={clues}
      />
    </div>
  );
};
