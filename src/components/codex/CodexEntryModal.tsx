'use client';

import React from 'react';
import { CodexEntry } from '@/types/game';
import { X, BookOpen, Lightbulb, Compass, Award } from 'lucide-react';

interface CodexEntryModalProps {
  entry: CodexEntry;
  onClose: () => void;
}

export const CodexEntryModal: React.FC<CodexEntryModalProps> = ({ entry, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-obsidian-900 border border-gold-600/70 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between border-b border-obsidian-750 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono bg-gold-500/15 text-gold-400 border border-gold-500/40 px-2 py-0.5 rounded font-bold">
                {entry.lifespan}
              </span>
              <span className="text-xs text-parchment-300 font-serif">Enciclopédia Histórica</span>
            </div>
            <h3 className="font-serif font-bold text-lg sm:text-xl text-parchment-100 mt-1">
              {entry.personName}
            </h3>
            <p className="text-xs text-gold-400 font-serif">{entry.roleTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Papel na Trama / Contexto de Jogo */}
        <div className="bg-obsidian-850 border border-obsidian-750 p-3.5 rounded-xl space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-parchment-200">
            <Compass className="w-4 h-4 text-gold-500" />
            <span>Papel na Ficção / Cena Atual</span>
          </div>
          <p className="text-xs text-parchment-300 leading-relaxed font-sans">
            {entry.inGameContext}
          </p>
        </div>

        {/* Quem a Pessoa Foi Na Vida Real */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-400">
            <BookOpen className="w-4 h-4" />
            <span>Quem foi na Vida Real</span>
          </div>
          <div className="bg-obsidian-950/80 border border-gold-900/50 p-3.5 rounded-xl text-xs sm:text-sm text-parchment-200 leading-relaxed font-sans">
            {entry.realHistorySummary}
          </div>
        </div>

        {/* Curiosidade Pouco Conhecida */}
        <div className="bg-gradient-to-br from-gold-950/40 to-obsidian-850 border border-gold-600/40 p-3.5 rounded-xl space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-300">
            <Lightbulb className="w-4 h-4 text-gold-400" />
            <span>Curiosidade Pouco Conhecida</span>
          </div>
          <p className="text-xs text-parchment-200 italic font-serif leading-relaxed">
            &ldquo;{entry.funFact}&rdquo;
          </p>
        </div>

        {/* Rodapé */}
        <div className="flex justify-end pt-2 border-t border-obsidian-750">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-serif font-bold bg-gold-500 hover:bg-gold-400 text-obsidian-950 rounded-lg shadow-gold-glow transition-all"
          >
            Fechar Registro
          </button>
        </div>
      </div>
    </div>
  );
};
