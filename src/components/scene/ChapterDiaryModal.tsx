'use client';

import React, { useState } from 'react';
import { Chapter, Clue, RoleType, SceneEntry } from '@/types/game';
import { SceneFeed } from './SceneFeed';
import { BookMarked, X, ArrowLeft, Scroll, Clock, Loader2 } from 'lucide-react';

interface ChapterDiaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapters: Chapter[];
  clues: Clue[];
  currentUserId: string;
  currentUserRole: RoleType;
  onLoadChapterEntries: (chapterId: string) => Promise<SceneEntry[]>;
}

export const ChapterDiaryModal: React.FC<ChapterDiaryModalProps> = ({
  isOpen,
  onClose,
  chapters,
  clues,
  currentUserId,
  currentUserRole,
  onLoadChapterEntries,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [pastEntries, setPastEntries] = useState<SceneEntry[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState(false);

  if (!isOpen) return null;

  const closedChapters = chapters
    .filter((c) => c.status === 'closed')
    .sort((a, b) => b.number - a.number);

  const handleSelectChapter = async (chap: Chapter) => {
    setSelectedChapter(chap);
    setIsLoadingEntries(true);
    try {
      const entries = await onLoadChapterEntries(chap.id);
      setPastEntries(entries);
    } finally {
      setIsLoadingEntries(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[105] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-obsidian-900 border border-gold-600/60 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="bg-obsidian-950 p-4 border-b border-obsidian-750 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {selectedChapter ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedChapter(null);
                  setPastEntries([]);
                }}
                className="p-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-750 text-gold-400 transition-colors"
                title="Voltar à lista de capítulos"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-full wax-seal flex items-center justify-center border border-gold-500/40">
                <BookMarked className="w-4 h-4 text-parchment-200" />
              </div>
            )}
            <div>
              <h3 className="font-serif font-bold text-base text-parchment-100">
                {selectedChapter
                  ? `Capítulo ${selectedChapter.number}: ${selectedChapter.title}`
                  : 'Diário da Crônica (Arquivo de Capítulos)'}
              </h3>
              <p className="text-[11px] text-parchment-300/70">
                {selectedChapter
                  ? 'Consulta histórica em modo somente leitura'
                  : 'Capítulos encerrados, resumos oficiais e registros antigos'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!selectedChapter ? (
            closedChapters.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Scroll className="w-8 h-8 text-gold-500/50 mx-auto" />
                <p className="font-serif text-sm text-parchment-200">
                  Nenhum capítulo foi encerrado ainda.
                </p>
                <p className="text-xs text-parchment-300/60 max-w-md mx-auto">
                  Quando o Mestre encerrar o capítulo atual pelo Painel do Mestre, o resumo oficial e todo o histórico ficarão arquivados aqui.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {closedChapters.map((chap) => (
                  <button
                    key={chap.id}
                    type="button"
                    onClick={() => handleSelectChapter(chap)}
                    className="w-full text-left bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 hover:border-gold-500/60 rounded-xl p-4 transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-serif font-bold text-gold-400">
                        Capítulo {chap.number} • {chap.title}
                      </span>
                      <span className="text-[10px] font-mono text-parchment-300/60 bg-obsidian-900 px-2 py-0.5 rounded-full border border-obsidian-700 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        <span>Encerrado</span>
                      </span>
                    </div>
                    {chap.summary ? (
                      <p className="text-xs text-parchment-200 font-serif italic line-clamp-3 leading-relaxed">
                        &ldquo;{chap.summary}&rdquo;
                      </p>
                    ) : (
                      <p className="text-xs text-parchment-300/60 line-clamp-2">
                        {chap.openingNarrative}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-4">
              {selectedChapter.summary && (
                <div className="parchment-sheet rounded-xl p-4 border border-parchment-300 space-y-1.5">
                  <span className="text-[10px] uppercase tracking-widest font-serif font-bold text-crimson-800 block">
                    Resumo Oficial do Mestre
                  </span>
                  <p className="text-xs sm:text-sm text-obsidian-950 font-serif italic leading-relaxed whitespace-pre-line">
                    {selectedChapter.summary}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-parchment-300/70 border-b border-obsidian-800 pb-2">
                <span>Pistas no Mural da Crônica: {clues.filter((c) => c.visibility === 'board').length}</span>
                <span>Turnos arquivados: {pastEntries.length}</span>
              </div>

              {isLoadingEntries ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-gold-400 font-serif">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Desarquivando despachos do capítulo...</span>
                </div>
              ) : (
                <SceneFeed
                  entries={pastEntries}
                  currentUserId={currentUserId}
                  currentUserRole={currentUserRole}
                  openingNarrative={selectedChapter.openingNarrative}
                  chapterTitle={`Capítulo ${selectedChapter.number}: ${selectedChapter.title}`}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
