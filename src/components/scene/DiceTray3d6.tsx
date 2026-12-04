'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { DiceRollTier } from '@/types/game';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';

export interface DiceTray3d6Props {
  dice: [number, number, number];
  isRolling: boolean;
  tier?: DiceRollTier;
  isBlind?: boolean;
  compact?: boolean;
  onAnimationComplete?: () => void;
}

const STOP_DELAYS_MS: [number, number, number] = [420, 680, 950];

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[32, 32]],
  2: [
    [19, 19],
    [45, 45],
  ],
  3: [
    [19, 19],
    [32, 32],
    [45, 45],
  ],
  4: [
    [19, 19],
    [45, 19],
    [19, 45],
    [45, 45],
  ],
  5: [
    [19, 19],
    [45, 19],
    [32, 32],
    [19, 45],
    [45, 45],
  ],
  6: [
    [19, 17],
    [45, 17],
    [19, 32],
    [45, 32],
    [19, 47],
    [45, 47],
  ],
};

function clampDieValue(val: number): 1 | 2 | 3 | 4 | 5 | 6 {
  const rounded = Math.round(val);
  if (rounded < 1) return 1;
  if (rounded > 6) return 6;
  return rounded as 1 | 2 | 3 | 4 | 5 | 6;
}

export const DiceTray3d6: React.FC<DiceTray3d6Props> = ({
  dice,
  isRolling,
  tier,
  isBlind = false,
  compact = false,
  onAnimationComplete,
}) => {
  const uid = useId().replace(/:/g, '');
  const onCompleteRef = useRef(onAnimationComplete);
  onCompleteRef.current = onAnimationComplete;

  const [settledDice, setSettledDice] = useState<[boolean, boolean, boolean]>([
    !isRolling,
    !isRolling,
    !isRolling,
  ]);
  const [justLanded, setJustLanded] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [tumbleFaces, setTumbleFaces] = useState<[number, number, number]>([
    dice[0],
    dice[1],
    dice[2],
  ]);

  useEffect(() => {
    if (!isRolling) {
      setSettledDice([true, true, true]);
      setJustLanded([false, false, false]);
      return;
    }

    setSettledDice([false, false, false]);
    setJustLanded([false, false, false]);

    try {
      getAtmosphereEngine().playNaturalDiceSequence();
    } catch {}

    const faceInterval = setInterval(() => {
      setTumbleFaces([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 80);

    const timers: ReturnType<typeof setTimeout>[] = [];

    STOP_DELAYS_MS.forEach((delayMs, index) => {
      const stopTimer = setTimeout(() => {
        setSettledDice((prev) => {
          const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
          next[index] = true;
          return next;
        });
        setJustLanded((prev) => {
          const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
          next[index] = true;
          return next;
        });

        const clearBounceTimer = setTimeout(() => {
          setJustLanded((prev) => {
            const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
            next[index] = false;
            return next;
          });
        }, 220);
        timers.push(clearBounceTimer);

        if (index === 2) {
          clearInterval(faceInterval);
          onCompleteRef.current?.();
        }
      }, delayMs);

      timers.push(stopTimer);
    });

    return () => {
      clearInterval(faceInterval);
      timers.forEach((t) => clearTimeout(t));
    };
  }, [isRolling]);

  const allSettled = settledDice[0] && settledDice[1] && settledDice[2];
  const showCriticalAura = allSettled && !isRolling && !isBlind && tier === 'critico_historico';
  const showDisasterFlair = allSettled && !isRolling && !isBlind && tier === 'falha_grave';

  const trayClasses = [
    'relative rounded-2xl border overflow-hidden transition-all duration-300 select-none',
    compact ? 'px-3 py-2.5' : 'px-4 py-4 sm:px-6 sm:py-5',
    showCriticalAura
      ? 'border-gold-400 shadow-[0_0_26px_rgba(212,175,55,0.42)]'
      : showDisasterFlair
      ? 'border-crimson-500 shadow-[0_0_22px_rgba(201,59,59,0.4)] anansi-tray-tremor'
      : 'border-gold-600/45 shadow-[inset_0_2px_18px_rgba(0,0,0,0.85),0_8px_22px_rgba(0,0,0,0.55)]',
  ].join(' ');

  return (
    <div
      className={trayClasses}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(44, 27, 17, 0.96) 0%, rgba(20, 14, 11, 0.98) 64%, #0B0908 100%)',
      }}
      aria-label={isBlind ? 'Bandeja de rolagem oculta 3d6' : `Bandeja de dados ${dice.join(', ')}`}
    >
      {/* Moldura interna dourada sutil da bandeja de madeira/obsidiana */}
      <div className="pointer-events-none absolute inset-1.5 rounded-xl border border-gold-500/20" />

      {/* Aura de brilho dourado para Crítico Histórico */}
      {showCriticalAura && (
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(212,175,55,0.28) 0%, transparent 72%)',
          }}
        />
      )}

      {/* Brilho carmesim sutil para Falha Grave */}
      {showDisasterFlair && (
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(201,59,59,0.26) 0%, transparent 72%)',
          }}
        />
      )}

      <div
        className={`relative z-10 flex items-center justify-center ${
          compact ? 'gap-2.5 sm:gap-3' : 'gap-3.5 sm:gap-5'
        }`}
      >
        {[0, 1, 2].map((idx) => {
          const isDieSettled = settledDice[idx];
          const isDieHopping = isRolling && !isDieSettled;
          const isDieLanding = justLanded[idx];
          const faceValue = clampDieValue(isDieSettled ? dice[idx] : tumbleFaces[idx]);
          const isGoldHighlight = !isBlind && isDieSettled && (faceValue === 1 || faceValue === 6);
          const pips = PIP_COORDS[faceValue];
          const dieSizeClass = compact
            ? 'w-11 h-11 sm:w-12 sm:h-12'
            : 'w-14 h-14 sm:w-16 sm:h-16';

          return (
            <div key={idx} className="relative flex flex-col items-center">
              {/* Sombra dinâmica na mesa de feltro */}
              <div
                className={`absolute -bottom-1.5 rounded-full bg-black/75 blur-[3px] transition-all duration-150 ${
                  compact ? 'w-8 h-1.5' : 'w-11 h-2'
                } ${isDieHopping ? 'scale-75 opacity-45' : 'scale-100 opacity-85'}`}
              />

              <div
                className={`${dieSizeClass} will-change-transform ${
                  isDieHopping
                    ? `anansi-die-tumble-${idx}`
                    : isDieLanding
                    ? 'anansi-die-land'
                    : 'transition-transform duration-200'
                }`}
              >
                <svg
                  viewBox="0 0 64 64"
                  className={`w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)] ${
                    isGoldHighlight && showCriticalAura
                      ? 'drop-shadow-[0_0_10px_rgba(212,175,55,0.75)]'
                      : ''
                  }`}
                >
                  <defs>
                    <linearGradient id={`ivory-${uid}-${idx}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={isBlind ? '#261D18' : '#FCF8EE'} />
                      <stop offset="52%" stopColor={isBlind ? '#191310' : '#EFE3C6'} />
                      <stop offset="100%" stopColor={isBlind ? '#100C0A' : '#DAC69F'} />
                    </linearGradient>
                    <radialGradient id={`gold-pip-${uid}-${idx}`} cx="35%" cy="35%" r="65%">
                      <stop offset="0%" stopColor="#FBE9AE" />
                      <stop offset="55%" stopColor="#D4AF37" />
                      <stop offset="100%" stopColor="#7C5916" />
                    </radialGradient>
                    <radialGradient id={`dark-pip-${uid}-${idx}`} cx="35%" cy="35%" r="65%">
                      <stop offset="0%" stopColor="#4B331A" />
                      <stop offset="70%" stopColor="#27180A" />
                      <stop offset="100%" stopColor="#140B04" />
                    </radialGradient>
                  </defs>

                  {/* Corpo do dado em marfim/osso (ou obsidiana selada se oculto) */}
                  <rect
                    x="3"
                    y="3"
                    width="58"
                    height="58"
                    rx="13"
                    fill={`url(#ivory-${uid}-${idx})`}
                    stroke={
                      showDisasterFlair
                        ? '#C93B3B'
                        : isGoldHighlight || isBlind
                        ? '#D4AF37'
                        : '#B8A278'
                    }
                    strokeWidth={isGoldHighlight || showDisasterFlair ? '2.2' : '1.6'}
                  />

                  {/* Chanfro interno sutil */}
                  <rect
                    x="6.5"
                    y="6.5"
                    width="51"
                    height="51"
                    rx="10"
                    fill="none"
                    stroke={isBlind ? 'rgba(212,175,55,0.28)' : 'rgba(255,255,255,0.5)'}
                    strokeWidth="1"
                  />

                  {isBlind ? (
                    <g>
                      <circle
                        cx="32"
                        cy="32"
                        r="16"
                        fill="rgba(139, 26, 43, 0.4)"
                        stroke="#D4AF37"
                        strokeOpacity="0.7"
                        strokeWidth="1.4"
                        strokeDasharray="3 2"
                      />
                      <text
                        x="32"
                        y="33.5"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#F4D784"
                        fontSize="24"
                        fontWeight="700"
                        fontFamily="serif"
                      >
                        ?
                      </text>
                    </g>
                  ) : (
                    <g>
                      {pips.map(([px, py], pipIdx) => (
                        <circle
                          key={pipIdx}
                          cx={px}
                          cy={py}
                          r={faceValue === 1 ? 6.2 : 4.7}
                          fill={
                            isGoldHighlight
                              ? `url(#gold-pip-${uid}-${idx})`
                              : `url(#dark-pip-${uid}-${idx})`
                          }
                          stroke={isGoldHighlight ? 'rgba(255,244,205,0.65)' : 'rgba(212,175,55,0.22)'}
                          strokeWidth="0.7"
                        />
                      ))}
                    </g>
                  )}
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      {/* Animações GPU 60fps para quique natural, pouso assíncrono e tremor de falha grave */}
      <style jsx>{`
        @keyframes anansi-tumble-0 {
          0% {
            transform: translate3d(-10px, -18px, 0) rotate(-28deg) scale(0.88);
          }
          28% {
            transform: translate3d(6px, -24px, 0) rotate(120deg) scale(1.1);
          }
          62% {
            transform: translate3d(-5px, 2px, 0) rotate(245deg) scale(0.95);
          }
          85% {
            transform: translate3d(3px, -7px, 0) rotate(325deg) scale(1.04);
          }
          100% {
            transform: translate3d(0, 0, 0) rotate(360deg) scale(1);
          }
        }

        @keyframes anansi-tumble-1 {
          0% {
            transform: translate3d(8px, -22px, 0) rotate(24deg) scale(0.86);
          }
          32% {
            transform: translate3d(-8px, -26px, 0) rotate(-135deg) scale(1.12);
          }
          65% {
            transform: translate3d(6px, 3px, 0) rotate(-260deg) scale(0.94);
          }
          86% {
            transform: translate3d(-3px, -8px, 0) rotate(-335deg) scale(1.05);
          }
          100% {
            transform: translate3d(0, 0, 0) rotate(-360deg) scale(1);
          }
        }

        @keyframes anansi-tumble-2 {
          0% {
            transform: translate3d(12px, -20px, 0) rotate(-18deg) scale(0.87);
          }
          30% {
            transform: translate3d(-7px, -25px, 0) rotate(148deg) scale(1.11);
          }
          60% {
            transform: translate3d(7px, 2px, 0) rotate(270deg) scale(0.95);
          }
          84% {
            transform: translate3d(-4px, -6px, 0) rotate(340deg) scale(1.04);
          }
          100% {
            transform: translate3d(0, 0, 0) rotate(360deg) scale(1);
          }
        }

        @keyframes anansi-land-bounce {
          0% {
            transform: translate3d(0, -6px, 0) scale(1.09);
          }
          55% {
            transform: translate3d(0, 2px, 0) scale(0.96);
          }
          100% {
            transform: translate3d(0, 0, 0) scale(1);
          }
        }

        @keyframes anansi-tray-shake {
          0%,
          100% {
            transform: translate3d(0, 0, 0);
          }
          20% {
            transform: translate3d(-3px, 0, 0);
          }
          40% {
            transform: translate3d(3px, 0, 0);
          }
          60% {
            transform: translate3d(-2px, 0, 0);
          }
          80% {
            transform: translate3d(2px, 0, 0);
          }
        }

        .anansi-die-tumble-0 {
          animation: anansi-tumble-0 0.34s cubic-bezier(0.25, 0.6, 0.35, 1) infinite;
        }

        .anansi-die-tumble-1 {
          animation: anansi-tumble-1 0.36s cubic-bezier(0.25, 0.6, 0.35, 1) infinite;
        }

        .anansi-die-tumble-2 {
          animation: anansi-tumble-2 0.38s cubic-bezier(0.25, 0.6, 0.35, 1) infinite;
        }

        .anansi-die-land {
          animation: anansi-land-bounce 0.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        .anansi-tray-tremor {
          animation: anansi-tray-shake 0.34s ease-out 1;
        }
      `}</style>
    </div>
  );
};
