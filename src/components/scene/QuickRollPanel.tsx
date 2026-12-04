'use client';

import React, { useState } from 'react';
import { AbilityId, Character, DiceRoll3d6, DiceRollTier, SkillId } from '@/types/game';
import { execute3d6Roll } from '@/lib/dice/roll3d6';
import {
  ABILITIES_CATALOG,
  SKILLS_CATALOG,
  getAbilityMeta,
  getSkillMeta,
} from '@/lib/rules/catalogs';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { DiceResultBlock } from './DiceResultBlock';
import { DiceTray3d6 } from './DiceTray3d6';
import { Dices, Zap, EyeOff } from 'lucide-react';

interface QuickRollPanelProps {
  activeCharacter?: Character;
  onPublishQuickRoll: (roll: DiceRoll3d6) => Promise<void>;
}

const QUICK_PRESET_LABELS = [
  'Iniciativa',
  'Teste de Prontidão',
  'Percepção Rápida',
  'Sorte / Acaso',
];

export const QuickRollPanel: React.FC<QuickRollPanelProps> = ({
  activeCharacter,
  onPublishQuickRoll,
}) => {
  const [rollFlavor, setRollFlavor] = useState<'pure' | 'attribute'>('pure');
  const [selectedAbility, setSelectedAbility] = useState<AbilityId>('perspicacia');
  const [selectedSkill, setSelectedSkill] = useState<SkillId | 'none'>('none');
  const [situationalMod, setSituationalMod] = useState<number>(0);
  const [customLabel, setCustomLabel] = useState('');
  const [isBlind, setIsBlind] = useState(false);

  const [isRolling, setIsRolling] = useState(false);
  const [rollingFaces, setRollingFaces] = useState<[number, number, number]>([3, 5, 2]);
  const [rollingTier, setRollingTier] = useState<DiceRollTier | undefined>(undefined);
  const [lastQuickRoll, setLastQuickRoll] = useState<DiceRoll3d6 | null>(null);
  const [rollError, setRollError] = useState<string | null>(null);

  const abilityBonus =
    rollFlavor === 'attribute' ? (activeCharacter?.abilities?.[selectedAbility] ?? 0) : 0;
  const skillBonus =
    rollFlavor === 'attribute' && selectedSkill !== 'none'
      ? (activeCharacter?.skills?.[selectedSkill] ?? 0)
      : 0;
  const totalMod = abilityBonus + skillBonus + situationalMod;
  const formatSigned = (val: number) => (val > 0 ? `+${val}` : `${val}`);

  const handleQuickRoll = async () => {
    if (isRolling) return;

    setRollError(null);
    setIsRolling(true);

    try {
      getAtmosphereEngine().playDiceRollSound();
    } catch {}

    try {
      const cleanedLabel = customLabel.trim();
      const autoLabel =
        rollFlavor === 'pure'
          ? '3d6 Puro'
          : `${getAbilityMeta(selectedAbility).name}${
              selectedSkill !== 'none' ? ` + ${getSkillMeta(selectedSkill).name}` : ''
            }`;

      const roll = execute3d6Roll({
        intent: cleanedLabel || autoLabel,
        abilityId: selectedAbility,
        abilityBonus,
        skillId: rollFlavor === 'attribute' && selectedSkill !== 'none' ? selectedSkill : undefined,
        skillBonus,
        qualityBonus: 0,
        breathSpentBefore: false,
        conditionPenalty: 0,
        situationalMod,
      });

      roll.rollMode = 'quick';
      roll.isPure3d6 = rollFlavor === 'pure';
      roll.quickLabel = cleanedLabel || autoLabel;
      if (isBlind) {
        roll.isBlind = true;
        roll.isRevealed = false;
      }

      setRollingFaces(roll.dice);
      setRollingTier(roll.tier);

      await new Promise((resolve) => setTimeout(resolve, 1050));

      setLastQuickRoll(roll);

      try {
        getAtmosphereEngine().playDiceRevealSound(roll.tier);
      } catch {}

      await onPublishQuickRoll(roll);
    } catch (err) {
      setRollError(err instanceof Error ? err.message : 'Erro ao publicar rolagem solta.');
    } finally {
      setIsRolling(false);
    }
  };

  return (
    <div className="bg-obsidian-900 border border-gold-600/45 rounded-2xl p-3.5 sm:p-4 shadow-2xl space-y-3.5">
      {/* Cabeçalho da Rolagem Solta */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-obsidian-750 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gold-500/15 border border-gold-500/50 flex items-center justify-center text-gold-400">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-serif font-bold text-gold-300">
              Rolagem Solta (Quick Roll)
            </h3>
            <p className="text-[11px] text-parchment-300/75">
              Para iniciativa, prontidão ou testes avulsos sem narrativa obrigatória.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono font-bold text-gold-300 bg-obsidian-950 border border-gold-600/40 px-2.5 py-0.5 rounded-lg">
          3d6 {totalMod >= 0 ? `+ ${totalMod}` : `- ${Math.abs(totalMod)}`}
        </span>
      </div>

      {/* Modo: 3d6 Puro vs Atributo / Perícia */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setRollFlavor('pure')}
          className={`py-2 px-3 rounded-xl border text-xs font-serif font-bold transition-all ${
            rollFlavor === 'pure'
              ? 'bg-gold-500 text-obsidian-950 border-gold-400 shadow-gold-glow'
              : 'bg-obsidian-850 text-parchment-200 border-obsidian-700 hover:border-obsidian-500'
          }`}
        >
          3d6 Puro
        </button>
        <button
          type="button"
          onClick={() => setRollFlavor('attribute')}
          className={`py-2 px-3 rounded-xl border text-xs font-serif font-bold transition-all ${
            rollFlavor === 'attribute'
              ? 'bg-gold-500 text-obsidian-950 border-gold-400 shadow-gold-glow'
              : 'bg-obsidian-850 text-parchment-200 border-obsidian-700 hover:border-obsidian-500'
          }`}
        >
          Atributo / Perícia
        </button>
      </div>

      {/* Seletores de Atributo / Perícia quando ativo */}
      {rollFlavor === 'attribute' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-obsidian-950/60 border border-obsidian-800 rounded-xl p-2.5">
          <div>
            <label className="block text-[10px] font-serif text-parchment-300/80 mb-1">
              Habilidade Base
            </label>
            <select
              value={selectedAbility}
              onChange={(e) => setSelectedAbility(e.target.value as AbilityId)}
              className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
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
              className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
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
        </div>
      )}

      {/* Rótulo Curto Opcional + Modificador Situacional */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label className="block text-[10px] font-serif text-parchment-300/80">
            Rótulo curto opcional
          </label>
          <input
            type="text"
            maxLength={60}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="Ex.: Teste de Prontidão, Iniciativa..."
            className="w-full bg-obsidian-850 border border-obsidian-700 focus:border-gold-500 rounded-xl px-3 py-1.5 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1">
            {QUICK_PRESET_LABELS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCustomLabel(preset)}
                className={`px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                  customLabel === preset
                    ? 'bg-gold-500/20 border-gold-500 text-gold-300 font-bold'
                    : 'bg-obsidian-850 border-obsidian-700 text-parchment-300/80 hover:border-obsidian-500'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-serif text-parchment-300/80">
            Modificador Situacional (-2 a +2)
          </label>
          <div className="grid grid-cols-5 gap-1 bg-obsidian-850 border border-obsidian-700 rounded-xl p-1">
            {[-2, -1, 0, 1, 2].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setSituationalMod(val)}
                className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-colors ${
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

      {/* Toggle compacto de Rolagem Cega */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsBlind((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-serif transition-colors ${
            isBlind
              ? 'bg-amber-950/70 border-amber-500/70 text-amber-200 font-bold'
              : 'bg-obsidian-850 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
          }`}
          title="Oculta os dados e o total dos jogadores até o Mestre revelar"
        >
          <EyeOff className="w-3.5 h-3.5 text-amber-300" />
          <span>Rolagem Cega</span>
        </button>
        {isBlind && (
          <span className="text-[10px] text-amber-300/80 font-sans">
            Resultado visível apenas para o Mestre até ser revelado.
          </span>
        )}
      </div>

      {/* Animação 60fps com parada sequencial 1->2->3 */}
      {isRolling && (
        <DiceTray3d6
          dice={rollingFaces}
          isRolling={isRolling}
          tier={rollingTier}
          isBlind={isBlind}
          compact
        />
      )}

      {/* Última Rolagem Solta Executada (prévia rápida) */}
      {!isRolling && lastQuickRoll && (
        <DiceResultBlock roll={lastQuickRoll} compact />
      )}

      {rollError && (
        <div className="text-xs text-red-200 bg-crimson-950/70 border border-crimson-700/70 rounded-lg px-3 py-2">
          {rollError}
        </div>
      )}

      {/* Botão Rolar e Publicar Card Compacto */}
      <button
        type="button"
        onClick={handleQuickRoll}
        disabled={isRolling}
        className="w-full py-2.5 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-gold-glow transition-all active:scale-95 disabled:opacity-60"
      >
        <Dices className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />
        <span>
          {isRolling ? 'Rolando 3d6...' : 'Rolar e Publicar Rolagem Solta'}
        </span>
      </button>
    </div>
  );
};
