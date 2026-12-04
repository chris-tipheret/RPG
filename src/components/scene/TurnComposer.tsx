'use client';

import React, { useState } from 'react';
import {
  AbilityId,
  ActiveUserSession,
  CampaignNpc,
  CampaignSettings,
  Character,
  Clue,
  DiceRoll3d6,
  SceneMentionRef,
  SkillId,
} from '@/types/game';
import { execute3d6Roll } from '@/lib/dice/roll3d6';
import {
  ABILITIES_CATALOG,
  SKILLS_CATALOG,
  getAbilityMeta,
  getSkillMeta,
} from '@/lib/rules/catalogs';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { AudioRecorder } from './AudioRecorder';
import { AudioPlayer } from './AudioPlayer';
import { DiceDiePill } from './DiceResultBlock';
import {
  Send,
  Mic,
  Dices,
  Lock,
  Globe,
  Sparkles,
  Flame,
  ShieldCheck,
  AlertTriangle,
  Feather,
  GitBranch,
  ScrollText,
  Users,
  User,
  X,
  EyeOff,
} from 'lucide-react';

const MIN_ACTION_CHARS = 5;

interface TurnComposerProps {
  campaignId?: string;
  campaignSettings?: CampaignSettings;
  activeSession: ActiveUserSession;
  activeCharacter?: Character;
  availableCharacters: Character[];
  clues?: Clue[];
  npcs?: CampaignNpc[];
  onSendTurn: (payload: {
    textContent: string;
    type: 'narrative' | 'audio_turn' | 'whisper';
    audioDataUrl?: string;
    audioDurationSec?: number;
    transcript?: string;
    recipientIds?: string[];
    linkedRefs?: SceneMentionRef[];
  }) => Promise<void>;
  onSendActionWithRoll: (payload: {
    textContent: string;
    diceRoll: DiceRoll3d6;
    breathSpent: number;
    audioDataUrl?: string;
    audioDurationSec?: number;
    transcript?: string;
    linkedRefs?: SceneMentionRef[];
  }) => Promise<void>;
  onOpenRollRequest?: () => void;
}

export const TurnComposer: React.FC<TurnComposerProps> = ({
  campaignId,
  campaignSettings,
  activeSession,
  activeCharacter,
  availableCharacters,
  clues = [],
  npcs = [],
  onSendTurn,
  onSendActionWithRoll,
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
  const [isRollingAction, setIsRollingAction] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showWebPicker, setShowWebPicker] = useState(false);
  const [linkedRefs, setLinkedRefs] = useState<SceneMentionRef[]>([]);

  // Estado da Rolagem 3d6 Integrada à Ação
  const [selectedAbility, setSelectedAbility] = useState<AbilityId>('perspicacia');
  const [selectedSkill, setSelectedSkill] = useState<SkillId | 'none'>('none');
  const [situationalMod, setSituationalMod] = useState<number>(0);
  const [useQuality, setUseQuality] = useState(false);
  const [spendBreath, setSpendBreath] = useState(false);
  const [isBlindActionRoll, setIsBlindActionRoll] = useState(false);

  const minActionChars = Math.max(1, campaignSettings?.minActionChars ?? MIN_ACTION_CHARS);
  const canUseBlindRoll =
    activeSession.role === 'gm' || Boolean(campaignSettings?.allowPlayerBlindRolls);
  const breathLabel = campaignSettings?.breathLabel?.trim() || 'Fôlego';

  const trimmedText = text.trim();
  const charsMissing = Math.max(0, minActionChars - trimmedText.length);
  const canRollAction = trimmedText.length >= minActionChars;

  const breathAvailable = activeCharacter?.breathCurrent ?? 0;
  const abilityBonus = activeCharacter?.abilities?.[selectedAbility] ?? 0;
  const skillBonus =
    selectedSkill !== 'none' ? (activeCharacter?.skills?.[selectedSkill] ?? 0) : 0;
  const conditionCount = activeCharacter?.conditions?.length ?? 0;
  const conditionPenalty = -Math.min(3, conditionCount);
  const qualityBonus = useQuality ? 1 : 0;
  const breathBonus = spendBreath && breathAvailable >= 1 ? 1 : 0;
  const netModifier =
    abilityBonus + skillBonus + qualityBonus + breathBonus + conditionPenalty + situationalMod;

  const formatSigned = (val: number) => (val > 0 ? `+${val}` : `${val}`);

  const resetForm = () => {
    setText('');
    setAudioAttachment(null);
    setTranscript('');
    setIsWhisper(false);
    setSituationalMod(0);
    setUseQuality(false);
    setSpendBreath(false);
    setIsBlindActionRoll(false);
    setLinkedRefs([]);
    setShowWebPicker(false);
  };

  const visibleClues = clues.filter(
    (c) =>
      activeSession.role === 'gm' ||
      c.visibility === 'board' ||
      (c.visibility === 'pocket' && activeCharacter && c.ownerCharacterId === activeCharacter.id)
  );
  const activeNpcs = npcs.filter((n) => n.status !== 'archived');

  const isRefSelected = (type: SceneMentionRef['type'], id: string) =>
    linkedRefs.some((r) => r.type === type && r.id === id);

  const toggleMentionRef = (ref: SceneMentionRef) => {
    setLinkedRefs((prev) =>
      prev.some((r) => r.type === ref.type && r.id === ref.id)
        ? prev.filter((r) => !(r.type === ref.type && r.id === ref.id))
        : [...prev, ref]
    );
  };

  const removeMentionRef = (type: SceneMentionRef['type'], id: string) => {
    setLinkedRefs((prev) => prev.filter((r) => !(r.type === type && r.id === id)));
  };

  // Envio apenas narrativa / áudio / sussurro (sem rolagem)
  const handleSendNarrativeOnly = async () => {
    if (!trimmedText && !audioAttachment) return;

    setIsSending(true);
    setSendError(null);
    try {
      try {
        getAtmosphereEngine().playQuillScratch();
      } catch {}
      await onSendTurn({
        textContent:
          trimmedText ||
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
        linkedRefs: linkedRefs.length > 0 ? linkedRefs : undefined,
      });

      resetForm();
    } catch (e) {
      console.error('Erro ao enviar turno:', e);
      setSendError('Não foi possível enviar o turno. Tente novamente.');
    } finally {
      setIsSending(false);
    }
  };

  // Executa 3d6 e publica Descrição da Ação + Rolagem juntos no Feed Central
  const handleRollAndSendAction = async () => {
    if (!canRollAction || isSending || isRollingAction || isWhisper) return;

    setIsRollingAction(true);
    setSendError(null);

    try {
      try {
        getAtmosphereEngine().playDiceRollSound();
      } catch {}

      const abilityLabel = getAbilityMeta(selectedAbility).name;
      const skillLabel =
        selectedSkill !== 'none' ? ` + ${getSkillMeta(selectedSkill).name}` : '';
      const shortIntent = `${abilityLabel}${skillLabel}`;

      const roll = execute3d6Roll({
        intent: shortIntent,
        abilityId: selectedAbility,
        abilityBonus,
        skillId: selectedSkill !== 'none' ? selectedSkill : undefined,
        skillBonus,
        qualityBonus,
        breathSpentBefore: breathBonus > 0,
        conditionPenalty,
        situationalMod,
      });

      roll.rollMode = 'integrated';
      if (isBlindActionRoll && canUseBlindRoll) {
        roll.isBlind = true;
        roll.isRevealed = false;
      }
      if (isBlindActionRoll) {
        roll.isBlind = true;
        roll.isRevealed = false;
      }

      await new Promise((resolve) => setTimeout(resolve, 420));

      try {
        getAtmosphereEngine().playDiceRevealSound(roll.tier);
      } catch {}

      await onSendActionWithRoll({
        textContent: trimmedText,
        diceRoll: roll,
        breathSpent: breathBonus,
        audioDataUrl: audioAttachment?.url,
        audioDurationSec: audioAttachment?.duration,
        transcript: transcript.trim() || undefined,
        linkedRefs: linkedRefs.length > 0 ? linkedRefs : undefined,
      });

      resetForm();
    } catch (e) {
      console.error('Erro ao publicar ação com rolagem:', e);
      setSendError('Não foi possível publicar a ação com rolagem. Tente novamente.');
    } finally {
      setIsRollingAction(false);
    }
  };

  return (
    <div className="bg-obsidian-900 border border-obsidian-600 rounded-2xl p-3 sm:p-4 shadow-2xl space-y-3">
      {/* Cabeçalho do Compositor de Ação */}
      <div className="flex items-center justify-between gap-2 border-b border-obsidian-750 pb-2">
        <label
          htmlFor="scene-action-textarea"
          className="text-xs font-serif font-bold text-gold-300 flex items-center gap-1.5"
        >
          <Feather className="w-3.5 h-3.5 text-gold-400" />
          <span>
            {activeSession.role === 'gm'
              ? 'Narração do Mestre na Cena'
              : 'Descrição da Ação na Cena'}
          </span>
        </label>
        <span
          className={`text-[10px] font-mono ${
            canRollAction ? 'text-emerald-400' : 'text-parchment-300/60'
          }`}
        >
          {trimmedText.length}/{minActionChars}+ caracteres
        </span>
      </div>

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
              className="text-crimson-400 hover:text-red-300 text-xs px-2 py-0.5 rounded"
            >
              Remover
            </button>
          </div>
          <AudioPlayer src={audioAttachment.url} durationSec={audioAttachment.duration} compact />
        </div>
      )}

      {sendError && (
        <div className="text-xs text-red-200 bg-crimson-950/70 border border-crimson-700/70 rounded-lg px-3 py-2">
          {sendError}
        </div>
      )}

      {/* Atalhos rápidos de formatação narrativa (Fala / Ação / Pensamento) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-serif text-parchment-300/60 mr-0.5">
          Estilo:
        </span>
        {[
          { label: 'Fala "..."', insert: '"..."', prefix: '"', suffix: '"' },
          { label: 'Ação *...*', insert: '*...*', prefix: '*', suffix: '*' },
          { label: 'Pensamento (~...~)', insert: '(~...~)', prefix: '(~', suffix: '~)' },
        ].map((fmt) => (
          <button
            key={fmt.label}
            type="button"
            onClick={() => {
              const cleaned = text.trim();
              if (!cleaned) {
                setText(`${fmt.prefix}${fmt.suffix}`);
              } else {
                setText(`${text}${text.endsWith(' ') || text.endsWith('\n') ? '' : ' '}${fmt.prefix}${fmt.suffix}`);
              }
            }}
            className="px-2 py-0.5 rounded-full bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 hover:border-gold-500/40 text-[10px] font-serif text-parchment-300 hover:text-gold-300 transition-colors"
          >
            {fmt.label}
          </button>
        ))}
      </div>

      {/* Campo de Descrição da Ação */}
      <div className="relative">
        <textarea
          id="scene-action-textarea"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            activeSession.role === 'gm'
              ? 'Descreva os desdobramentos da cena, o ranger da nau ou a reação dos guardas...'
              : `Descreva primeiro o que ${
                  activeSession.characterName || 'seu personagem'
                } faz, examina ou tenta realizar na cena...`
          }
          className="w-full bg-obsidian-850 border border-obsidian-700 focus:border-gold-500 rounded-xl p-3 text-xs sm:text-sm text-parchment-100 placeholder-parchment-300/40 resize-y focus:outline-none leading-relaxed"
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

      {/* Vínculos com a Teia (Pistas, NPCs e Personagens) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowWebPicker((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-serif transition-colors ${
              showWebPicker || linkedRefs.length > 0
                ? 'bg-gold-500/15 border-gold-500/50 text-gold-300'
                : 'bg-obsidian-850 hover:bg-obsidian-800 border-obsidian-700 text-parchment-300/80 hover:text-gold-300'
            }`}
          >
            <GitBranch className="w-3 h-3 text-gold-400 shrink-0" />
            <span>+ Vincular à Teia</span>
            {linkedRefs.length > 0 && (
              <span className="font-mono text-[10px] bg-gold-500 text-obsidian-950 font-bold px-1.5 rounded-full">
                {linkedRefs.length}
              </span>
            )}
          </button>

          {linkedRefs.map((ref) => (
            <span
              key={`${ref.type}-${ref.id}`}
              className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full border text-[11px] max-w-full ${
                ref.type === 'clue'
                  ? 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                  : ref.type === 'npc'
                  ? 'bg-crimson-950/60 border-crimson-500/40 text-red-200'
                  : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              }`}
            >
              {ref.type === 'clue' ? (
                <ScrollText className="w-3 h-3 shrink-0" />
              ) : ref.type === 'npc' ? (
                <Users className="w-3 h-3 shrink-0" />
              ) : (
                <User className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate max-w-[140px] font-serif">{ref.label}</span>
              <button
                type="button"
                onClick={() => removeMentionRef(ref.type, ref.id)}
                className="p-0.5 rounded-full hover:bg-black/30 transition-colors"
                aria-label={`Remover vínculo ${ref.label}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        {showWebPicker && (
          <div className="bg-obsidian-950/90 border border-gold-600/35 rounded-xl p-2.5 space-y-2.5 animate-in fade-in">
            <div className="flex items-center justify-between gap-2 border-b border-obsidian-800 pb-1.5">
              <span className="text-[11px] font-serif font-bold text-gold-300 flex items-center gap-1.5">
                <GitBranch className="w-3 h-3 text-gold-400" />
                <span>Anexar pontos da Teia ao turno</span>
              </span>
              <button
                type="button"
                onClick={() => setShowWebPicker(false)}
                className="text-parchment-300/70 hover:text-parchment-100 p-0.5 rounded"
                aria-label="Fechar seletor da Teia"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {visibleClues.length === 0 &&
            activeNpcs.length === 0 &&
            availableCharacters.length === 0 ? (
              <p className="text-[11px] text-parchment-300/60 italic">
                Nenhuma pista, NPC ou personagem disponível para vincular ainda.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {visibleClues.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider font-serif text-amber-300/80 block">
                      Pistas
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {visibleClues.map((clue) => {
                        const selected = isRefSelected('clue', clue.id);
                        return (
                          <button
                            key={clue.id}
                            type="button"
                            onClick={() =>
                              toggleMentionRef({
                                id: clue.id,
                                type: 'clue',
                                label: clue.title,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] transition-colors max-w-full ${
                              selected
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                                : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-amber-500/50'
                            }`}
                          >
                            <ScrollText className="w-3 h-3 text-amber-400 shrink-0" />
                            <span className="truncate max-w-[160px]">{clue.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeNpcs.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider font-serif text-crimson-300/90 block">
                      NPCs
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeNpcs.map((npc) => {
                        const selected = isRefSelected('npc', npc.id);
                        return (
                          <button
                            key={npc.id}
                            type="button"
                            onClick={() =>
                              toggleMentionRef({
                                id: npc.id,
                                type: 'npc',
                                label: npc.name,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] transition-colors max-w-full ${
                              selected
                                ? 'bg-crimson-500/20 border-crimson-400 text-red-200 font-semibold'
                                : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-crimson-500/50'
                            }`}
                          >
                            <Users className="w-3 h-3 text-crimson-400 shrink-0" />
                            <span className="truncate max-w-[160px]">{npc.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {availableCharacters.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider font-serif text-emerald-300/80 block">
                      Personagens (PJs)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {availableCharacters.map((char) => {
                        const selected = isRefSelected('character', char.id);
                        return (
                          <button
                            key={char.id}
                            type="button"
                            onClick={() =>
                              toggleMentionRef({
                                id: char.id,
                                type: 'character',
                                label: char.name,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] transition-colors max-w-full ${
                              selected
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold'
                                : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-emerald-500/50'
                            }`}
                          >
                            <User className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span className="truncate max-w-[160px]">{char.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Painel Integrado de Rolagem 3d6 */}
      <div className="bg-obsidian-950/70 border border-gold-600/35 rounded-xl p-2.5 sm:p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-serif font-bold text-gold-300 flex items-center gap-1.5">
            <Dices className="w-3.5 h-3.5 text-gold-400 shrink-0" />
            <span>Teste 3d6 Integrado à Ação</span>
          </span>
          <span className="text-[11px] font-mono font-bold text-gold-300 bg-obsidian-900 border border-gold-600/40 px-2 py-0.5 rounded-md">
            Fórmula: 3d6 {netModifier >= 0 ? `+ ${netModifier}` : `- ${Math.abs(netModifier)}`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-[10px] font-serif text-parchment-300/80 mb-1">
              Habilidade Base
            </label>
            <select
              value={selectedAbility}
              onChange={(e) => setSelectedAbility(e.target.value as AbilityId)}
              className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
            >
              {ABILITIES_CATALOG.map((ab) => {
                const val = activeCharacter?.abilities?.[ab.id] ?? 0;
                return (
                  <option key={ab.id} value={ab.id}>
                    {ab.name} ({formatSigned(val)})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-serif text-parchment-300/80 mb-1">
              Perícia (opcional)
            </label>
            <select
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value as SkillId | 'none')}
              className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
            >
              <option value="none">Sem perícia (0)</option>
              {SKILLS_CATALOG.map((sk) => {
                const val = activeCharacter?.skills?.[sk.id] ?? 0;
                return (
                  <option key={sk.id} value={sk.id}>
                    {sk.name} ({val > 0 ? `+${val}` : '0'})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-serif text-parchment-300/80 mb-1">
              Mod. Situacional (-2 a +2)
            </label>
            <div className="grid grid-cols-5 gap-1 bg-obsidian-900 border border-obsidian-700 rounded-lg p-1">
              {[-2, -1, 0, 1, 2].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSituationalMod(val)}
                  className={`py-1 rounded text-[11px] font-mono font-bold transition-colors ${
                    situationalMod === val
                      ? 'bg-gold-500 text-obsidian-950'
                      : 'text-parchment-300 hover:bg-obsidian-800'
                  }`}
                >
                  {formatSigned(val)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Modificadores opcionais da ficha e Rolagem Cega */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {activeCharacter && (
            <>
              {activeCharacter.qualities && activeCharacter.qualities.length > 0 && (
                <button
                  type="button"
                  onClick={() => setUseQuality((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-serif flex items-center gap-1 transition-colors ${
                    useQuality
                      ? 'bg-gold-500/20 border-gold-400 text-gold-300 font-bold'
                      : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>Qualidade (+1)</span>
                </button>
              )}

              <button
                type="button"
                disabled={breathAvailable < 1}
                onClick={() => setSpendBreath((prev) => !prev)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-serif flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  spendBreath
                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300 font-bold'
                    : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                }`}
                title={
                  breathAvailable < 1
                    ? `Sem ${breathLabel} disponível no capítulo`
                    : `Gastar 1 ponto de ${breathLabel} para ganhar +1 na rolagem`
                }
              >
                <Flame className="w-3 h-3" />
                <span>Gastar {breathLabel} +1 ({breathAvailable}/{activeCharacter.breathMax ?? 3})</span>
              </button>

              {conditionPenalty < 0 && (
                <span className="px-2 py-1 rounded-lg bg-crimson-950/60 border border-crimson-700/60 text-[10px] font-mono text-red-300 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Condições: {conditionPenalty}</span>
                </span>
              )}
            </>
          )}

          {canUseBlindRoll && (
            <button
              type="button"
              onClick={() => setIsBlindActionRoll((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-serif flex items-center gap-1 transition-colors ${
                isBlindActionRoll
                  ? 'bg-amber-950/70 border-amber-500/70 text-amber-200 font-bold'
                  : 'bg-obsidian-900 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
              }`}
              title="Oculta os dados e o total dos jogadores até o Mestre revelar"
            >
              <EyeOff className="w-3 h-3 text-amber-300" />
              <span>Rolagem Cega</span>
            </button>
          )}
        </div>

        {/* Trava visual explícita quando não há descrição suficiente */}
        {!canRollAction && (
          <div className="flex items-center gap-2 text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/50 rounded-lg px-2.5 py-1.5 font-sans">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              {trimmedText.length === 0
                ? 'Descreva sua ação acima para liberar a rolagem 3d6.'
                : `Escreva mais ${charsMissing} caractere${
                    charsMissing === 1 ? '' : 's'
                  } na descrição da ação para liberar a rolagem.`}
            </span>
          </div>
        )}

        {canRollAction && isWhisper && (
          <div className="flex items-center gap-2 text-[11px] text-red-200 bg-crimson-950/50 border border-crimson-700/60 rounded-lg px-2.5 py-1.5 font-sans">
            <Lock className="w-3.5 h-3.5 text-crimson-400 shrink-0" />
            <span>
              A ação com rolagem 3d6 vai para o Feed Central; desative &ldquo;Sussurro&rdquo; para rolar e enviar.
            </span>
          </div>
        )}

        {isRollingAction && (
          <div className="mahogany-table border border-gold-500/50 rounded-xl py-2.5 px-3 flex items-center justify-center gap-3 animate-in fade-in">
            <DiceDiePill value={2} isRolling compact />
            <DiceDiePill value={5} isRolling compact />
            <DiceDiePill value={6} isRolling compact />
            <span className="text-[11px] font-serif text-gold-300 animate-pulse">
              Lançando 3d6 na cena...
            </span>
          </div>
        )}
      </div>

      {/* Barra Inferior de Ações */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-obsidian-750">
        {/* Lado Esquerdo: Pedir Teste (GM), Áudio, Sussurro */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
                ? 'bg-crimson-900/60 border-crimson-600 text-red-200'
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
                isWhisper ? 'text-crimson-400 font-bold' : 'text-parchment-300/70'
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
                className="bg-obsidian-850 text-parchment-200 text-[11px] rounded px-1.5 py-0.5 border border-obsidian-600 focus:outline-none max-w-[120px]"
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

        {/* Lado Direito: Apenas Narrativa OU Rolar e Enviar Ação */}
        <div className="flex flex-wrap items-center gap-2 ml-auto w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={handleSendNarrativeOnly}
            disabled={isSending || isRollingAction || (!trimmedText && !audioAttachment)}
            className="flex-1 sm:flex-initial justify-center px-3 py-2.5 sm:py-2 bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-600 text-parchment-200 font-serif font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            title="Publicar narrativa ou áudio sem rolar dados"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSending ? 'Publicando...' : 'Só Narrativa'}</span>
          </button>

          <button
            type="button"
            onClick={handleRollAndSendAction}
            disabled={!canRollAction || isSending || isRollingAction || isWhisper}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2.5 sm:py-2 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-gold-glow disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
            title={
              !canRollAction
                ? `Descreva sua ação acima (mín. ${minActionChars} caracteres) para liberar a rolagem`
                : 'Executar 3d6 e publicar a ação com o resultado direto no Feed Central'
            }
          >
            <Dices className={`w-3.5 h-3.5 ${isRollingAction ? 'animate-spin' : ''}`} />
            <span>{isRollingAction ? 'Rolando 3d6...' : 'Rolar e Enviar Ação'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
