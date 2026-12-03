import {
  Chapter,
  Character,
  Clue,
  SceneEntry,
} from '@/types/game';
import { getTierDescription } from '@/lib/dice/roll3d6';
import { getAbilityMeta, getSkillMeta } from '@/lib/rules/catalogs';

export interface DossierExportInput {
  campaignTitle: string;
  historicalPeriod: string;
  chapter: Chapter;
  characters: Character[];
  entries: SceneEntry[];
  clues: Clue[];
}

function formatDatePt(iso?: string): string {
  try {
    const d = iso ? new Date(iso) : new Date();
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function getExportableDossierItems(input: DossierExportInput) {
  const publicEntries = input.entries.filter((e) => e.type !== 'whisper');
  const publicClues = input.clues.filter((c) => c.visibility === 'board');

  return {
    publicEntries,
    publicClues,
    exportedAtLabel: formatDatePt(),
  };
}

export function buildChronicleMarkdown(input: DossierExportInput): string {
  const { publicEntries, publicClues, exportedAtLabel } = getExportableDossierItems(input);
  const lines: string[] = [];

  lines.push(`# ${input.campaignTitle}`);
  lines.push(`> **Período Histórico:** ${input.historicalPeriod}`);
  lines.push(`> **Capítulo ${input.chapter.number}:** ${input.chapter.title}`);
  lines.push(`> **Arquivo compilado em:** ${exportedAtLabel}`);
  lines.push('');

  if (input.chapter.openingNarrative) {
    lines.push('## Abertura do Capítulo');
    lines.push('');
    lines.push(`_${input.chapter.openingNarrative.trim()}_`);
    lines.push('');
  }

  if (input.chapter.summary) {
    lines.push('## Resumo Oficial');
    lines.push('');
    lines.push(input.chapter.summary.trim());
    lines.push('');
  }

  lines.push(`## Elenco de Personagens (${input.characters.length})`);
  lines.push('');
  if (input.characters.length === 0) {
    lines.push('- Nenhum personagem registrado nesta crônica.');
  } else {
    for (const char of input.characters) {
      const abSummary = `Perspicácia ${char.abilities.perspicacia >= 0 ? '+' : ''}${char.abilities.perspicacia}, Presença ${char.abilities.presenca >= 0 ? '+' : ''}${char.abilities.presenca}, Desenvoltura ${char.abilities.desenvoltura >= 0 ? '+' : ''}${char.abilities.desenvoltura}, Têmpera ${char.abilities.tempera >= 0 ? '+' : ''}${char.abilities.tempera}`;
      lines.push(`### ${char.name} — _${char.historicalConcept}_`);
      lines.push(`- **Vínculo Histórico:** ${char.eventBond}`);
      lines.push(`- **Atributos:** ${abSummary}`);
      lines.push(
        `- **Estado:** Fôlego ${char.breathCurrent ?? 3}/${char.breathMax ?? 3} | Ferimentos ${char.woundsCurrent ?? 0}/${char.woundsMax ?? 3}`
      );
      if (char.inventory && char.inventory.length > 0) {
        lines.push(
          `- **Inventário:** ${char.inventory
            .map((i) => `${i.name}${i.quantity > 1 ? ` (x${i.quantity})` : ''}`)
            .join(', ')}`
        );
      }
      lines.push('');
    }
  }

  lines.push(`## Linha do Tempo da Cena (${publicEntries.length} registros)`);
  lines.push('');
  if (publicEntries.length === 0) {
    lines.push('_Nenhum turno público registrado neste capítulo ainda._');
    lines.push('');
  } else {
    for (const entry of publicEntries) {
      const timeStr = formatDatePt(entry.createdAt);
      const author = entry.characterName
        ? `${entry.characterName} (${entry.authorName})`
        : entry.authorName;

      if (entry.type === 'system_event') {
        lines.push(`- **[${timeStr}] [Registro]** ${entry.textContent}`);
        continue;
      }

      lines.push(`### [${timeStr}] ${author}`);
      if (
        entry.textContent &&
        !(
          entry.diceRoll &&
          (entry.diceRoll.rollMode === 'quick' ||
            entry.textContent.trim() === `Rolagem de 3d6: "${entry.diceRoll.intent}"`)
        )
      ) {
        lines.push(entry.textContent.trim());
      }

      if (entry.transcript) {
        lines.push(`> _Transcrição de voz:_ "${entry.transcript}"`);
      }

      if (entry.diceRoll) {
        const r = entry.diceRoll;
        const tier = getTierDescription(r.tier);
        const modStr = r.isPure3d6
          ? `3d6 Puro (${r.baseSum})`
          : `Base ${r.baseSum} + ${getAbilityMeta(r.abilityId).name} (${r.abilityBonus >= 0 ? '+' : ''}${r.abilityBonus})${
              r.skillId && r.skillBonus > 0
                ? ` + ${getSkillMeta(r.skillId).name} (+${r.skillBonus})`
                : ''
            }`;
        lines.push(
          `- **Rolagem 3d6 (${r.quickLabel || r.intent}):** Dados \`[${r.dice.join(', ')}]\` • ${modStr} = **Total ${r.total}** — _${tier.label}_`
        );
      }
      lines.push('');
    }
  }

  lines.push(`## Pistas Públicas Reveladas (${publicClues.length})`);
  lines.push('');
  if (publicClues.length === 0) {
    lines.push('_Nenhuma evidência afixada no Mural Público._');
  } else {
    for (const clue of publicClues) {
      lines.push(`### ${clue.title} (${clue.category.toUpperCase()})`);
      lines.push(`> "${clue.content.trim()}"`);
      if (clue.historicalNote) {
        lines.push(`- _Contexto Histórico:_ ${clue.historicalNote}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function sanitizeFileSlug(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'dossie-1808'
  );
}

export function downloadMarkdownFile(filename: string, content: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.md') ? filename : `${filename}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
