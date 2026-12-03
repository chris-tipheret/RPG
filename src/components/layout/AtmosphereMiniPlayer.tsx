'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  getAtmosphereEngine,
  AudioEngineState,
} from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  HISTORICAL_ATMOSPHERE_PRESETS,
  HistoricalAtmospherePreset,
  getPresetByAtmosphere,
} from '@/lib/audio/presets';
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
  Radio,
  Trash2,
} from 'lucide-react';

interface AtmosphereMiniPlayerProps {
  campaignId: string;
  defaultAtmosphere?: AtmosphereType;
  roomCustomMusicUrl?: string;
  roomCustomMusicTitle?: string;
  isGm?: boolean;
  onSyncRoomAudio?: (updates: {
    atmosphere: AtmosphereType;
    customMusicUrl?: string;
    customMusicTitle?: string;
  }) => Promise<void>;
}

export const AtmosphereMiniPlayer: React.FC<AtmosphereMiniPlayerProps> = ({
  campaignId,
  defaultAtmosphere,
  roomCustomMusicUrl,
  roomCustomMusicTitle,
  isGm = false,
  onSyncRoomAudio,
}) => {
  const engine = getAtmosphereEngine();
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRafRef = useRef<number | null>(null);

  const [engineState, setEngineState] = useState<AudioEngineState>(() => engine.getState());
  const [selectedPresetId, setSelectedPresetId] = useState<HistoricalAtmospherePreset['id']>(() =>
    getPresetByAtmosphere(defaultAtmosphere).id
  );
  const [isExpanded, setIsExpanded] = useState(false);

  // Faixa externa (sincronizada da sala ou testada localmente)
  const [customTitleInput, setCustomTitleInput] = useState(roomCustomMusicTitle || '');
  const [customUrlInput, setCustomUrlInput] = useState(roomCustomMusicUrl || '');
  const [activeCustomUrl, setActiveCustomUrl] = useState(roomCustomMusicUrl || '');
  const [activeCustomTitle, setActiveCustomTitle] = useState(roomCustomMusicTitle || '');
  const [isCustomPlaying, setIsCustomPlaying] = useState(false);
  const [customUrlError, setCustomUrlError] = useState<string | null>(null);
  const [validationStatus, setValidationStatus] = useState<
    'idle' | 'checking' | 'valid' | 'invalid'
  >('idle');
  const [isSyncingRoom, setIsSyncingRoom] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [showCustomUrlBox, setShowCustomUrlBox] = useState(false);

  const storageKey = `dossie1808_audio_prefs_${campaignId || 'default'}`;

  // Carrega preferência local como fallback se a sala não definiu faixa externa
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (
        !defaultAtmosphere &&
        parsed?.presetId &&
        HISTORICAL_ATMOSPHERE_PRESETS.some((p) => p.id === parsed.presetId)
      ) {
        setSelectedPresetId(parsed.presetId);
      }
      if (!roomCustomMusicUrl && typeof parsed?.customUrl === 'string' && parsed.customUrl.trim()) {
        setCustomUrlInput(parsed.customUrl);
        setActiveCustomUrl(parsed.customUrl.trim());
        setCustomTitleInput(parsed.customTitle || '');
        setActiveCustomTitle(parsed.customTitle || '');
      }
    } catch {}
  }, [storageKey, defaultAtmosphere, roomCustomMusicUrl]);

  const persistLocalPrefs = (
    presetId: HistoricalAtmospherePreset['id'],
    customUrl: string,
    customTitle: string
  ) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ presetId, customUrl, customTitle }));
    } catch {}
  };

  // Sincroniza estado com WebAudioAtmosphereEngine
  useEffect(() => {
    return engine.subscribe((next) => {
      setEngineState({ ...next });
    });
  }, [engine]);

  // Helper de fade suave para áudio externo
  const fadeCustomAudioVolume = (
    audio: HTMLAudioElement,
    targetVol: number,
    durationMs = 420,
    onDone?: () => void
  ) => {
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }

    const startVol = audio.volume;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    if (Math.abs(startVol - clampedTarget) < 0.01 || durationMs <= 0) {
      audio.volume = clampedTarget;
      onDone?.();
      return;
    }

    const startedAt = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      audio.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * progress));
      if (progress < 1) {
        fadeRafRef.current = requestAnimationFrame(step);
      } else {
        fadeRafRef.current = null;
        onDone?.();
      }
    };
    fadeRafRef.current = requestAnimationFrame(step);
  };

  const getTargetCustomVolume = () => {
    if (engineState.isMuted) return 0;
    const duckFactor = engineState.isVoiceDucking ? 0.12 : 1;
    return Math.max(0, Math.min(1, engineState.masterVolume * duckFactor));
  };

  // Ajusta volume e ducking da faixa externa (quando ativa)
  useEffect(() => {
    const audio = customAudioRef.current;
    if (!audio || !isCustomPlaying) return;
    fadeCustomAudioVolume(audio, getTargetCustomVolume(), 240);
  }, [engineState.masterVolume, engineState.isMuted, engineState.isVoiceDucking, isCustomPlaying]);

  // Limpa áudio externo ao desmontar
  useEffect(() => {
    const audio = customAudioRef.current;
    return () => {
      if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
      if (audio) {
        try {
          audio.pause();
        } catch {}
      }
    };
  }, []);

  const selectedPreset =
    HISTORICAL_ATMOSPHERE_PRESETS.find((p) => p.id === selectedPresetId) ||
    HISTORICAL_ATMOSPHERE_PRESETS[0];

  const isProceduralPlaying =
    engineState.currentMusic !== 'silencio' || engineState.currentAtmosphere !== 'silencio';
  const isPlaying = isProceduralPlaying || isCustomPlaying;

  // Sincronização passiva quando o Mestre atualiza atmosfera ou música da sala via Realtime
  const prevRoomSigRef = useRef(
    `${defaultAtmosphere || ''}|${roomCustomMusicUrl || ''}|${roomCustomMusicTitle || ''}`
  );

  useEffect(() => {
    const nextSig = `${defaultAtmosphere || ''}|${roomCustomMusicUrl || ''}|${roomCustomMusicTitle || ''}`;
    if (nextSig === prevRoomSigRef.current) return;
    prevRoomSigRef.current = nextSig;

    if (defaultAtmosphere && defaultAtmosphere !== 'silencio') {
      const nextPreset = getPresetByAtmosphere(defaultAtmosphere);
      setSelectedPresetId(nextPreset.id);
    }

    const nextUrl = (roomCustomMusicUrl || '').trim();
    const nextTitle = (roomCustomMusicTitle || '').trim();
    setCustomUrlInput(nextUrl);
    setActiveCustomUrl(nextUrl);
    setCustomTitleInput(nextTitle);
    setActiveCustomTitle(nextTitle);

    // Se o jogador já estiver ouvindo trilha, faz cross-fade automático para a cena sincronizada
    if (isPlaying) {
      if (defaultAtmosphere === 'silencio' && !nextUrl) {
        engine.stopMusic();
        engine.stopAmbience();
        if (customAudioRef.current) {
          try {
            customAudioRef.current.pause();
          } catch {}
        }
        setIsCustomPlaying(false);
        return;
      }

      const preset = getPresetByAtmosphere(defaultAtmosphere);
      if (nextUrl && customAudioRef.current) {
        engine.stopMusic();
        engine.play(preset.id);
        if (customAudioRef.current.src !== nextUrl) {
          customAudioRef.current.src = nextUrl;
        }
        customAudioRef.current.volume = 0;
        customAudioRef.current
          .play()
          .then(() => {
            setIsCustomPlaying(true);
            if (customAudioRef.current) {
              fadeCustomAudioVolume(customAudioRef.current, getTargetCustomVolume(), 500);
            }
          })
          .catch(() => {
            setIsCustomPlaying(false);
            engine.playMusic(preset.music);
            engine.play(preset.id);
          });
      } else {
        if (customAudioRef.current) {
          try {
            customAudioRef.current.pause();
          } catch {}
        }
        setIsCustomPlaying(false);
        engine.playMusic(preset.music);
        engine.play(preset.id);
      }
    }
  }, [defaultAtmosphere, roomCustomMusicUrl, roomCustomMusicTitle]);

  const validateExternalAudioUrl = (rawUrl: string): Promise<boolean> => {
    return new Promise((resolve) => {
      const trimmed = rawUrl.trim();
      if (!/^https?:\/\/.+/i.test(trimmed)) {
        resolve(false);
        return;
      }
      if (typeof window === 'undefined') {
        resolve(false);
        return;
      }

      const probe = new Audio();
      probe.preload = 'metadata';
      let settled = false;

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        probe.removeEventListener('canplay', onOk);
        probe.removeEventListener('loadedmetadata', onOk);
        probe.removeEventListener('error', onErr);
        probe.src = '';
        clearTimeout(timer);
        resolve(ok);
      };

      const onOk = () => finish(true);
      const onErr = () => finish(false);
      const timer = setTimeout(() => finish(false), 7000);

      probe.addEventListener('canplay', onOk);
      probe.addEventListener('loadedmetadata', onOk);
      probe.addEventListener('error', onErr);
      probe.src = trimmed;
      probe.load();
    });
  };

  const startPlayback = async (
    preset: HistoricalAtmospherePreset,
    customUrlOverride?: string
  ) => {
    setCustomUrlError(null);
    await engine.unlockAudio();

    const urlToUse = (customUrlOverride ?? activeCustomUrl).trim();
    if (urlToUse && customAudioRef.current) {
      try {
        engine.stopMusic();
        engine.play(preset.id);
        if (customAudioRef.current.src !== urlToUse) {
          customAudioRef.current.src = urlToUse;
        }
        customAudioRef.current.volume = 0;
        await customAudioRef.current.play();
        setIsCustomPlaying(true);
        fadeCustomAudioVolume(customAudioRef.current, getTargetCustomVolume(), 480);
        return;
      } catch {
        setIsCustomPlaying(false);
        setCustomUrlError(
          'Áudio externo bloqueado ou inválido; usando síntese histórica 1808.'
        );
      }
    }

    engine.playMusic(preset.music);
    engine.play(preset.id);
  };

  const stopPlayback = () => {
    engine.stopMusic();
    engine.stopAmbience();
    const audio = customAudioRef.current;
    if (audio && !audio.paused) {
      fadeCustomAudioVolume(audio, 0, 320, () => {
        try {
          audio.pause();
        } catch {}
        setIsCustomPlaying(false);
      });
    } else {
      setIsCustomPlaying(false);
    }
  };

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      await startPlayback(selectedPreset);
    }
  };

  const handleSelectPreset = async (preset: HistoricalAtmospherePreset) => {
    setSelectedPresetId(preset.id);
    persistLocalPrefs(preset.id, activeCustomUrl, activeCustomTitle);
    if (isCustomPlaying && customAudioRef.current) {
      try {
        customAudioRef.current.pause();
      } catch {}
      setIsCustomPlaying(false);
    }
    await engine.unlockAudio();
    engine.playMusic(preset.music);
    engine.play(preset.id);
  };

  const handleTestAndApplyCustomUrl = async () => {
    const trimmedUrl = customUrlInput.trim();
    const trimmedTitle = customTitleInput.trim();
    setCustomUrlError(null);
    setSyncNotice(null);

    if (!trimmedUrl) {
      setActiveCustomUrl('');
      setActiveCustomTitle('');
      setValidationStatus('idle');
      persistLocalPrefs(selectedPresetId, '', '');
      if (customAudioRef.current) {
        try {
          customAudioRef.current.pause();
        } catch {}
      }
      setIsCustomPlaying(false);
      if (isPlaying) {
        engine.playMusic(selectedPreset.music);
        engine.play(selectedPreset.id);
      }
      return;
    }

    setValidationStatus('checking');
    const isOk = await validateExternalAudioUrl(trimmedUrl);
    if (!isOk) {
      setValidationStatus('invalid');
      setCustomUrlError(
        'Não foi possível carregar o link MP3/OGG (verifique URL direta e CORS). Síntese 1808 mantida como fallback.'
      );
      return;
    }

    setValidationStatus('valid');
    setActiveCustomUrl(trimmedUrl);
    setActiveCustomTitle(trimmedTitle);
    persistLocalPrefs(selectedPresetId, trimmedUrl, trimmedTitle);
    await startPlayback(selectedPreset, trimmedUrl);
  };

  const handleSyncToRoom = async () => {
    if (!onSyncRoomAudio || isSyncingRoom) return;
    setCustomUrlError(null);
    setSyncNotice(null);

    const trimmedUrl = customUrlInput.trim();
    const trimmedTitle = customTitleInput.trim();

    if (trimmedUrl) {
      setValidationStatus('checking');
      const ok = await validateExternalAudioUrl(trimmedUrl);
      if (!ok) {
        setValidationStatus('invalid');
        setCustomUrlError(
          'Link inválido ou indisponível para streaming na sala. Use link direto MP3/OGG com CORS liberado.'
        );
        return;
      }
      setValidationStatus('valid');
    }

    setIsSyncingRoom(true);
    try {
      await onSyncRoomAudio({
        atmosphere: selectedPreset.id,
        customMusicUrl: trimmedUrl || '',
        customMusicTitle: trimmedTitle || '',
      });
      setActiveCustomUrl(trimmedUrl);
      setActiveCustomTitle(trimmedTitle);
      persistLocalPrefs(selectedPresetId, trimmedUrl, trimmedTitle);
      setSyncNotice('Trilha e atmosfera sincronizadas com toda a sala!');
      setTimeout(() => setSyncNotice(null), 3500);
    } catch (err) {
      setCustomUrlError(
        err instanceof Error ? err.message : 'Erro ao sincronizar trilha na sala.'
      );
    } finally {
      setIsSyncingRoom(false);
    }
  };

  const currentTrackDisplay = (() => {
    if (isCustomPlaying && activeCustomUrl) {
      return activeCustomTitle || 'Faixa Personalizada da Sala';
    }
    if (isProceduralPlaying) {
      const matched = HISTORICAL_ATMOSPHERE_PRESETS.find(
        (p) => p.music === engineState.currentMusic || p.id === engineState.currentAtmosphere
      );
      return matched ? matched.shortLabel : selectedPreset.shortLabel;
    }
    if (activeCustomUrl && activeCustomTitle) {
      return activeCustomTitle;
    }
    return selectedPreset.shortLabel;
  })();

  const isSyncedWithRoom =
    defaultAtmosphere === selectedPreset.id &&
    (roomCustomMusicUrl || '') === activeCustomUrl;

  return (
    <div className="fixed bottom-[calc(60px+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(66px+env(safe-area-inset-bottom,0px))] left-0 right-0 z-30 pointer-events-none px-2.5 sm:px-4">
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
            engine.play(selectedPreset.id);
          }}
          className="hidden"
        />

        {/* Painel Expansível de Atmosferas & Sincronização */}
        {isExpanded && (
          <div className="mb-1.5 bg-obsidian-900/95 backdrop-blur-lg border border-gold-600/45 rounded-2xl p-3 space-y-3 shadow-2xl max-h-[68dvh] overflow-y-auto overscroll-contain animate-in slide-in-from-bottom-2 fade-in">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-serif font-bold text-gold-300 uppercase tracking-wider flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-gold-400" />
                <span>Atmosferas de Época (1808)</span>
              </span>
              {isGm && (
                <button
                  type="button"
                  onClick={() => setShowCustomUrlBox((prev) => !prev)}
                  className={`text-[10px] font-serif flex items-center gap-1 px-2 py-0.5 rounded border transition-colors ${
                    showCustomUrlBox
                      ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                      : 'text-parchment-300 hover:text-gold-300 border-obsidian-700 bg-obsidian-850'
                  }`}
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>{showCustomUrlBox ? 'Ocultar Link' : 'Música Externa'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {HISTORICAL_ATMOSPHERE_PRESETS.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                const isActivePlaying =
                  isPlaying &&
                  (engineState.currentMusic === preset.music ||
                    engineState.currentAtmosphere === preset.id ||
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
                    <span className="block text-[9px] text-parchment-300/60 font-sans truncate">
                      {preset.musicTitle}
                    </span>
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

            {/* Sincronização Rápida de Atmosfera (Mestre) */}
            {isGm && onSyncRoomAudio && !showCustomUrlBox && (
              <button
                type="button"
                onClick={handleSyncToRoom}
                disabled={isSyncingRoom}
                className="w-full py-1.5 px-3 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 border border-gold-600/50 text-gold-300 font-serif font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Radio className="w-3.5 h-3.5 text-gold-400" />
                <span>
                  {isSyncingRoom
                    ? 'Sincronizando...'
                    : `Sincronizar "${selectedPreset.shortLabel}" para a Sala`}
                </span>
              </button>
            )}

            {/* Painel do Mestre para Links MP3/OGG Externos + Nome + Validação */}
            {isGm && showCustomUrlBox && (
              <div className="space-y-2 pt-2 border-t border-obsidian-700/80">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-serif font-bold text-gold-300">
                    Faixa Externa da Sala (MP3 / OGG)
                  </span>
                  {activeCustomUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        setCustomTitleInput('');
                        setCustomUrlInput('');
                        setActiveCustomUrl('');
                        setActiveCustomTitle('');
                        setValidationStatus('idle');
                        setCustomUrlError(null);
                        persistLocalPrefs(selectedPresetId, '', '');
                        if (customAudioRef.current) {
                          try {
                            customAudioRef.current.pause();
                          } catch {}
                        }
                        setIsCustomPlaying(false);
                        if (isPlaying) {
                          engine.playMusic(selectedPreset.music);
                          engine.play(selectedPreset.id);
                        }
                        if (onSyncRoomAudio) {
                          await onSyncRoomAudio({
                            atmosphere: selectedPreset.id,
                            customMusicUrl: '',
                            customMusicTitle: '',
                          });
                        }
                      }}
                      className="text-[10px] text-crimson-400 hover:text-red-300 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpar Faixa</span>
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  maxLength={60}
                  value={customTitleInput}
                  onChange={(e) => setCustomTitleInput(e.target.value)}
                  placeholder="Nome da faixa (ex.: Adágio do Tejo)"
                  className="w-full bg-obsidian-950 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-[11px] text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                />

                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => {
                    setCustomUrlInput(e.target.value);
                    setValidationStatus('idle');
                    setCustomUrlError(null);
                  }}
                  placeholder="https://.../musica.mp3 ou .ogg"
                  className="w-full bg-obsidian-950 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-[11px] text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                />

                {validationStatus === 'checking' && (
                  <p className="text-[10px] text-gold-300 font-sans">
                    Testando carregamento do áudio no navegador...
                  </p>
                )}
                {validationStatus === 'valid' && (
                  <p className="text-[10px] text-emerald-300 font-sans flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Áudio compatível validado e pronto para tocar!</span>
                  </p>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleTestAndApplyCustomUrl}
                    disabled={validationStatus === 'checking'}
                    className="py-1.5 px-2.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-600 text-parchment-100 font-serif font-bold text-[11px] flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Play className="w-3 h-3" />
                    <span>Testar Local</span>
                  </button>
                  {onSyncRoomAudio && (
                    <button
                      type="button"
                      onClick={handleSyncToRoom}
                      disabled={isSyncingRoom || validationStatus === 'checking'}
                      className="py-1.5 px-2.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-[11px] flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <Radio className="w-3 h-3" />
                      <span>{isSyncingRoom ? 'Salvando...' : 'Sincronizar Sala'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {syncNotice && (
              <p className="text-[10px] text-emerald-300 flex items-center gap-1.5 bg-emerald-950/50 border border-emerald-700/60 rounded-lg px-2 py-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{syncNotice}</span>
              </p>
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
                {isSyncedWithRoom && (
                  <span className="hidden sm:inline text-[9px] text-gold-400/85 bg-gold-500/10 border border-gold-600/30 px-1.5 py-0 rounded font-serif shrink-0">
                    Sala
                  </span>
                )}
              </div>
              <span className="block text-[9px] text-parchment-300/75 truncate font-sans">
                {engineState.isVoiceDucking
                  ? 'Voz ativa • trilha atenuada automaticamente'
                  : isPlaying
                  ? isCustomPlaying
                    ? 'Faixa da sala em reprodução'
                    : 'Trilha de época em reprodução'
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
