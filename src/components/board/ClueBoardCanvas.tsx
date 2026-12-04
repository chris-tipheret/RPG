'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActiveUserSession,
  BoardConnection,
  CampaignNpc,
  Character,
  Clue,
  ClueCategory,
  StickyNote,
  WebNodeType,
  WebThreadColor,
} from '@/types/game';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { ClueCard, CLUE_CATEGORY_META } from './ClueCard';
import { StickyNoteModal } from './StickyNoteModal';
import {
  EyeOff,
  FileQuestion,
  GitBranch,
  ListTree,
  Lock,
  Network,
  Pencil,
  Pin,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

export interface ClueBoardCanvasProps {
  clues: Clue[];
  stickyNotes: StickyNote[];
  boardConnections: BoardConnection[];
  activeSession: ActiveUserSession;
  npcs?: CampaignNpc[];
  characters?: Character[];
  highlightedNodeId?: string | null;
  onPinClueToBoard: (clueId: string) => Promise<void>;
  onUpdateClue?: (clueId: string, updates: Partial<Clue>) => Promise<void>;
  onDeleteClue?: (clueId: string) => Promise<void>;
  onCreateStickyNote: (text: string, color: 'yellow' | 'blue') => Promise<void>;
  onUpdateStickyNote?: (noteId: string, updates: Partial<StickyNote>) => Promise<void>;
  onDeleteStickyNote: (noteId: string) => Promise<void>;
  onCreateConnection: (
    fromId: string,
    toId: string,
    label?: string,
    meta?: {
      fromType?: WebNodeType;
      toType?: WebNodeType;
      threadColor?: WebThreadColor;
      isSecret?: boolean;
    }
  ) => Promise<void>;
  onDeleteConnection: (connId: string) => Promise<void>;
  onOpenCreateClueModal?: () => void;
}

interface WebNode {
  id: string;
  type: WebNodeType;
  label: string;
  subtitle?: string;
  x: number;
  y: number;
  clue?: Clue;
}

interface NodeRef {
  id: string;
  type: WebNodeType;
  label: string;
}

const THREAD_COLOR_META: Record<
  WebThreadColor,
  {
    label: string;
    meaning: string;
    stroke: string;
    badgeClass: string;
    dotClass: string;
    pillActiveClass: string;
  }
> = {
  gold: {
    label: 'Dourado',
    meaning: 'Vínculo / Aliança',
    stroke: '#D4AF37',
    badgeClass: 'bg-gold-500/15 text-gold-300 border-gold-500/45',
    dotClass: 'bg-[#D4AF37]',
    pillActiveClass: 'bg-gold-500/20 border-gold-400 text-gold-200 ring-1 ring-gold-400/60',
  },
  crimson: {
    label: 'Carmesim',
    meaning: 'Suspeita / Conflito',
    stroke: '#C93B3B',
    badgeClass: 'bg-crimson-900/45 text-red-300 border-crimson-500/50',
    dotClass: 'bg-[#C93B3B]',
    pillActiveClass: 'bg-crimson-900/50 border-crimson-500 text-red-200 ring-1 ring-crimson-500/60',
  },
  amber: {
    label: 'Âmbar',
    meaning: 'Segredo / Oculto',
    stroke: '#F59E0B',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/45',
    dotClass: 'bg-[#F59E0B]',
    pillActiveClass: 'bg-amber-500/20 border-amber-400 text-amber-200 ring-1 ring-amber-400/60',
  },
};

const NODE_TYPE_META: Record<
  WebNodeType,
  {
    shortLabel: string;
    fill: string;
    stroke: string;
    accent: string;
    textColor: string;
    chipClass: string;
  }
> = {
  clue: {
    shortLabel: 'Pista',
    fill: '#1E1A12',
    stroke: '#D4AF37',
    accent: '#F3E7C9',
    textColor: '#F5ECD8',
    chipClass: 'bg-gold-500/15 text-gold-300 border-gold-500/40',
  },
  npc: {
    shortLabel: 'NPC',
    fill: '#21180B',
    stroke: '#F59E0B',
    accent: '#FBBF24',
    textColor: '#FDE68A',
    chipClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  },
  character: {
    shortLabel: 'PJ',
    fill: '#0D211C',
    stroke: '#10B981',
    accent: '#38BDF8',
    textColor: '#A7F3D0',
    chipClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
};

const SVG_WIDTH = 800;
const SVG_HEIGHT = 560;
const SVG_CX = SVG_WIDTH / 2;
const SVG_CY = SVG_HEIGHT / 2;

function truncateLabel(text: string, maxLen = 18): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

function encodeNodeRef(type: WebNodeType, id: string): string {
  return `${type}::${id}`;
}

function decodeNodeRef(encoded: string): { type: WebNodeType; id: string } | null {
  const sepIndex = encoded.indexOf('::');
  if (sepIndex <= 0) return null;
  const type = encoded.slice(0, sepIndex) as WebNodeType;
  const id = encoded.slice(sepIndex + 2);
  if (!id || (type !== 'clue' && type !== 'npc' && type !== 'character')) return null;
  return { type, id };
}

function placeRingNodes(
  items: Array<{ id: string; type: WebNodeType; label: string; subtitle?: string; clue?: Clue }>,
  rx: number,
  ry: number,
  startAngle = -Math.PI / 2,
  alternateOffset = 0
): WebNode[] {
  const count = items.length;
  if (count === 0) return [];
  return items.map((item, idx) => {
    const angle = startAngle + (idx * Math.PI * 2) / count;
    const delta = alternateOffset !== 0 && idx % 2 === 1 ? alternateOffset : 0;
    const x = Math.max(82, Math.min(SVG_WIDTH - 82, SVG_CX + Math.cos(angle) * (rx + delta)));
    const y = Math.max(66, Math.min(SVG_HEIGHT - 74, SVG_CY + Math.sin(angle) * (ry + delta * 0.7)));
    return { ...item, x, y };
  });
}

function computeRadialWebNodes(
  boardClues: Clue[],
  activeNpcs: CampaignNpc[],
  characters: Character[]
): WebNode[] {
  const clueItems = boardClues.map((c) => ({
    id: c.id,
    type: 'clue' as WebNodeType,
    label: c.title,
    subtitle: CLUE_CATEGORY_META[c.category]?.shortLabel || 'Pista',
    clue: c,
  }));

  const actorItems = [
    ...characters.map((ch) => ({
      id: ch.id,
      type: 'character' as WebNodeType,
      label: ch.name,
      subtitle: ch.historicalConcept,
    })),
    ...activeNpcs.map((npc) => ({
      id: npc.id,
      type: 'npc' as WebNodeType,
      label: npc.name,
      subtitle: npc.titleRole,
    })),
  ];

  const totalCount = clueItems.length + actorItems.length;
  if (totalCount === 0) return [];

  if (totalCount === 1) {
    const sole = actorItems[0] || clueItems[0];
    return [{ ...sole, x: SVG_CX, y: SVG_CY }];
  }

  // Apenas pistas no mural (ou apenas atores): distribui de forma limpa em 1 ou 2 anéis
  if (actorItems.length === 0) {
    if (clueItems.length <= 9) {
      return placeRingNodes(clueItems, 235, 165);
    }
    const innerCount = Math.ceil(clueItems.length * 0.35);
    const inner = clueItems.slice(0, innerCount);
    const outer = clueItems.slice(innerCount);
    return [
      ...placeRingNodes(inner, 130, 95, -Math.PI / 2),
      ...placeRingNodes(outer, 295, 200, -Math.PI / 2 + Math.PI / outer.length, 20),
    ];
  }

  if (clueItems.length === 0) {
    return placeRingNodes(actorItems, 215, 150);
  }

  // Arranjo radial completo: Atores (PJs + NPCs) no anel interno, Pistas no anel externo
  const innerRx = actorItems.length > 7 ? 165 : 138;
  const innerRy = actorItems.length > 7 ? 118 : 98;
  const outerRx = clueItems.length > 10 ? 305 : 285;
  const outerRy = clueItems.length > 10 ? 205 : 192;

  return [
    ...placeRingNodes(actorItems, innerRx, innerRy, -Math.PI / 2),
    ...placeRingNodes(
      clueItems,
      outerRx,
      outerRy,
      -Math.PI / 2 + Math.PI / Math.max(clueItems.length, 2),
      clueItems.length > 12 ? 22 : 0
    ),
  ];
}

export const ClueBoardCanvas: React.FC<ClueBoardCanvasProps> = ({
  clues,
  stickyNotes,
  boardConnections,
  activeSession,
  npcs = [],
  characters = [],
  highlightedNodeId = null,
  onPinClueToBoard,
  onUpdateClue,
  onDeleteClue,
  onCreateStickyNote,
  onUpdateStickyNote,
  onDeleteStickyNote,
  onCreateConnection,
  onDeleteConnection,
  onOpenCreateClueModal,
}) => {
  const isGM = activeSession.role === 'gm';

  const [currentSubTab, setCurrentSubTab] = useState<'board' | 'pocket'>('board');
  const [boardViewMode, setBoardViewMode] = useState<'web' | 'list'>('web');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ClueCategory>('all');
  const [showStickyModal, setShowStickyModal] = useState(false);
  const [selectedClueForModal, setSelectedClueForModal] = useState<Clue | null>(null);
  const [isEditingClue, setIsEditingClue] = useState(false);
  const [editClueTitle, setEditClueTitle] = useState('');
  const [editClueContent, setEditClueContent] = useState('');
  const [confirmDeleteClueId, setConfirmDeleteClueId] = useState<string | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteText, setEditNoteText] = useState('');
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);
  const [confirmDeleteConnId, setConfirmDeleteConnId] = useState<string | null>(null);

  // Nó selecionado no inspetor do SVG
  const [inspectedNodeId, setInspectedNodeId] = useState<string | null>(null);

  // Fluxo de Ligar Pontos / Novo Fio
  const [isConnectionMode, setIsConnectionMode] = useState(false);
  const [firstSelectedNode, setFirstSelectedNode] = useState<NodeRef | null>(null);
  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [connFromEncoded, setConnFromEncoded] = useState<string>('');
  const [connToEncoded, setConnToEncoded] = useState<string>('');
  const [connectionLabel, setConnectionLabel] = useState('');
  const [threadColor, setThreadColor] = useState<WebThreadColor>('crimson');
  const [isSecretThread, setIsSecretThread] = useState(false);
  const [isSubmittingConnection, setIsSubmittingConnection] = useState(false);

  // Pistas públicas do mural vs. pistas no bolso do personagem ativo
  const boardClues = useMemo(
    () => clues.filter((c) => c.visibility === 'board'),
    [clues]
  );

  const pocketClues = useMemo(
    () =>
      clues.filter(
        (c) =>
          c.visibility === 'pocket' &&
          (isGM || c.ownerCharacterId === activeSession.characterId)
      ),
    [clues, isGM, activeSession.characterId]
  );

  const activeNpcs = useMemo(
    () => npcs.filter((n) => n.status === 'active'),
    [npcs]
  );

  // Jogadores nunca veem conexões secretas
  const visibleConnections = useMemo(
    () => boardConnections.filter((conn) => isGM || !conn.isSecret),
    [boardConnections, isGM]
  );

  const filteredBoardClues = useMemo(
    () =>
      categoryFilter === 'all'
        ? boardClues
        : boardClues.filter((c) => c.category === categoryFilter),
    [boardClues, categoryFilter]
  );

  const webNodes = useMemo(
    () => computeRadialWebNodes(boardClues, activeNpcs, characters),
    [boardClues, activeNpcs, characters]
  );

  const webNodeMap = useMemo(() => {
    const map = new Map<string, WebNode>();
    for (const node of webNodes) {
      map.set(node.id, node);
    }
    return map;
  }, [webNodes]);

  // Se highlightedNodeId vier de fora (ex.: clique em @menção no feed), foca na Teia Interativa
  useEffect(() => {
    if (!highlightedNodeId) return;
    setCurrentSubTab('board');
    setBoardViewMode('web');
    setInspectedNodeId(highlightedNodeId);
  }, [highlightedNodeId]);

  const resolveNodeDetails = (id: string, hintType?: WebNodeType): NodeRef => {
    const onWeb = webNodeMap.get(id);
    if (onWeb) {
      return { id: onWeb.id, type: onWeb.type, label: onWeb.label };
    }
    const matchingNpc = npcs.find((n) => n.id === id);
    if (matchingNpc && (!hintType || hintType === 'npc')) {
      return { id: matchingNpc.id, type: 'npc', label: matchingNpc.name };
    }
    const matchingChar = characters.find((ch) => ch.id === id);
    if (matchingChar && (!hintType || hintType === 'character')) {
      return { id: matchingChar.id, type: 'character', label: matchingChar.name };
    }
    const matchingClue = clues.find(
      (c) =>
        c.id === id &&
        (c.visibility === 'board' || isGM || c.ownerCharacterId === activeSession.characterId)
    );
    if (matchingClue) {
      return { id: matchingClue.id, type: 'clue', label: matchingClue.title };
    }
    return {
      id,
      type: hintType || 'clue',
      label: 'Elemento oculto',
    };
  };

  const categoryFilterOptions: Array<{ key: 'all' | ClueCategory; label: string; count: number }> = [
    { key: 'all', label: 'Todas', count: boardClues.length },
    ...(['carta', 'documento', 'anotacao', 'objeto', 'retrato'] as ClueCategory[]).map((cat) => ({
      key: cat,
      label: CLUE_CATEGORY_META[cat].shortLabel,
      count: boardClues.filter((c) => c.category === cat).length,
    })),
  ];

  const resetConnectionDraft = () => {
    setIsConnectionMode(false);
    setFirstSelectedNode(null);
    setShowConnectionModal(false);
    setConnFromEncoded('');
    setConnToEncoded('');
    setConnectionLabel('');
    setThreadColor('crimson');
    setIsSecretThread(false);
  };

  const openNewConnectionModal = (presetFrom?: NodeRef, presetTo?: NodeRef) => {
    const defaultFrom =
      presetFrom ||
      (webNodes[0] ? { id: webNodes[0].id, type: webNodes[0].type, label: webNodes[0].label } : undefined);
    const defaultTo =
      presetTo ||
      (webNodes[1] && webNodes[1].id !== defaultFrom?.id
        ? { id: webNodes[1].id, type: webNodes[1].type, label: webNodes[1].label }
        : undefined);

    setConnFromEncoded(defaultFrom ? encodeNodeRef(defaultFrom.type, defaultFrom.id) : '');
    setConnToEncoded(defaultTo ? encodeNodeRef(defaultTo.type, defaultTo.id) : '');
    setConnectionLabel('');
    setThreadColor('crimson');
    setIsSecretThread(false);
    setShowConnectionModal(true);
  };

  // Seleção por clique (ClueCard ou Nó do SVG)
  const handleSelectNodeForConnection = (node: NodeRef) => {
    if (!firstSelectedNode) {
      setFirstSelectedNode(node);
      return;
    }
    if (firstSelectedNode.id === node.id && firstSelectedNode.type === node.type) {
      setFirstSelectedNode(null);
      return;
    }
    setIsConnectionMode(false);
    openNewConnectionModal(firstSelectedNode, node);
    setFirstSelectedNode(null);
  };

  const handleSelectClueCardForConnection = (clueId: string) => {
    const clue = boardClues.find((c) => c.id === clueId);
    handleSelectNodeForConnection({
      id: clueId,
      type: 'clue',
      label: clue?.title || 'Pista',
    });
  };

  const handleOpenClue = (clue: Clue) => {
    try {
      getAtmosphereEngine().playParchmentOpen();
    } catch {}
    setSelectedClueForModal(clue);
  };

  const handlePinClueWithSound = async (clueId: string) => {
    try {
      getAtmosphereEngine().playWaxSealStamp();
    } catch {}
    await onPinClueToBoard(clueId);
  };

  const handleConfirmConnection = async () => {
    const fromParsed = decodeNodeRef(connFromEncoded);
    const toParsed = decodeNodeRef(connToEncoded);
    if (!fromParsed || !toParsed) return;
    if (fromParsed.id === toParsed.id && fromParsed.type === toParsed.type) return;

    setIsSubmittingConnection(true);
    try {
      try {
        getAtmosphereEngine().playWaxSealStamp();
      } catch {}
      await onCreateConnection(
        fromParsed.id,
        toParsed.id,
        connectionLabel.trim() || undefined,
        {
          fromType: fromParsed.type,
          toType: toParsed.type,
          threadColor,
          isSecret: isGM ? isSecretThread : false,
        }
      );
      resetConnectionDraft();
    } finally {
      setIsSubmittingConnection(false);
    }
  };

  // Preparar arestas do SVG com offset perpendicular quando há múltiplos fios entre o mesmo par
  const svgEdges = useMemo(() => {
    const pairCounts = new Map<string, number>();
    const pairSeen = new Map<string, number>();

    const drawable = visibleConnections
      .map((conn) => {
        const fromNode = webNodeMap.get(conn.fromId);
        const toNode = webNodeMap.get(conn.toId);
        if (!fromNode || !toNode) return null;
        const pairKey = [fromNode.id, toNode.id].sort().join('::');
        pairCounts.set(pairKey, (pairCounts.get(pairKey) || 0) + 1);
        return { conn, fromNode, toNode, pairKey };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return drawable.map(({ conn, fromNode, toNode, pairKey }) => {
      const totalForPair = pairCounts.get(pairKey) || 1;
      const indexInPair = pairSeen.get(pairKey) || 0;
      pairSeen.set(pairKey, indexInPair + 1);

      const dx = toNode.x - fromNode.x;
      const dy = toNode.y - fromNode.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      // Curvatura suave padrão para dar organicidade de teia + separação para fios paralelos
      const baseCurve = totalForPair === 1 ? 16 : (indexInPair - (totalForPair - 1) / 2) * 34;
      const cx = (fromNode.x + toNode.x) / 2 + nx * baseCurve;
      const cy = (fromNode.y + toNode.y) / 2 + ny * baseCurve;
      // Ponto médio da quadrática de Bézier (t = 0.5)
      const labelX = 0.25 * fromNode.x + 0.5 * cx + 0.25 * toNode.x;
      const labelY = 0.25 * fromNode.y + 0.5 * cy + 0.25 * toNode.y;

      const colorKey: WebThreadColor = conn.threadColor || 'crimson';
      const stroke = THREAD_COLOR_META[colorKey].stroke;

      return {
        conn,
        fromNode,
        toNode,
        pathD: `M ${fromNode.x} ${fromNode.y} Q ${cx} ${cy} ${toNode.x} ${toNode.y}`,
        labelX,
        labelY,
        stroke,
        colorKey,
      };
    });
  }, [visibleConnections, webNodeMap]);

  // Agrupamento de conexões por cor para a visão Lista de Conexões (360px Mobile)
  const groupedConnections = useMemo(() => {
    const order: WebThreadColor[] = ['crimson', 'gold', 'amber'];
    return order
      .map((colorKey) => ({
        colorKey,
        meta: THREAD_COLOR_META[colorKey],
        items: visibleConnections.filter(
          (conn) => (conn.threadColor || 'crimson') === colorKey
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [visibleConnections]);

  const inspectedNode = inspectedNodeId ? webNodeMap.get(inspectedNodeId) || null : null;
  const inspectedConnections = useMemo(() => {
    if (!inspectedNode) return [];
    return visibleConnections.filter(
      (conn) => conn.fromId === inspectedNode.id || conn.toId === inspectedNode.id
    );
  }, [inspectedNode, visibleConnections]);

  const totalConnectableNodes = boardClues.length + activeNpcs.length + characters.length;

  return (
    <div className="space-y-4">
      {/* Sub-header da Teia de Anansi */}
      <div className="bg-obsidian-900 border border-obsidian-700 p-2 rounded-2xl shadow-lg space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Abas principais: Teia / Mural vs. Bolso Secreto */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                try {
                  getAtmosphereEngine().playParchmentRustle();
                } catch {}
                setCurrentSubTab('board');
              }}
              className={`px-3 py-2 rounded-xl text-xs font-serif font-bold transition-all flex items-center gap-1.5 ${
                currentSubTab === 'board'
                  ? 'bg-gold-500 text-obsidian-950 shadow-gold-glow'
                  : 'text-parchment-200 hover:text-parchment-50 hover:bg-obsidian-800 border border-obsidian-700/80'
              }`}
            >
              <Network className="w-3.5 h-3.5 shrink-0" />
              <span>Teia de Anansi ({boardClues.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                try {
                  getAtmosphereEngine().playParchmentRustle();
                } catch {}
                setCurrentSubTab('pocket');
              }}
              className={`relative px-3 py-2 rounded-xl text-xs font-serif font-bold transition-all flex items-center gap-1.5 ${
                currentSubTab === 'pocket'
                  ? 'bg-crimson-700 text-parchment-50 shadow-wax-seal border border-crimson-500/80'
                  : 'text-parchment-200 hover:text-parchment-50 hover:bg-obsidian-800 border border-obsidian-700/80'
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Meu Bolso ({pocketClues.length})</span>
              {pocketClues.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-red-400 animate-ping ml-0.5" />
              )}
            </button>
          </div>

          {/* Ações Rápidas no Topo */}
          {currentSubTab === 'board' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {isConnectionMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsConnectionMode(false);
                    setFirstSelectedNode(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-serif bg-crimson-800 text-parchment-100 border border-crimson-500 font-bold animate-pulse flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar Ligação</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={totalConnectableNodes < 2}
                  onClick={() => openNewConnectionModal()}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-serif bg-obsidian-800 text-parchment-200 hover:text-parchment-50 hover:border-gold-500/60 border border-obsidian-700 transition-colors flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Ligar dois pontos (Pistas, NPCs ou PJs) com um fio"
                >
                  <GitBranch className="w-3.5 h-3.5 text-gold-400" />
                  <span>Ligar Pontos</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowStickyModal(true)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-serif bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-400 transition-colors flex items-center gap-1"
                title="Fixar nota adesiva de teoria no mural"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Post-it</span>
              </button>

              {isGM && onOpenCreateClueModal && (
                <button
                  type="button"
                  onClick={onOpenCreateClueModal}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-serif font-bold bg-gold-500 hover:bg-gold-400 text-obsidian-950 transition-colors flex items-center gap-1 shadow-gold-glow"
                  title="Criar nova pista histórica ou documento"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova Pista</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Alternador das duas visões da Teia (SVG Interativa vs. Lista & Mural Mobile) */}
        {currentSubTab === 'board' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-obsidian-800">
            <div className="flex items-center gap-1 bg-obsidian-950/90 p-1 rounded-xl border border-obsidian-700/80 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setBoardViewMode('web')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-[11px] font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                  boardViewMode === 'web'
                    ? 'bg-obsidian-800 text-gold-300 border border-gold-500/50 shadow-sm'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                <Network className="w-3.5 h-3.5 shrink-0" />
                <span>Teia Interativa</span>
              </button>
              <button
                type="button"
                onClick={() => setBoardViewMode('list')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-[11px] font-serif font-bold transition-all flex items-center justify-center gap-1.5 ${
                  boardViewMode === 'list'
                    ? 'bg-obsidian-800 text-gold-300 border border-gold-500/50 shadow-sm'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                <ListTree className="w-3.5 h-3.5 shrink-0" />
                <span>Conexões & Mural ({visibleConnections.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-parchment-300/80 font-sans px-1">
              <span>{boardClues.length} pistas</span>
              <span>•</span>
              <span>{activeNpcs.length} NPCs</span>
              <span>•</span>
              <span>{characters.length} PJs</span>
              <span>•</span>
              <span className="text-gold-300 font-semibold">{visibleConnections.length} fios</span>
            </div>
          </div>
        )}
      </div>

      {/* Banner de Modo Ligação por Clique */}
      {isConnectionMode && (
        <div className="bg-crimson-950/90 border border-crimson-600 p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs text-red-200 animate-in fade-in">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-crimson-500 animate-ping shrink-0" />
            <span className="leading-snug">
              {!firstSelectedNode
                ? 'Passo 1: Toque no primeiro nó (Pista, NPC ou PJ) que deseja ligar.'
                : `Origem: "${firstSelectedNode.label}". Passo 2: Toque no segundo nó para esticar o fio.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsConnectionMode(false);
              setFirstSelectedNode(null);
            }}
            className="text-xs text-parchment-300 hover:text-parchment-100 underline shrink-0"
          >
            Sair do modo
          </button>
        </div>
      )}

      {/* VISÃO DO BOLSO PRIVADO */}
      {currentSubTab === 'pocket' && (
        <div className="space-y-5">
          <div className="bg-obsidian-900 border border-crimson-700/75 p-3.5 rounded-xl text-xs text-parchment-200 flex items-start gap-3 shadow-md">
            <div className="w-8 h-8 rounded-full wax-seal-premium flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4 text-parchment-50" />
            </div>
            <div className="space-y-1">
              <span className="font-serif font-bold text-sm text-parchment-50 block">
                Meu Bolso Secreto • {activeSession.characterName || activeSession.playerName}
              </span>
              <p className="leading-relaxed text-parchment-300">
                Pistas sigilosas recebidas do Mestre ou recolhidas em segredo. Nenhum outro jogador consegue vê-las até que você toque em &ldquo;Fixar no Mural Público&rdquo;.
              </p>
              {isGM && (
                <p className="text-[11px] text-gold-300 font-serif pt-0.5">
                  Visão do Mestre ativa: exibindo documentos privados distribuídos aos bolsos da comitiva.
                </p>
              )}
            </div>
          </div>

          {pocketClues.length === 0 ? (
            <div className="bg-obsidian-900 border border-obsidian-700 p-8 rounded-2xl text-center space-y-2 text-parchment-300/70">
              <FileQuestion className="w-8 h-8 mx-auto text-obsidian-500" />
              <p className="font-serif text-sm text-parchment-200">Seu bolso está vazio no momento.</p>
              <p className="text-xs">
                Investigue compartimentos ou receba notas secretas do Mestre durante os turnos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              {pocketClues.map((clue) => (
                <ClueCard
                  key={clue.id}
                  clue={clue}
                  isPocketView={true}
                  canPinToBoard={true}
                  onPinToBoard={handlePinClueWithSound}
                  onViewDetails={handleOpenClue}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* VISÃO 1: TEIA INTERATIVA (SVG) */}
      {currentSubTab === 'board' && boardViewMode === 'web' && (
        <div className="space-y-4">
          {/* Legenda compacta da Teia */}
          <div className="bg-obsidian-900/90 border border-obsidian-700 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-parchment-200">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37] border border-parchment-100/70" />
                Pistas
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-200">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                NPCs
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-200">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] ring-1 ring-sky-400/70" />
                PJs
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-serif">
              <span className="inline-flex items-center gap-1 text-gold-300">
                <span className="w-3 h-0.5 bg-[#D4AF37] rounded-full" />
                Vínculo
              </span>
              <span className="inline-flex items-center gap-1 text-red-300">
                <span className="w-3 h-0.5 bg-[#C93B3B] rounded-full" />
                Suspeita
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <span className="w-3 h-0.5 bg-[#F59E0B] rounded-full" />
                Segredo
              </span>
              {isGM && (
                <span className="inline-flex items-center gap-1 text-parchment-300">
                  <span className="w-3.5 border-t border-dashed border-parchment-200" />
                  Oculto (GM)
                </span>
              )}
            </div>
          </div>

          {/* Canvas SVG da Teia */}
          {webNodes.length === 0 ? (
            <div className="bg-obsidian-900 border border-obsidian-700 p-8 rounded-2xl text-center space-y-2 text-parchment-300/75">
              <Network className="w-8 h-8 mx-auto text-gold-500/50" />
              <p className="font-serif text-sm text-parchment-200">
                A Teia de Anansi aguarda os primeiros fios.
              </p>
              <p className="text-xs max-w-md mx-auto">
                Adicione pistas no Mural Público, cadastre NPCs ativos ou integre personagens para visualizar e conectar todos os pontos da trama.
              </p>
            </div>
          ) : (
            <div className="bg-obsidian-950 border border-gold-700/35 rounded-2xl overflow-hidden shadow-2xl relative">
              <div className="flex items-center justify-between px-3 py-2 bg-obsidian-900/80 border-b border-obsidian-800 text-[11px]">
                <span className="font-serif text-parchment-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                  <span>
                    {isConnectionMode
                      ? 'Toque nos nós abaixo para ligá-los'
                      : 'Toque em um nó para inspecionar vínculos ou ligar pontos'}
                  </span>
                </span>
                {!isConnectionMode && totalConnectableNodes >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsConnectionMode(true);
                      setFirstSelectedNode(null);
                    }}
                    className="text-[11px] font-serif text-gold-300 hover:text-gold-200 underline shrink-0"
                  >
                    Clicar para ligar
                  </button>
                )}
              </div>

              <svg
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                role="img"
                aria-label="Grafo interativo da Teia de Anansi"
                className="w-full h-auto min-h-[300px] max-h-[540px] select-none touch-manipulation block"
              >
                <defs>
                  <radialGradient id="anansi-web-bg" cx="50%" cy="50%" r="60%">
                    <stop offset="0%" stopColor="#1B160C" stopOpacity="0.95" />
                    <stop offset="65%" stopColor="#0D0F14" stopOpacity="0.98" />
                    <stop offset="100%" stopColor="#07080B" stopOpacity="1" />
                  </radialGradient>
                </defs>

                <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="url(#anansi-web-bg)" />

                {/* Malha decorativa da teia */}
                <g stroke="rgba(212, 175, 55, 0.1)" strokeWidth={1} fill="none">
                  {[85, 165, 250].map((r) => (
                    <ellipse
                      key={r}
                      cx={SVG_CX}
                      cy={SVG_CY}
                      rx={r * 1.25}
                      ry={r * 0.85}
                      strokeDasharray="4 6"
                    />
                  ))}
                  {Array.from({ length: 8 }).map((_, i) => {
                    const angle = (i * Math.PI) / 4;
                    return (
                      <line
                        key={i}
                        x1={SVG_CX}
                        y1={SVG_CY}
                        x2={SVG_CX + Math.cos(angle) * 370}
                        y2={SVG_CY + Math.sin(angle) * 255}
                      />
                    );
                  })}
                  <circle cx={SVG_CX} cy={SVG_CY} r={5} fill="rgba(212, 175, 55, 0.25)" />
                </g>

                {/* Fios (Conexões visíveis) */}
                <g>
                  {svgEdges.map(({ conn, pathD, labelX, labelY, stroke }) => {
                    const isFocused =
                      inspectedNodeId &&
                      (conn.fromId === inspectedNodeId || conn.toId === inspectedNodeId);
                    const edgeLabel = conn.label
                      ? truncateLabel(conn.label, 20)
                      : conn.isSecret
                      ? 'Secreto'
                      : '';
                    return (
                      <g key={conn.id}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={isFocused ? 3.2 : 2.2}
                          strokeOpacity={inspectedNodeId && !isFocused ? 0.35 : 0.9}
                          strokeDasharray={conn.isSecret ? '6 5' : undefined}
                          strokeLinecap="round"
                        />
                        {edgeLabel && (
                          <g transform={`translate(${labelX}, ${labelY})`}>
                            <rect
                              x={-(edgeLabel.length * 3.1 + 8)}
                              y={-9}
                              width={edgeLabel.length * 6.2 + 16}
                              height={18}
                              rx={6}
                              fill="rgba(10, 12, 17, 0.92)"
                              stroke={stroke}
                              strokeOpacity={0.6}
                              strokeWidth={0.9}
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#F5ECD8"
                              fontSize="9.5"
                              fontFamily="serif"
                            >
                              {conn.isSecret ? `🔒 ${edgeLabel}` : edgeLabel}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>

                {/* Nós (Pistas, NPCs e PJs) */}
                <g>
                  {webNodes.map((node) => {
                    const meta = NODE_TYPE_META[node.type];
                    const isHighlighted = highlightedNodeId === node.id;
                    const isSelectedConn =
                      firstSelectedNode?.id === node.id && firstSelectedNode?.type === node.type;
                    const isInspected = inspectedNodeId === node.id;
                    const shortName = truncateLabel(node.label, 18);
                    const pillWidth = Math.max(66, shortName.length * 6.4 + 16);
                    const radius = node.type === 'clue' ? 19 : 21;

                    return (
                      <g
                        key={`${node.type}-${node.id}`}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => {
                          if (isConnectionMode) {
                            handleSelectNodeForConnection({
                              id: node.id,
                              type: node.type,
                              label: node.label,
                            });
                          } else {
                            setInspectedNodeId((prev) => (prev === node.id ? null : node.id));
                          }
                        }}
                        className="cursor-pointer"
                      >
                        {/* Pulso de destaque (highlightedNodeId ou seleção de ligação) */}
                        {(isHighlighted || isSelectedConn) && (
                          <circle
                            r={radius + 10}
                            fill="none"
                            stroke={isSelectedConn ? '#EF4444' : '#FACC15'}
                            strokeWidth={2.5}
                            strokeOpacity={0.85}
                          >
                            <animate
                              attributeName="r"
                              values={`${radius + 4};${radius + 16};${radius + 4}`}
                              dur="1.6s"
                              repeatCount="indefinite"
                            />
                            <animate
                              attributeName="stroke-opacity"
                              values="0.95;0.15;0.95"
                              dur="1.6s"
                              repeatCount="indefinite"
                            />
                          </circle>
                        )}

                        {/* Anel secundário para PJs (esmeralda + azul) ou inspecionado */}
                        {(node.type === 'character' || isInspected) && (
                          <circle
                            r={radius + 4}
                            fill="none"
                            stroke={isInspected ? '#FDE68A' : meta.accent}
                            strokeWidth={isInspected ? 2 : 1.2}
                            strokeOpacity={isInspected ? 0.9 : 0.55}
                          />
                        )}

                        {/* Corpo do nó */}
                        <circle
                          r={radius}
                          fill={meta.fill}
                          stroke={meta.stroke}
                          strokeWidth={isInspected || isHighlighted ? 3 : 2}
                        />

                        {/* Sigla interna de identificação rápida */}
                        <text
                          y={1}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={meta.accent}
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="serif"
                        >
                          {meta.shortLabel.toUpperCase()}
                        </text>

                        {/* Rótulo legível abaixo do nó */}
                        <g transform={`translate(0, ${radius + 14})`}>
                          <rect
                            x={-pillWidth / 2}
                            y={-9}
                            width={pillWidth}
                            height={18}
                            rx={6}
                            fill="rgba(10, 12, 17, 0.92)"
                            stroke={isHighlighted || isInspected ? meta.stroke : 'rgba(255,255,255,0.14)'}
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={meta.textColor}
                            fontSize="10"
                            fontWeight="600"
                            fontFamily="sans-serif"
                          >
                            {shortName}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>
          )}

          {/* Inspetor do nó clicado no grafo */}
          {inspectedNode && (
            <div className="bg-obsidian-900 border border-gold-600/45 rounded-xl p-3.5 space-y-3 shadow-lg animate-in fade-in">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10px] font-serif font-bold uppercase px-2 py-0.5 rounded border ${
                        NODE_TYPE_META[inspectedNode.type].chipClass
                      }`}
                    >
                      {NODE_TYPE_META[inspectedNode.type].shortLabel}
                    </span>
                    {inspectedNode.subtitle && (
                      <span className="text-[11px] text-parchment-300/80 truncate">
                        {inspectedNode.subtitle}
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif font-bold text-sm sm:text-base text-parchment-50 truncate">
                    {inspectedNode.label}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {inspectedNode.clue && (
                    <button
                      type="button"
                      onClick={() => handleOpenClue(inspectedNode.clue!)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-serif font-bold bg-gold-500 hover:bg-gold-400 text-obsidian-950 transition-colors"
                    >
                      Abrir Dossiê
                    </button>
                  )}
                  {totalConnectableNodes >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        openNewConnectionModal({
                          id: inspectedNode.id,
                          type: inspectedNode.type,
                          label: inspectedNode.label,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-serif bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/40 text-gold-300 flex items-center gap-1"
                    >
                      <GitBranch className="w-3 h-3" />
                      <span>Ligar daqui</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setInspectedNodeId(null)}
                    aria-label="Fechar inspetor do nó"
                    className="p-1.5 rounded-lg text-parchment-300 hover:bg-obsidian-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {inspectedConnections.length === 0 ? (
                <p className="text-xs text-parchment-300/75">
                  Nenhum fio ligado a este ponto ainda.
                </p>
              ) : (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-serif uppercase tracking-wider text-parchment-300/80 block">
                    Fios conectados ({inspectedConnections.length})
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {inspectedConnections.map((conn) => {
                      const otherIsTo = conn.fromId === inspectedNode.id;
                      const otherId = otherIsTo ? conn.toId : conn.fromId;
                      const otherType = otherIsTo ? conn.toType : conn.fromType;
                      const otherRef = resolveNodeDetails(otherId, otherType);
                      const cColor: WebThreadColor = conn.threadColor || 'crimson';
                      const cMeta = THREAD_COLOR_META[cColor];

                      return (
                        <div
                          key={conn.id}
                          className="flex items-center justify-between gap-2 bg-obsidian-950/70 border border-obsidian-750 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${cMeta.dotClass}`} />
                            <span className="text-parchment-300 text-[11px]">
                              {otherIsTo ? '→' : '←'}
                            </span>
                            <span className="font-serif font-bold text-parchment-100 truncate max-w-[160px]">
                              {otherRef.label}
                            </span>
                            {conn.label && (
                              <span className="text-[11px] text-parchment-300 italic">
                                &ldquo;{conn.label}&rdquo;
                              </span>
                            )}
                            {conn.isSecret && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-crimson-900/50 text-red-300 border border-crimson-600/50">
                                Secreto (GM)
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteConnId(conn.id)}
                            className="text-parchment-300/60 hover:text-red-400 p-1 shrink-0"
                            title="Remover fio"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VISÃO 2: LISTA DE CONEXÕES (360px MOBILE) + MURAL DE PISTAS + POST-ITS */}
      {currentSubTab === 'board' && boardViewMode === 'list' && (
        <div className="space-y-5">
          {/* Lista limpa agrupada por fios */}
          <div className="bg-obsidian-900/95 border border-obsidian-700 p-3.5 rounded-xl space-y-3 shadow-lg">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-serif font-bold text-gold-300 uppercase tracking-widest flex items-center gap-2">
                <GitBranch className="w-3.5 h-3.5 text-gold-400" />
                <span>Fios da Teia de Investigação ({visibleConnections.length})</span>
              </span>
              {totalConnectableNodes >= 2 && (
                <button
                  type="button"
                  onClick={() => openNewConnectionModal()}
                  className="text-[11px] font-serif text-gold-300 hover:text-gold-200 underline"
                >
                  + Novo Fio
                </button>
              )}
            </div>

            {visibleConnections.length === 0 ? (
              <p className="text-xs text-parchment-300/75 leading-relaxed">
                Nenhum fio esticado ainda. Use &ldquo;Ligar Pontos&rdquo; para conectar pistas, NPCs e personagens.
              </p>
            ) : (
              <div className="space-y-3">
                {groupedConnections.map((group) => (
                  <div key={group.colorKey} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-serif">
                      <span className={`w-2.5 h-2.5 rounded-full ${group.meta.dotClass}`} />
                      <span className="font-bold text-parchment-100">{group.meta.label}</span>
                      <span className="text-parchment-300/75">• {group.meta.meaning}</span>
                      <span className="text-parchment-300/60">({group.items.length})</span>
                    </div>

                    <div className="space-y-2">
                      {group.items.map((conn) => {
                        const fromRef = resolveNodeDetails(conn.fromId, conn.fromType);
                        const toRef = resolveNodeDetails(conn.toId, conn.toType);
                        const fromMeta = NODE_TYPE_META[fromRef.type];
                        const toMeta = NODE_TYPE_META[toRef.type];
                        const isMatchHighlight =
                          highlightedNodeId &&
                          (conn.fromId === highlightedNodeId || conn.toId === highlightedNodeId);

                        return (
                          <div
                            key={conn.id}
                            className={`bg-obsidian-850 border rounded-xl p-2.5 flex items-start justify-between gap-2 shadow-sm ${
                              isMatchHighlight
                                ? 'border-gold-400 ring-1 ring-gold-400/60'
                                : 'border-obsidian-700'
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-serif font-bold max-w-full ${fromMeta.chipClass}`}
                                >
                                  <span className="text-[9px] uppercase opacity-75 shrink-0">
                                    {fromMeta.shortLabel}
                                  </span>
                                  <span className="truncate max-w-[125px] sm:max-w-[180px]">
                                    {fromRef.label}
                                  </span>
                                </span>

                                <span className="text-parchment-300 font-mono text-xs font-bold shrink-0">
                                  →
                                </span>

                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-serif font-bold max-w-full ${toMeta.chipClass}`}
                                >
                                  <span className="text-[9px] uppercase opacity-75 shrink-0">
                                    {toMeta.shortLabel}
                                  </span>
                                  <span className="truncate max-w-[125px] sm:max-w-[180px]">
                                    {toRef.label}
                                  </span>
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-serif ${group.meta.badgeClass}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${group.meta.dotClass}`} />
                                  {group.meta.label}
                                </span>

                                {conn.isSecret && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-serif bg-crimson-950 text-red-300 border-crimson-600/60">
                                    <EyeOff className="w-2.5 h-2.5" />
                                    Secreto (GM)
                                  </span>
                                )}

                                {conn.label && (
                                  <span className="text-[11px] text-parchment-200 italic font-serif bg-obsidian-950/70 px-2 py-0.5 rounded border border-obsidian-700 break-words">
                                    &ldquo;{conn.label}&rdquo;
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteConnId(conn.id)}
                              className="text-parchment-300/60 hover:text-red-400 p-1.5 rounded-lg hover:bg-obsidian-800 transition-colors shrink-0"
                              title="Remover conexão"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cabeçalho do Dossiê Público + Filtros por Suporte Físico */}
          <div className="bg-obsidian-900/90 border border-obsidian-700 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs text-parchment-200">
                <ScrollText className="w-4 h-4 text-gold-400 shrink-0" />
                <span className="font-serif font-bold text-parchment-100">
                  Mural Público do Dossiê
                </span>
                <span className="hidden sm:inline text-parchment-300/70">
                  • Visível para todos os integrantes da crônica
                </span>
              </div>
              <span className="text-[10px] font-serif uppercase tracking-wider text-gold-300 bg-obsidian-950 px-2 py-0.5 rounded border border-gold-700/40">
                {filteredBoardClues.length} {filteredBoardClues.length === 1 ? 'peça' : 'peças'}
              </span>
            </div>

            {boardClues.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {categoryFilterOptions
                  .filter((opt) => opt.key === 'all' || opt.count > 0)
                  .map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setCategoryFilter(opt.key)}
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-serif font-bold transition-colors border ${
                        categoryFilter === opt.key
                          ? 'bg-gold-500 text-obsidian-950 border-gold-400'
                          : 'bg-obsidian-850 text-parchment-200 hover:bg-obsidian-800 border-obsidian-600'
                      }`}
                    >
                      {opt.label} ({opt.count})
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Grade de Pistas no Quadro */}
          {filteredBoardClues.length === 0 ? (
            <div className="bg-obsidian-900 border border-obsidian-700 p-8 rounded-2xl text-center space-y-2 text-parchment-300/75">
              <ScrollText className="w-8 h-8 mx-auto text-obsidian-500" />
              <p className="font-serif text-sm text-parchment-200">
                {boardClues.length === 0
                  ? 'Nenhuma evidência afixada no Mural Público ainda.'
                  : 'Nenhuma peça desta categoria no mural.'}
              </p>
              <p className="text-xs">
                Quando o grupo descobrir documentos ou fixar pistas do bolso, elas aparecerão aqui como dossiês físicos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
              {filteredBoardClues.map((clue) => (
                <div
                  key={clue.id}
                  className={
                    highlightedNodeId === clue.id
                      ? 'rounded-2xl ring-2 ring-gold-400 ring-offset-2 ring-offset-obsidian-950 animate-pulse'
                      : ''
                  }
                >
                  <ClueCard
                    clue={clue}
                    isPocketView={false}
                    isConnectionMode={isConnectionMode}
                    isSelectedForConnection={
                      firstSelectedNode?.type === 'clue' && firstSelectedNode?.id === clue.id
                    }
                    onSelectForConnection={handleSelectClueCardForConnection}
                    onViewDetails={handleOpenClue}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Post-its de Teoria dos Jogadores */}
          {stickyNotes.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-obsidian-750">
              <span className="text-xs font-serif font-bold text-gold-400 uppercase tracking-wider block">
                Post-its & Hipóteses dos Jogadores
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {stickyNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`p-3.5 rounded-xl shadow-md border relative group ${
                      note.color === 'yellow'
                        ? 'bg-sticky-yellow text-obsidian-950 border-sticky-yellowBorder'
                        : 'bg-sticky-blue text-obsidian-950 border-sticky-blueBorder'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-sans font-bold border-b border-black/10 pb-1 mb-1.5 opacity-80">
                      <span>{note.authorName}</span>
                      {(isGM || note.authorName.includes(activeSession.playerName)) && (
                        <div className="flex items-center gap-1.5">
                          {onUpdateStickyNote && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(note.id);
                                setEditNoteText(note.text);
                              }}
                              className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-obsidian-950 transition-opacity"
                              title="Editar nota"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNoteId(note.id)}
                            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-crimson-700 transition-opacity"
                            title="Descartar nota"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    {editingNoteId === note.id ? (
                      <div className="space-y-1.5 font-sans">
                        <textarea
                          rows={2}
                          value={editNoteText}
                          onChange={(e) => setEditNoteText(e.target.value)}
                          className="w-full bg-white/80 text-obsidian-950 text-xs rounded p-1.5 border border-black/20 focus:outline-none resize-none"
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-2 py-0.5 text-[10px] rounded bg-black/10"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!onUpdateStickyNote || !editNoteText.trim()) return;
                              await onUpdateStickyNote(note.id, { text: editNoteText.trim() });
                              setEditingNoteId(null);
                            }}
                            className="px-2 py-0.5 text-[10px] font-bold rounded bg-obsidian-900 text-parchment-100"
                          >
                            Salvar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="font-handwriting text-base sm:text-lg leading-snug">
                        {note.text}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal de Criação de Post-it */}
      <StickyNoteModal
        isOpen={showStickyModal}
        onClose={() => setShowStickyModal(false)}
        authorName={activeSession.characterName || activeSession.playerName}
        onSave={onCreateStickyNote}
      />

      {/* Modal Ligar Pontos / Novo Fio */}
      {showConnectionModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-obsidian-900 border border-gold-500/50 rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif font-bold text-base text-parchment-50 flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-gold-400" />
                  <span>Ligar Pontos na Teia</span>
                </h3>
                <p className="text-xs text-parchment-300/80 mt-0.5">
                  Conecte quaisquer dois pontos (Pistas, NPCs ou PJs) e defina o significado do fio.
                </p>
              </div>
              <button
                type="button"
                onClick={resetConnectionDraft}
                aria-label="Fechar modal de conexão"
                className="p-1 rounded-lg text-parchment-300 hover:bg-obsidian-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Botão alternativo: selecionar clicando nos nós */}
            <button
              type="button"
              onClick={() => {
                setShowConnectionModal(false);
                setIsConnectionMode(true);
                setFirstSelectedNode(null);
              }}
              className="w-full py-2 px-3 rounded-xl bg-obsidian-950 hover:bg-obsidian-800 border border-obsidian-700 text-xs font-serif text-gold-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Network className="w-3.5 h-3.5" />
              <span>Prefiro selecionar clicando nos nós da Teia/Mural</span>
            </button>

            {/* Dropdowns Origem e Destino */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-serif font-bold text-parchment-200 block">
                  Nó de Origem
                </label>
                <select
                  value={connFromEncoded}
                  onChange={(e) => setConnFromEncoded(e.target.value)}
                  className="w-full bg-obsidian-950 border border-obsidian-600 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                >
                  <option value="">Selecione origem (Pista, NPC ou PJ)...</option>
                  {boardClues.length > 0 && (
                    <optgroup label="Pistas do Mural">
                      {boardClues.map((c) => (
                        <option key={`from-clue-${c.id}`} value={encodeNodeRef('clue', c.id)}>
                          [Pista] {c.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {activeNpcs.length > 0 && (
                    <optgroup label="NPCs Ativos">
                      {activeNpcs.map((n) => (
                        <option key={`from-npc-${n.id}`} value={encodeNodeRef('npc', n.id)}>
                          [NPC] {n.name} — {n.titleRole}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {characters.length > 0 && (
                    <optgroup label="Personagens (PJs)">
                      {characters.map((ch) => (
                        <option key={`from-char-${ch.id}`} value={encodeNodeRef('character', ch.id)}>
                          [PJ] {ch.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-serif font-bold text-parchment-200 block">
                  Nó de Destino
                </label>
                <select
                  value={connToEncoded}
                  onChange={(e) => setConnToEncoded(e.target.value)}
                  className="w-full bg-obsidian-950 border border-obsidian-600 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                >
                  <option value="">Selecione destino (Pista, NPC ou PJ)...</option>
                  {boardClues.length > 0 && (
                    <optgroup label="Pistas do Mural">
                      {boardClues.map((c) => {
                        const val = encodeNodeRef('clue', c.id);
                        return (
                          <option
                            key={`to-clue-${c.id}`}
                            value={val}
                            disabled={val === connFromEncoded}
                          >
                            [Pista] {c.title}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {activeNpcs.length > 0 && (
                    <optgroup label="NPCs Ativos">
                      {activeNpcs.map((n) => {
                        const val = encodeNodeRef('npc', n.id);
                        return (
                          <option
                            key={`to-npc-${n.id}`}
                            value={val}
                            disabled={val === connFromEncoded}
                          >
                            [NPC] {n.name} — {n.titleRole}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {characters.length > 0 && (
                    <optgroup label="Personagens (PJs)">
                      {characters.map((ch) => {
                        const val = encodeNodeRef('character', ch.id);
                        return (
                          <option
                            key={`to-char-${ch.id}`}
                            value={val}
                            disabled={val === connFromEncoded}
                          >
                            [PJ] {ch.name}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* Seleção de Cor do Fio */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-serif font-bold text-parchment-200 block">
                Cor do Fio
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['gold', 'crimson', 'amber'] as WebThreadColor[]).map((colorKey) => {
                  const meta = THREAD_COLOR_META[colorKey];
                  const active = threadColor === colorKey;
                  return (
                    <button
                      key={colorKey}
                      type="button"
                      onClick={() => setThreadColor(colorKey)}
                      className={`p-2 rounded-xl border text-left transition-all space-y-0.5 ${
                        active
                          ? meta.pillActiveClass
                          : 'bg-obsidian-950 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-serif font-bold">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
                        <span>{meta.label}</span>
                      </div>
                      <span className="text-[10px] opacity-80 block leading-tight">
                        {meta.meaning}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rótulo curto */}
            <div className="space-y-1">
              <label className="text-[11px] font-serif font-bold text-parchment-200 block">
                Rótulo do fio (opcional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={connectionLabel}
                onChange={(e) => setConnectionLabel(e.target.value)}
                placeholder="Ex: Mesma caligrafia? Aliança oculta?"
                className="w-full bg-obsidian-950 border border-obsidian-600 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
              />
            </div>

            {/* Opção Fio Secreto (apenas GM) */}
            {isGM && (
              <label className="flex items-start gap-2.5 bg-crimson-950/40 border border-crimson-700/50 rounded-xl p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSecretThread}
                  onChange={(e) => setIsSecretThread(e.target.checked)}
                  className="mt-0.5 rounded border-crimson-500 text-crimson-600 focus:ring-crimson-500"
                />
                <div className="text-xs space-y-0.5">
                  <span className="font-serif font-bold text-red-200 flex items-center gap-1.5">
                    <EyeOff className="w-3.5 h-3.5" />
                    Fio Secreto (apenas Mestres)
                  </span>
                  <span className="text-[11px] text-parchment-300/80 block leading-snug">
                    Aparece tracejado na sua Teia e permanece oculto para os jogadores.
                  </span>
                </div>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetConnectionDraft}
                className="px-3 py-2 text-xs rounded-xl bg-obsidian-800 text-parchment-300 hover:bg-obsidian-750"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  isSubmittingConnection ||
                  !connFromEncoded ||
                  !connToEncoded ||
                  connFromEncoded === connToEncoded
                }
                onClick={handleConfirmConnection}
                className="px-4 py-2 text-xs font-serif font-bold rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSubmittingConnection ? 'Tecendo fio...' : 'Esticar Fio'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Leitura Detalhada da Pista */}
      {selectedClueForModal && (() => {
        const modalMeta = CLUE_CATEGORY_META[selectedClueForModal.category] || CLUE_CATEGORY_META.documento;
        const ModalIcon = modalMeta.icon;
        const isModalSecret = selectedClueForModal.visibility === 'pocket';
        const isModalDark = modalMeta.isDark;
        const canPinFromModal =
          isModalSecret &&
          (selectedClueForModal.ownerCharacterId === activeSession.characterId || isGM);

        return (
          <div
            onClick={() => {
              setSelectedClueForModal(null);
              setIsEditingClue(false);
            }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`${modalMeta.cardClass} rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl relative ${
                isModalSecret ? 'ring-2 ring-crimson-600/80' : ''
              }`}
            >
              {/* Cabeçalho fixo do Dossiê */}
              <div
                className={`px-4 sm:px-6 py-3.5 border-b flex items-center justify-between gap-2 shrink-0 ${
                  isModalDark
                    ? 'bg-obsidian-950/75 border-obsidian-600'
                    : 'bg-parchment-100/80 border-parchment-700/25'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center ${
                      isModalSecret || modalMeta.sealType === 'crimson'
                        ? 'wax-seal-premium'
                        : modalMeta.sealType === 'gold'
                        ? 'wax-seal-gold'
                        : 'bg-obsidian-900 border border-gold-500/50'
                    }`}
                  >
                    {isModalSecret ? (
                      <Lock className="w-3.5 h-3.5 text-parchment-50" />
                    ) : (
                      <ModalIcon className="w-3.5 h-3.5 text-parchment-50" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`text-[10px] uppercase font-bold tracking-widest font-serif block truncate ${
                        isModalDark ? 'text-gold-300' : 'text-parchment-900'
                      }`}
                    >
                      {modalMeta.label} • {modalMeta.stamp}
                    </span>
                    <span
                      className={`inline-block text-[10px] font-serif font-bold ${
                        isModalSecret
                          ? isModalDark
                            ? 'text-red-400'
                            : 'text-crimson-700'
                          : isModalDark
                          ? 'text-parchment-300'
                          : 'text-parchment-800'
                      }`}
                    >
                      {isModalSecret ? 'Confidencial • Meu Bolso' : 'Acervo Público do Mural'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 font-sans">
                  {isGM && (onUpdateClue || onDeleteClue) && (
                    <>
                      {onUpdateClue && !isEditingClue && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditClueTitle(selectedClueForModal.title);
                            setEditClueContent(selectedClueForModal.content);
                            setIsEditingClue(true);
                          }}
                          className="px-2 py-1.5 text-[11px] rounded-lg bg-parchment-200 hover:bg-parchment-300 text-obsidian-950 font-semibold flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span className="hidden sm:inline">Editar</span>
                        </button>
                      )}
                      {onDeleteClue && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClueId(selectedClueForModal.id)}
                          className="px-2 py-1.5 text-[11px] rounded-lg bg-crimson-700 hover:bg-crimson-600 text-parchment-50 font-semibold flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span className="hidden sm:inline">Excluir</span>
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClueForModal(null);
                      setIsEditingClue(false);
                    }}
                    aria-label="Fechar leitura da pista"
                    className={`p-1.5 rounded-lg transition-colors ${
                      isModalDark
                        ? 'text-parchment-200 hover:bg-obsidian-800'
                        : 'text-obsidian-950 hover:bg-parchment-300/60'
                    }`}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Corpo Rolável do Documento */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {isEditingClue ? (
                  <div className="space-y-3 font-sans">
                    <input
                      type="text"
                      value={editClueTitle}
                      onChange={(e) => setEditClueTitle(e.target.value)}
                      className="w-full bg-parchment-50 border border-parchment-700/40 rounded-lg px-3 py-2 text-sm font-bold text-obsidian-950 focus:outline-none focus:ring-2 focus:ring-gold-500"
                    />
                    <textarea
                      rows={5}
                      value={editClueContent}
                      onChange={(e) => setEditClueContent(e.target.value)}
                      className="w-full bg-parchment-50 border border-parchment-700/40 rounded-lg p-3 text-sm text-obsidian-950 leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-gold-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingClue(false)}
                        className="px-3 py-2 text-xs rounded-lg bg-parchment-300 text-obsidian-950 font-medium"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!onUpdateClue || !editClueTitle.trim() || !editClueContent.trim()) return;
                          await onUpdateClue(selectedClueForModal.id, {
                            title: editClueTitle.trim(),
                            content: editClueContent.trim(),
                          });
                          setSelectedClueForModal({
                            ...selectedClueForModal,
                            title: editClueTitle.trim(),
                            content: editClueContent.trim(),
                          });
                          setIsEditingClue(false);
                        }}
                        className="px-4 py-2 text-xs font-bold rounded-lg bg-obsidian-900 text-parchment-50"
                      >
                        Salvar Alterações
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3
                      className={`font-serif font-bold text-xl sm:text-2xl leading-tight ${
                        isModalDark ? 'text-parchment-50' : 'text-obsidian-950'
                      }`}
                    >
                      {selectedClueForModal.title}
                    </h3>

                    {selectedClueForModal.imageUrl && (
                      <div
                        className={`rounded-xl overflow-hidden border shadow-md ${
                          isModalDark
                            ? 'border-gold-600/40 bg-obsidian-950'
                            : 'border-parchment-700/35 bg-obsidian-900/10'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={selectedClueForModal.imageUrl}
                          alt={selectedClueForModal.title}
                          className={`w-full max-h-72 object-contain mx-auto ${
                            selectedClueForModal.category === 'retrato' ? 'sepia-[0.15]' : ''
                          }`}
                        />
                      </div>
                    )}

                    <div
                      className={`p-4 sm:p-5 rounded-xl border shadow-inner whitespace-pre-wrap ${
                        selectedClueForModal.category === 'anotacao'
                          ? 'bg-parchment-50/90 border-parchment-700/30 font-handwriting text-[22px] sm:text-2xl leading-relaxed text-obsidian-950'
                          : isModalDark
                          ? 'bg-obsidian-950/75 border-gold-600/30 font-serif text-sm sm:text-base leading-relaxed text-parchment-100'
                          : 'bg-parchment-50/90 border-parchment-700/30 font-serif text-sm sm:text-[15px] leading-relaxed text-obsidian-950'
                      }`}
                    >
                      &ldquo;{selectedClueForModal.content}&rdquo;
                    </div>

                    {selectedClueForModal.historicalNote && (
                      <div
                        className={`border-t pt-3.5 text-xs sm:text-[13px] font-sans leading-relaxed ${
                          isModalDark
                            ? 'border-obsidian-600 text-parchment-200'
                            : 'border-parchment-700/25 text-parchment-900'
                        }`}
                      >
                        <span
                          className={`font-serif font-bold block mb-1 ${
                            isModalDark ? 'text-gold-300' : 'text-obsidian-950'
                          }`}
                        >
                          Contexto Histórico Documentado:
                        </span>
                        {selectedClueForModal.historicalNote}
                      </div>
                    )}

                    {canPinFromModal && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await handlePinClueWithSound(selectedClueForModal.id);
                            setSelectedClueForModal({
                              ...selectedClueForModal,
                              visibility: 'board',
                            });
                          }}
                          className="w-full py-2.5 bg-crimson-700 hover:bg-crimson-600 text-parchment-50 font-serif font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                        >
                          <Pin className="w-4 h-4" />
                          <span>Fixar esta Pista no Mural Público</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirmação de Exclusão de Pista */}
      {confirmDeleteClueId && onDeleteClue && (
        <div className="fixed inset-0 z-[115] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-crimson-600/70 rounded-2xl max-w-sm w-full p-5 space-y-4 text-center shadow-2xl">
            <h4 className="font-serif font-bold text-base text-parchment-100">
              Excluir esta pista do dossiê?
            </h4>
            <p className="text-xs text-parchment-300/80">
              A pista será removida permanentemente do mural e dos bolsos.
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteClueId(null)}
                className="px-4 py-2 text-xs rounded-lg bg-obsidian-800 text-parchment-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteClue(confirmDeleteClueId);
                  setConfirmDeleteClueId(null);
                  setSelectedClueForModal(null);
                }}
                className="px-4 py-2 text-xs font-serif font-bold rounded-lg bg-crimson-700 hover:bg-crimson-600 text-parchment-100"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmação de Exclusão de Post-it */}
      {confirmDeleteNoteId && (
        <div className="fixed inset-0 z-[115] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-crimson-600/70 rounded-2xl max-w-sm w-full p-5 space-y-4 text-center shadow-2xl">
            <h4 className="font-serif font-bold text-base text-parchment-100">
              Excluir este post-it de teoria?
            </h4>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteNoteId(null)}
                className="px-4 py-2 text-xs rounded-lg bg-obsidian-800 text-parchment-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteStickyNote(confirmDeleteNoteId);
                  setConfirmDeleteNoteId(null);
                }}
                className="px-4 py-2 text-xs font-serif font-bold rounded-lg bg-crimson-700 hover:bg-crimson-600 text-parchment-100"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmação de Exclusão de Fio */}
      {confirmDeleteConnId && (
        <div className="fixed inset-0 z-[115] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-crimson-600/70 rounded-2xl max-w-sm w-full p-5 space-y-4 text-center shadow-2xl">
            <h4 className="font-serif font-bold text-base text-parchment-100">
              Remover este fio da teia?
            </h4>
            <p className="text-xs text-parchment-300/80">
              A conexão investigativa entre os dois pontos será desfeita no mural.
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteConnId(null)}
                className="px-4 py-2 text-xs rounded-lg bg-obsidian-800 text-parchment-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteConnection(confirmDeleteConnId);
                  setConfirmDeleteConnId(null);
                }}
                className="px-4 py-2 text-xs font-serif font-bold rounded-lg bg-crimson-700 hover:bg-crimson-600 text-parchment-100"
              >
                Sim, Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
