'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Character, SceneEntry, VoiceProfile } from '@/types/game';
import {
  DEFAULT_CHARACTER_VOICE,
  DEFAULT_GM_VOICE,
  speakWithBrowserFallback,
  stopBrowserTts,
} from '@/lib/audio/ttsCatalog';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  Headphones,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Square,
  Loader2,
} from 'lucide-react';

interface ListenSceneBarProps {
  campaignId: string;
  entries: SceneEntry[];
  characters: Character[];
  gmVoiceProfile?: VoiceProfile;
  onEntryTtsCached?: (entryId: string, ttsAudioUrl: string) => void;
}

export const ListenSceneBar: React.FC<ListenSceneBarProps> = ({
  campaignId,
  entries,
  characters,
  gmVoiceProfile,
  onEntryTtsCached,
}) => {
  const playable = entries.filter(
    (e) =>
      e.type !== 'system_event' &&
      (Boolean(e.textContent?.trim()) || Boolean(e.audioDataUrl))
  );

  const [isExpanded, setIsExpanded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cancelBrowserRef = useRef<(() => void) | null>(null);
  const isPlayingRef = useRef(false);

  const stopAll = () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setIsLoadingAudio(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (cancelBrowserRef.current) {
      cancelBrowserRef.current();
      cancelBrowserRef.current = null;
    }
    stopBrowserTts();
    try {
      getAtmosphereEngine().setVoiceDucking('listen-scene', false);
    } catch {}
  };

  useEffect(() => {
    return () => {
      stopAll();
    };
  }, []);

  const resolveVoiceForEntry = (entry: SceneEntry): VoiceProfile => {
    if (entry.authorRole === 'gm') {
      return gmVoiceProfile || DEFAULT_GM_VOICE;
    }
    const char = characters.find(
      (c) => c.name === entry.characterName || c.playerId === entry.authorId
    );
    return char?.voiceProfile || DEFAULT_CHARACTER_VOICE;
  };

  const playAtIndex = async (idx: number, rateOverride?: 1 | 1.25 | 1.5) => {
    if (idx < 0 || idx >= playable.length) {
      stopAll();
      setCurrentIndex(0);
      return;
    }

    const activeRate = rateOverride ?? playbackRate;
    const entry = playable[idx];
    setCurrentIndex(idx);
    isPlayingRef.current = true;
    setIsPlaying(true);

    try {
      getAtmosphereEngine().setVoiceDucking('listen-scene', true);
    } catch {}

    const advanceNext = () => {
      if (!isPlayingRef.current) return;
      if (idx + 1 < playable.length) {
        playAtIndex(idx + 1, activeRate);
      } else {
        stopAll();
        setCurrentIndex(0);
      }
    };

    // 1. Prioriza gravação de voz real do jogador se existir
    const directAudio = entry.audioDataUrl || entry.ttsAudioUrl;
    if (directAudio) {
      const audio = new Audio(directAudio);
      audio.playbackRate = activeRate;
      audioRef.current = audio;
      audio.onended = advanceNext;
      audio.onerror = advanceNext;
      try {
        await audio.play();
        return;
      } catch {
        // fallback para TTS abaixo
      }
    }

    // 2. Chama /api/tts (Google Cloud TTS ou fallback transparente)
    const spokenText = `${entry.characterName || entry.authorName}: ${entry.textContent}`;
    const voice = resolveVoiceForEntry(entry);

    setIsLoadingAudio(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenText,
          voiceName: voice.voiceName,
          speakingRate: activeRate,
          pitch: voice.pitch,
          entryId: entry.id,
          campaignId,
        }),
      });
      const data = await res.json();
      setIsLoadingAudio(false);

      if (!isPlayingRef.current) return;

      if (data.audioUrl) {
        if (data.cached && onEntryTtsCached) {
          onEntryTtsCached(entry.id, data.audioUrl);
        }
        const audio = new Audio(data.audioUrl);
        audio.playbackRate = activeRate;
        audioRef.current = audio;
        audio.onended = advanceNext;
        audio.onerror = advanceNext;
        await audio.play();
        return;
      }
    } catch {
      setIsLoadingAudio(false);
    }

    if (!isPlayingRef.current) return;

    // 3. Fallback PT-BR nativo do navegador (chunked < 180 chars)
    cancelBrowserRef.current = speakWithBrowserFallback(
      spokenText,
      activeRate,
      advanceNext
    );
  };

  if (playable.length === 0) return null;

  const currentEntry = playable[Math.min(currentIndex, playable.length - 1)];

  return (
    <div className="bg-obsidian-900/95 border border-gold-600/35 rounded-2xl p-2.5 sm:p-3 space-y-2 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-xs font-serif font-bold text-gold-300 hover:text-gold-200"
        >
          <Headphones className="w-4 h-4 text-gold-400" />
          <span>Ouvir Cena (Audiolivro • {playable.length} turnos)</span>
        </button>

        <div className="flex items-center gap-1.5">
          {!isPlaying ? (
            <button
              type="button"
              onClick={() => {
                setIsExpanded(true);
                playAtIndex(currentIndex);
              }}
              className="px-2.5 py-1 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-[11px] flex items-center gap-1"
            >
              <Play className="w-3 h-3 fill-obsidian-950" />
              <span>Ouvir</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopAll}
              className="px-2.5 py-1 rounded-lg bg-crimson-800 hover:bg-crimson-700 text-parchment-100 font-serif font-bold text-[11px] flex items-center gap-1"
            >
              <Pause className="w-3 h-3" />
              <span>Pausar</span>
            </button>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="pt-2 border-t border-obsidian-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0 flex-1">
            <span className="font-mono text-gold-400 mr-2">
              {currentIndex + 1}/{playable.length}
            </span>
            <span className="font-serif text-parchment-200 truncate">
              {currentEntry?.characterName || currentEntry?.authorName}
            </span>
            {isLoadingAudio && (
              <Loader2 className="w-3 h-3 text-gold-400 animate-spin inline ml-1.5" />
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => playAtIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
              className="p-1.5 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 text-parchment-200 disabled:opacity-40"
              title="Turno anterior"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                isPlaying ? stopAll() : playAtIndex(currentIndex)
              }
              className="p-1.5 rounded-lg bg-gold-500 text-obsidian-950 font-bold"
              title={isPlaying ? 'Pausar' : 'Reproduzir'}
            >
              {isPlaying ? (
                <Square className="w-3.5 h-3.5 fill-obsidian-950" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-obsidian-950" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                playAtIndex(Math.min(playable.length - 1, currentIndex + 1))
              }
              disabled={currentIndex >= playable.length - 1}
              className="p-1.5 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 text-parchment-200 disabled:opacity-40"
              title="Próximo turno"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const nextRate: 1 | 1.25 | 1.5 =
                  playbackRate === 1 ? 1.25 : playbackRate === 1.25 ? 1.5 : 1;
                setPlaybackRate(nextRate);
                if (audioRef.current) {
                  audioRef.current.playbackRate = nextRate;
                }
              }}
              className="px-2 py-1 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-gold-500/35 font-mono text-[10px] text-gold-300"
              title="Alterar velocidade"
            >
              {playbackRate}x
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
