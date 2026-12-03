'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Campaign, Chapter, Clue, SceneEntry } from '@/types/game';
import {
  buildDeterministicRecap,
  RecapContextPayload,
  StructuredRecap,
} from '@/lib/ai/generators1808';
import {
  X,
  History,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Search,
  Compass,
  ScrollText,
} from 'lucide-react';

interface RecapModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Campaign;
  chapter: Chapter;
  entries: SceneEntry[];
  clues: Clue[];
}

export const RecapModal: React.FC<RecapModalProps> = ({
  isOpen,
  onClose,
  campaign,
  chapter,
  entries,
  clues,
}) => {
  const [recap, setRecap] = useState<StructuredRecap | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSimulated, setIsSimulated] = useState(true);
  const [copied, setCopied] = useState(false);

  const buildPayload = useCallback((): RecapContextPayload => {
    const publicEntries = entries
      .filter((e) => e.type !== 'whisper')
      .map((e) => ({
        authorName: e.authorName,
        characterName: e.characterName,
        type: e.type,
        textContent: e.textContent,
        diceTotal: e.diceRoll?.total,
        diceTier: e.diceRoll?.tier,
        createdAt: e.createdAt,
      }));

    const publicClues = clues
      .filter((c) => c.visibility === 'board')
      .map((c) => ({
        title: c.title,
        category: c.category,
        content: c.content,
      }));

    return {
      campaignTitle: campaign.title,
      chapterTitle: chapter.title,
      openingNarrative: chapter.openingNarrative,
      entries: publicEntries,
      publicClues,
    };
  }, [campaign.title, chapter.title, chapter.openingNarrative, entries, clues]);

  const generateRecap = useCallback(async () => {
    setIsLoading(true);
    const contextPayload = buildPayload();
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'recap',
          historicalPeriod: campaign.historicalPeriod,
          recapContext: contextPayload,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.recap) {
          setRecap(data.recap);
          setIsSimulated(Boolean(data.isSimulated));
          return;
        }
      }
      setRecap(buildDeterministicRecap(contextPayload));
      setIsSimulated(true);
    } catch {
      setRecap(buildDeterministicRecap(contextPayload));
      setIsSimulated(true);
    } finally {
      setIsLoading(false);
    }
  }, [buildPayload, campaign.historicalPeriod]);

  useEffect(() => {
    if (isOpen) {
      generateRecap();
    }
  }, [isOpen, generateRecap]);

  if (!isOpen) return null;

  const handleCopy = () => {
    if (!recap || typeof navigator === 'undefined') return;
    const text = [
      `RESUMO DA CRÔNICA: ${campaign.title} — ${chapter.title}`,
      '',
      'O QUE ACONTECEU:',
      ...recap.whatHappened.map((item) => `• ${item}`),
      '',
      'PISTAS DESCOBERTAS:',
      ...recap.cluesDiscovered.map((c) => `• ${c}`),
      '',
      'SITUAÇÃO ATUAL:',
      recap.currentSituation,
    ].join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-obsidian-900 border-2 border-gold-600/60 rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Cabeçalho */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-obsidian-750 bg-obsidian-850 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/40 flex items-center justify-center text-gold-400 shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-sm sm:text-base text-parchment-100 truncate">
                Resumir o que Perdi
              </h3>
              <p className="text-[11px] text-parchment-300/75 truncate">
                {chapter.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar resumo"
            className="p-1.5 rounded-lg text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {isLoading ? (
            <div className="py-10 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-gold-400 mx-auto animate-spin" />
              <p className="text-xs font-serif text-gold-300">
                Compilando os últimos turnos e pistas públicas do capítulo...
              </p>
            </div>
          ) : recap ? (
            <>
              <section className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-3.5 space-y-2">
                <h4 className="text-xs font-serif font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>O que aconteceu</span>
                </h4>
                <ul className="space-y-1.5 text-xs text-parchment-200 leading-relaxed">
                  {recap.whatHappened.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-gold-500 mt-0.5">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-3.5 space-y-2">
                <h4 className="text-xs font-serif font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  <span>Pistas descobertas no Mural</span>
                </h4>
                <ul className="space-y-1.5 text-xs text-parchment-200 leading-relaxed">
                  {recap.cluesDiscovered.map((clue, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-crimson-400 mt-0.5">◆</span>
                      <span>{clue}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="bg-gradient-to-br from-obsidian-850 to-obsidian-950 border border-gold-600/40 rounded-xl p-3.5 space-y-1.5">
                <h4 className="text-xs font-serif font-bold uppercase tracking-wider text-gold-300 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Situação atual</span>
                </h4>
                <p className="text-xs sm:text-sm font-serif text-parchment-100 leading-relaxed italic">
                  {recap.currentSituation}
                </p>
              </section>

              <p className="text-[10px] text-parchment-300/50 text-center font-sans">
                {isSimulated
                  ? 'Resumo gerado automaticamente pelo analisador da crônica (sigilo de sussurros e bolsos preservado).'
                  : 'Resumo sintetizado com IA ao vivo (sigilo de sussurros e bolsos preservado).'}
              </p>
            </>
          ) : null}
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-5 py-3 border-t border-obsidian-750 bg-obsidian-950 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={generateRecap}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-650 text-parchment-200 text-xs font-serif font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!recap || isLoading}
            className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-serif font-bold flex items-center gap-1.5 shadow-gold-glow disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Resumo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
