'use client';

import React, { useState, useEffect } from 'react';
import { Chapter, RoleType } from '@/types/game';
import { Clock, AlertTriangle, Pause, Play, CheckCircle } from 'lucide-react';

interface WorldClockBannerProps {
  chapter: Chapter;
  userRole: RoleType;
  onTogglePauseClock?: () => void;
  onCloseChapter?: () => void;
}

export const WorldClockBanner: React.FC<WorldClockBannerProps> = ({
  chapter,
  userRole,
  onTogglePauseClock,
  onCloseChapter,
}) => {
  const [timeLeft, setTimeLeft] = useState<{
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
    isCritical: boolean; // < 6 hours
  }>({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
    isCritical: false,
  });

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date().getTime();
      const end = new Date(chapter.worldClockEndsAt).getTime();
      const diff = end - now;

      if (chapter.isClockPaused) {
        return;
      }

      if (diff <= 0) {
        setTimeLeft({
          hours: 0,
          minutes: 0,
          seconds: 0,
          isExpired: true,
          isCritical: true,
        });
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({
        hours,
        minutes,
        seconds,
        isExpired: false,
        isCritical: hours < 6,
      });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [chapter.worldClockEndsAt, chapter.isClockPaused]);

  const pad = (n: number) => n.toString().padStart(2, '0');

  return (
    <div
      className={`w-full px-3 py-2 sm:px-6 border-b transition-colors ${
        chapter.isClockPaused
          ? 'bg-obsidian-850 border-amber-700/50 text-amber-200'
          : timeLeft.isCritical
          ? 'bg-crimson-950/70 border-crimson-800 text-red-200'
          : 'bg-obsidian-850 border-obsidian-700 text-parchment-200'
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        {/* Informações do Capítulo */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="bg-gold-500/15 border border-gold-500/40 text-gold-400 font-serif text-[10px] sm:text-xs px-2 py-0.5 rounded font-bold uppercase tracking-wider shrink-0">
            Capítulo {chapter.number}
          </span>
          <h2 className="font-serif font-semibold text-xs sm:text-sm truncate text-parchment-100">
            {chapter.title}
          </h2>
        </div>

        {/* Relógio do Mundo (Contagem Regressiva ao Vivo) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-mono font-medium">
            {chapter.isClockPaused ? (
              <Pause className="w-4 h-4 text-amber-400" />
            ) : timeLeft.isCritical ? (
              <AlertTriangle className="w-4 h-4 text-crimson-500 animate-bounce" />
            ) : (
              <Clock className="w-4 h-4 text-gold-500" />
            )}
            <span className="text-[11px] text-parchment-300 font-sans hidden md:inline">
              Prazo do Turno:
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold tracking-wider ${
                chapter.isClockPaused
                  ? 'bg-amber-950/80 text-amber-300 border border-amber-600/60'
                  : timeLeft.isCritical
                  ? 'bg-crimson-900/90 text-crimson-200 border border-crimson-600 animate-pulse'
                  : 'bg-obsidian-900 text-gold-300 border border-obsidian-600'
              }`}
            >
              {chapter.isClockPaused
                ? 'PAUSADO'
                : `${pad(timeLeft.hours)}:${pad(timeLeft.minutes)}:${pad(timeLeft.seconds)}`}
            </span>
          </div>

          {/* Controles Rápidos do Mestre */}
          {userRole === 'gm' && (
            <div className="flex items-center gap-1 border-l border-obsidian-600 pl-2">
              {onTogglePauseClock && (
                <button
                  onClick={onTogglePauseClock}
                  className="p-1 rounded bg-obsidian-750 hover:bg-obsidian-700 text-parchment-300 text-xs transition-colors"
                  title={chapter.isClockPaused ? 'Retomar Relógio' : 'Pausar Relógio'}
                >
                  {chapter.isClockPaused ? (
                    <Play className="w-3.5 h-3.5 text-gold-400" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-parchment-300" />
                  )}
                </button>
              )}
              {onCloseChapter && chapter.status === 'active' && (
                <button
                  onClick={onCloseChapter}
                  className="px-2 py-1 rounded bg-crimson-800/80 hover:bg-crimson-700 text-parchment-100 text-[11px] font-serif transition-colors flex items-center gap-1"
                  title="Encerrar capítulo e disparar síntese do diário"
                >
                  <CheckCircle className="w-3 h-3" />
                  <span className="hidden sm:inline">Encerrar</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
