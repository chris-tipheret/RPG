'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AbilityId, Character, DiceRoll3d6, SkillId } from '@/types/game';
import { execute3d6Roll, getTierDescription, reroll3d6Die } from '@/lib/dice/roll3d6';
import {
  ABILITIES_CATALOG,
  SKILLS_CATALOG,
  getAbilityMeta,
  getSkillMeta,
} from '@/lib/rules/catalogs';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import { DiceTray3d6 } from './DiceTray3d6';
import {
  Dices,
  Check,
  X,
  Sparkles,
  AlertTriangle,
  ShieldCheck,
  Flame,
  RotateCcw,
  EyeOff,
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
  const [isBlind, setIsBlind] = useState(false);

  // Estados de física e animação (DiceTray3d6)
  const [isRolling, setIsRolling] = useState(false);
  const [trayDice, setTrayDice] = useState<[number, number, number]>([3, 5, 2]);
  const [currentResult, setCurrentResult] = useState<DiceRoll3d6 | null>(null);
  const [showDramaticReveal, setShowDramaticReveal] = useState(false);
  const [selectedDieForReroll, setSelectedDieForReroll] = useState<0 | 1 | 2 | null>(null);

  const pendingRollRef = useRef<DiceRoll3d6 | null>(null);

  useEffect(() => {
    if (isOpen) {
      pendingRollRef.current = null;
      setCurrentResult(null);
      setShowDramaticReveal(false);
      setIsRolling(false);
      setTrayDice([3, 5, 2]);
      setSelectedDieForReroll(null);
      setUseQuality(false);
      setSpendBreathBefore(false);
      setUseRitualVeil(false);
      setIsBlind(false);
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

  const handleTrayAnimationComplete = useCallback(() => {
    const roll = pendingRollRef.current;
    if (!roll) return;
    pendingRollRef.current = null;
    setCurrentResult(roll);
    setIsRolling(false);
    setShowDramaticReveal(true);
    try {
      getAtmosphereEngine().playDiceRevealSound(roll.tier);
    } catch (e) {}
  }, []);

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

    if (isBlind) {
      roll.isBlind = true;
      roll.isRevealed = false;
    }

    pendingRollRef.current = roll;
    setTrayDice(roll.dice);
    setCurrentResult(null);
    setShowDramaticReveal(false);
    setSelectedDieForReroll(null);
    setIsRolling(true);
  };

  const handleRerollSelectedDie = () => {
    if (!currentResult || selectedDieForReroll === null || currentResult.breathSpentReroll) return;
    if (breathAvailable - breathCostPreRoll < 1) return;

    const updated = reroll3d6Die(currentResult, selectedDieForReroll);
    setTrayDice(updated.dice);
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
      const finalRoll: DiceRoll3d6 = isBlind
        ? { ...currentResult, isBlind: true, isRevealed: false }
        : { ...currentResult, isBlind: false };
      onConfirmRoll(finalRoll, totalBreathSpent);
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

            {/* Rolagem Cega */}
            <label
              className={`flex items-center justify-between gap-2 text-xs px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                isBlind
                  ? 'bg-amber-950/50 border-amber-500/60 text-amber-200'
                  : 'bg-obsidian-900/70 border-obsidian-700 text-parchment-300'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <EyeOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Rolagem Cega (Ocultar resultado dos jogadores)</span>
              </span>
              <input
                type="checkbox"
                checked={isBlind}
                onChange={(e) => setIsBlind(e.target.checked)}
                className="accent-amber-500 w-3.5 h-3.5 shrink-0"
              />
            </label>
          </div>
        </div>

        {/* Bandeja 3d6 Ultranatural */}
        <div className="space-y-1.5">
          <DiceTray3d6
            dice={trayDice}
            isRolling={isRolling}
            tier={currentResult?.tier}
            isBlind={isBlind}
            onAnimationComplete={handleTrayAnimationComplete}
          />
          {!isRolling && !currentResult && (
            <p className="text-center text-[11px] text-parchment-300/60 font-serif italic">
              Bandeja de Mogno e Dados de Osso Talhado • ANANSI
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
                <span className="block text-[10px] font-serif text-gold-300/90 mt-0.5">
                  Façanha:{' '}
                  {currentResult.total >= 21
                    ? 'Lendária (21+)'
                    : currentResult.total >= 18
                      ? 'Difícil (18+)'
                      : currentResult.total >= 15
                        ? 'Intermediária (15+)'
                        : currentResult.total >= 12
                          ? 'Fácil (12+)'
                          : 'Abaixo de 12'}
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

            {isBlind && (
              <div className="bg-amber-950/50 border border-amber-500/50 px-2.5 py-2 rounded-lg flex items-center gap-2 text-[11px] text-amber-200">
                <EyeOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  Rolagem Cega ativa: ao publicar no Feed, dados e total ficarão ocultos dos jogadores até o Mestre revelar.
                </span>
              </div>
            )}

            {/* Rerrolagem Pós-Rolagem com Fôlego */}
            {!currentResult.breathSpentReroll && remainingBreathAfterResult >= 1 && (
              <div className="bg-obsidian-900/90 border border-gold-600/40 p-2.5 rounded-lg space-y-2">
                <p className="text-[11px] text-parchment-200">
                  Deseja melhorar a sorte? Selecione um dos 3 dados e gaste 1 Fôlego para rerrolar ({remainingBreathAfterResult} restante{remainingBreathAfterResult > 1 ? 's' : ''}).
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([0, 1, 2] as const).map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedDieForReroll(idx)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-mono font-bold transition-colors ${
                        selectedDieForReroll === idx
                          ? 'bg-gold-500/25 border-gold-400 text-gold-200'
                          : 'bg-obsidian-850 border-obsidian-700 text-parchment-200 hover:border-gold-600/50'
                      }`}
                    >
                      {idx + 1}º: [{currentResult.dice[idx]}]
                    </button>
                  ))}
                </div>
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
