import { HistoricalEraPresetId } from '@/types/game';

export interface HistoricalEraPreset {
  id: HistoricalEraPresetId;
  label: string;
  periodTag: string;
  summary: string;
  exampleTitle: string;
  accentGradient: string;
  badgeColor: string;
}

export const HISTORICAL_ERA_PRESETS: HistoricalEraPreset[] = [
  {
    id: 'brasil_colonia_xvi',
    label: 'Brasil Colônia — Século XVI',
    periodTag: 'Século XVI • Capitanias & Primeiros Contatos',
    summary: 'Caramuru, expedições costeiras, missões jesuíticas e segredos entre aldeias e feitorias.',
    exampleTitle: '1534: Os Segredos da Baía de Todos-os-Santos',
    accentGradient: 'from-emerald-950/90 via-obsidian-900 to-amber-950/70',
    badgeColor: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/60',
  },
  {
    id: 'ciclo_ouro_xviii',
    label: 'Ciclo do Ouro — Século XVIII',
    periodTag: 'Século XVIII • Minas Gerais & Inconfidência',
    summary: 'Vila Rica, casas de fundição, contrabando de ouro em pó, irmandades e conjuras proibidas.',
    exampleTitle: '1789: As Cartas Cifradas de Vila Rica',
    accentGradient: 'from-amber-950/90 via-obsidian-900 to-yellow-950/70',
    badgeColor: 'text-amber-300 border-amber-500/40 bg-amber-950/60',
  },
  {
    id: 'corte_rio_1808',
    label: 'Corte no Rio — 1808',
    periodTag: '1808 • Transmigração da Família Real',
    summary: 'Travessia atlântica, intrigas diplomáticas, baús desaparecidos e conspirações nos sobrados.',
    exampleTitle: '1808: Os Bastidores da Travessia',
    accentGradient: 'from-crimson-950/85 via-obsidian-900 to-gold-900/40',
    badgeColor: 'text-gold-300 border-gold-500/40 bg-obsidian-900/80',
  },
  {
    id: 'imperio_regencia_xix',
    label: 'Império & Regência — Século XIX',
    periodTag: 'Século XIX • Corte Imperial, Salões & Sertões',
    summary: 'Jornais clandestinos, abolicionismo, parlamento, sociedades secretas e revoltas provinciais.',
    exampleTitle: '1835: Sombras no Paço da Cidade',
    accentGradient: 'from-indigo-950/85 via-obsidian-900 to-crimson-950/60',
    badgeColor: 'text-indigo-200 border-indigo-400/40 bg-indigo-950/60',
  },
  {
    id: 'cangaco_republica_velha',
    label: 'Cangaço & República Velha — 1890–1930',
    periodTag: '1890–1930 • Nordeste, Coronéis & Ferrovias',
    summary: 'Volantes, telegramas cifrados, coronelismo, messianismo e emboscadas na caatinga.',
    exampleTitle: '1926: O Trem das Sete Léguas',
    accentGradient: 'from-orange-950/85 via-obsidian-900 to-stone-900/80',
    badgeColor: 'text-orange-300 border-orange-500/40 bg-orange-950/60',
  },
  {
    id: 'epoca_livre',
    label: 'Época Histórica Livre',
    periodTag: 'Cenário Customizado pelo Narrador',
    summary: 'Qualquer período brasileiro ou mundial definido manualmente pelo Narrador da crônica.',
    exampleTitle: 'Crônica Histórica Personalizada',
    accentGradient: 'from-obsidian-850 via-obsidian-900 to-obsidian-950',
    badgeColor: 'text-parchment-200 border-gold-600/40 bg-obsidian-900/80',
  },
];

export function getEraPreset(
  presetId?: HistoricalEraPresetId | string,
  fallbackPeriod?: string
): HistoricalEraPreset {
  if (presetId) {
    const found = HISTORICAL_ERA_PRESETS.find((e) => e.id === presetId);
    if (found) return found;
  }
  if (fallbackPeriod) {
    const lower = fallbackPeriod.toLowerCase();
    if (lower.includes('1808') || lower.includes('corte no rio')) {
      return HISTORICAL_ERA_PRESETS[2];
    }
    if (lower.includes('xvi') || lower.includes('colônia') || lower.includes('153')) {
      return HISTORICAL_ERA_PRESETS[0];
    }
    if (lower.includes('ouro') || lower.includes('xviii') || lower.includes('1789')) {
      return HISTORICAL_ERA_PRESETS[1];
    }
    if (lower.includes('império') || lower.includes('regência') || lower.includes('xix')) {
      return HISTORICAL_ERA_PRESETS[3];
    }
    if (lower.includes('cangaço') || lower.includes('república') || lower.includes('192')) {
      return HISTORICAL_ERA_PRESETS[4];
    }
  }
  return HISTORICAL_ERA_PRESETS[5];
}
