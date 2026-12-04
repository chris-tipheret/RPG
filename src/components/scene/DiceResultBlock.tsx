'use client';

import React from 'react';
import { DiceRoll3d6 } from '@/types/game';
import { getTierDescription } from '@/lib/dice/roll3d6';
import { getAbilityMeta, getSkillMeta } from '@/lib/rules/catalogs';
import { Dices, Sparkles, Skull, Zap, Eye, EyeOff } from 'lucide-react';

interface DiceDiePillProps {
  value: number;
  rerolled?: boolean;
  previousValue?: number;
  tier?: DiceRoll3d6['tier'];
  isRolling?: boolean;
  compact?: boolean;
}

export const DiceDiePill: React.FC<DiceDiePillProps> = ({
  value,
  rerolled = false,
  previousValue,
  tier,
  isRolling = false,
  compact = false,
}) => {
  const isCritHighlight = tier === 'critico_historico' && value === 6;
  const isDisasterHighlight = tier === 'falha_grave' && value === 1;

  const sizeClass = compact ? 'w-7 h-7 text-xs' : 'w-8 h-8 sm:w-9 sm:h-9 text-sm';

  const toneClass = rerolled
    ? 'bg-emerald-100 text-obsidian-950 border-emerald-500 ring-2 ring-emerald-400/70'
    : isCritHighlight
    ? 'bg-gradient-to-br from-gold-300 via-gold-400 to-gold-500 text-obsidian-950 border-gold-300 shadow-gold-glow'
    : isDisasterHighlight
    ? 'bg-crimson-800 text-parchment-50 border-crimson-500 shadow-wax-seal'
    : 'bg-gradient-to-br from-parchment-50 via-parchment-200 to-parchment-300 text-obsidian-950 border-gold-600/80 shadow-sm';

  return (
    <span
      className={`${sizeClass} rounded-xl font-mono font-extrabold flex items-center justify-center border-2 select-none transition-transform ${toneClass} ${
        isRolling ? 'animate-dice scale-105' : ''
      }`}
      title={
        rerolled
          ? `Rerrolado com Fôlego (anterior: ${previousValue})`
          : `Dado: ${value}`
      }
    >
      {value}
    </span>
  );
};

interface DiceResultBlockProps {
  roll: DiceRoll3d6;
  compact?: boolean;
  hideQuickBadge?: boolean;
  viewerIsGM?: boolean;
  onRevealBlindRoll?: () => void;
}

export const DiceResultBlock: React.FC<DiceResultBlockProps> = ({
  roll,
  compact = false,
  hideQuickBadge = false,
  viewerIsGM = false,
  onRevealBlindRoll,
}) => {
  const tierMeta = getTierDescription(roll.tier);
  const isCrit = roll.tier === 'critico_historico';
  const isDisaster = roll.tier === 'falha_grave';
  const isQuick = roll.rollMode === 'quick';
  const isUnrevealedBlind = Boolean(roll.isBlind && !roll.isRevealed);

  if (isUnrevealedBlind && !viewerIsGM) {
    return (
      <div
        className={`rounded-xl border border-gold-600/40 bg-obsidian-950/90 ${
          compact ? 'p-2.5' : 'p-3 sm:p-3.5'
        } space-y-2.5`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            {isQuick && !hideQuickBadge && (
              <span className="inline-flex items-center gap-1 bg-obsidian-800 border border-gold-500/50 text-gold-300 text-[10px] font-serif font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0">
                <Zap className="w-2.5 h-2.5 text-gold-400" />
                <span>Rolagem Solta</span>
              </span>
            )}
            <span className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-400 min-w-0 truncate">
              <EyeOff className="w-3.5 h-3.5 shrink-0 text-gold-400" />
              <span className="truncate">{roll.quickLabel || roll.intent}</span>
            </span>
          </div>

          <span className="px-2.5 py-0.5 rounded-lg border border-gold-600/40 bg-obsidian-900 text-gold-300/80 font-mono font-bold text-xs shrink-0">
            ?
          </span>
        </div>

        <div className="flex items-center justify-center gap-2 bg-obsidian-900/80 border border-obsidian-800 rounded-xl px-3 py-2.5">
          {[0, 1, 2].map((idx) => (
            <span
              key={idx}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl border-2 border-gold-600/40 bg-obsidian-950 text-gold-400/70 font-mono font-extrabold text-xs flex items-center justify-center select-none"
            >
              ?
            </span>
          ))}
        </div>

        <div className="px-3 py-2 rounded-lg text-xs text-center bg-obsidian-900/90 border border-gold-600/30 text-gold-200 font-serif flex items-center justify-center gap-1.5">
          <EyeOff className="w-3.5 h-3.5 text-gold-400 shrink-0" />
          <span>🎲 Rolagem Cega — aguardando o Mestre revelar</span>
        </div>
      </div>
    );
  }

  const formatSigned = (val: number) => (val > 0 ? `+${val}` : `${val}`);

  const containerBorder = isCrit
    ? 'border-gold-400/80 bg-gradient-to-br from-obsidian-900 via-obsidian-900 to-amber-950/30 shadow-gold-glow/30'
    : isDisaster
    ? 'border-crimson-600/80 bg-gradient-to-br from-obsidian-900 via-obsidian-900 to-crimson-950/35'
    : 'border-gold-600/40 bg-obsidian-900/95';

  const totalBadgeClass = isCrit
    ? 'bg-gold-500 text-obsidian-950 border-gold-300 shadow-gold-glow'
    : isDisaster
    ? 'bg-crimson-800 text-red-100 border-crimson-500'
    : 'bg-obsidian-950 text-gold-300 border-gold-600/50';

  return (
    <div className={`rounded-xl border ${containerBorder} ${compact ? 'p-2.5' : 'p-3 sm:p-3.5'} space-y-2.5`}>
      {/* Cabeçalho do Bloco 3d6 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {isUnrevealedBlind && viewerIsGM && (
            <span className="inline-flex items-center gap-1 bg-amber-950/80 border border-amber-500/60 text-amber-200 text-[10px] font-serif font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0">
              <EyeOff className="w-2.5 h-2.5 text-amber-300" />
              <span>Rolagem Cega (Oculta)</span>
            </span>
          )}
          {roll.isBlind && roll.isRevealed && (
            <span className="inline-flex items-center gap-1 bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-[10px] font-serif font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0">
              <Eye className="w-2.5 h-2.5 text-emerald-300" />
              <span>Revelada</span>
            </span>
          )}
          {isQuick && !hideQuickBadge && (
            <span className="inline-flex items-center gap-1 bg-obsidian-800 border border-gold-500/50 text-gold-300 text-[10px] font-serif font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0">
              <Zap className="w-2.5 h-2.5 text-gold-400" />
              <span>Rolagem Solta</span>
            </span>
          )}
          <span className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-400 min-w-0 truncate">
            {!isQuick && <Dices className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">{roll.quickLabel || roll.intent}</span>
          </span>
        </div>

        <span
          className={`px-2.5 py-0.5 rounded-lg border font-mono font-extrabold text-xs shrink-0 ${totalBadgeClass}`}
        >
          Total: {roll.total}
        </span>
      </div>

      {/* 3 Dados Individuais + Soma & Modificadores */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-obsidian-950/70 border border-obsidian-800 rounded-xl px-3 py-2">
        <div className="flex items-center justify-center gap-2">
          {roll.dice.map((d, i) => (
            <DiceDiePill
              key={i}
              value={d}
              tier={roll.tier}
              rerolled={roll.rerolledDieIndex === i}
              previousValue={roll.previousDieValue}
              compact={compact}
            />
          ))}
          <span className="text-xs font-mono text-parchment-300/60 px-0.5">=</span>
          <span className="font-mono font-extrabold text-sm sm:text-base text-gold-300">
            {roll.total}
          </span>
        </div>

        <div className="text-[11px] text-parchment-300/90 font-mono text-center sm:text-right leading-relaxed">
          {roll.isPure3d6 ? (
            <span>
              3d6 Puro ({roll.baseSum})
              {roll.situationalMod !== 0 ? ` ${formatSigned(roll.situationalMod)} [Mod.]` : ''}
            </span>
          ) : (
            <span>
              Base {roll.baseSum}{' '}
              {formatSigned(roll.abilityBonus)} [{getAbilityMeta(roll.abilityId).name}]
              {roll.skillId && roll.skillBonus > 0
                ? ` + ${roll.skillBonus} [${getSkillMeta(roll.skillId).name}]`
                : ''}
              {roll.qualityBonus > 0 ? ' + 1 [Qual.]' : ''}
              {roll.breathSpentBefore ? ' + 1 [Fôlego]' : ''}
              {roll.conditionPenalty < 0 ? ` ${roll.conditionPenalty} [Cond.]` : ''}
              {roll.situationalMod !== 0 ? ` ${formatSigned(roll.situationalMod)} [Mod.]` : ''}
            </span>
          )}
        </div>
      </div>

      {/* Destaques Especiais (6-6-6, 1-1-1, Trinca, Véu Histórico) */}
      {(roll.isNaturalExtreme || roll.isTriple || roll.isRitualRoll) && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-serif">
          {roll.isNaturalExtreme === 'critical' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-500/20 border border-gold-400 text-gold-300 font-bold">
              <Sparkles className="w-3 h-3" />
              <span>6-6-6 • Triunfo Histórico Natural!</span>
            </span>
          )}
          {roll.isNaturalExtreme === 'disaster' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-crimson-900/70 border border-crimson-500 text-red-200 font-bold">
              <Skull className="w-3 h-3" />
              <span>1-1-1 • Desastre Natural!</span>
            </span>
          )}
          {roll.isTriple && !roll.isNaturalExtreme && roll.tripleInsight && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-600/50 text-gold-300">
              <Sparkles className="w-3 h-3" />
              <span>{roll.tripleInsight}</span>
            </span>
          )}
          {roll.isRitualRoll && (
            <span className="text-gold-300 italic">
              ✦ Prática Mística sob a Regra do Véu Histórico
            </span>
          )}
        </div>
      )}

      {/* Badge de Resultado */}
      <div className={`px-3 py-2 rounded-lg text-xs text-center ${tierMeta.badgeClass}`}>
        <span className="font-serif font-bold tracking-wide">{tierMeta.label}: </span>
        <span>{tierMeta.narrativeHint}</span>
      </div>

      {isUnrevealedBlind && viewerIsGM && (
        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            onClick={() => onRevealBlindRoll?.()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs shadow-gold-glow transition-all active:scale-95"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Revelar Rolagem</span>
          </button>
        </div>
      )}
    </div>
  );
};
