'use client';

import React, { useState, useEffect } from 'react';
import {
  getAtmosphereEngine,
  MusicTrackType,
  AudioEngineState,
} from '@/lib/audio/WebAudioAtmosphereEngine';
import { AtmosphereType } from '@/types/game';
import {
  Volume2,
  VolumeX,
  Music,
  Wind,
  Sparkles,
  Dices,
  X,
  Play,
  Square,
  Sliders,
} from 'lucide-react';

interface AudioMixerPopoverProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AudioMixerPopover: React.FC<AudioMixerPopoverProps> = ({
  isOpen,
  onClose,
}) => {
  const engine = getAtmosphereEngine();
  const [engineState, setEngineState] = useState<AudioEngineState>(() => {
    try {
      if (typeof (engine as any).getState === 'function') {
        return (engine as any).getState();
      }
    } catch {}
    return {
      currentAtmosphere: 'silencio',
      currentMusic: 'silencio',
      isMuted: false,
      masterVolume: 0.35,
      musicVolume: 0.45,
      ambienceVolume: 0.5,
      sfxVolume: 0.7,
      isAudioUnlocked: false,
      isVoiceDucking: false,
    };
  });

  // ESC fecha o modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Sincroniza em tempo real com o motor procedural de áudio
  useEffect(() => {
    if (typeof (engine as any).subscribe !== 'function') return;

    try {
      const unsubscribe = (engine as any).subscribe((newState: AudioEngineState) => {
        setEngineState({ ...newState });
      });
      return () => {
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    } catch {}
  }, [engine]);

  if (!isOpen) return null;

  const musicTracks: Array<{
    id: MusicTrackType;
    title: string;
    instrumentation: string;
  }> = [
    {
      id: 'tema_travessia',
      title: 'Travessia do Atlântico',
      instrumentation: 'Cravo barroco e violoncelo melancólico',
    },
    {
      id: 'tema_misterio',
      title: 'Sombras no Paiol',
      instrumentation: 'Pizzicato tenso e viola da gamba',
    },
    {
      id: 'tema_corte',
      title: 'Minueto do Paço Real',
      instrumentation: 'Cravo de câmara e flauta barroca',
    },
    {
      id: 'tema_taverna',
      title: 'Cais de Belém (Taverna)',
      instrumentation: 'Viola de arame e alaúde luso-brasileiro',
    },
  ];

  const atmospheres: Array<{
    id: AtmosphereType;
    title: string;
    description: string;
  }> = [
    {
      id: 'mar_caravela',
      title: 'Nau Capitânia (Ondas)',
      description: 'Marulho do Atlântico e rangido de carvalho',
    },
    {
      id: 'chuva_lisboa',
      title: 'Chuva no Tejo',
      description: 'Precipitação e gotas estocásticas no cais',
    },
    {
      id: 'salao_corte',
      title: 'Salão da Nobreza',
      description: 'Drone suave e murmúrios solenes da corte',
    },
    {
      id: 'porto_noite',
      title: 'Porto na Penumbra',
      description: 'Brisa marinha noturna e calmaria',
    },
  ];

  const handleToggleMute = () => {
    try {
      engine.toggleMute();
    } catch (e) {
      console.warn('[AudioMixer] erro ao mutar:', e);
    }
  };

  const handleSelectMusic = async (track: MusicTrackType) => {
    try {
      if (typeof (engine as any).unlockAudio === 'function') {
        await (engine as any).unlockAudio();
      }
      if (engineState.currentMusic === track) {
        if (typeof (engine as any).stopMusic === 'function') {
          (engine as any).stopMusic();
        }
      } else {
        if (typeof (engine as any).playMusic === 'function') {
          (engine as any).playMusic(track);
        }
      }
    } catch (e) {
      console.warn('[AudioMixer] erro ao tocar música:', e);
    }
  };

  const handleSelectAtmosphere = async (atm: AtmosphereType) => {
    try {
      if (typeof (engine as any).unlockAudio === 'function') {
        await (engine as any).unlockAudio();
      }
      if (engineState.currentAtmosphere === atm) {
        if (typeof (engine as any).stopAmbience === 'function') {
          (engine as any).stopAmbience();
        } else {
          engine.stop();
        }
      } else {
        engine.play(atm);
      }
    } catch (e) {
      console.warn('[AudioMixer] erro ao tocar clima:', e);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-start sm:items-center justify-center pt-16 sm:pt-4 p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-obsidian-900 border border-gold-600/60 rounded-2xl max-w-lg w-full p-4 sm:p-6 shadow-2xl relative space-y-4 max-h-[85vh] sm:max-h-[90vh] overflow-y-auto dossier-border my-auto sm:my-0"
      >
        {/* Cabeçalho do Mixer */}
        <div className="flex items-center justify-between border-b border-obsidian-750 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gold-500/10 border border-gold-500/40 flex items-center justify-center text-gold-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-sm sm:text-base text-parchment-100 flex items-center gap-1.5">
                <span>Câmara Sonora & Acústica 1808</span>
              </h3>
              <p className="text-[11px] text-parchment-300">
                Mixer procedural com síntese nativa Web Audio (Zero MP3)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Botão Mute Geral */}
            <button
              type="button"
              onClick={handleToggleMute}
              className={`p-1.5 rounded-lg border transition-colors ${
                engineState.isMuted
                  ? 'bg-crimson-900/60 text-crimson-300 border-crimson-600/80'
                  : 'bg-obsidian-800 text-gold-400 border-gold-600/40 hover:bg-obsidian-750'
              }`}
              title={engineState.isMuted ? 'Desmutar Áudio Geral' : 'Mutar Todo o Áudio'}
            >
              {engineState.isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            {/* Fechar */}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800 transition-colors"
              title="Fechar (ESC)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 1. MÚSICA PROCEDURAL DE ÉPOCA */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-serif font-bold text-parchment-200 uppercase tracking-wider flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-gold-500" />
              <span>Música Barroca Procedural</span>
            </label>
            {engineState.currentMusic !== 'silencio' && (
              <button
                type="button"
                onClick={() => {
                  try {
                    if (typeof (engine as any).stopMusic === 'function') {
                      (engine as any).stopMusic();
                    }
                  } catch {}
                }}
                className="text-[10px] text-crimson-400 hover:text-crimson-300 font-serif flex items-center gap-1"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Silenciar Música</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {musicTracks.map((track) => {
              const isPlaying = engineState.currentMusic === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectMusic(track.id)}
                  className={`text-left p-2.5 rounded-xl border transition-all text-xs flex items-start justify-between gap-2 ${
                    isPlaying
                      ? 'bg-gold-500/15 border-gold-500 text-parchment-100 shadow-gold-glow/20'
                      : 'bg-obsidian-850 border-obsidian-700/80 text-parchment-300 hover:border-obsidian-600 hover:bg-obsidian-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-serif font-bold text-parchment-100 truncate flex items-center gap-1">
                      {isPlaying && <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-ping" />}
                      <span className="truncate">{track.title}</span>
                    </div>
                    <div className="text-[10px] text-parchment-300/70 truncate mt-0.5 font-sans">
                      {track.instrumentation}
                    </div>
                  </div>
                  <div className="shrink-0 mt-0.5">
                    {isPlaying ? (
                      <span className="w-4 h-4 rounded-full bg-gold-500 text-obsidian-950 flex items-center justify-center text-[10px] font-bold">
                        ✓
                      </span>
                    ) : (
                      <Play className="w-3.5 h-3.5 text-parchment-300/40" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. AMBIÊNCIA MARÍTIMA E CLIMA */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-serif font-bold text-parchment-200 uppercase tracking-wider flex items-center gap-1.5">
              <Wind className="w-3.5 h-3.5 text-gold-500" />
              <span>Ambiência & Clima Acústico</span>
            </label>
            {engineState.currentAtmosphere !== 'silencio' && (
              <button
                type="button"
                onClick={() => {
                  try {
                    if (typeof (engine as any).stopAmbience === 'function') {
                      (engine as any).stopAmbience();
                    } else {
                      engine.stop();
                    }
                  } catch {}
                }}
                className="text-[10px] text-crimson-400 hover:text-crimson-300 font-serif flex items-center gap-1"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Silenciar Clima</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {atmospheres.map((atm) => {
              const isActive = engineState.currentAtmosphere === atm.id;
              return (
                <button
                  key={atm.id}
                  type="button"
                  onClick={() => handleSelectAtmosphere(atm.id)}
                  className={`text-left p-2.5 rounded-xl border transition-all text-xs flex items-start justify-between gap-2 ${
                    isActive
                      ? 'bg-gold-500/15 border-gold-500 text-parchment-100 shadow-gold-glow/20'
                      : 'bg-obsidian-850 border-obsidian-700/80 text-parchment-300 hover:border-obsidian-600 hover:bg-obsidian-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-serif font-bold text-parchment-100 truncate flex items-center gap-1">
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-ping" />}
                      <span className="truncate">{atm.title}</span>
                    </div>
                    <div className="text-[10px] text-parchment-300/70 truncate mt-0.5 font-sans">
                      {atm.description}
                    </div>
                  </div>
                  <div className="shrink-0 mt-0.5">
                    {isActive ? (
                      <span className="w-4 h-4 rounded-full bg-gold-500 text-obsidian-950 flex items-center justify-center text-[10px] font-bold">
                        ✓
                      </span>
                    ) : (
                      <Play className="w-3.5 h-3.5 text-parchment-300/40" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. SLIDERS DE VOLUME INDEPENDENTES */}
        <div className="bg-obsidian-850 p-3.5 rounded-xl border border-obsidian-750 space-y-3">
          <span className="text-[11px] font-serif font-bold text-parchment-300 uppercase tracking-wider block">
            Ajuste Fino de Volume por Canal
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Volume da Música */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-parchment-300">
                <span className="flex items-center gap-1">
                  <Music className="w-3 h-3 text-gold-500" />
                  <span>Música</span>
                </span>
                <span className="font-mono text-gold-400">
                  {Math.round((engineState.musicVolume ?? 0.45) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round((engineState.musicVolume ?? 0.45) * 100)}
                onChange={(e) => {
                  try {
                    const val = Number(e.target.value) / 100;
                    if (typeof (engine as any).setMusicVolume === 'function') {
                      (engine as any).setMusicVolume(val);
                    }
                  } catch {}
                }}
                className="w-full h-1.5 accent-gold-500 bg-obsidian-700 rounded cursor-pointer"
              />
            </div>

            {/* Volume da Ambiência */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-parchment-300">
                <span className="flex items-center gap-1">
                  <Wind className="w-3 h-3 text-gold-500" />
                  <span>Ambiência</span>
                </span>
                <span className="font-mono text-gold-400">
                  {Math.round((engineState.ambienceVolume ?? 0.5) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round((engineState.ambienceVolume ?? 0.5) * 100)}
                onChange={(e) => {
                  try {
                    const val = Number(e.target.value) / 100;
                    if (typeof (engine as any).setAmbienceVolume === 'function') {
                      (engine as any).setAmbienceVolume(val);
                    }
                  } catch {}
                }}
                className="w-full h-1.5 accent-gold-500 bg-obsidian-700 rounded cursor-pointer"
              />
            </div>

            {/* Volume dos Efeitos (SFX) */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-parchment-300">
                <span className="flex items-center gap-1">
                  <Dices className="w-3 h-3 text-gold-500" />
                  <span>Efeitos (SFX)</span>
                </span>
                <span className="font-mono text-gold-400">
                  {Math.round((engineState.sfxVolume ?? 0.7) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round((engineState.sfxVolume ?? 0.7) * 100)}
                onChange={(e) => {
                  try {
                    const val = Number(e.target.value) / 100;
                    if (typeof (engine as any).setSfxVolume === 'function') {
                      (engine as any).setSfxVolume(val);
                    }
                  } catch {}
                }}
                className="w-full h-1.5 accent-gold-500 bg-obsidian-700 rounded cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* 4. BOTÕES DE TESTE DE SFX TÁTEIS */}
        <div className="flex items-center justify-between text-[11px] text-parchment-300/80 pt-1">
          <span>Testar Efeitos Táteis:</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                try {
                  engine.playDiceRollSound();
                } catch {}
              }}
              className="px-2 py-1 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-700 rounded-lg text-parchment-200 transition-colors flex items-center gap-1"
            >
              <Dices className="w-3 h-3 text-gold-500" />
              <span>Dados no Mogno</span>
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  if (typeof (engine as any).playWaxSealStamp === 'function') {
                    (engine as any).playWaxSealStamp();
                  } else {
                    engine.playWaxSeal();
                  }
                } catch {}
              }}
              className="px-2 py-1 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-700 rounded-lg text-parchment-200 transition-colors flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 text-crimson-400" />
              <span>Selo de Lacre</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
