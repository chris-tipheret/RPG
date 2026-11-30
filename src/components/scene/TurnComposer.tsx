'use client';

import React, { useState } from 'react';
import { ActiveUserSession, Character, RoleType } from '@/types/game';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { AudioRecorder } from './AudioRecorder';
import { AudioPlayer } from './AudioPlayer';
import {
  Send,
  Mic,
  Dices,
  Lock,
  Globe,
  Sparkles,
} from 'lucide-react';

interface TurnComposerProps {
  campaignId?: string;
  activeSession: ActiveUserSession;
  activeCharacter?: Character;
  availableCharacters: Character[];
  onSendTurn: (payload: {
    textContent: string;
    type: 'narrative' | 'audio_turn' | 'whisper';
    audioDataUrl?: string;
    audioDurationSec?: number;
    transcript?: string;
    recipientIds?: string[];
  }) => Promise<void>;
  onOpenDiceRoller: () => void;
  onOpenRollRequest?: () => void;
}

export const TurnComposer: React.FC<TurnComposerProps> = ({
  campaignId,
  activeSession,
  activeCharacter,
  availableCharacters,
  onSendTurn,
  onOpenDiceRoller,
  onOpenRollRequest,
}) => {
  const [text, setText] = useState('');
  const [showAudioRecorder, setShowAudioRecorder] = useState(false);
  const [audioAttachment, setAudioAttachment] = useState<{
    url: string;
    duration: number;
  } | null>(null);
  const [transcript, setTranscript] = useState('');
  const [isWhisper, setIsWhisper] = useState(false);
  const [whisperRecipientId, setWhisperRecipientId] = useState<string>('gm');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const handleSend = async () => {
    if (!text.trim() && !audioAttachment) return;

    setIsSending(true);
    setSendError(null);
    try {
      getAtmosphereEngine().playQuillScratch();
      await onSendTurn({
        textContent:
          text.trim() ||
          (audioAttachment
            ? `[Turno em áudio enviado por ${
                activeSession.characterName || activeSession.playerName
              }]`
            : ''),
        type: isWhisper ? 'whisper' : audioAttachment ? 'audio_turn' : 'narrative',
        audioDataUrl: audioAttachment?.url,
        audioDurationSec: audioAttachment?.duration,
        transcript: transcript.trim() || undefined,
        recipientIds: isWhisper ? [whisperRecipientId] : undefined,
      });

      // Limpar formulário
      setText('');
      setAudioAttachment(null);
      setTranscript('');
      setIsWhisper(false);
    } catch (e) {
      console.error('Erro ao enviar turno:', e);
      setSendError('Não foi possível enviar o turno. Tente novamente.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-obsidian-900 border border-obsidian-600 rounded-2xl p-3 sm:p-4 shadow-2xl space-y-3">
      {/* Gravador de Áudio Expansível */}
      {showAudioRecorder && (
        <AudioRecorder
          campaignId={campaignId}
          onAudioReady={(url, duration, autoTranscript) => {
            setAudioAttachment({ url, duration });
            if (autoTranscript) {
              setTranscript(autoTranscript);
            }
            setShowAudioRecorder(false);
          }}
          onCancel={() => setShowAudioRecorder(false)}
        />
      )}

      {/* Áudio Anexado Atual */}
      {audioAttachment && (
        <div className="bg-obsidian-800 border border-gold-600/50 p-2.5 rounded-xl space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-gold-400 font-serif font-semibold">
              Áudio pronto para envio ({audioAttachment.duration}s)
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
        <div className="text-xs text-crimson-300 bg-crimson-950/70 border border-crimson-700/70 rounded-lg px-3 py-2">
          {sendError}
        </div>
      )}

      {/* Campo de Texto Principal */}
      <div className="relative">
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            activeSession.role === 'gm'
              ? 'Descreva os desdobramentos da cena, o ranger da nau ou a reação dos guardas...'
              : `O que ${
                  activeSession.characterName || 'seu personagem'
                } faz, diz ou examina na penumbra dos conveses?`
          }
          className="w-full bg-obsidian-850 border border-obsidian-750 focus:border-gold-500 rounded-xl p-3 text-xs sm:text-sm text-parchment-100 placeholder-parchment-300/40 resize-none focus:outline-none leading-relaxed"
        />
      </div>

      {/* Campo Opcional de Transcrição/Resumo quando há áudio */}
      {audioAttachment && (
        <div>
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Resumo da fala para quem lê no transporte (opcional)..."
            className="w-full bg-obsidian-850 border border-obsidian-750 rounded-lg px-3 py-1.5 text-xs text-parchment-200 placeholder-parchment-300/40 focus:outline-none"
          />
        </div>
      )}

      {/* Barra de Ferramentas Inferior */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-obsidian-750">
        {/* Lado Esquerdo: Ações Rápidas (3d6, Gravar Áudio, Sussurro) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Botão Rolar 3d6 */}
          <button
            type="button"
            onClick={() => {
              try {
                getAtmosphereEngine().playSuspenseTone();
              } catch (e) {}
              onOpenDiceRoller();
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-400 text-xs rounded-lg transition-colors font-serif"
            title="Abrir rolador de ação 3d6 com especialidade"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>Rolar 3d6</span>
          </button>

          {/* Botão Solicitar Teste 3d6 (Apenas Mestre) */}
          {activeSession.role === 'gm' && onOpenRollRequest && (
            <button
              type="button"
              onClick={onOpenRollRequest}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/60 text-gold-300 text-xs rounded-lg transition-colors font-serif font-semibold"
              title="Solicitar um teste 3d6 para um jogador específico"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold-400" />
              <span className="hidden sm:inline">Solicitar Teste 3d6</span>
              <span className="sm:hidden">Pedir Teste</span>
            </button>
          )}

          {/* Botão Gravar Áudio Curto */}
          <button
            type="button"
            onClick={() => setShowAudioRecorder(!showAudioRecorder)}
            className={`flex items-center gap-1 px-2.5 py-1.5 border text-xs rounded-lg transition-colors font-serif ${
              audioAttachment || showAudioRecorder
                ? 'bg-crimson-900/60 border-crimson-600 text-crimson-300'
                : 'bg-obsidian-800 hover:bg-obsidian-750 border-obsidian-700 text-parchment-300'
            }`}
            title="Gravar áudio curto de interpretação (máx. 60s)"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Áudio</span>
          </button>

          {/* Toggle de Sussurro Privado */}
          <div className="flex items-center gap-1 bg-obsidian-800 border border-obsidian-700 rounded-lg p-1 text-xs">
            <button
              type="button"
              onClick={() => setIsWhisper(!isWhisper)}
              className={`p-1 rounded flex items-center gap-1 ${
                isWhisper ? 'text-crimson-400 font-bold' : 'text-parchment-300/60'
              }`}
              title="Alternar entre público no feed e sussurro privado"
            >
              {isWhisper ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{isWhisper ? 'Sussurro' : 'Público'}</span>
            </button>

            {isWhisper && (
              <select
                value={whisperRecipientId}
                onChange={(e) => setWhisperRecipientId(e.target.value)}
                className="bg-obsidian-850 text-parchment-200 text-[11px] rounded px-1.5 py-0.5 border border-obsidian-600 focus:outline-none"
              >
                {activeSession.role !== 'gm' && <option value="gm">Mestre (Privado)</option>}
                {availableCharacters
                  .filter((c) => c.playerId !== activeSession.playerId)
                  .map((c) => (
                    <option key={c.playerId} value={c.playerId}>
                      {c.name}
                    </option>
                  ))}
              </select>
            )}
          </div>
        </div>

        {/* Lado Direito: Botão Enviar Turno */}
        <button
          type="button"
          onClick={handleSend}
          disabled={isSending || (!text.trim() && !audioAttachment)}
          className="px-4 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-gold-glow disabled:opacity-40 disabled:cursor-not-allowed ml-auto"
        >
          <span>{isSending ? 'Enviando...' : 'Publicar Turno'}</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
