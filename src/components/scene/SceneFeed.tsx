'use client';

import React, { useState } from 'react';
import {
  SceneEntry,
  RoleType,
  SubScene,
  Character,
  SceneMentionRef,
} from '@/types/game';
import { getTierDescription, redactBlindDiceRoll } from '@/lib/dice/roll3d6';
import { getAbilityMeta, getSkillMeta } from '@/lib/rules/catalogs';
import { AudioPlayer } from './AudioPlayer';
import { DiceResultBlock } from './DiceResultBlock';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  DEFAULT_CHARACTER_VOICE,
  DEFAULT_GM_VOICE,
  speakWithBrowserFallback,
  stopBrowserTts,
} from '@/lib/audio/ttsCatalog';
import {
  Lock,
  Volume2,
  Crown,
  User,
  Users,
  Radio,
  Dices,
  EyeOff,
  Scroll,
  ScrollText,
  ChevronDown,
  MapPin,
  CheckCircle2,
  Clock,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';

interface SceneFeedProps {
  entries: SceneEntry[];
  subScenes?: SubScene[];
  characters?: Character[];
  currentUserId: string;
  currentUserRole: RoleType;
  openingNarrative?: string;
  chapterTitle?: string;
  activeSubSceneName?: string;
  onRespondRollRequest?: (entry: SceneEntry) => void;
  onEditEntry?: (entryId: string, newText: string) => Promise<void>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
  onSelectMentionRef?: (ref: SceneMentionRef) => void;
  onRevealBlindRoll?: (entryId: string) => Promise<void>;
  onToggleReaction?: (entryId: string, emoji: string) => void;
  currentActorName?: string;
  campaignId?: string;
  gmVoiceProfile?: { voiceName: string; speakingRate?: number; pitch?: number };
}

const SCENE_REACTION_EMOJIS = ['🔥', '😂', '💀', '😱', '⚔️', '🕵️', '👑'] as const;

export const SceneFeed: React.FC<SceneFeedProps> = ({
  entries,
  subScenes = [],
  characters = [],
  currentUserId,
  currentUserRole,
  openingNarrative,
  chapterTitle,
  activeSubSceneName,
  onRespondRollRequest,
  onEditEntry,
  onDeleteEntry,
  onSelectMentionRef,
  onRevealBlindRoll,
  onToggleReaction,
  currentActorName,
  campaignId,
  gmVoiceProfile,
}) => {
  const [isNarrativeExpanded, setIsNarrativeExpanded] = useState(true);
  const [speakingEntryId, setSpeakingEntryId] = useState<string | null>(null);
  const activeTtsAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const cancelTtsRef = React.useRef<(() => void) | null>(null);

  const stopEntrySpeech = () => {
    if (activeTtsAudioRef.current) {
      activeTtsAudioRef.current.pause();
      activeTtsAudioRef.current = null;
    }
    if (cancelTtsRef.current) {
      cancelTtsRef.current();
      cancelTtsRef.current = null;
    }
    stopBrowserTts();
    setSpeakingEntryId(null);
    try {
      getAtmosphereEngine().setVoiceDucking('scene-entry-tts', false);
    } catch {}
  };

  const handleToggleListenEntry = async (entry: SceneEntry) => {
    if (speakingEntryId === entry.id) {
      stopEntrySpeech();
      return;
    }
    stopEntrySpeech();
    setSpeakingEntryId(entry.id);
    try {
      getAtmosphereEngine().setVoiceDucking('scene-entry-tts', true);
    } catch {}

    const directUrl = entry.audioDataUrl || entry.ttsAudioUrl;
    if (directUrl) {
      const audio = new Audio(directUrl);
      activeTtsAudioRef.current = audio;
      audio.onended = stopEntrySpeech;
      audio.onerror = stopEntrySpeech;
      try {
        await audio.play();
        return;
      } catch {}
    }

    const char = characters.find(
      (c) => c.name === entry.characterName || c.playerId === entry.authorId
    );
    const voice =
      entry.authorRole === 'gm'
        ? gmVoiceProfile || DEFAULT_GM_VOICE
        : char?.voiceProfile || DEFAULT_CHARACTER_VOICE;
    const spoken = `${entry.characterName || entry.authorName}: ${entry.textContent}`;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spoken,
          voiceName: voice.voiceName,
          speakingRate: voice.speakingRate ?? 1.0,
          pitch: voice.pitch,
          entryId: entry.id,
          campaignId,
        }),
      });
      const data = await res.json();
      if (data.audioUrl) {
        const audio = new Audio(data.audioUrl);
        activeTtsAudioRef.current = audio;
        audio.onended = stopEntrySpeech;
        audio.onerror = stopEntrySpeech;
        await audio.play();
        return;
      }
    } catch {}

    cancelTtsRef.current = speakWithBrowserFallback(
      spoken,
      voice.speakingRate ?? 1.0,
      stopEntrySpeech
    );
  };
  const [openMenuEntryId, setOpenMenuEntryId] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-4 pb-4">
      {/* Cabeçalho Histórico: Dossiê e Narrativa de Abertura do Capítulo */}
      {openingNarrative && (
        <div className="bg-gradient-to-br from-obsidian-900 via-obsidian-850 to-obsidian-900 border border-gold-600/50 rounded-2xl p-4 sm:p-5 shadow-2xl relative overflow-hidden dossier-border">
          <div className="flex items-center justify-between border-b border-obsidian-750 pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full wax-seal flex items-center justify-center shrink-0 border border-gold-500/40">
                <Scroll className="w-3.5 h-3.5 text-parchment-200" />
              </div>
              <div>
                <span className="text-[10px] text-gold-400 font-serif uppercase tracking-widest block font-bold">
                  {chapterTitle || 'Capítulo em Andamento'}
                </span>
                <span className="text-xs font-serif font-bold text-parchment-100">
                  Dossiê de Abertura da Investigação
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsNarrativeExpanded(!isNarrativeExpanded)}
              className="text-xs font-serif text-gold-400 hover:text-gold-300 flex items-center gap-1 bg-obsidian-800 px-2.5 py-1 rounded-lg border border-obsidian-700 transition-colors cursor-pointer"
            >
              <span>{isNarrativeExpanded ? 'Recolher' : 'Ler Dossiê'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isNarrativeExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {isNarrativeExpanded && (
            <div className="animate-in fade-in duration-200 space-y-2">
              <p className="text-xs sm:text-sm text-parchment-200 font-serif leading-relaxed italic border-l-2 border-gold-500/60 pl-3">
                &ldquo;{openingNarrative}&rdquo;
              </p>
              <div className="flex items-center justify-between pt-2 text-[10px] text-parchment-300/60 font-sans">
                <span>Registro Oficial • Arquivos Reais de 1807–1808</span>
                <span>Nau Capitânia Príncipe Real</span>
              </div>
            </div>
          )}
        </div>
      )}

      {entries.length === 0 && (
        <div className="bg-obsidian-900/80 border border-obsidian-700 rounded-2xl p-6 text-center space-y-2">
          <Dices className="w-7 h-7 text-gold-500/70 mx-auto" />
          <p className="font-serif font-bold text-sm text-parchment-100">
            {activeSubSceneName
              ? `Nenhum registro em "${activeSubSceneName}" ainda`
              : 'Nenhum turno publicado nesta cena ainda'}
          </p>
          <p className="text-xs text-parchment-300/75 max-w-md mx-auto">
            {activeSubSceneName
              ? 'Escreva a primeira ação desta frente usando o compositor acima ou retorne para o convés principal.'
              : 'Use o compositor acima para descrever o que seu personagem faz, enviar um áudio curto ou rolar dados 3d6.'}
          </p>
        </div>
      )}

      {entries.map((entry) => {
        // Regra de Sigilo de Sussurros:
        // Visível se o usuário for o Mestre ('gm'), o autor do sussurro, ou estiver nos recipientIds.
        const isWhisper = entry.type === 'whisper';
        const isAuthor = entry.authorId === currentUserId;
        const isRecipient =
          Boolean(entry.recipientIds && entry.recipientIds.includes(currentUserId)) ||
          Boolean(entry.recipientIds?.includes('gm') && currentUserRole === 'gm');
        const canReadWhisper = !isWhisper || currentUserRole === 'gm' || isAuthor || isRecipient;

        // Se for um sussurro não autorizado para o usuário atual:
        if (isWhisper && !canReadWhisper) {
          return (
            <div
              key={entry.id}
              className="bg-obsidian-900/60 border border-obsidian-750 p-2.5 rounded-xl text-center text-xs text-parchment-300/40 italic flex items-center justify-center gap-2"
            >
              <EyeOff className="w-3.5 h-3.5 text-obsidian-500" />
              <span>[Sussurro confidencial entre outros membros da comitiva]</span>
            </div>
          );
        }

        // Estilos Diferenciados de Acordo com o Papel do Autor
        const isGM = entry.authorRole === 'gm';
        const isSystem = entry.type === 'system_event';
        const subSceneObj = entry.subSceneId
          ? subScenes.find((s) => s.id === entry.subSceneId)
          : undefined;

        if (entry.type === 'roll_request' && entry.rollRequest) {
          const req = entry.rollRequest;
          const isPending = req.status === 'pending';
          const canRollThis =
            isPending &&
            (currentUserId === req.targetPlayerId || currentUserRole === 'gm');
          const abilityMeta = getAbilityMeta(req.abilityId);
          const skillMeta = req.skillId ? getSkillMeta(req.skillId) : null;
          const resolvedTierMeta = req.resolvedTier
            ? getTierDescription(req.resolvedTier)
            : null;

          return (
            <article
              key={entry.id}
              className={`rounded-2xl border p-4 space-y-3 transition-all ${
                isPending
                  ? 'bg-gradient-to-br from-amber-950/50 via-obsidian-900 to-obsidian-850 border-gold-500/70 shadow-gold-glow/20'
                  : 'bg-obsidian-850/90 border-emerald-700/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-obsidian-700/60 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-gold-500 text-obsidian-950 flex items-center justify-center shrink-0">
                    <Dices className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-serif font-bold text-gold-400 block">
                      Pedido de Teste 3d6 • {req.targetCharacterName}
                    </span>
                    <span className="text-xs font-serif font-bold text-parchment-100">
                      {abilityMeta.name}
                      {skillMeta ? ` + ${skillMeta.name}` : ''}
                      {req.situationalMod !== 0
                        ? ` (${req.situationalMod > 0 ? `+${req.situationalMod}` : req.situationalMod})`
                        : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {subSceneObj && (
                    <span className="text-[10px] bg-obsidian-800 border border-obsidian-650 text-parchment-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5 text-gold-400" />
                      <span>{subSceneObj.name}</span>
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-serif font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border ${
                      isPending
                        ? 'bg-amber-900/60 border-gold-500/60 text-gold-300'
                        : 'bg-emerald-950/80 border-emerald-600/60 text-emerald-300'
                    }`}
                  >
                    {isPending ? (
                      <>
                        <Clock className="w-2.5 h-2.5" />
                        <span>Pendente</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>Resolvido</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-parchment-100 font-serif italic">
                &ldquo;{req.challengeDescription}&rdquo;
              </p>

              {isPending ? (
                canRollThis && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onRespondRollRequest?.(entry)}
                      className="px-4 py-2 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-gold-glow transition-all active:scale-95"
                    >
                      <Dices className="w-4 h-4" />
                      <span>Rolar Teste Agora</span>
                    </button>
                  </div>
                )
              ) : (
                <div className="bg-obsidian-900/80 border border-emerald-700/40 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-emerald-300 font-serif font-semibold">
                    Resultado: {resolvedTierMeta?.label || 'Concluído'}
                  </span>
                  {req.resolvedTotal !== undefined && (
                    <span className="font-mono font-bold text-parchment-100">
                      Total: {req.resolvedTotal}
                    </span>
                  )}
                </div>
              )}
            </article>
          );
        }

        if (isSystem) {
          return (
            <div
              key={entry.id}
              className="bg-obsidian-850/80 border border-gold-600/30 px-3 py-2 rounded-xl text-xs text-center text-gold-300 flex items-center justify-center gap-2 font-serif"
            >
              <Radio className="w-3.5 h-3.5 text-gold-500" />
              <span>{entry.textContent}</span>
              <span className="text-[10px] text-parchment-300/50 font-mono">
                {formatTime(entry.createdAt)}
              </span>
            </div>
          );
        }

        return (
          <article
            key={entry.id}
            className={`rounded-2xl transition-all border ${
              isGM
                ? 'bg-gradient-to-br from-obsidian-850 to-obsidian-800 border-gold-600/50 shadow-gold-glow/20'
                : isWhisper
                ? 'bg-crimson-950/60 border-crimson-700/70 shadow-sm'
                : 'bg-obsidian-850 border-obsidian-700'
            } p-3.5 sm:p-5 space-y-2.5`}
          >
            {/* Cabeçalho do Card */}
            <div className="flex items-center justify-between gap-2 border-b border-obsidian-700/60 pb-2">
              <div className="flex items-center gap-2 min-w-0">
                {(() => {
                  const authorChar = !isGM
                    ? characters.find(
                        (c) =>
                          c.playerId === entry.authorId ||
                          (entry.characterName && c.name === entry.characterName)
                      )
                    : undefined;
                  if (authorChar?.avatarUrl) {
                    return (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={authorChar.avatarUrl}
                        alt={authorChar.name}
                        className="w-8 h-8 rounded-full object-cover border border-gold-500/70 shrink-0"
                      />
                    );
                  }
                  return (
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-serif font-bold ${
                        isGM
                          ? 'bg-gold-500 text-obsidian-950 shadow-gold-glow'
                          : isWhisper
                          ? 'bg-crimson-700 text-parchment-100'
                          : 'bg-obsidian-700 text-parchment-200'
                      }`}
                    >
                      {isGM ? (
                        <Crown className="w-4 h-4" />
                      ) : authorChar?.avatarInitials ? (
                        authorChar.avatarInitials
                      ) : (
                        <User className="w-3.5 h-3.5" />
                      )}
                    </div>
                  );
                })()}

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className={`font-serif font-bold text-xs sm:text-sm truncate ${
                        isGM ? 'text-gold-300' : 'text-parchment-100'
                      }`}
                    >
                      {entry.characterName ? `${entry.characterName}` : entry.authorName}
                    </span>
                    {entry.characterName && (
                      <span className="text-[10px] text-parchment-300/60 truncate hidden sm:inline">
                        ({entry.authorName})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {subSceneObj && (
                  <span className="hidden sm:inline-flex items-center gap-1 bg-obsidian-800 border border-obsidian-650 text-parchment-300 text-[10px] px-2 py-0.5 rounded-full">
                    <MapPin className="w-2.5 h-2.5 text-gold-400" />
                    <span>{subSceneObj.name}</span>
                  </span>
                )}
                {entry.diceRoll?.rollMode === 'integrated' && (
                  <span className="hidden sm:inline-flex items-center gap-1 bg-gold-500/15 border border-gold-500/40 text-gold-300 text-[10px] font-serif font-bold px-2 py-0.5 rounded-full">
                    <Dices className="w-2.5 h-2.5" />
                    <span>Ação + 3d6</span>
                  </span>
                )}
                {isWhisper && (
                  <span className="bg-crimson-900/80 border border-crimson-500/70 text-crimson-200 text-[10px] font-serif font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    <span>Sussurro</span>
                  </span>
                )}
                <span className="text-[11px] font-mono text-parchment-300/60">
                  {formatTime(entry.createdAt)}
                </span>
                {entry.type !== 'system_event' &&
                  Boolean(entry.textContent?.trim() || entry.audioDataUrl) && (
                    <button
                      type="button"
                      onClick={() => handleToggleListenEntry(entry)}
                      className={`p-1 rounded-md transition-colors flex items-center gap-1 text-[10px] font-serif ${
                        speakingEntryId === entry.id
                          ? 'bg-gold-500 text-obsidian-950 font-bold px-1.5'
                          : 'text-parchment-300/65 hover:text-gold-300 hover:bg-obsidian-800'
                      }`}
                      title={speakingEntryId === entry.id ? 'Parar leitura' : 'Ouvir este turno'}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {speakingEntryId === entry.id && <span>Parar</span>}
                    </button>
                  )}
                {entry.isEdited && (
                  <span className="text-[10px] italic text-parchment-300/50">
                    (editado)
                  </span>
                )}
                {(onEditEntry || onDeleteEntry) &&
                  (currentUserRole === 'gm' || isAuthor) && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuEntryId(
                            openMenuEntryId === entry.id ? null : entry.id
                          )
                        }
                        className="p-1 rounded-md text-parchment-300/60 hover:text-parchment-100 hover:bg-obsidian-800 transition-colors"
                        title="Opções"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                      {openMenuEntryId === entry.id && (
                        <>
                          <div
                            className="fixed inset-0 z-30"
                            onClick={() => setOpenMenuEntryId(null)}
                          />
                          <div className="absolute right-0 mt-1 w-32 bg-obsidian-900 border border-obsidian-600 rounded-xl shadow-xl py-1 z-40 text-xs">
                            {onEditEntry && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEntryId(entry.id);
                                  setEditingText(entry.textContent);
                                  setOpenMenuEntryId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-obsidian-800 text-parchment-200 flex items-center gap-1.5"
                              >
                                <Pencil className="w-3 h-3 text-gold-400" />
                                <span>Editar</span>
                              </button>
                            )}
                            {onDeleteEntry && (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteEntryId(entry.id);
                                  setOpenMenuEntryId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-obsidian-800 text-crimson-400 flex items-center gap-1.5"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Excluir</span>
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
              </div>
            </div>

            {/* Conteúdo em Texto (ou Edição Inline) */}
            {editingEntryId === entry.id ? (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  className="w-full bg-obsidian-900 border border-gold-500/60 rounded-xl p-2.5 text-xs sm:text-sm text-parchment-100 focus:outline-none resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => setEditingEntryId(null)}
                    className="px-3 py-1 text-xs rounded-lg bg-obsidian-800 text-parchment-300"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isMutating || !editingText.trim()}
                    onClick={async () => {
                      if (!onEditEntry || !editingText.trim()) return;
                      setIsMutating(true);
                      try {
                        await onEditEntry(entry.id, editingText.trim());
                        setEditingEntryId(null);
                      } finally {
                        setIsMutating(false);
                      }
                    }}
                    className="px-3 py-1 text-xs font-serif font-bold rounded-lg bg-gold-500 text-obsidian-950"
                  >
                    {isMutating ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </div>
            ) : entry.type === 'dice_roll' &&
              entry.diceRoll &&
              (entry.diceRoll.rollMode === 'quick' ||
                entry.textContent.trim() === `Rolagem de 3d6: "${entry.diceRoll.intent}"`) ? null : (
              <div
                className={`text-xs sm:text-sm leading-relaxed ${
                  isGM
                    ? 'font-serif text-parchment-100 italic bg-obsidian-900/40 p-3 rounded-xl border border-gold-900/40'
                    : 'text-parchment-200 font-sans whitespace-pre-wrap'
                }`}
              >
                {entry.textContent}
              </div>
            )}

            {/* Chips clicáveis de vínculos com a Teia (Pistas, NPCs, PJs) */}
            {entry.linkedRefs && entry.linkedRefs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {entry.linkedRefs.map((ref) => {
                  const chipStyle =
                    ref.type === 'clue'
                      ? 'bg-amber-950/60 hover:bg-amber-900/60 border-amber-500/40 text-amber-200'
                      : ref.type === 'npc'
                      ? 'bg-crimson-950/60 hover:bg-crimson-900/60 border-crimson-500/40 text-red-200'
                      : 'bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-500/40 text-emerald-200';
                  const typeLabel =
                    ref.type === 'clue' ? 'Pista' : ref.type === 'npc' ? 'NPC' : 'PJ';
                  return (
                    <button
                      key={`${ref.type}-${ref.id}`}
                      type="button"
                      onClick={() => onSelectMentionRef?.(ref)}
                      title={`${typeLabel}: ${ref.label}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-serif transition-colors max-w-full cursor-pointer ${chipStyle}`}
                    >
                      {ref.type === 'clue' ? (
                        <ScrollText className="w-3 h-3 shrink-0" />
                      ) : ref.type === 'npc' ? (
                        <Users className="w-3 h-3 shrink-0" />
                      ) : (
                        <User className="w-3 h-3 shrink-0" />
                      )}
                      <span className="truncate max-w-[160px]">{ref.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Turno com Áudio Gravado */}
            {entry.audioDataUrl && (
              <div className="space-y-1.5">
                <AudioPlayer
                  src={entry.audioDataUrl}
                  durationSec={entry.audioDurationSec}
                  label={`Gravação de Voz do Turno (${entry.audioDurationSec || 0}s)`}
                />
                {entry.transcript && (
                  <p className="text-[11px] text-parchment-300/80 italic font-serif px-1">
                    Transcrição: &ldquo;{entry.transcript}&rdquo;
                  </p>
                )}
              </div>
            )}

            {/* Card Integrado ou Compacto de Rolagem 3d6 */}
            {entry.diceRoll && (
              <DiceResultBlock
                roll={redactBlindDiceRoll(entry.diceRoll, currentUserRole === 'gm')}
                compact={entry.diceRoll.rollMode === 'quick'}
                viewerIsGM={currentUserRole === 'gm'}
                onRevealBlindRoll={
                  onRevealBlindRoll ? () => onRevealBlindRoll(entry.id) : undefined
                }
              />
            )}

            {/* Barra de Reações Rápidas (Camada Social) */}
            {onToggleReaction && entry.type !== 'system_event' && (
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-obsidian-800/70">
                {SCENE_REACTION_EMOJIS.map((emoji) => {
                  const users = entry.reactions?.[emoji] || [];
                  const count = users.length;
                  const iReacted = Boolean(
                    currentActorName && users.includes(currentActorName)
                  );
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onToggleReaction(entry.id, emoji)}
                      title={count > 0 ? users.join(', ') : `Reagir com ${emoji}`}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] border transition-all ${
                        iReacted
                          ? 'bg-gold-500/20 border-gold-500/60 text-gold-200'
                          : count > 0
                          ? 'bg-obsidian-850 border-obsidian-650 text-parchment-200 hover:border-gold-500/40'
                          : 'bg-transparent border-transparent hover:bg-obsidian-850 hover:border-obsidian-700 text-parchment-300/60 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <span>{emoji}</span>
                      {count > 0 && (
                        <span className="font-mono text-[10px] font-bold">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        );
      })}

      {/* Modal de Confirmação de Exclusão */}
      {confirmDeleteEntryId && onDeleteEntry && (
        <div className="fixed inset-0 z-[115] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-crimson-600/70 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl text-center">
            <h4 className="font-serif font-bold text-base text-parchment-100">
              Excluir este registro da cena?
            </h4>
            <p className="text-xs text-parchment-300/80">
              Esta ação removerá o turno permanentemente do feed da crônica.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setConfirmDeleteEntryId(null)}
                className="px-4 py-2 text-xs rounded-lg bg-obsidian-800 text-parchment-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={async () => {
                  setIsMutating(true);
                  try {
                    await onDeleteEntry(confirmDeleteEntryId);
                    setConfirmDeleteEntryId(null);
                  } finally {
                    setIsMutating(false);
                  }
                }}
                className="px-4 py-2 text-xs font-serif font-bold rounded-lg bg-crimson-700 hover:bg-crimson-600 text-parchment-100"
              >
                {isMutating ? 'Excluindo...' : 'Sim, Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
