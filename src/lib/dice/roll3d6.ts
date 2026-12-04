import { AbilityId, DiceRoll3d6, DiceRollTier, SceneEntry, SkillId } from '@/types/game';

/**
 * Sistema de Resolução 3d6 — Modelo A (Dossiê 1808)
 *
 * Fórmula:
 * Total = 3d6 + Habilidade + Perícia + Qualidade (0 ou +1) + Fôlego (0 ou +1) - Condições + Situacional (-2 a +2)
 *
 * Faixas:
 * - <= 6: Falha Grave [1-1-1 é sempre Falha Grave]
 * - 7–9: Falha com Gancho
 * - 10–13: Sucesso com Custo
 * - 14–16: Sucesso Pleno
 * - 17+: Crítico Histórico [6-6-6 é sempre Crítico Histórico]
 */

export function calculateDiceTier(
  total: number,
  isDisaster?: boolean,
  isCritical?: boolean
): DiceRollTier {
  if (isDisaster) return 'falha_grave';
  if (isCritical) return 'critico_historico';
  if (total <= 6) return 'falha_grave';
  if (total <= 9) return 'falha_gancho';
  if (total <= 13) return 'sucesso_custo';
  if (total <= 16) return 'sucesso_pleno';
  return 'critico_historico';
}

export function getTierDescription(tier: DiceRollTier): {
  label: string;
  badgeClass: string;
  narrativeHint: string;
} {
  switch (tier) {
    case 'falha_grave':
      return {
        label: 'Falha Grave (≤ 6)',
        badgeClass:
          'bg-crimson-900/90 text-red-200 border border-crimson-500 shadow-[0_0_15px_rgba(194,48,70,0.4)]',
        narrativeHint:
          'O plano falha e a complicação é imediata. A guarda nota, o documento rasga ou a desconfiança explode.',
      };
    case 'falha_gancho':
      return {
        label: 'Falha com Gancho (7–9)',
        badgeClass:
          'bg-amber-950/90 text-amber-300 border border-amber-700/80 shadow-sm',
        narrativeHint:
          'Não alcança o objetivo direto, mas descobre uma brecha arriscada ou uma pista incompleta.',
      };
    case 'sucesso_custo':
      return {
        label: 'Sucesso com Custo (10–13)',
        badgeClass:
          'bg-parchment-200 text-obsidian-950 border border-gold-600 font-semibold shadow-sm',
        narrativeHint:
          'Consegue o que queria! Porém deixa rastros, atrai olhares indiscretos ou perde um recurso valioso.',
      };
    case 'sucesso_pleno':
      return {
        label: 'Sucesso Pleno (14–16)',
        badgeClass:
          'bg-emerald-950/90 text-emerald-300 border border-emerald-600 shadow-sm',
        narrativeHint:
          'Execução exemplar, silenciosa e com precisão histórica digna de um mestre da espionagem.',
      };
    case 'critico_historico':
      return {
        label: 'Crítico Histórico (17+)',
        badgeClass:
          'bg-gradient-to-r from-gold-500 via-gold-400 to-gold-500 text-obsidian-950 font-bold border border-gold-200 shadow-gold-glow animate-pulse',
        narrativeHint:
          'Um momento memorável nos bastidores da História! Revela mais do que esperava e ganha vantagem duradoura nos anais do Império.',
      };
  }
}

export function computeRollOutcome(params: {
  dice: [number, number, number];
  abilityBonus: number;
  skillBonus: number;
  qualityBonus: number;
  breathSpentBefore: boolean;
  conditionPenalty: number;
  situationalMod: number;
}): {
  baseSum: number;
  total: number;
  tier: DiceRollTier;
  isNaturalExtreme: 'disaster' | 'critical' | null;
  isTriple: boolean;
  tripleInsight?: string;
} {
  const [d1, d2, d3] = params.dice;
  const baseSum = d1 + d2 + d3;
  const breathBonus = params.breathSpentBefore ? 1 : 0;
  const total =
    baseSum +
    params.abilityBonus +
    params.skillBonus +
    params.qualityBonus +
    breathBonus +
    params.conditionPenalty + // negative or 0
    params.situationalMod;

  const isDisaster = d1 === 1 && d2 === 1 && d3 === 1;
  const isCritical = d1 === 6 && d2 === 6 && d3 === 6;
  const isNaturalExtreme = isDisaster ? 'disaster' : isCritical ? 'critical' : null;
  const isTriple = d1 === d2 && d2 === d3;
  const tripleInsight = isTriple
    ? `Trinca de ${d1}s! Epifania dos arquivos: Concede uma revelação ou pista bônus vinculada ao Códice.`
    : undefined;

  const tier = calculateDiceTier(total, isDisaster, isCritical);

  return {
    baseSum,
    total,
    tier,
    isNaturalExtreme,
    isTriple,
    tripleInsight,
  };
}

export function execute3d6Roll(params: {
  intent: string;
  abilityId: AbilityId;
  abilityBonus: number;
  skillId?: SkillId;
  skillBonus?: number;
  qualityBonus?: number;
  breathSpentBefore?: boolean;
  conditionPenalty?: number;
  situationalMod?: number; // -2 to +2
  isRitualRoll?: boolean;
}): DiceRoll3d6 {
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const d3 = Math.floor(Math.random() * 6) + 1;
  const dice: [number, number, number] = [d1, d2, d3];

  const skillBonus = params.skillBonus ?? 0;
  const qualityBonus = params.qualityBonus ? 1 : 0;
  const breathSpentBefore = Boolean(params.breathSpentBefore);
  const conditionPenalty = Math.max(-3, Math.min(0, params.conditionPenalty ?? 0));
  const situationalMod = Math.max(-2, Math.min(2, params.situationalMod ?? 0));

  const outcome = computeRollOutcome({
    dice,
    abilityBonus: params.abilityBonus,
    skillBonus,
    qualityBonus,
    breathSpentBefore,
    conditionPenalty,
    situationalMod,
  });

  return {
    dice,
    baseSum: outcome.baseSum,
    abilityId: params.abilityId,
    abilityBonus: params.abilityBonus,
    skillId: params.skillId,
    skillBonus,
    qualityBonus,
    breathSpentBefore,
    breathSpentReroll: false,
    conditionPenalty,
    situationalMod,
    isRitualRoll: Boolean(params.isRitualRoll),
    total: outcome.total,
    intent: params.intent.trim() || 'Ação de investigação ou influência',
    tier: outcome.tier,
    isNaturalExtreme: outcome.isNaturalExtreme,
    isTriple: outcome.isTriple,
    tripleInsight: outcome.tripleInsight,
  };
}

export function reroll3d6Die(
  current: DiceRoll3d6,
  dieIndex: 0 | 1 | 2
): DiceRoll3d6 {
  const previousDieValue = current.dice[dieIndex];
  const newDie = Math.floor(Math.random() * 6) + 1;
  const nextDice: [number, number, number] = [...current.dice] as [number, number, number];
  nextDice[dieIndex] = newDie;

  const outcome = computeRollOutcome({
    dice: nextDice,
    abilityBonus: current.abilityBonus,
    skillBonus: current.skillBonus,
    qualityBonus: current.qualityBonus,
    breathSpentBefore: current.breathSpentBefore,
    conditionPenalty: current.conditionPenalty,
    situationalMod: current.situationalMod,
  });

  return {
    ...current,
    dice: nextDice,
    rerolledDieIndex: dieIndex,
    previousDieValue,
    breathSpentReroll: true,
    baseSum: outcome.baseSum,
    total: outcome.total,
    tier: outcome.tier,
    isNaturalExtreme: outcome.isNaturalExtreme,
    isTriple: outcome.isTriple,
    tripleInsight: outcome.tripleInsight,
  };
}

export function redactBlindDiceRoll(
  roll: DiceRoll3d6,
  viewerIsGM: boolean
): DiceRoll3d6 {
  if (roll.isBlind && !roll.isRevealed && !viewerIsGM) {
    return {
      ...roll,
      dice: [0, 0, 0],
      baseSum: 0,
      total: 0,
      abilityBonus: 0,
      skillBonus: 0,
      qualityBonus: 0,
      conditionPenalty: 0,
      situationalMod: 0,
      isNaturalExtreme: null,
      isTriple: false,
      tripleInsight: undefined,
      previousDieValue: undefined,
      rerolledDieIndex: undefined,
    };
  }
  return roll;
}

export function redactBlindEntriesForViewer(
  entries: SceneEntry[],
  viewerIsGM: boolean
): SceneEntry[] {
  if (viewerIsGM) return entries;
  return entries.map((entry) => {
    if (!entry.diceRoll || !entry.diceRoll.isBlind || entry.diceRoll.isRevealed) {
      return entry;
    }
    return {
      ...entry,
      diceRoll: redactBlindDiceRoll(entry.diceRoll, viewerIsGM),
    };
  });
}
