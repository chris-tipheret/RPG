'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Image as ImageIcon, KeyRound } from 'lucide-react';
import { Campaign } from '@/types/game';
import { getEraPreset } from '@/lib/rules/erasCatalog';

interface CampaignBannerProps {
  campaign: Campaign;
  activeChapterTitle?: string;
  isGM?: boolean;
  onOpenCoverSettings?: () => void;
}

export const CampaignBanner: React.FC<CampaignBannerProps> = ({
  campaign,
  activeChapterTitle,
  isGM = false,
  onOpenCoverSettings,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [campaign.coverImageUrl]);

  const eraPreset = getEraPreset(campaign.eraPresetId, campaign.historicalPeriod);
  const hasCoverImage = Boolean(campaign.coverImageUrl && !imgError);

  return (
    <section
      aria-label={`Banner da crônica ${campaign.title}`}
      className="relative w-full h-24 sm:h-32 overflow-hidden border-b border-obsidian-700/80 bg-obsidian-950 select-none"
    >
      {hasCoverImage ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={campaign.coverImageUrl}
            alt={`Capa de ${campaign.title}`}
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/70 to-obsidian-950/35" />
        </>
      ) : (
        <>
          <div
            className={`absolute inset-0 bg-gradient-to-br ${eraPreset.accentGradient}`}
          />
          {/* Padrão sutil de teia geométrica em CSS */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-25 pointer-events-none"
            style={{
              backgroundImage: [
                'repeating-radial-gradient(circle at 86% 24%, transparent 0, transparent 18px, rgba(200, 162, 83, 0.22) 18.5px, transparent 19.5px)',
                'linear-gradient(28deg, transparent 49.4%, rgba(200, 162, 83, 0.14) 49.8%, rgba(200, 162, 83, 0.14) 50.2%, transparent 50.6%)',
                'linear-gradient(152deg, transparent 49.4%, rgba(200, 162, 83, 0.14) 49.8%, rgba(200, 162, 83, 0.14) 50.2%, transparent 50.6%)',
              ].join(', '),
              backgroundSize: '100% 100%, 140px 140px, 140px 140px',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/85 via-obsidian-950/30 to-transparent" />
        </>
      )}

      <div className="relative z-10 h-full max-w-7xl mx-auto px-3 py-2 sm:px-6 sm:py-3 flex flex-col justify-between min-w-0">
        {/* Linha superior: Badge da época + Código de convite discreto (+ botão de capa para Narrador) */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] sm:text-xs font-medium truncate max-w-[66%] sm:max-w-md backdrop-blur-sm ${eraPreset.badgeColor}`}
            title={eraPreset.periodTag}
          >
            <span className="truncate">{eraPreset.periodTag}</span>
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded bg-obsidian-950/75 border border-obsidian-600/80 text-[10px] sm:text-[11px] font-mono text-parchment-300/90 backdrop-blur-sm"
              title={`Código de convite: ${campaign.inviteCode}`}
            >
              <KeyRound className="w-2.5 h-2.5 text-gold-400 shrink-0" />
              <span>{campaign.inviteCode}</span>
            </span>

            {isGM && onOpenCoverSettings && (
              <button
                type="button"
                onClick={onOpenCoverSettings}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-obsidian-900/85 hover:bg-obsidian-800 border border-gold-500/40 text-gold-300 text-[10px] sm:text-xs transition-colors backdrop-blur-sm"
                title="Configurar imagem de capa da crônica"
              >
                <ImageIcon className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">Capa</span>
              </button>
            )}
          </div>
        </div>

        {/* Linha inferior: Título da crônica e capítulo atual */}
        <div className="min-w-0">
          <h2 className="font-serif font-bold text-base sm:text-xl md:text-2xl text-parchment-50 truncate tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
            {campaign.title}
          </h2>
          {activeChapterTitle && (
            <p className="text-[11px] sm:text-xs text-gold-300/95 font-sans truncate flex items-center gap-1.5 mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <BookOpen className="w-3 h-3 text-gold-400 shrink-0" />
              <span className="truncate">{activeChapterTitle}</span>
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
