'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';

interface AudioPlayerProps {
  src: string;
  durationSec?: number;
  label?: string;
  compact?: boolean;
}

const SPEEDS = [1, 1.5, 2] as const;

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  src,
  durationSec,
  label,
  compact = false,
}) => {
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(durationSec || 0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [playbackError, setPlaybackError] = useState(false);

  useEffect(() => {
    if (durationSec && durationSec > 0 && duration === 0) {
      setDuration(durationSec);
    }
  }, [durationSec, duration]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const releaseDucking = () => {
      try {
        getAtmosphereEngine().setVoiceDucking(playerId, false);
      } catch {}
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handlePlay = () => {
      setIsPlaying(true);
      try {
        getAtmosphereEngine().setVoiceDucking(playerId, true);
      } catch {}
    };
    const handlePause = () => {
      setIsPlaying(false);
      releaseDucking();
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      releaseDucking();
    };
    const handleError = () => {
      setIsPlaying(false);
      setPlaybackError(true);
      releaseDucking();
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      releaseDucking();
    };
  }, [src, playerId]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlaybackError(false);

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      try {
        getAtmosphereEngine().setVoiceDucking(playerId, false);
      } catch {}
    } else {
      try {
        audio.playbackRate = SPEEDS[speedIndex];
        try {
          getAtmosphereEngine().setVoiceDucking(playerId, true);
        } catch {}
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.warn('Erro ao reproduzir áudio:', err);
        setPlaybackError(true);
        try {
          getAtmosphereEngine().setVoiceDucking(playerId, false);
        } catch {}
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const nextTime = Number(e.target.value);
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIndex + 1) % SPEEDS.length;
    setSpeedIndex(nextIdx);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[nextIdx];
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const effectiveDuration = duration > 0 ? duration : durationSec || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      className={`bg-obsidian-950/70 border border-obsidian-700/80 rounded-xl ${
        compact ? 'p-2' : 'p-2.5 sm:p-3'
      } space-y-1.5`}
    >
      <audio ref={audioRef} src={src} preload="metadata" className="hidden" />

      {label && (
        <div className="flex items-center gap-1.5 text-[11px] font-serif text-gold-400">
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{label}</span>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          className="w-8 h-8 rounded-full bg-gold-500 hover:bg-gold-400 text-obsidian-950 flex items-center justify-center shrink-0 shadow transition-colors"
          title={isPlaying ? 'Pausar áudio' : 'Ouvir áudio'}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="relative flex items-center">
            <div className="w-full h-1.5 bg-obsidian-800 rounded-full overflow-hidden pointer-events-none">
              <div
                className="h-full bg-gold-500 transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={effectiveDuration > 0 ? effectiveDuration : 1}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              aria-label="Progresso do áudio"
              className="absolute inset-0 w-full h-4 opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-parchment-300/70">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(effectiveDuration)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={cycleSpeed}
          className="px-2 py-1 rounded-md bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-700 text-[10px] font-mono font-bold text-parchment-200 shrink-0 transition-colors"
          title="Alterar velocidade de reprodução"
        >
          {SPEEDS[speedIndex]}x
        </button>
      </div>

      {playbackError && (
        <p className="text-[10px] text-red-400 font-sans">
          Formato de áudio incompatível neste navegador.
        </p>
      )}
    </div>
  );
};
