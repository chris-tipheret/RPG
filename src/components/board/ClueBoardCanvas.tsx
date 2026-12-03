'use client';

import React, { useState } from 'react';
import {
  Clue,
  ClueCategory,
  StickyNote,
  BoardConnection,
  ActiveUserSession,
  RoleType,
} from '@/types/game';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { ClueCard, CLUE_CATEGORY_META } from './ClueCard';
import { StickyNoteModal } from './StickyNoteModal';
import {
  LayoutGrid,
  Lock,
  Plus,
  GitBranch,
  X,
  FileQuestion,
  Info,
  Trash2,
  Pencil,
  Pin,
  ScrollText,
} from 'lucide-react';

interface ClueBoardCanvasProps {
  clues: Clue[];
  stickyNotes: StickyNote[];
  boardConnections: BoardConnection[];
  activeSession: ActiveUserSession;
  onPinClueToBoard: (clueId: string) => Promise<void>;
  onUpdateClue?: (clueId: string, updates: Partial<Clue>) => Promise<void>;
  onDeleteClue?: (clueId: string) => Promise<void>;
  onCreateStickyNote: (text: string, color: 'yellow' | 'blue') => Promise<void>;
  onUpdateStickyNote?: (noteId: string, updates: Partial<StickyNote>) => Promise<void>;
  onDeleteStickyNote: (noteId: string) => Promise<void>;
  onCreateConnection: (fromId: string, toId: string, label?: string) => Promise<void>;
  onDeleteConnection: (connId: string) => Promise<void>;
  onOpenCreateClueModal?: () => void;
}

export const ClueBoardCanvas: React.FC<ClueBoardCanvasProps> = ({
  clues,
  stickyNotes,
  boardConnections,
  activeSession,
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
  const [currentSubTab, setCurrentSubTab] = useState<'board' | 'pocket'>('board');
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

  // Modo Conexão de Fio Vermelho
  const [isConnectionMode, setIsConnectionMode] = useState(false);
  const [firstSelectedClueId, setFirstSelectedClueId] = useState<string | null>(null);
  const [connectionLabel, setConnectionLabel] = useState('');
  const [showConfirmConnectionModal, setShowConfirmConnectionModal] = useState(false);
  const [pendingToClueId, setPendingToClueId] = useState<string | null>(null);

  // Pistas públicas do mural vs. pistas no bolso do personagem ativo
  const boardClues = clues.filter((c) => c.visibility === 'board');
  const pocketClues = clues.filter(
    (c) =>
      c.visibility === 'pocket' &&
      (activeSession.role === 'gm' || c.ownerCharacterId === activeSession.characterId)
  );

  const filteredBoardClues =
    categoryFilter === 'all'
      ? boardClues
      : boardClues.filter((c) => c.category === categoryFilter);

  const categoryFilterOptions: Array<{ key: 'all' | ClueCategory; label: string; count: number }> = [
    { key: 'all', label: 'Todas', count: boardClues.length },
    ...(['carta', 'documento', 'anotacao', 'objeto', 'retrato'] as ClueCategory[]).map((cat) => ({
      key: cat,
      label: CLUE_CATEGORY_META[cat].shortLabel,
      count: boardClues.filter((c) => c.category === cat).length,
    })),
  ];

  // Tratamento da seleção de cards no modo Fio Vermelho
  const handleSelectForConnection = (clueId: string) => {
    if (!firstSelectedClueId) {
      setFirstSelectedClueId(clueId);
    } else if (firstSelectedClueId === clueId) {
      // Desmarca se tocar na mesma
      setFirstSelectedClueId(null);
    } else {
      // Abre confirmação de rótulo para unir primeira e segunda
      setPendingToClueId(clueId);
      setShowConfirmConnectionModal(true);
    }
  };

  const handleOpenClue = (clue: Clue) => {
    try {
      getAtmosphereEngine().playParchmentOpen();
    } catch (e) {}
    setSelectedClueForModal(clue);
  };

  const handlePinClueWithSound = async (clueId: string) => {
    try {
      getAtmosphereEngine().playWaxSealStamp();
    } catch (e) {}
    await onPinClueToBoard(clueId);
  };

  const handleConfirmConnection = async () => {
    if (firstSelectedClueId && pendingToClueId) {
      try {
        getAtmosphereEngine().playWaxSealStamp();
      } catch (e) {}
      await onCreateConnection(firstSelectedClueId, pendingToClueId, connectionLabel.trim() || undefined);
    }
    // Resetar estado de conexão
    setIsConnectionMode(false);
    setFirstSelectedClueId(null);
    setPendingToClueId(null);
    setConnectionLabel('');
    setShowConfirmConnectionModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Barra de Sub-Abas: Mural Público vs. Meu Bolso */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-obsidian-900 border border-obsidian-700 p-2 rounded-2xl shadow-lg">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => {
              try { getAtmosphereEngine().playParchmentRustle(); } catch (e) {}
              setCurrentSubTab('board');
            }}
            className={`px-3 py-2 rounded-xl text-xs font-serif font-bold transition-all flex items-center gap-1.5 ${
              currentSubTab === 'board'
                ? 'bg-gold-500 text-obsidian-950 shadow-gold-glow'
                : 'text-parchment-200 hover:text-parchment-50 hover:bg-obsidian-800 border border-obsidian-700/80'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>Mural Público ({boardClues.length})</span>
          </button>

          <button
            onClick={() => {
              try { getAtmosphereEngine().playParchmentRustle(); } catch (e) {}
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

        {/* Ações Rápidas no Topo do Mural */}
        {currentSubTab === 'board' && (
          <div className="flex items-center gap-1.5">
            {/* Ligar Pistas (Fio Vermelho) */}
            <button
              onClick={() => {
                setIsConnectionMode(!isConnectionMode);
                setFirstSelectedClueId(null);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-serif transition-colors flex items-center gap-1 ${
                isConnectionMode
                  ? 'bg-crimson-800 text-parchment-100 border border-crimson-500 font-bold animate-pulse'
                  : 'bg-obsidian-800 text-parchment-300 hover:text-parchment-100 border border-obsidian-700'
              }`}
              title="Conectar duas pistas com um fio vermelho de investigação"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isConnectionMode ? 'Cancelar Ligação' : 'Fio Vermelho'}
              </span>
            </button>

            {/* Post-it de Teoria */}
            <button
              onClick={() => setShowStickyModal(true)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-serif bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-400 transition-colors flex items-center gap-1"
              title="Fixar nota adesiva de teoria no mural"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Post-it</span>
            </button>

            {/* Criar Pista (Apenas Mestre) */}
            {activeSession.role === 'gm' && onOpenCreateClueModal && (
              <button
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

      {/* Banner de Modo Conexão de Fio Vermelho Ativo */}
      {isConnectionMode && (
        <div className="bg-crimson-950/90 border border-crimson-600 p-2.5 rounded-xl flex items-center justify-between text-xs text-red-200 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-crimson-500 animate-ping" />
            <span>
              {!firstSelectedClueId
                ? 'Passo 1: Toque na primeira evidência que deseja ligar.'
                : 'Passo 2: Agora toque na segunda evidência para esticar o fio vermelho.'}
            </span>
          </div>
          <button
            onClick={() => {
              setIsConnectionMode(false);
              setFirstSelectedClueId(null);
            }}
            className="text-xs text-parchment-300 hover:text-parchment-100 underline"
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
              {activeSession.role === 'gm' && (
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

      {/* VISÃO DO MURAL COMPARTILHADO */}
      {currentSubTab === 'board' && (
        <div className="space-y-5">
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

          {/* Relação de Fios Vermelhos Ativos */}
          {boardConnections.length > 0 && (
            <div className="bg-obsidian-900/95 border border-crimson-700/80 p-3.5 rounded-xl space-y-2 shadow-lg">
              <span className="text-[11px] font-serif font-bold text-red-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-3 h-0.5 crimson-thread-line inline-block rounded-full" />
                <GitBranch className="w-3.5 h-3.5 text-red-400" />
                <span>Fios Vermelhos de Investigação ({boardConnections.length})</span>
              </span>
              <div className="flex flex-wrap gap-2.5">
                {boardConnections.map((conn) => {
                  const fromClue = clues.find((c) => c.id === conn.fromId);
                  const toClue = clues.find((c) => c.id === conn.toId);
                  return (
                    <div
                      key={conn.id}
                      className="bg-obsidian-850 border border-crimson-700/80 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 text-parchment-200 shadow-sm"
                    >
                      <span className="w-3 h-1 crimson-thread-line rounded-full inline-block" />
                      <span className="font-serif font-bold text-parchment-100 truncate max-w-[130px]">
                        {fromClue?.title || 'Pista A'}
                      </span>
                      <span className="text-red-400 font-mono text-xs font-bold">⟷</span>
                      <span className="font-serif font-bold text-parchment-100 truncate max-w-[130px]">
                        {toClue?.title || 'Pista B'}
                      </span>
                      {conn.label && (
                        <span className="text-[11px] text-parchment-300 italic font-serif bg-obsidian-900 px-1.5 py-0.5 rounded border border-obsidian-700">
                          &ldquo;{conn.label}&rdquo;
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteConnId(conn.id)}
                        className="text-parchment-300/60 hover:text-red-400 p-0.5 transition-colors"
                        title="Remover conexão"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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
                <ClueCard
                  key={clue.id}
                  clue={clue}
                  isPocketView={false}
                  isConnectionMode={isConnectionMode}
                  isSelectedForConnection={firstSelectedClueId === clue.id}
                  onSelectForConnection={handleSelectForConnection}
                  onViewDetails={handleOpenClue}
                />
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
                      {(activeSession.role === 'gm' ||
                        note.authorName.includes(activeSession.playerName)) && (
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

      {/* Modal de Confirmação de Conexão com Rótulo */}
      {showConfirmConnectionModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-crimson-600 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-base text-parchment-100">
              Ligar Pistas com Fio Vermelho
            </h3>
            <p className="text-xs text-parchment-300">
              Qual é a suspeita ou teoria que conecta estas duas evidências?
            </p>
            <input
              type="text"
              value={connectionLabel}
              onChange={(e) => setConnectionLabel(e.target.value)}
              placeholder="Ex: Mesma caligrafia? Selo idêntico?"
              className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-crimson-500"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowConfirmConnectionModal(false);
                  setIsConnectionMode(false);
                  setFirstSelectedClueId(null);
                }}
                className="px-3 py-1.5 text-xs rounded-lg bg-obsidian-800 text-parchment-300"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmConnection}
                className="px-3 py-1.5 text-xs font-serif font-bold rounded-lg bg-crimson-600 hover:bg-crimson-500 text-parchment-100 shadow-sm"
              >
                Esticar Fio Vermelho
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
          (selectedClueForModal.ownerCharacterId === activeSession.characterId ||
            activeSession.role === 'gm');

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
                  {activeSession.role === 'gm' && (onUpdateClue || onDeleteClue) && (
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
                          Contexto Histórico Documentado (1807–1808):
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
      {/* Confirmação de Exclusão de Fio Vermelho */}
      {confirmDeleteConnId && (
        <div className="fixed inset-0 z-[115] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-crimson-600/70 rounded-2xl max-w-sm w-full p-5 space-y-4 text-center shadow-2xl">
            <h4 className="font-serif font-bold text-base text-parchment-100">
              Remover este fio vermelho?
            </h4>
            <p className="text-xs text-parchment-300/80">
              A conexão investigativa entre as duas pistas será desfeita no mural.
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
