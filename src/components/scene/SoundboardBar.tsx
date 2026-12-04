'use client';

import React, { useState } from 'react';
import { Character, SceneEntry } from '@/types/game';
import {
  getAtmosphereEngine,
  SoundboardSfxId,
} from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  Volume2,
  CheckCircle2,
  Clock,
  Share2,
  Check,
  ChevronDown,
} from 'lucide-react';

interface SoundboardBarProps {
  characters: Character[];
  entries: SceneEntry[];
  campaignTitle: string;
  inviteCode?: string;
}

const SFX_BUTTONS: Array<{ id: SoundboardSfxId; emoji: string; label: string }> = [
  { id: 'espadas', emoji: '⚔️', label: 'Espadas' },
  { id: 'trovao', emoji: '🌩️', label: 'Trovão' },
  { id: 'tiro_polvora', emoji: '💥', label: 'Tiro' },
  { id: 'taverna_brinde', emoji: '🍻', label: 'Brinde' },
  { id: 'porta_rangendo', emoji: '🚪', label: 'Porta' },
  { id: 'grilo', emoji: '🦗', label: 'Grilo' },
  { id: 'trombeta_real', emoji: '🎺', label: 'Trombeta' },
];

export const SoundboardBar: React.FC<SoundboardBarProps> = ({
  characters,
  entries,
  campaignTitle,
  inviteCode,
}) => {
  const [showSfx, setShowSfx] = useState(false);
  const [copiedReminder, setCopiedReminder] = useState(false);

  const actorKeys = new Set(
    entries
      .filter((e) => e.authorRole === 'player' && e.type !== 'system_event')
      .map((e) => e.characterName || e.authorName)
  );

  const actedChars = characters.filter((c) => actorKeys.has(c.name));
  const pendingChars = characters.filter((c) => !actorKeys.has(c.name));

  const handleCopyPendingReminder = () => {
    if (typeof window === 'undefined') return;
    const names = pendingChars.map((c) => c.name).join(', ');
    const link = inviteCode
      ? `${window.location.origin}/entrar/${inviteCode}`
      : window.location.href;
    const msg =
      pendingChars.length > 0
        ? `🕸️ *${campaignTitle}* — Faltam os turnos de: ${names}. Venham tecer a cena: ${link}`
        : `🕸️ *${campaignTitle}* — Todos já agiram neste capítulo! Confira o desenrolar: ${link}`;
    navigator.clipboard.writeText(msg);
    setCopiedReminder(true);
    setTimeout(() => setCopiedReminder(false), 2500);
  };

  return (
    <div className="bg-obsidian-900/90 border border-obsidian-750 rounded-2xl p-2.5 sm:p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Quem já agiu */}
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-[10px] font-serif font-bold text-gold-400 uppercase tracking-wider shrink-0">
            Turnos ({actedChars.length}/{characters.length}):
          </span>
          {characters.length === 0 ? (
            <span className="text-[10px] text-parchment-300/60">Sem PJs ainda</span>
          ) : (
            characters.slice(0, 6).map((c) => {
              const acted = actorKeys.has(c.name);
              return (
                <span
                  key={c.id}
                  title={acted ? `${c.name} já agiu` : `${c.name} ainda não agiu`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-serif border ${
                    acted
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                      : 'bg-obsidian-850 border-obsidian-700 text-parchment-300/70'
                  }`}
                >
                  {acted ? (
                    <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                  ) : (
                    <Clock className="w-2.5 h-2.5 text-amber-400" />
                  )}
                  <span className="truncate max-w-[80px]">{c.name.split(' ')[0]}</span>
                </span>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {characters.length > 0 && (
            <button
              type="button"
              onClick={handleCopyPendingReminder}
              className="px-2 py-1 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-600/40 text-[10px] font-serif text-emerald-300 flex items-center gap-1"
              title="Copiar lembrete para WhatsApp dos jogadores pendentes"
            >
              {copiedReminder ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3 h-3" />
                  <span>Cobrar Turno</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSfx(!showSfx)}
            className={`px-2 py-1 rounded-lg border text-[10px] font-serif font-bold flex items-center gap-1 transition-colors ${
              showSfx
                ? 'bg-gold-500 text-obsidian-950 border-gold-400'
                : 'bg-obsidian-850 hover:bg-obsidian-800 border-gold-500/35 text-gold-300'
            }`}
          >
            <Volume2 className="w-3 h-3" />
            <span>SFX</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${showSfx ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {showSfx && (
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-obsidian-800">
          {SFX_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                try {
                  getAtmosphereEngine().playSoundboardSfx(btn.id);
                } catch {}
              }}
              className="px-2.5 py-1 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 active:scale-95 border border-obsidian-700 hover:border-gold-500/50 text-[11px] font-serif text-parchment-200 flex items-center gap-1 transition-all"
            >
              <span>{btn.emoji}</span>
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
