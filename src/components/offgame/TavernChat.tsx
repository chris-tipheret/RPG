'use client';

import React, { useState } from 'react';
import { OffGameMessage, ActiveUserSession } from '@/types/game';
import { Beer, Send, Mic } from 'lucide-react';
import { AudioRecorder } from '../scene/AudioRecorder';
import { AudioPlayer } from '../scene/AudioPlayer';

interface TavernChatProps {
  campaignId?: string;
  messages: OffGameMessage[];
  activeSession: ActiveUserSession;
  onSendMessage: (
    text: string,
    audio?: { url: string; duration: number }
  ) => Promise<void>;
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>;
}

export const TavernChat: React.FC<TavernChatProps> = ({
  campaignId,
  messages,
  activeSession,
  onSendMessage,
  onToggleReaction,
}) => {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showAudioRecorder, setShowAudioRecorder] = useState(false);
  const [audioAttachment, setAudioAttachment] = useState<{
    url: string;
    duration: number;
  } | null>(null);

  const availableEmojis = ['🔥', '😂', '🍻', '👏', '💡'];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !audioAttachment) return;

    setIsSending(true);
    setSendError(null);
    try {
      await onSendMessage(
        text.trim() || (audioAttachment ? '🎙️ Mensagem de voz na taverna' : ''),
        audioAttachment || undefined
      );
      setText('');
      setAudioAttachment(null);
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Não foi possível enviar a mensagem na taverna.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="bg-obsidian-900 border border-obsidian-700 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4 max-w-3xl mx-auto">
      {/* Banner da Taverna */}
      <div className="flex items-center justify-between border-b border-obsidian-750 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Beer className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-base text-parchment-100">
              Bar Pós-Sessão (Chat Off-Game)
            </h3>
            <p className="text-[11px] text-parchment-300">
              Espaço descontraído para teorias dos jogadores, combinados de regras e resenha fora do personagem.
            </p>
          </div>
        </div>
      </div>

      {/* Lista de Mensagens */}
      <div className="space-y-3 min-h-[250px] max-h-[450px] overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <div className="text-center py-12 text-parchment-300/40 text-xs font-serif">
            Nenhuma mensagem na taverna ainda. Puxe uma cadeira e pague a primeira rodada!
          </div>
        ) : (
          messages.map((msg) => {
            const isMe =
              Boolean(activeSession.characterName && msg.authorName === activeSession.characterName) ||
              msg.authorName === activeSession.playerName ||
              msg.authorName.startsWith(`${activeSession.playerName} (`);

            return (
              <div
                key={msg.id}
                className={`p-3 rounded-xl border space-y-1.5 transition-all ${
                  isMe
                    ? 'bg-obsidian-800 border-gold-600/40 ml-4 sm:ml-8'
                    : 'bg-obsidian-850 border-obsidian-750 mr-4 sm:mr-8'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif font-bold text-xs text-gold-400">
                    {msg.authorName}
                  </span>
                  <span className="text-[10px] text-parchment-300/50 font-mono">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-parchment-100 font-sans leading-relaxed">
                  {msg.text}
                </p>

                {msg.audioDataUrl && (
                  <AudioPlayer
                    src={msg.audioDataUrl}
                    durationSec={msg.audioDurationSec}
                    compact
                  />
                )}

                {/* Reações com Emojis */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {availableEmojis.map((emoji) => {
                    const users = msg.reactions?.[emoji] || [];
                    const hasReacted = users.includes(activeSession.playerName);

                    return (
                      <button
                        key={emoji}
                        onClick={() => onToggleReaction(msg.id, emoji)}
                        className={`text-xs px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 ${
                          hasReacted
                            ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold scale-105'
                            : 'bg-obsidian-900 border-obsidian-700 text-parchment-300/60 hover:text-parchment-100 hover:border-obsidian-600'
                        }`}
                        title={
                          users.length > 0 ? `Reagiram: ${users.join(', ')}` : `Reagir com ${emoji}`
                        }
                      >
                        <span>{emoji}</span>
                        {users.length > 0 && (
                          <span className="text-[10px] font-mono">{users.length}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {showAudioRecorder && (
        <AudioRecorder
          campaignId={campaignId}
          onAudioReady={(url, duration) => {
            setAudioAttachment({ url, duration });
            setShowAudioRecorder(false);
          }}
          onCancel={() => setShowAudioRecorder(false)}
          confirmLabel="Anexar Voz"
        />
      )}

      {audioAttachment && (
        <div className="bg-obsidian-800 border border-gold-600/50 p-2.5 rounded-xl space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-gold-400 font-serif font-semibold">
              Áudio pronto ({audioAttachment.duration}s)
            </span>
            <button
              type="button"
              onClick={() => setAudioAttachment(null)}
              className="text-crimson-400 hover:text-crimson-300 text-xs px-2 py-0.5 rounded"
            >
              Remover
            </button>
          </div>
          <AudioPlayer src={audioAttachment.url} durationSec={audioAttachment.duration} compact />
        </div>
      )}

      {sendError && (
        <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-xl px-3 py-2 text-xs text-red-200">
          {sendError}
        </div>
      )}

      {/* Caixa de Entrada de Mensagem */}
      <form onSubmit={handleSend} className="flex gap-2 pt-2 border-t border-obsidian-750">
        <button
          type="button"
          onClick={() => setShowAudioRecorder((prev) => !prev)}
          className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-1.5 transition-colors shrink-0 ${
            showAudioRecorder || audioAttachment
              ? 'bg-crimson-900/60 border-crimson-600 text-crimson-300'
              : 'bg-obsidian-850 hover:bg-obsidian-800 border-obsidian-600 text-parchment-300'
          }`}
          title="Gravar ou enviar áudio na taverna"
        >
          <Mic className="w-4 h-4" />
          <span className="hidden sm:inline">Áudio</span>
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Mande uma resenha como ${activeSession.playerName}...`}
          className="flex-1 min-w-0 bg-obsidian-850 border border-obsidian-600 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-parchment-100 focus:outline-none focus:border-gold-500 placeholder-parchment-300/40"
        />
        <button
          type="submit"
          disabled={(!text.trim() && !audioAttachment) || isSending}
          className="px-4 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-gold-glow disabled:opacity-40 shrink-0"
        >
          <span>Enviar</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
