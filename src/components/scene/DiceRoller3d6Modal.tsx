'use client';

import React, { useState, useEffect, useRef } from 'react';
import { AbilityId, Character, DiceRoll3d6, SkillId } from '@/types/game';
import { execute3d6Roll, getTierDescription, reroll3d6Die } from '@/lib/dice/roll3d6';
import {
  ABILITIES_CATALOG,
  SKILLS_CATALOG,
  getAbilityMeta,
  getQualityMeta,
  getSkillMeta,
} from '@/lib/rules/catalogs';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  Dices,
  Check,
  X,
  Sparkles,
  AlertTriangle,
  ShieldCheck,
  Flame,
  RotateCcw,
} from 'lucide-react';

export interface DiceRollPrefill {
  intent?: string;
  abilityId?: AbilityId;
  skillId?: SkillId;
  situationalMod?: number;
  requestEntryId?: string;
}

interface DiceRoller3d6ModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCharacter?: Character;
  prefill?: DiceRollPrefill | null;
  onConfirmRoll: (roll: DiceRoll3d6, totalBreathSpent: number) => void;
}

const FACE_BASE_ANGLES: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: 90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: -90 },
  6: { x: 0, y: 180 },
};

const DieFaceRenderer: React.FC<{ faceNumber: number }> = ({ faceNumber }) => {
  return (
    <div className={`die-face face-${faceNumber}`}>
      <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-1">
        {faceNumber === 1 && (
          <span className="pip pip-gold col-start-2 row-start-2 shadow-[0_0_6px_rgba(200,162,83,0.8)]" />
        )}
        {faceNumber === 2 && (
          <>
            <span className="pip col-start-3 row-start-1" />
            <span className="pip col-start-1 row-start-3" />
          </>
        )}
        {faceNumber === 3 && (
          <>
            <span className="pip col-start-3 row-start-1" />
            <span className="pip pip-gold col-start-2 row-start-2" />
            <span className="pip col-start-1 row-start-3" />
          </>
        )}
        {faceNumber === 4 && (
          <>
            <span className="pip col-start-1 row-start-1" />
            <span className="pip col-start-3 row-start-1" />
            <span className="pip col-start-1 row-start-3" />
            <span className="pip col-start-3 row-start-3" />
          </>
        )}
        {faceNumber === 5 && (
          <>
            <span className="pip col-start-1 row-start-1" />
            <span className="pip col-start-3 row-start-1" />
            <span className="pip pip-gold col-start-2 row-start-2" />
            <span className="pip col-start-1 row-start-3" />
            <span className="pip col-start-3 row-start-3" />
          </>
        )}
        {faceNumber === 6 && (
          <>
            <span className="pip col-start-1 row-start-1" />
            <span className="pip col-start-1 row-start-2" />
            <span className="pip col-start-1 row-start-3" />
            <span className="pip col-start-3 row-start-1" />
            <span className="pip col-start-3 row-start-2" />
            <span className="pip col-start-3 row-start-3" />
          </>
        )}
      </div>
    </div>
  );
};

const SingleDie3D: React.FC<{
  dieIndex: 0 | 1 | 2;
  isRolling: boolean;
  isSettled: boolean;
  targetRotation: { x: number; y: number };
  durationMs: number;
  hasImpacted: boolean;
  selectable?: boolean;
  selected?: boolean;
  rerolled?: boolean;
  onSelect?: () => void;
}> = ({
  isRolling,
  isSettled,
  targetRotation,
  durationMs,
  hasImpacted,
  selectable,
  selected,
  rerolled,
  onSelect,
}) => {
  return (
    <div
      onClick={selectable ? onSelect : undefined}
      className={`flex flex-col items-center relative select-none ${
        selectable ? 'cursor-pointer group' : ''
      }`}
    >
      <div
        className={`relative transition-all duration-300 ${
          isRolling && !isSettled ? 'animate-die-hop' : 'transform-none'
        } ${selected ? 'ring-2 ring-gold-400 rounded-xl p-1 bg-gold-500/10' : ''} ${
          rerolled ? 'ring-2 ring-emerald-400 rounded-xl p-1' : ''
        }`}
      >
        <div className="dice-scene w-14 h-14 sm:w-16 sm:h-16 relative my-2">
          <div
            className="die-3d-cube"
            style={{
              transform: `rotateX(${targetRotation.x}deg) rotateY(${targetRotation.y}deg)`,
              transition: isRolling
                ? `transform ${durationMs}ms cubic-bezier(0.18, 0.89, 0.32, 1.15)`
                : 'transform 0.4s ease-out',
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <DieFaceRenderer key={num} faceNumber={num} />
            ))}
          </div>
        </div>
      </div>

      <div
        className={`w-12 sm:w-14 h-3 bg-black/60 rounded-full blur-[3px] -mt-1 transition-all duration-300 ${
          isRolling && !isSettled ? 'scale-75 opacity-40' : 'scale-95 opacity-90'
        }`}
      />

      {hasImpacted && (
        <div className="absolute -bottom-1 w-16 h-5 rounded-full border border-gold-400/80 bg-gold-400/20 blur-[2px] pointer-events-none die-impact-ripple" />
      )}
    </div>
  );
};

export const DiceRoller3d6Modal: React.FC<DiceRoller3d6ModalProps> = ({
  isOpen,
  onClose,
  activeCharacter,
  prefill,
  onConfirmRoll,
}) => {
  const [intent, setIntent] = useState('');
  const [selectedAbility, setSelectedAbility] = useState<AbilityId>('perspicacia');
  const [selectedSkill, setSelectedSkill] = useState<SkillId | 'none'>('none');
  const [useQuality, setUseQuality] = useState(false);
  const [spendBreathBefore, setSpendBreathBefore] = useState(false);
  const [useRitualVeil, setUseRitualVeil] = useState(false);
  const [appliedConditionIds, setAppliedConditionIds] = useState<string[]>([]);
  const [mod, setMod] = useState<number>(0);

  // Estados de física e animação
  const [isRolling, setIsRolling] = useState(false);
  const [settledDice, setSettledDice] = useState<[boolean, boolean, boolean]>([true, true, true]);
  const [impactActive, setImpactActive] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [currentResult, setCurrentResult] = useState<DiceRoll3d6 | null>(null);
  const [showDramaticReveal, setShowDramaticReveal] = useState(false);
  const [rollStageText, setRollStageText] = useState('');
  const [selectedDieForReroll, setSelectedDieForReroll] = useState<0 | 1 | 2 | null>(null);

  const rollCountRef = useRef(1);
  const [rotations, setRotations] = useState<[
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number }
  ]>([
    { x: 0, y: 0 },
    { x: 0, y: 90 },
    { x: -90, y: 0 },
  ]);

  useEffect(() => {
    if (isOpen) {
      setCurrentResult(null);
      setShowDramaticReveal(false);
      setIsRolling(false);
      setSettledDice([true, true, true]);
      setImpactActive([false, false, false]);
      setSelectedDieForReroll(null);
      setUseQuality(false);
      setSpendBreathBefore(false);
      setUseRitualVeil(false);
      setAppliedConditionIds((activeCharacter?.conditions || []).map((c) => c.id));
      if (prefill) {
        setIntent(prefill.intent || '');
        setSelectedAbility(prefill.abilityId || 'perspicacia');
        setSelectedSkill(prefill.skillId || 'none');
        setMod(prefill.situationalMod ?? 0);
      } else {
        setIntent('');
        setSelectedAbility('perspicacia');
        setSelectedSkill('none');
        setMod(0);
      }
    }
  }, [isOpen, activeCharacter, prefill]);

  if (!isOpen) return null;

  const breathAvailable = activeCharacter?.breathCurrent ?? 3;
  const hasIniciado = Boolean(
    activeCharacter?.qualities?.some((q) => q.id === 'iniciado_tradicao')
  );
  const canShowRitualToggle = hasIniciado && selectedSkill === 'saberes_mitos';

  const abilityBonus = activeCharacter?.abilities?.[selectedAbility] ?? 0;
  const skillBonus =
    selectedSkill !== 'none' ? (activeCharacter?.skills?.[selectedSkill] ?? 0) : 0;
  const conditionPenalty = -Math.min(3, appliedConditionIds.length);

  const breathCostPreRoll = (spendBreathBefore ? 1 : 0) + (useRitualVeil ? 1 : 0);
  const canSpendMoreBreath = breathAvailable - breathCostPreRoll >= 1;

  const handleRoll = () => {
    if (isRolling) return;

    const roll = execute3d6Roll({
      intent,
      abilityId: selectedAbility,
      abilityBonus,
      skillId: selectedSkill !== 'none' ? selectedSkill : undefined,
      skillBonus,
      qualityBonus: useQuality ? 1 : 0,
      breathSpentBefore: spendBreathBefore,
      conditionPenalty,
      situationalMod: mod,
      isRitualRoll: canShowRitualToggle && useRitualVeil,
    });

    rollCountRef.current += 1;
    const currentCount = rollCountRef.current;

    setRotations([
      {
        x: (currentCount * 4 + 3) * 360 + FACE_BASE_ANGLES[roll.dice[0]].x,
        y: (currentCount * 5 + 4) * 360 + FACE_BASE_ANGLES[roll.dice[0]].y,
      },
      {
        x: (currentCount * 4 + 5) * 360 + FACE_BASE_ANGLES[roll.dice[1]].x,
        y: (currentCount * 5 + 7) * 360 + FACE_BASE_ANGLES[roll.dice[1]].y,
      },
      {
        x: (currentCount * 4 + 7) * 360 + FACE_BASE_ANGLES[roll.dice[2]].x,
        y: (currentCount * 5 + 10) * 360 + FACE_BASE_ANGLES[roll.dice[2]].y,
      },
    ]);

    setIsRolling(true);
    setCurrentResult(null);
    setShowDramaticReveal(false);
    setSelectedDieForReroll(null);
    setSettledDice([false, false, false]);
    setImpactActive([false, false, false]);
    setRollStageText('Lançando os dados de osso na mesa de mogno...');

    try {
      getAtmosphereEngine().playDiceRollSound();
    } catch (e) {}

    setTimeout(() => {
      setSettledDice([true, false, false]);
      setImpactActive([true, false, false]);
      setRollStageText(`1º Dado assentado: [ ${roll.dice[0]} ]`);
      try {
        getAtmosphereEngine().playDiceImpact(175, 0.75, -0.5);
      } catch (e) {}
      setTimeout(() => setImpactActive((prev) => [false, prev[1], prev[2]]), 400);
    }, 650);

    setTimeout(() => {
      setSettledDice([true, true, false]);
      setImpactActive([false, true, false]);
      setRollStageText(`Soma parcial: ${roll.dice[0] + roll.dice[1]} ... Revelando o destino!`);
      try {
        getAtmosphereEngine().playDiceImpact(155, 0.85, 0.0);
      } catch (e) {}
      setTimeout(() => setImpactActive((prev) => [prev[0], false, prev[2]]), 400);
    }, 1200);

    setTimeout(() => {
      setSettledDice([true, true, true]);
      setImpactActive([false, false, true]);
      setRollStageText('Assentando a sorte nos anais do Império...');
      try {
        getAtmosphereEngine().playDiceImpact(135, 1.1, 0.5);
      } catch (e) {}
      setTimeout(() => setImpactActive([false, false, false]), 400);
    }, 1750);

    setTimeout(() => {
      setCurrentResult(roll);
      setIsRolling(false);
      setShowDramaticReveal(true);
      try {
        getAtmosphereEngine().playDiceRevealSound(roll.tier);
      } catch (e) {}
    }, 2150);
  };

  const handleRerollSelectedDie = () => {
    if (!currentResult || selectedDieForReroll === null || currentResult.breathSpentReroll) return;
    if (breathAvailable - breathCostPreRoll < 1) return;

    const updated = reroll3d6Die(currentResult, selectedDieForReroll);
    rollCountRef.current += 1;
    const c = rollCountRef.current;
    const idx = selectedDieForReroll;
    const newFace = updated.dice[idx];

    setRotations((prev) => {
      const next = [...prev] as typeof prev;
      next[idx] = {
        x: (c * 3 + 2) * 360 + FACE_BASE_ANGLES[newFace].x,
        y: (c * 4 + 3) * 360 + FACE_BASE_ANGLES[newFace].y,
      };
      return next;
    });

    setCurrentResult(updated);
    setSelectedDieForReroll(null);
    try {
      getAtmosphereEngine().playDiceImpact(150, 0.9, 0);
      getAtmosphereEngine().playDiceRevealSound(updated.tier);
    } catch (e) {}
  };

  const handleConfirm = () => {
    if (currentResult) {
      try {
        getAtmosphereEngine().playWaxSeal();
      } catch (e) {}
      const totalBreathSpent =
        (currentResult.breathSpentBefore ? 1 : 0) +
        (currentResult.isRitualRoll ? 1 : 0) +
        (currentResult.breathSpentReroll ? 1 : 0);
      onConfirmRoll(currentResult, totalBreathSpent);
      onClose();
      setCurrentResult(null);
      setIntent('');
    }
  };

  const tierInfo = currentResult ? getTierDescription(currentResult.tier) : null;
  const remainingBreathAfterResult =
    breathAvailable -
    (currentResult
      ? (currentResult.breathSpentBefore ? 1 : 0) +
        (currentResult.isRitualRoll ? 1 : 0) +
        (currentResult.breathSpentReroll ? 1 : 0)
      : breathCostPreRoll);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-obsidian-900 border-2 border-gold-600/70 rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto overscroll-contain p-4 sm:p-6 shadow-2xl relative space-y-4 dossier-border">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-obsidian-700/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold-500/10 border border-gold-500/40 flex items-center justify-center text-gold-400 shadow-inner">
              <Dices className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-parchment-100 flex items-center gap-2">
                <span>Resolução de Ação</span>
                <span className="text-[10px] font-mono tracking-wider bg-gold-500/10 text-gold-400 px-2 py-0.5 rounded border border-gold-500/30">
                  MODELO A • 3d6
                </span>
              </h3>
              <p className="text-xs text-parchment-300/80 font-sans">
                {activeCharacter
                  ? `${activeCharacter.name} • Fôlego disponível: ${breathAvailable}/${activeCharacter.breathMax ?? 3}`
                  : 'Rolagem livre sem personagem ativo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Intenção */}
        <div>
          <label className="block text-xs font-serif font-semibold text-parchment-200 mb-1">
            Intenção da ação investigativa
          </label>
          <input
            type="text"
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="Ex: Ler a carta cifrada sob a luz do lampião..."
            className="w-full bg-obsidian-855 border border-obsidian-650 rounded-xl px-3 py-2 text-xs sm:text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
          />
        </div>

        {/* Seleção em 2 Toques: Habilidade + Perícia */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-obsidian-850/80 p-3 rounded-xl border border-obsidian-750">
          <div>
            <label className="block text-[11px] font-semibold text-parchment-300 mb-1">
              1. Habilidade Base
            </label>
            <select
              value={selectedAbility}
              onChange={(e) => setSelectedAbility(e.target.value as AbilityId)}
              className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-2 text-xs text-parchment-100 focus:border-gold-500 focus:outline-none"
            >
              {ABILITIES_CATALOG.map((ab) => {
                const val = activeCharacter?.abilities?.[ab.id] ?? 0;
                return (
                  <option key={ab.id} value={ab.id}>
                    {ab.name} ({val > 0 ? `+${val}` : val})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-parchment-300 mb-1">
              2. Perícia (opcional)
            </label>
            <select
              value={selectedSkill}
              onChange={(e) => {
                const val = e.target.value as SkillId | 'none';
                setSelectedSkill(val);
                if (val !== 'saberes_mitos') setUseRitualVeil(false);
              }}
              className="w-full bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-2 text-xs text-parchment-100 focus:border-gold-500 focus:outline-none"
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

          {/* Checkboxes de Qualidade, Fôlego, Condições, Situacional */}
          <div className="sm:col-span-2 space-y-2 pt-1 border-t border-obsidian-750/70">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center gap-2 text-xs text-parchment-200 bg-obsidian-900/70 px-2.5 py-2 rounded-lg border border-obsidian-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useQuality}
                  onChange={(e) => setUseQuality(e.target.checked)}
                  className="accent-gold-500 w-3.5 h-3.5"
                />
                <span>Aplicar Qualidade (+1)</span>
              </label>

              <label
                className={`flex items-center gap-2 text-xs px-2.5 py-2 rounded-lg border ${
                  !spendBreathBefore && !canSpendMoreBreath
                    ? 'opacity-40 cursor-not-allowed bg-obsidian-900/40 border-obsidian-800 text-parchment-300'
                    : 'cursor-pointer bg-obsidian-900/70 border-obsidian-700 text-gold-300'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!spendBreathBefore && !canSpendMoreBreath}
                  checked={spendBreathBefore}
                  onChange={(e) => setSpendBreathBefore(e.target.checked)}
                  className="accent-gold-500 w-3.5 h-3.5"
                />
                <Flame className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>Gastar 1 Fôlego (+1)</span>
              </label>
            </div>

            {canShowRitualToggle && (
              <label
                className={`flex items-center gap-2 text-xs px-2.5 py-2 rounded-lg border ${
                  !useRitualVeil && !canSpendMoreBreath
                    ? 'opacity-40 cursor-not-allowed bg-obsidian-900/40 border-obsidian-800 text-parchment-300'
                    : 'cursor-pointer bg-gold-500/10 border-gold-500/50 text-gold-200'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!useRitualVeil && !canSpendMoreBreath}
                  checked={useRitualVeil}
                  onChange={(e) => setUseRitualVeil(e.target.checked)}
                  className="accent-gold-500 w-3.5 h-3.5"
                />
                <Sparkles className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>Prática Mística / Ritual (Véu Histórico — custa 1 Fôlego)</span>
              </label>
            )}

            {activeCharacter && activeCharacter.conditions?.length > 0 && (
              <div className="bg-crimson-950/30 border border-crimson-800/50 rounded-lg p-2 space-y-1">
                <span className="text-[11px] font-semibold text-crimson-300 block">
                  Condições ativas (-1 cada aplicável):
                </span>
                <div className="flex flex-wrap gap-2">
                  {activeCharacter.conditions.map((cond) => {
                    const checked = appliedConditionIds.includes(cond.id);
                    return (
                      <label
                        key={cond.id}
                        className="flex items-center gap-1.5 text-[11px] text-red-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setAppliedConditionIds((prev) =>
                              e.target.checked
                                ? [...prev, cond.id]
                                : prev.filter((id) => id !== cond.id)
                            );
                          }}
                          className="accent-crimson-500"
                        />
                        <span>{cond.label} (-1)</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Situacional */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-semibold text-parchment-300">
                Situacional:
              </span>
              <div className="flex items-center gap-1 flex-1 max-w-[230px]">
                {[-2, -1, 0, 1, 2].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setMod(val)}
                    className={`flex-1 py-1 text-xs font-mono font-bold rounded-lg border transition-all ${
                      mod === val
                        ? 'bg-gold-500 text-obsidian-950 border-gold-300'
                        : 'bg-obsidian-800 text-parchment-300 border-obsidian-700'
                    }`}
                  >
                    {val > 0 ? `+${val}` : val}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bandeja 3D */}
        <div className="mahogany-table rounded-2xl p-4 sm:p-5 border-2 border-[#54321A] relative overflow-hidden shadow-2xl">
          <div className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-gold-500/50 rounded-tl" />
          <div className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-gold-500/50 rounded-tr" />
          <div className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-gold-500/50 rounded-bl" />
          <div className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-gold-500/50 rounded-br" />

          {isRolling && (
            <div className="text-center mb-3">
              <span className="inline-block text-xs font-serif text-gold-300/90 tracking-wide animate-pulse bg-black/60 px-3 py-1 rounded-full border border-gold-600/30">
                {rollStageText}
              </span>
            </div>
          )}

          <div className="flex items-center justify-center gap-6 sm:gap-10 py-2">
            {([0, 1, 2] as const).map((idx) => (
              <SingleDie3D
                key={idx}
                dieIndex={idx}
                isRolling={isRolling}
                isSettled={settledDice[idx]}
                targetRotation={rotations[idx]}
                durationMs={idx === 0 ? 650 : idx === 1 ? 1200 : 1750}
                hasImpacted={impactActive[idx]}
                selectable={
                  Boolean(currentResult && showDramaticReveal && !currentResult.breathSpentReroll && remainingBreathAfterResult >= 1)
                }
                selected={selectedDieForReroll === idx}
                rerolled={currentResult?.rerolledDieIndex === idx}
                onSelect={() => setSelectedDieForReroll(idx)}
              />
            ))}
          </div>

          {!isRolling && !currentResult && (
            <p className="text-center text-[11px] text-parchment-300/50 font-serif italic mt-2">
              Bandeja de Mogno e Dados de Osso Talhado da Nau Capitânia
            </p>
          )}
        </div>

        {/* Botão Rolar */}
        {!currentResult && (
          <button
            type="button"
            onClick={handleRoll}
            disabled={isRolling}
            className="w-full py-3.5 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-bold text-sm sm:text-base rounded-xl transition-all shadow-gold-glow flex items-center justify-center gap-2.5 disabled:opacity-50"
          >
            <Dices className={`w-5 h-5 ${isRolling ? 'animate-spin' : ''}`} />
            <span>
              {isRolling ? 'Lançando os 3 Dados de Osso...' : 'Lançar os 3 Dados (3d6)'}
            </span>
          </button>
        )}

        {/* Resultado + Rerrolagem com Fôlego */}
        {currentResult && tierInfo && showDramaticReveal && (
          <div className="bg-obsidian-850 border-2 border-gold-500/80 p-4 rounded-xl space-y-3 animate-gold-flare shadow-gold-glow">
            {currentResult.isNaturalExtreme && (
              <div
                className={`p-2 rounded-lg text-center text-xs font-serif font-bold tracking-wider flex items-center justify-center gap-1.5 ${
                  currentResult.isNaturalExtreme === 'critical'
                    ? 'bg-gold-500/20 text-gold-300 border border-gold-400'
                    : 'bg-crimson-900/60 text-red-200 border border-crimson-500'
                }`}
              >
                {currentResult.isNaturalExtreme === 'critical' ? (
                  <>
                    <Sparkles className="w-4 h-4 text-gold-400" />
                    <span>EXTREMO NATURAL 6-6-6! CRÍTICO HISTÓRICO!</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-crimson-400" />
                    <span>DESASTRE NATURAL 1-1-1! FALHA GRAVE INEVITÁVEL!</span>
                  </>
                )}
              </div>
            )}

            {currentResult.isTriple && currentResult.tripleInsight && (
              <div className="bg-obsidian-900 border border-gold-500/50 p-2.5 rounded-lg flex items-start gap-2 text-xs text-parchment-200">
                <ShieldCheck className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-serif font-bold text-gold-400 block">
                    Regra das Trincas:
                  </span>
                  <span className="text-[11px]">{currentResult.tripleInsight}</span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs border-b border-obsidian-700 pb-2">
              <div className="space-y-0.5">
                <span className="text-parchment-300 block">
                  Dados: <strong className="font-mono text-parchment-100">[{currentResult.dice.join(', ')}]</strong> = {currentResult.baseSum}
                </span>
                <span className="text-[11px] text-parchment-300/70 font-mono block">
                  {getAbilityMeta(currentResult.abilityId).name} ({currentResult.abilityBonus >= 0 ? `+${currentResult.abilityBonus}` : currentResult.abilityBonus})
                  {currentResult.skillId && currentResult.skillBonus > 0
                    ? ` + ${getSkillMeta(currentResult.skillId).name} (+${currentResult.skillBonus})`
                    : ''}
                  {currentResult.qualityBonus > 0 ? ' + Qualidade (+1)' : ''}
                  {currentResult.breathSpentBefore ? ' + Fôlego (+1)' : ''}
                  {currentResult.conditionPenalty < 0 ? ` ${currentResult.conditionPenalty} (Cond.)` : ''}
                  {currentResult.situationalMod !== 0
                    ? ` ${currentResult.situationalMod > 0 ? `+${currentResult.situationalMod}` : currentResult.situationalMod} (Sit.)`
                    : ''}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-parchment-300/60 uppercase block">Total</span>
                <span className="font-mono font-extrabold text-2xl text-gold-400">
                  {currentResult.total}
                </span>
              </div>
            </div>

            <div className={`p-3 rounded-lg text-xs ${tierInfo.badgeClass}`}>
              <div className="font-serif font-bold text-sm mb-1 flex items-center gap-1.5">
                {currentResult.tier === 'critico_historico' && <Sparkles className="w-4 h-4" />}
                {currentResult.tier === 'falha_grave' && <AlertTriangle className="w-4 h-4" />}
                <span>{tierInfo.label}</span>
              </div>
              <p className="leading-relaxed opacity-95">{tierInfo.narrativeHint}</p>
            </div>

            {/* Rerrolagem Pós-Rolagem com Fôlego */}
            {!currentResult.breathSpentReroll && remainingBreathAfterResult >= 1 && (
              <div className="bg-obsidian-900/90 border border-gold-600/40 p-2.5 rounded-lg space-y-2">
                <p className="text-[11px] text-parchment-200">
                  Deseja melhorar a sorte? Clique em um dos 3 dados acima e gaste 1 Fôlego para rerrolar ({remainingBreathAfterResult} restante{remainingBreathAfterResult > 1 ? 's' : ''}).
                </p>
                {selectedDieForReroll !== null && (
                  <button
                    type="button"
                    onClick={handleRerollSelectedDie}
                    className="w-full py-2 bg-gold-500/20 hover:bg-gold-500/30 border border-gold-500 text-gold-300 font-serif font-bold text-xs rounded-lg flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      Gastar 1 Fôlego para Rerrolar o {selectedDieForReroll + 1}º Dado (atual: {currentResult.dice[selectedDieForReroll]})
                    </span>
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              className="w-full py-3 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-gold-glow"
            >
              <Check className="w-4 h-4" />
              <span>Publicar Rolagem no Feed</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
