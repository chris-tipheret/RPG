'use client';

import React, { useState } from 'react';

interface AnansiLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
} as const;

/**
 * Logo oficial da plataforma ANANSI — Teia de Crônicas.
 * Renderiza automaticamente `/logo-anansi.png` se presente em `public/`,
 * com fallback imediato em SVG geométrico dourado (teia + dado d6 central).
 */
export const AnansiLogo: React.FC<AnansiLogoProps> = ({
  size = 'md',
  showWordmark = false,
  subtitle = 'Teia de Crônicas',
  className = '',
}) => {
  const [customLoaded, setCustomLoaded] = useState(false);
  const [customFailed, setCustomFailed] = useState(false);

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${SIZE_MAP[size]} relative rounded-full bg-gradient-to-br from-obsidian-850 via-obsidian-950 to-obsidian-900 border border-gold-500/60 shadow-gold-glow flex items-center justify-center overflow-hidden shrink-0`}
      >
        {!customFailed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/logo-anansi.png"
            alt="Logo Anansi"
            onLoad={() => setCustomLoaded(true)}
            onError={() => setCustomFailed(true)}
            className={`w-full h-full object-cover ${customLoaded ? 'block' : 'hidden'}`}
          />
        )}

        {!customLoaded && (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-[82%] h-[82%]"
            aria-hidden="true"
          >
            {/* Teia radial geométrica dourada */}
            <g stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="1.2">
              <line x1="32" y1="4" x2="32" y2="60" />
              <line x1="4" y1="32" x2="60" y2="32" />
              <line x1="12" y1="12" x2="52" y2="52" />
              <line x1="52" y1="12" x2="12" y2="52" />
              <polygon points="32,8 49,15 56,32 49,49 32,56 15,49 8,32 15,15" />
              <polygon points="32,16 43,21 48,32 43,43 32,48 21,43 16,32 21,21" />
            </g>

            {/* Dado d6 isométrico ao centro */}
            <polygon
              points="32,20 42,26 42,38 32,44 22,38 22,26"
              fill="#171412"
              stroke="#E5C158"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polyline
              points="22,26 32,32 42,26"
              stroke="#E5C158"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <line x1="32" y1="32" x2="32" y2="44" stroke="#E5C158" strokeWidth="1.4" />
            {/* Pips dourados do d6 */}
            <circle cx="32" cy="25.5" r="1.35" fill="#F3DC92" />
            <circle cx="26.5" cy="34.5" r="1.2" fill="#E5C158" />
            <circle cx="37.2" cy="33" r="1.2" fill="#E5C158" />
            <circle cx="37.2" cy="37.5" r="1.2" fill="#E5C158" />
          </svg>
        )}
      </div>

      {showWordmark && (
        <div className="min-w-0 leading-tight">
          <span className="font-serif font-extrabold text-base sm:text-lg tracking-[0.16em] text-parchment-100 block">
            ANANSI
          </span>
          {subtitle && (
            <span className="text-[10px] text-gold-400/85 uppercase tracking-[0.2em] font-sans block truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
