'use client';

import React, { useState } from 'react';
import { CodexEntry, RoleType } from '@/types/game';
import { CodexEntryModal } from './CodexEntryModal';
import {
  BookOpen,
  Lock,
  Unlock,
  Sparkles,
  HelpCircle,
  Award,
} from 'lucide-react';

interface CodexGridProps {
  entries: CodexEntry[];
  userRole: RoleType;
  onToggleUnlock: (id: string, isUnlocked: boolean) => Promise<void>;
}

export const CodexGrid: React.FC<CodexGridProps> = ({
  entries,
  userRole,
  onToggleUnlock,
}) => {
  const [selectedEntry, setSelectedEntry] = useState<CodexEntry | null>(null);

  return (
    <div className="space-y-4">
      {/* Banner Informativo */}
      <div className="bg-obsidian-850 border border-gold-600/40 p-3.5 sm:p-4 rounded-2xl flex items-start gap-3 shadow-md">
        <div className="w-9 h-9 rounded-xl bg-gold-500/10 border border-gold-500/40 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
          <BookOpen className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-serif font-bold text-sm sm:text-base text-parchment-100">
            Códice: Figuras na Vida Real
          </h3>
          <p className="text-xs text-parchment-300 mt-1 leading-relaxed">
            Pessoas verídicas que atuaram nos bastidores dos grandes acontecimentos. À medida que o grupo investiga e avança na trama, novas biografias históricas são reveladas.
          </p>
        </div>
      </div>

      {/* Grade de Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.map((entry) => {
          const isUnlocked = entry.isUnlocked;

          return (
            <div
              key={entry.id}
              onClick={() => {
                if (isUnlocked || userRole === 'gm') {
                  setSelectedEntry(entry);
                }
              }}
              className={`rounded-2xl p-4 transition-all border relative cursor-pointer ${
                isUnlocked
                  ? 'bg-obsidian-850 border-gold-600/50 hover:border-gold-500 hover:shadow-gold-glow hover:-translate-y-0.5'
                  : 'bg-obsidian-900/70 border-obsidian-800 opacity-75'
              }`}
            >
              {/* Badge de Status / Switch do Mestre */}
              <div className="flex items-center justify-between gap-2 border-b border-obsidian-750 pb-2.5">
                <span className="text-[11px] font-mono text-parchment-300/60">
                  {isUnlocked ? entry.lifespan : '??? – ???'}
                </span>

                {userRole === 'gm' ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleUnlock(entry.id, !entry.isUnlocked);
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-serif font-bold flex items-center gap-1 transition-colors ${
                      entry.isUnlocked
                        ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40'
                        : 'bg-obsidian-800 text-parchment-300/60 border border-obsidian-700 hover:text-gold-400'
                    }`}
                    title={entry.isUnlocked ? 'Bloquear para jogadores' : 'Desbloquear para o grupo'}
                  >
                    {entry.isUnlocked ? (
                      <>
                        <Unlock className="w-3 h-3 text-gold-400" />
                        <span>Desbloqueado</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>Desbloquear</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span
                    className={`text-[10px] font-serif px-2 py-0.5 rounded-full flex items-center gap-1 ${
                      isUnlocked
                        ? 'bg-gold-500/15 text-gold-400 border border-gold-500/30'
                        : 'bg-obsidian-800 text-parchment-300/50 border border-obsidian-750'
                    }`}
                  >
                    {isUnlocked ? <Sparkles className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    <span>{isUnlocked ? 'Revelado' : 'Oculto'}</span>
                  </span>
                )}
              </div>

              {/* Corpo do Card */}
              {isUnlocked ? (
                <div className="space-y-2 mt-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gold-500/20 text-gold-300 border border-gold-500/50 flex items-center justify-center font-serif font-bold text-xs shrink-0">
                      {entry.personName.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-serif font-bold text-sm sm:text-base text-parchment-100 truncate">
                        {entry.personName}
                      </h4>
                      <p className="text-[11px] text-gold-400 truncate">{entry.roleTitle}</p>
                    </div>
                  </div>

                  <p className="text-xs text-parchment-300 font-sans line-clamp-3 leading-relaxed">
                    {entry.realHistorySummary}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 mt-3 text-center py-4">
                  <div className="w-12 h-12 rounded-full bg-obsidian-800 border border-obsidian-700 mx-auto flex items-center justify-center text-obsidian-500">
                    <HelpCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-serif font-bold text-sm text-parchment-300/70">
                      Figura Histórica Desconhecida
                    </h4>
                    <p className="text-[11px] text-parchment-300/40 mt-1">
                      Continue investigando os caixotes e despachos da corte para revelar.
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal de Detalhes Enciclopédicos */}
      {selectedEntry && (
        <CodexEntryModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
      )}
    </div>
  );
};
