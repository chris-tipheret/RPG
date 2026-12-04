import {
  AbilityId,
  Character,
  CustomRuleItem,
  FlawId,
  QualityId,
  SkillCategory,
  SkillId,
} from '@/types/game';

export interface AbilityMeta {
  id: AbilityId;
  name: string;
  shortDesc: string;
}

export interface SkillMeta {
  id: SkillId;
  name: string;
  category: SkillCategory;
  categoryLabel: string;
  defaultAbility: AbilityId;
  shortDesc: string;
}

export interface QualityMeta {
  id: QualityId;
  name: string;
  shortDesc: string;
  oncePerChapter?: boolean;
  requiresSpecialization?: boolean;
  specializationPlaceholder?: string;
}

export interface FlawMeta {
  id: FlawId;
  name: string;
  shortDesc: string;
  detailPlaceholder: string;
}

export const ABILITY_VALUES: (-1 | 0 | 1 | 2)[] = [2, 1, 0, -1];

export const ABILITIES_CATALOG: AbilityMeta[] = [
  {
    id: 'perspicacia',
    name: 'Perspicácia',
    shortDesc: 'Raciocínio, leitura de pistas, erudição e atenção aos detalhes.',
  },
  {
    id: 'presenca',
    name: 'Presença',
    shortDesc: 'Eloquência, postura na corte, empatia e leitura de intenções.',
  },
  {
    id: 'desenvoltura',
    name: 'Desenvoltura',
    shortDesc: 'Agilidade, discrição, destreza manual e orientação em campo.',
  },
  {
    id: 'tempera',
    name: 'Têmpera',
    shortDesc: 'Sangue-frio, vigor físico, resistência moral e coragem sob fogo.',
  },
];

export const SKILLS_CATALOG: SkillMeta[] = [
  // Investigação & Saberes
  {
    id: 'escrutinio',
    name: 'Escrutínio',
    category: 'investigacao',
    categoryLabel: 'Investigação & Saberes',
    defaultAbility: 'perspicacia',
    shortDesc: 'Examinar cenas, documentos rasurados, lacres e vestígios materiais.',
  },
  {
    id: 'erudicao',
    name: 'Erudição & Arquivos',
    category: 'investigacao',
    categoryLabel: 'Investigação & Saberes',
    defaultAbility: 'perspicacia',
    shortDesc: 'História, latim, registros régios, cifras e genealogia.',
  },
  {
    id: 'oficios',
    name: 'Ofícios & Técnica',
    category: 'investigacao',
    categoryLabel: 'Investigação & Saberes',
    defaultAbility: 'perspicacia',
    shortDesc: 'Prática especializada (botica, tipografia, náutica, serralheria).',
  },
  {
    id: 'saberes_mitos',
    name: 'Saberes Tradicionais & Mitos',
    category: 'investigacao',
    categoryLabel: 'Investigação & Saberes',
    defaultAbility: 'perspicacia',
    shortDesc: 'Rezas, ervas, sincretismos e sinais sob a Regra do Véu Histórico.',
  },
  // Social & Intriga
  {
    id: 'labia',
    name: 'Lábia & Disfarce',
    category: 'social',
    categoryLabel: 'Social & Intriga',
    defaultAbility: 'presenca',
    shortDesc: 'Convencer, blefar, assumir identidades e despistar suspeitas.',
  },
  {
    id: 'etiqueta',
    name: 'Etiqueta & Política',
    category: 'social',
    categoryLabel: 'Social & Intriga',
    defaultAbility: 'presenca',
    shortDesc: 'Protocolos da corte, alianças, hierarquia e jogos de bastidores.',
  },
  {
    id: 'empatia',
    name: 'Empatia & Interrogatório',
    category: 'social',
    categoryLabel: 'Social & Intriga',
    defaultAbility: 'presenca',
    shortDesc: 'Ler emoções, conquistar confiança e extrair confissões.',
  },
  {
    id: 'ruas',
    name: 'Ruas & Contatos',
    category: 'social',
    categoryLabel: 'Social & Intriga',
    defaultAbility: 'presenca',
    shortDesc: 'Boemia, estivadores, mercados, boatos e informantes do cais.',
  },
  // Ação, Campo & Sobrevivência
  {
    id: 'sombra',
    name: 'Sombra & Furtividade',
    category: 'acao',
    categoryLabel: 'Ação, Campo & Sobrevivência',
    defaultAbility: 'desenvoltura',
    shortDesc: 'Mover-se sem ruído, seguir alvos e abrir fechaduras.',
  },
  {
    id: 'sertao_mata_mar',
    name: 'Sertão, Mata & Mar',
    category: 'acao',
    categoryLabel: 'Ação, Campo & Sobrevivência',
    defaultAbility: 'desenvoltura',
    shortDesc: 'Navegação, trilhas, clima, maresia e sobrevivência em campo.',
  },
  {
    id: 'prontidao',
    name: 'Prontidão & Reflexo',
    category: 'acao',
    categoryLabel: 'Ação, Campo & Sobrevivência',
    defaultAbility: 'tempera',
    shortDesc: 'Reagir a emboscadas, notar perigos iminentes e manter a vigília.',
  },
  {
    id: 'confronto',
    name: 'Confronto',
    category: 'acao',
    categoryLabel: 'Ação, Campo & Sobrevivência',
    defaultAbility: 'tempera',
    shortDesc: 'Combate corpo a corpo, esgrima, armas de fogo e contenção.',
  },
];

export const QUALITIES_CATALOG: QualityMeta[] = [
  {
    id: 'iniciado_tradicao',
    name: 'Iniciado em uma Tradição',
    shortDesc:
      'Libera práticas sutis e ambíguas sob a Regra do Véu Histórico (custa 1 Fôlego em cena preparada).',
    oncePerChapter: true,
    requiresSpecialization: true,
    specializationPlaceholder: 'Ex: Ervas e Rezas Populares (Tradição Luso-Brasileira)',
  },
  {
    id: 'olho_clinico',
    name: 'Olho Clínico',
    shortDesc: 'Concede +1 ao examinar detalhes minuciosos, falsificações ou ferimentos.',
  },
  {
    id: 'transito_bastidores',
    name: 'Trânsito nos Bastidores',
    shortDesc: 'Acesso discreto a criadagem, arquivos reservados ou camarins da corte.',
    oncePerChapter: true,
  },
  {
    id: 'rosto_comum',
    name: 'Rosto Comum',
    shortDesc: 'Facilidade para passar despercebido em multidões, cais e corredores.',
  },
  {
    id: 'oficina_portatil',
    name: 'Oficina Portátil',
    shortDesc: 'Carrega instrumentos essenciais para seu ofício mesmo em situações precárias.',
  },
  {
    id: 'sangue_frio',
    name: 'Sangue Frio',
    shortDesc: 'Mantém a firmeza em interrogatórios, tempestades ou ameaças diretas (+1).',
  },
  {
    id: 'lingua_solta',
    name: 'Língua Solta',
    shortDesc: 'Arranca informações valiosas em conversas casuais ou tabernas (+1).',
    oncePerChapter: true,
  },
];

export const FLAWS_CATALOG: FlawMeta[] = [
  {
    id: 'marcado_poder',
    name: 'Marcado pelo Poder',
    shortDesc: 'Autoridades, vigários ou oficiais observam seus passos com desconfiança.',
    detailPlaceholder: 'Ex: Um vigário da corte desconfia de suas práticas com ervas.',
  },
  {
    id: 'segredo_comprometedor',
    name: 'Segredo Comprometedor',
    shortDesc: 'Possui prova ou passado que, se revelado, causa ruína imediata.',
    detailPlaceholder: 'Ex: Carta escondida no fundo falso da maleta.',
  },
  {
    id: 'curiosidade_obsessiva',
    name: 'Curiosidade Obsessiva',
    shortDesc: 'Não resiste a investigar lacres rompidos, papéis cifrados ou portas trancadas.',
    detailPlaceholder: 'Ex: Não consegue deixar um papel cifrado sem ler até o fim.',
  },
  {
    id: 'voto_tabu',
    name: 'Voto ou Tabu Ritual',
    shortDesc: 'Segue um juramento ou proibição estrita que limita suas escolhas em cena.',
    detailPlaceholder: 'Ex: Nunca recusar socorro a quem sangra, mesmo a um inimigo.',
  },
  {
    id: 'divida_honra',
    name: 'Dívida de Sangue ou Honra',
    shortDesc: 'Deve um favor grave a alguém influente ou perigoso.',
    detailPlaceholder: 'Ex: Deve sua passagem a um contrabandista do cais de Belém.',
  },
  {
    id: 'marca_corpo',
    name: 'Marca do Corpo',
    shortDesc: 'Cicatriz, mancar ou traço físico evidente que facilita ser reconhecido.',
    detailPlaceholder: 'Ex: Queimadura de pólvora na mão esquerda.',
  },
];

export const CONDITION_PRESETS = ['Ferido', 'Exausto', 'Perturbado', 'Visado'];

export function getAbilityMeta(id: AbilityId): AbilityMeta {
  return ABILITIES_CATALOG.find((a) => a.id === id) || ABILITIES_CATALOG[0];
}

export function getSkillMeta(id: SkillId): SkillMeta {
  return SKILLS_CATALOG.find((s) => s.id === id) || SKILLS_CATALOG[0];
}

export function getMergedQualities(customQualities?: CustomRuleItem[]): QualityMeta[] {
  if (!customQualities || customQualities.length === 0) {
    return QUALITIES_CATALOG;
  }
  const existingIds = new Set(QUALITIES_CATALOG.map((q) => q.id));
  const extras: QualityMeta[] = customQualities
    .filter((item) => item.id && item.name && !existingIds.has(item.id))
    .map((item) => ({
      id: item.id,
      name: item.name,
      shortDesc: item.shortDesc,
      oncePerChapter: item.oncePerChapter,
      requiresSpecialization: item.requiresSpecialization,
      specializationPlaceholder:
        item.specializationPlaceholder || 'Especifique o foco desta qualidade',
    }));
  return [...QUALITIES_CATALOG, ...extras];
}

export function getMergedFlaws(customFlaws?: CustomRuleItem[]): FlawMeta[] {
  if (!customFlaws || customFlaws.length === 0) {
    return FLAWS_CATALOG;
  }
  const existingIds = new Set(FLAWS_CATALOG.map((f) => f.id));
  const extras: FlawMeta[] = customFlaws
    .filter((item) => item.id && item.name && !existingIds.has(item.id))
    .map((item) => ({
      id: item.id,
      name: item.name,
      shortDesc: item.shortDesc,
      detailPlaceholder:
        item.detailPlaceholder || 'Descreva como este defeito se manifesta em cena',
    }));
  return [...FLAWS_CATALOG, ...extras];
}

export function getQualityMeta(
  id: QualityId,
  customQualities?: CustomRuleItem[]
): QualityMeta {
  const base = QUALITIES_CATALOG.find((q) => q.id === id);
  if (base) return base;
  const custom = customQualities?.find((q) => q.id === id);
  if (custom) {
    return {
      id: custom.id,
      name: custom.name,
      shortDesc: custom.shortDesc,
      oncePerChapter: custom.oncePerChapter,
      requiresSpecialization: custom.requiresSpecialization,
      specializationPlaceholder: custom.specializationPlaceholder,
    };
  }
  if (!id) return QUALITIES_CATALOG[0];
  return {
    id,
    name: String(id),
    shortDesc: 'Qualidade personalizada da crônica.',
  };
}

export function getFlawMeta(
  id: FlawId,
  customFlaws?: CustomRuleItem[]
): FlawMeta {
  const base = FLAWS_CATALOG.find((f) => f.id === id);
  if (base) return base;
  const custom = customFlaws?.find((f) => f.id === id);
  if (custom) {
    return {
      id: custom.id,
      name: custom.name,
      shortDesc: custom.shortDesc,
      detailPlaceholder:
        custom.detailPlaceholder || 'Descreva como este defeito se manifesta em cena',
    };
  }
  if (!id) return FLAWS_CATALOG[0];
  return {
    id,
    name: String(id),
    shortDesc: 'Defeito personalizado da crônica.',
    detailPlaceholder: 'Descreva como este defeito se manifesta em cena',
  };
}

export function getSignatureSkill(character?: Character): { id: SkillId; name: string; level: number } | null {
  if (!character?.skills) return null;
  const entries = Object.entries(character.skills) as [SkillId, 0 | 1 | 2][];
  const sig = entries.find(([, val]) => val === 2) || entries.find(([, val]) => val === 1);
  if (!sig) return null;
  return {
    id: sig[0],
    name: getSkillMeta(sig[0]).name,
    level: sig[1],
  };
}
