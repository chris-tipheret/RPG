import { Campaign, Chapter, SceneEntry } from '@/types/game';

function formatRemainingClock(chapter: Chapter): string {
  if (chapter.status === 'closed') return 'Capítulo encerrado';
  if (chapter.isClockPaused) return 'Relógio pausado';

  const diffMs = new Date(chapter.worldClockEndsAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Prazo esgotado';

  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${totalHours}h ${mins}min restantes`;
}

export function buildWhatsAppAlertText(params: {
  campaign: Campaign;
  chapter: Chapter;
  entries: SceneEntry[];
  url: string;
}): string {
  const { campaign, chapter, entries, url } = params;
  const remaining = formatRemainingClock(chapter);

  const pendingRolls = entries.filter(
    (e) => e.type === 'roll_request' && e.rollRequest?.status === 'pending'
  );

  const lastNarrative = [...entries]
    .reverse()
    .find((e) => e.type === 'narrative' || e.type === 'audio_turn');

  const lines: string[] = [
    `📜 *${campaign.title}*`,
    `⚓ *Cap. ${chapter.number}:* ${chapter.title}`,
    `⏳ *Relógio do Mundo:* ${remaining}`,
  ];

  if (pendingRolls.length > 0) {
    const names = pendingRolls
      .map((r) => r.rollRequest?.targetCharacterName)
      .filter(Boolean)
      .join(', ');
    lines.push(`🎲 *Testes pendentes (${pendingRolls.length}):* ${names}`);
  } else if (lastNarrative) {
    const snippet =
      lastNarrative.textContent.length > 140
        ? `${lastNarrative.textContent.slice(0, 137)}...`
        : lastNarrative.textContent;
    lines.push(
      `🕯️ *Último turno (${lastNarrative.characterName || lastNarrative.authorName}):* "${snippet}"`
    );
  }

  lines.push(`👉 *Entrar na cena:* ${url}`);
  return lines.join('\n');
}
