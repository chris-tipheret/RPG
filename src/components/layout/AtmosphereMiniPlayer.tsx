'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  getAtmosphereEngine,
  AudioEngineState,
  MusicTrackType,
} from '@/lib/audio/WebAudioAtmosphereEngine';
import { AtmosphereType } from '@/types/game';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Music,
  ChevronUp,
  ChevronDown,
  Link as LinkIcon,
  Check,
  AlertCircle,
} from 'lucide-react';

interface AtmospherePreset {
  id: 'travessia' | 'corte' | 'investigacao' | 'lisboa';
  label: string;
  shortLabel: string;
  music: MusicTrackType;
  atmosphere: AtmosphereType;
}

const ATMOSPHERE_PRESETS: AtmospherePreset[] = [
  {
    id: 'travessia',
    label: 'Mar em Tempestade / Travessia',
    shortLabel: 'Travessia',
    music: 'tema_travessia',
    atmosphere: 'mar_caravela',
  },
  {
    id: 'corte',
    label: 'Salão da Corte',
    shortLabel: 'Salão da Corte',
    music: 'tema_corte',
    atmosphere: 'salao_corte',
  },
  {
    id: 'investigacao',
    label: 'Investigação Noturna',
    shortLabel: 'Investigação Noturna',
    music: 'tema_misterio',
    atmosphere: 'porto_noite',
  },
  {
    id: 'lisboa',
    label: 'Chuva de Lisboa / Taverna',
    shortLabel: 'Taverna & Chuva',
    music: 'tema_taverna',
    atmosphere: 'chuva_lisboa',
  },
];

interface AtmosphereMiniPlayerProps {
  campaignId: string;
  defaultAtmosphere?: AtmosphereType;
  isGm?: boolean;
}

export const AtmosphereMiniPlayer: React.FC<AtmosphereMiniPlayerProps> = ({
  campaignId,
  defaultAtmosphere,
  isGm = false,
}) => {
  const engine = getAtmosphereEngine();
  const customAudioRef = useRef<HTMLAudioElement | null>(null);

  const [engineState, setEngineState] = useState<AudioEngineState>(() => engine.getState());
  const [selectedPresetId, setSelectedPresetId] = useState<AtmospherePreset['id']>(() => {
    if (defaultAtmosphere === 'salao_corte') return 'corte';
    if (defaultAtmosphere === 'porto_noite') return 'investigacao';
    if (defaultAtmosphere === 'chuva_lisboa') return 'lisboa';
    return 'travessia';
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [activeCustomUrl, setActiveCustomUrl] = useState<string>('');
  const [isCustomPlaying, setIsCustomPlaying] = useState(false);
  const [customUrlError, setCustomUrlError] = useState<string | null>(null);
  const [showCustomUrlBox, setShowCustomUrlBox] = useState(false);

  const storageKey = `dossie1808_audio_prefs_${campaignId || 'default'}`;

  // Carrega preferência salva localmente
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (
        parsed?.presetId &&
        ATMOSPHERE_PRESETS.some((p) => p.id === parsed.presetId)
      ) {
        setSelectedPresetId(parsed.presetId);
      }
      if (typeof parsed?.customUrl === 'string' && parsed.customUrl.trim()) {
        setCustomUrlInput(parsed.customUrl);
        setActiveCustomUrl(parsed.customUrl.trim());
      }
    } catch {}
  }, [storageKey]);

  const persistPrefs = (presetId: AtmospherePreset['id'], customUrl: string) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ presetId, customUrl }));
    } catch {}
  };

  // Sincroniza estado com WebAudioAtmosphereEngine
  useEffect(() => {
    return engine.subscribe((next) => {
      setEngineState({ ...next });
    });
  }, [engine]);

  // Ajusta volume e ducking da faixa externa (quando ativa)
  useEffect(() => {
    const audio = customAudioRef.current;
    if (!audio) return;
    const duckFactor = engineState.isVoiceDucking ? 0.12 : 1;
    const targetVol = engineState.isMuted
      ? 0
      : Math.max(0, Math.min(1, engineState.masterVolume * duckFactor));
    audio.volume = targetVol;
  }, [engineState.masterVolume, engineState.isMuted, engineState.isVoiceDucking]);

  // Limpa áudio externo ao desmontar
  useEffect(() => {
    const audio = customAudioRef.current;
    return () => {
      if (audio) {
        try {
          audio.pause();
        } catch {}
      }
    };
  }, []);

  const selectedPreset =
    ATMOSPHERE_PRESETS.find((p) => p.id === selectedPresetId) || ATMOSPHERE_PRESETS[0];

  const isProceduralPlaying =
    engineState.currentMusic !== 'silencio' || engineState.currentAtmosphere !== 'silencio';
  const isPlaying = isProceduralPlaying || isCustomPlaying;

  const startPlayback = async (preset: AtmospherePreset, customUrlOverride?: string) => {
    setCustomUrlError(null);
    await engine.unlockAudio();

    const urlToUse = (customUrlOverride ?? activeCustomUrl).trim();
    if (urlToUse && customAudioRef.current) {
      try {
        engine.stopMusic();
        engine.play(preset.atmosphere);
        if (customAudioRef.current.src !== urlToUse) {
          customAudioRef.current.src = urlToUse;
        }
        await customAudioRef.current.play();
        setIsCustomPlaying(true);
        return;
      } catch {
        setIsCustomPlaying(false);
        setCustomUrlError('Áudio externo falhou; tocando trilha sintetizada 1808.');
      }
    }

    // Fallback garantido via Web Audio procedural
    engine.playMusic(preset.music);
    engine.play(preset.atmosphere);
  };

  const stopPlayback = () => {
    engine.stopMusic();
    engine.stopAmbience();
    if (customAudioRef.current) {
      try {
        customAudioRef.current.pause();
      } catch {}
    }
    setIsCustomPlaying(false);
  };

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      await startPlayback(selectedPreset);
    }
  };

  const handleSelectPreset = async (preset: AtmospherePreset) => {
    setSelectedPresetId(preset.id);
    persistPrefs(preset.id, activeCustomUrl);
    if (isCustomPlaying && customAudioRef.current) {
      try {
        customAudioRef.current.pause();
      } catch {}
      setIsCustomPlaying(false);
    }
    await engine.unlockAudio();
    engine.playMusic(preset.music);
    engine.play(preset.atmosphere);
  };

  const handleApplyCustomUrl = async () => {
    const trimmed = customUrlInput.trim();
    setCustomUrlError(null);
    setActiveCustomUrl(trimmed);
    persistPrefs(selectedPresetId, trimmed);

    if (!trimmed) {
      if (customAudioRef.current) {
        try {
          customAudioRef.current.pause();
        } catch {}
      }
      setIsCustomPlaying(false);
      if (isPlaying) {
        engine.playMusic(selectedPreset.music);
        engine.play(selectedPreset.atmosphere);
      }
      return;
    }

    await startPlayback(selectedPreset, trimmed);
  };

  const currentTrackDisplay = (() => {
    if (isCustomPlaying && activeCustomUrl) {
      return 'Faixa Personalizada';
    }
    if (isProceduralPlaying) {
      const matched = ATMOSPHERE_PRESETS.find(
        (p) =>
          p.music === engineState.currentMusic ||
          p.atmosphere === engineState.currentAtmosphere
      );
      return matched ? matched.shortLabel : selectedPreset.shortLabel;
    }
    return selectedPreset.shortLabel;
  })();

  return (
    <div className="fixed bottom-[60px] sm:bottom-[66px] left-0 right-0 z-30 pointer-events-none px-2.5 sm:px-4">
      <div className="max-w-md mx-auto pointer-events-auto">
        <audio
          ref={customAudioRef}
          loop
          preload="none"
          onError={() => {
            if (!isCustomPlaying) return;
            setIsCustomPlaying(false);
            setCustomUrlError('URL externa indisponível; usando trilha histórica 1808.');
            engine.playMusic(selectedPreset.music);
            engine.play(selectedPreset.atmosphere);
          }}
          className="hidden"
        />

        {/* Painel Expansível de Seleção de Atmosferas & Volume */}
        {isExpanded && (
          <div className="mb-1.5 bg-obsidian-900/95 backdrop-blur-lg border border-gold-600/45 rounded-2xl p-3 space-y-3 shadow-2xl animate-in slide-in-from-bottom-2 fade-in">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-serif font-bold text-gold-300 uppercase tracking-wider flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-gold-400" />
                <span>Atmosferas de Época (1808)</span>
              </span>
              {isGm && (
                <button
                  type="button"
                  onClick={() => setShowCustomUrlBox((prev) => !prev)}
                  className="text-[10px] font-serif text-parchment-300 hover:text-gold-300 flex items-center gap-1 px-2 py-0.5 rounded border border-obsidian-700 bg-obsidian-850"
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>{showCustomUrlBox ? 'Ocultar URL' : 'URL da Faixa'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {ATMOSPHERE_PRESETS.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                const isActivePlaying =
                  isPlaying &&
                  (engineState.currentMusic === preset.music ||
                    (isCustomPlaying && isSelected));

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`text-left px-2.5 py-2 rounded-xl border text-[11px] font-serif transition-all ${
                      isActivePlaying
                        ? 'bg-gold-500/20 border-gold-400 text-gold-300 font-bold'
                        : isSelected
                        ? 'bg-obsidian-800 border-gold-600/50 text-parchment-100'
                        : 'bg-obsidian-950/70 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                    }`}
                  >
                    <span className="block truncate">{preset.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Volume Master */}
            <div className="flex items-center gap-2.5 bg-obsidian-950/80 border border-obsidian-700/80 rounded-xl px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => engine.toggleMute()}
                className="text-parchment-200 hover:text-gold-300 shrink-0"
                title={engineState.isMuted ? 'Reativar áudio' : 'Silenciar'}
              >
                {engineState.isMuted || engineState.masterVolume === 0 ? (
                  <VolumeX className="w-4 h-4 text-red-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-gold-400" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={engineState.isMuted ? 0 : engineState.masterVolume}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (engineState.isMuted && val > 0) engine.toggleMute();
                  engine.setMasterVolume(val);
                }}
                aria-label="Volume da trilha ambiente"
                className="flex-1 accent-gold-500 h-1.5 cursor-pointer"
              />
              <span className="text-[10px] font-mono text-parchment-300 w-8 text-right">
                {engineState.isMuted ? '0%' : `${Math.round(engineState.masterVolume * 100)}%`}
              </span>
            </div>

            {/* Campo opcional de URL configurável pelo Mestre */}
            {showCustomUrlBox && (
              <div className="space-y-1.5 pt-1 border-t border-obsidian-700/80">
                <label className="block text-[10px] font-serif text-parchment-300">
                  URL livre MP3/OGG opcional (fallback automático para Web Audio):
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    placeholder="https://.../trilha.mp3"
                    className="flex-1 bg-obsidian-950 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-[11px] text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCustomUrl}
                    className="px-2.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Aplicar</span>
                  </button>
                </div>
              </div>
            )}

            {customUrlError && (
              <p className="text-[10px] text-amber-300 flex items-center gap-1.5 bg-amber-950/40 border border-amber-700/50 rounded-lg px-2 py-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{customUrlError}</span>
              </p>
            )}
          </div>
        )}

        {/* Barra Compacta Persistente */}
        <div className="bg-obsidian-900/95 backdrop-blur-md border border-gold-600/35 rounded-xl px-2.5 py-1.5 shadow-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all shadow ${
                isPlaying
                  ? 'bg-gold-500 text-obsidian-950 hover:bg-gold-400'
                  : 'bg-obsidian-800 border border-gold-600/50 text-gold-300 hover:bg-obsidian-700'
              }`}
              aria-label={isPlaying ? 'Pausar trilha sonora' : 'Tocar trilha de época'}
              title={isPlaying ? 'Pausar trilha' : 'Tocar trilha de época'}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="min-w-0 flex-1 text-left"
              title="Selecionar atmosfera e volume"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-serif font-bold text-parchment-100 truncate">
                  {currentTrackDisplay}
                </span>
                {isPlaying && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      engineState.isVoiceDucking
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-emerald-400 animate-pulse'
                    }`}
                  />
                )}
              </div>
              <span className="block text-[9px] text-parchment-300/75 truncate font-sans">
                {engineState.isVoiceDucking
                  ? 'Voz de turno ativa • trilha atenuada'
                  : isPlaying
                  ? 'Trilha de época em reprodução'
                  : 'Trilha 1808 • Toque para ouvir'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => engine.toggleMute()}
              className="p-1.5 rounded-lg text-parchment-300 hover:text-gold-300 hover:bg-obsidian-800 transition-colors"
              aria-label={engineState.isMuted ? 'Reativar som' : 'Silenciar som'}
            >
              {engineState.isMuted || engineState.masterVolume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-gold-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="p-1.5 rounded-lg text-parchment-300 hover:text-gold-300 hover:bg-obsidian-800 transition-colors"
              aria-label={isExpanded ? 'Recolher controles de trilha' : 'Expandir controles de trilha'}
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
