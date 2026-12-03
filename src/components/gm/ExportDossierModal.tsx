'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Chapter, Character, Clue, SceneEntry } from '@/types/game';
import {
  buildChronicleMarkdown,
  downloadMarkdownFile,
  getExportableDossierItems,
  sanitizeFileSlug,
} from '@/lib/export/dossierExporter';
import { getTierDescription } from '@/lib/dice/roll3d6';
import {
  X,
  FileDown,
  Printer,
  Copy,
  Check,
  Scroll,
  FileText,
} from 'lucide-react';

interface ExportDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignTitle: string;
  historicalPeriod: string;
  chapter: Chapter;
  characters: Character[];
  entries: SceneEntry[];
  clues: Clue[];
}

export const ExportDossierModal: React.FC<ExportDossierModalProps> = ({
  isOpen,
  onClose,
  campaignTitle,
  historicalPeriod,
  chapter,
  characters,
  entries,
  clues,
}) => {
  const [mounted, setMounted] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const exportInput = useMemo(
    () => ({
      campaignTitle,
      historicalPeriod,
      chapter,
      characters,
      entries,
      clues,
    }),
    [campaignTitle, historicalPeriod, chapter, characters, entries, clues]
  );

  const markdown = useMemo(() => buildChronicleMarkdown(exportInput), [exportInput]);
  const { publicEntries, publicClues, exportedAtLabel } = useMemo(
    () => getExportableDossierItems(exportInput),
    [exportInput]
  );

  if (!isOpen) return null;

  const handleDownloadMd = () => {
    const slug = sanitizeFileSlug(`${campaignTitle}-cap-${chapter.number}`);
    downloadMarkdownFile(`${slug}.md`, markdown);
  };

  const handleCopyMd = () => {
    if (typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(markdown);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  };

  const handlePrintPdf = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const printSheet = (
    <div
      id="dossier-print-root"
      className="hidden print:block bg-white text-[#1c1610] font-serif space-y-6"
    >
      {/* Cabeçalho Histórico de Arquivo */}
      <header className="border-b-2 border-[#6e5222] pb-4 space-y-1">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#6e5222] font-sans font-bold">
          <span>Arquivo da Crônica • Dossiê Histórico</span>
          <span>Compilado em {exportedAtLabel}</span>
        </div>
        <h1 className="text-2xl font-bold text-[#110d08] leading-tight">
          {campaignTitle}
        </h1>
        <p className="text-sm font-semibold text-[#5a1c26]">
          Capítulo {chapter.number}: {chapter.title}
        </p>
        <p className="text-xs text-[#4d4133] font-sans">{historicalPeriod}</p>
      </header>

      {/* Abertura / Resumo */}
      {chapter.openingNarrative && (
        <section className="dossier-print-section border-l-4 border-[#9c7834] pl-4 py-1 space-y-1">
          <h2 className="text-xs uppercase tracking-widest font-bold text-[#6e5222]">
            Abertura do Capítulo
          </h2>
          <p className="text-xs italic leading-relaxed text-[#2a2118]">
            &ldquo;{chapter.openingNarrative}&rdquo;
          </p>
        </section>
      )}

      {chapter.summary && (
        <section className="dossier-print-section bg-[#faf6ec] border border-[#d6c5a3] rounded p-3 space-y-1">
          <h2 className="text-xs uppercase tracking-widest font-bold text-[#6e5222]">
            Resumo Oficial
          </h2>
          <p className="text-xs leading-relaxed text-[#1c1610] whitespace-pre-wrap">
            {chapter.summary}
          </p>
        </section>
      )}

      {/* Elenco de Personagens */}
      <section className="space-y-2">
        <h2 className="text-sm uppercase tracking-widest font-bold border-b border-[#d6c5a3] pb-1 text-[#110d08]">
          Elenco de Investigadores ({characters.length})
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {characters.map((char) => (
            <div
              key={char.id}
              className="dossier-print-section border border-[#d6c5a3] rounded p-2.5 space-y-1 bg-[#fdfbf7]"
            >
              <div className="font-bold text-xs text-[#110d08]">
                {char.name} — <span className="italic font-normal">{char.historicalConcept}</span>
              </div>
              <p className="text-[11px] font-sans text-[#3a2f22]">{char.eventBond}</p>
              <p className="text-[10px] font-mono text-[#524334]">
                Fôlego: {char.breathCurrent ?? 3}/{char.breathMax ?? 3} • Ferimentos:{' '}
                {char.woundsCurrent ?? 0}/{char.woundsMax ?? 3}
              </p>
              {char.inventory && char.inventory.length > 0 && (
                <p className="text-[10px] font-sans text-[#3a2f22]">
                  <strong>Inventário:</strong>{' '}
                  {char.inventory
                    .map((i) => `${i.name}${i.quantity > 1 ? ` (x${i.quantity})` : ''}`)
                    .join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Linha do Tempo das Cenas */}
      <section className="space-y-2.5">
        <h2 className="text-sm uppercase tracking-widest font-bold border-b border-[#d6c5a3] pb-1 text-[#110d08]">
          Linha do Tempo da Cena ({publicEntries.length})
        </h2>
        <div className="space-y-2.5">
          {publicEntries.map((entry) => {
            const author = entry.characterName
              ? `${entry.characterName} (${entry.authorName})`
              : entry.authorName;
            const timeLabel = new Date(entry.createdAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={entry.id}
                className="dossier-print-section border-b border-[#e8dec9] pb-2 space-y-1"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#110d08]">{author}</span>
                  <span className="font-mono text-[10px] text-[#5c4c3a]">{timeLabel}</span>
                </div>
                {entry.textContent &&
                  !(
                    entry.diceRoll &&
                    (entry.diceRoll.rollMode === 'quick' ||
                      entry.textContent.trim() ===
                        `Rolagem de 3d6: "${entry.diceRoll.intent}"`)
                  ) && (
                    <p className="text-xs font-sans text-[#1c1610] leading-relaxed whitespace-pre-wrap">
                      {entry.textContent}
                    </p>
                  )}
                {entry.transcript && (
                  <p className="text-[11px] italic text-[#4d4133]">
                    Transcrição de voz: &ldquo;{entry.transcript}&rdquo;
                  </p>
                )}
                {entry.diceRoll && (
                  <div className="bg-[#f7f2e7] border border-[#d6c5a3] rounded px-2.5 py-1.5 text-[11px] font-sans">
                    <strong>3d6 ({entry.diceRoll.quickLabel || entry.diceRoll.intent}):</strong>{' '}
                    Dados [{entry.diceRoll.dice.join(', ')}] →{' '}
                    <strong>Total {entry.diceRoll.total}</strong> (
                    {getTierDescription(entry.diceRoll.tier).label})
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Pistas Públicas */}
      <section className="space-y-2">
        <h2 className="text-sm uppercase tracking-widest font-bold border-b border-[#d6c5a3] pb-1 text-[#110d08]">
          Pistas Públicas do Dossiê ({publicClues.length})
        </h2>
        {publicClues.length === 0 ? (
          <p className="text-xs italic text-[#524334]">
            Nenhuma evidência pública registrada até o momento.
          </p>
        ) : (
          <div className="space-y-2">
            {publicClues.map((clue) => (
              <div
                key={clue.id}
                className="dossier-print-section border border-[#d6c5a3] rounded p-2.5 bg-[#fdfbf7] space-y-1"
              >
                <div className="text-xs font-bold text-[#110d08]">
                  {clue.title}{' '}
                  <span className="text-[10px] uppercase text-[#6e5222]">
                    ({clue.category})
                  </span>
                </div>
                <p className="text-xs italic text-[#2a2118]">&ldquo;{clue.content}&rdquo;</p>
                {clue.historicalNote && (
                  <p className="text-[10px] font-sans text-[#524334]">
                    <strong>Nota Histórica:</strong> {clue.historicalNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[125] bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in print:hidden"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-obsidian-900 border-2 border-gold-600/70 rounded-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Cabeçalho */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-obsidian-750 bg-obsidian-850 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/45 flex items-center justify-center text-gold-400 shrink-0">
                <Scroll className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-serif font-bold text-sm sm:text-base text-parchment-100 truncate">
                  Exportar Dossiê da Crônica
                </h3>
                <p className="text-[11px] text-parchment-300/75 truncate">
                  {campaignTitle} • Capítulo {chapter.number}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar exportação"
              className="p-1.5 rounded-lg text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Métricas + Prévia Markdown */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-obsidian-850 border border-obsidian-750 rounded-xl p-2.5">
                <span className="font-mono font-bold text-base text-gold-300 block">
                  {characters.length}
                </span>
                <span className="text-[10px] font-serif text-parchment-300/80">
                  Personagens
                </span>
              </div>
              <div className="bg-obsidian-850 border border-obsidian-750 rounded-xl p-2.5">
                <span className="font-mono font-bold text-base text-gold-300 block">
                  {publicEntries.length}
                </span>
                <span className="text-[10px] font-serif text-parchment-300/80">
                  Turnos Públicos
                </span>
              </div>
              <div className="bg-obsidian-850 border border-obsidian-750 rounded-xl p-2.5">
                <span className="font-mono font-bold text-base text-gold-300 block">
                  {publicClues.length}
                </span>
                <span className="text-[10px] font-serif text-parchment-300/80">
                  Pistas Públicas
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-serif font-bold text-gold-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Prévia do Arquivo Markdown (.md)</span>
              </span>
              <pre className="bg-obsidian-950 border border-obsidian-750 rounded-xl p-3 text-[11px] font-mono text-parchment-200 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                {markdown}
              </pre>
              <p className="text-[10px] text-parchment-300/60 font-sans">
                Nota de sigilo: sussurros privados e pistas ainda ocultas em &ldquo;Meu Bolso&rdquo; ficam de fora da exportação.
              </p>
            </div>
          </div>

          {/* Ações */}
          <div className="px-4 sm:px-5 py-3 border-t border-obsidian-750 bg-obsidian-950 flex flex-wrap items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyMd}
              className="px-3 py-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-650 text-parchment-200 text-xs font-serif font-semibold flex items-center gap-1.5"
            >
              {copiedMd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar MD</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMd}
              className="px-3.5 py-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 text-gold-300 text-xs font-serif font-bold flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Baixar Markdown (.md)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-serif font-extrabold flex items-center gap-1.5 shadow-gold-glow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Salvar como PDF (Imprimir)</span>
            </button>
          </div>
        </div>
      </div>

      {mounted && createPortal(printSheet, document.body)}
    </>
  );
};
