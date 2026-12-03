'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { AtmosphereType, Chapter, Character, SceneEntry, Clue } from '@/types/game';
import { HISTORICAL_ATMOSPHERE_PRESETS } from '@/lib/audio/presets';
import { ExportDossierModal } from './ExportDossierModal';
import { X, BookMarked, Copy, Check, Sparkles, Users, KeyRound, AlertTriangle, ArrowRight, FileDown } from 'lucide-react';

interface ChapterSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignTitle?: string;
  historicalPeriod?: string;
  chapter: Chapter;
  characters?: Character[];
  entries: SceneEntry[];
  clues: Clue[];
  onCloseAndOpenNextChapter?: (payload: {
    summary: string;
    nextChapter: {
      title: string;
      openingNarrative: string;
      atmosphere: AtmosphereType;
      worldClockDurationHours: 24 | 48;
    };
  }) => Promise<void>;
}

export const ChapterSummaryModal: React.FC<ChapterSummaryModalProps> = ({
  isOpen,
  onClose,
  campaignTitle = 'Dossiê Histórico 1808',
  historicalPeriod = '1808 (A Corte Portuguesa no Brasil)',
  chapter,
  characters = [],
  entries,
  clues,
  onCloseAndOpenNextChapter,
}) => {
  const [copied, setCopied] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [editableSummary, setEditableSummary] = useState('');
  const [showNextChapterForm, setShowNextChapterForm] = useState(false);
  const [nextTitle, setNextTitle] = useState('');
  const [nextOpening, setNextOpening] = useState('');
  const [nextAtmosphere, setNextAtmosphere] = useState<AtmosphereType>(chapter.atmosphere);
  const [nextClockHours, setNextClockHours] = useState<24 | 48>(
    chapter.worldClockDurationHours === 24 ? 24 : 48
  );
  const [isClosingChapter, setIsClosingChapter] = useState(false);

  // Filtrar dados e participantes
  const participants = useMemo(() => {
    const names = new Set<string>();
    entries.forEach((e) => {
      if (e.characterName && e.characterName.trim()) {
        names.add(e.characterName.trim());
      } else if (e.authorRole === 'player' && e.authorName) {
        names.add(e.authorName.trim());
      }
    });
    return Array.from(names);
  }, [entries]);

  const criticalRolls = useMemo(() => {
    return entries.filter(
      (e) =>
        e.diceRoll &&
        (e.diceRoll.tier === 'critico_historico' ||
          e.diceRoll.tier === 'falha_grave' ||
          (e.diceRoll.dice &&
            e.diceRoll.dice[0] === e.diceRoll.dice[1] &&
            e.diceRoll.dice[1] === e.diceRoll.dice[2]))
    );
  }, [entries]);

  const revealedClues = useMemo(() => {
    return clues.filter((c) => c.visibility === 'board');
  }, [clues]);

  const narrativeTurns = useMemo(() => {
    return entries.filter((e) => e.type === 'narrative' || e.type === 'audio_turn');
  }, [entries]);

  const generatedDate = useMemo(() => {
    return new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  // Gerador dinâmico de texto em prosa de época para a crônica
  const dynamicSummaryText = useMemo(() => {
    const parts: string[] = [];

    // 1. Gancho Inicial do Capítulo
    if (chapter.openingNarrative && chapter.openingNarrative.length > 30) {
      // Pega os primeiros períodos do texto da abertura
      const firstSentence = chapter.openingNarrative.split('. ')[0] + '.';
      parts.push(firstSentence);
    } else {
      parts.push(
        `Durante a tormenta oceânica que fustigou a esquadra portuguesa, a nau capitânia Príncipe Real tornou-se palco de tensas averiguações secretas.`
      );
    }

    // 2. Participação dos Investigadores
    if (participants.length > 0) {
      const namesList =
        participants.length === 1
          ? participants[0]
          : participants.slice(0, -1).join(', ') + ' e ' + participants[participants.length - 1];
      parts.push(
        `Os investigadores ${namesList} mobilizaram-se entre os conveses inferiores e as baterias de canhões, desafiando a vigilância de fidalgos e oficiais de guarda.`
      );
    } else {
      parts.push(
        `Investigadores anônimos esgueiraram-se pela antepara do porão recolhendo indícios sob a penumbra das lamparinas a óleo.`
      );
    }

    // 3. Pistas Encontradas
    if (revealedClues.length > 0) {
      const clueTitles = revealedClues.map((c) => `«${c.title}»`).slice(0, 3).join(', ');
      parts.push(
        `No decorrer das buscas, vieram à luz evidências capitais, incluindo ${clueTitles}, lançando suspeitas imediatas sobre a integridade dos baús reais e a presença de conspiradores afrancesados.`
      );
    }

    // 4. Reviravoltas dos Dados
    const hasCritical = criticalRolls.some((r) => r.diceRoll?.tier === 'critico_historico');
    const hasDisaster = criticalRolls.some((r) => r.diceRoll?.tier === 'falha_grave');
    const hasTriple = criticalRolls.some(
      (r) =>
        r.diceRoll?.dice &&
        r.diceRoll.dice[0] === r.diceRoll.dice[1] &&
        r.diceRoll.dice[1] === r.diceRoll.dice[2]
    );

    if (hasCritical && hasDisaster) {
      parts.push(
        `O destino oscilou entre façanhas brilhantes de dedução e desastres que quase alertaram a sentinela armada, mantendo a nau em sobressalto constante.`
      );
    } else if (hasCritical) {
      parts.push(
        `Uma manobra arrojada culminou em um sucesso memorável, descortinando caminhos que a chancelaria pretendia sepultar no fundo do Atlântico.`
      );
    } else if (hasDisaster) {
      parts.push(
        `Uma falha clamorosa ecoou pelo tabuado molhado, atraindo olhares desconfiados do oficialato e elevando a urgência da fuga.`
      );
    } else if (hasTriple) {
      parts.push(
        `Sinais enigmáticos e alinhamentos improváveis despertaram intuições raras sobre as rotas e conspirações da corte.`
      );
    }

    // 5. Conclusão / Gancho Futuro
    parts.push(
      `Com o relógio do mundo avançando e a barra de Salvador ainda distante, o destino do Reino de Portugal e de seus segredos mais resguardados pende por um fio.`
    );

    return parts.join(' ');
  }, [chapter, participants, revealedClues, criticalRolls]);

  useEffect(() => {
    if (isOpen) {
      setEditableSummary(chapter.summary || dynamicSummaryText);
      setShowNextChapterForm(false);
      setNextTitle(`Capítulo ${chapter.number + 1}: O Novo Desembarque`);
      setNextOpening('A alvorada traz novos rumores e velhas contas a acertar...');
      setNextAtmosphere(chapter.atmosphere);
      setNextClockHours(chapter.worldClockDurationHours === 24 ? 24 : 48);
    }
  }, [isOpen, chapter, dynamicSummaryText]);

  // Formato para cópia (WhatsApp / Discord / Bloco de Notas)
  const fullShareText = useMemo(() => {
    const participantList =
      participants.length > 0 ? participants.map((p) => `• ${p}`).join('\n') : '• Nenhum registrado';

    const clueList =
      revealedClues.length > 0
        ? revealedClues.map((c) => `• ${c.title}`).join('\n')
        : '• Nenhuma evidência pública no mural';

    const rollList =
      criticalRolls.length > 0
        ? criticalRolls
            .map(
              (r) =>
                `• ${r.characterName || r.authorName}: ${r.diceRoll?.intent || 'Rolagem'} — Total ${
                  r.diceRoll?.total
                } (${r.diceRoll?.tier.replace('_', ' ')})`
            )
            .join('\n')
        : '• Sem desfechos extremos neste registro';

    return `📜 *DIÁRIO DA CRÔNICA: 1808 — Os Bastidores da Travessia*
⚓ *Capítulo ${chapter.number}: ${chapter.title}*
📅 ${generatedDate}

📖 *O Desenrolar da Investigação:*
"${dynamicSummaryText}"

👥 *Investigadores Ativos:*
${participantList}

🔍 *Evidências Fixadas no Mural (${revealedClues.length}):*
${clueList}

🎲 *Momentos Críticos & Reviravoltas:*
${rollList}

⏳ *Estatísticas:* ${narrativeTurns.length} turnos narrativos arquivados no diário de bordo.
_Registrado com tinta ferrogálica nos anais da nau capitânia Príncipe Real._`;
  }, [chapter, generatedDate, dynamicSummaryText, participants, revealedClues, criticalRolls, narrativeTurns]);

  const handleCopy = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullShareText);
      } else {
        // Fallback para navegadores antigos
        const textArea = document.createElement('textarea');
        textArea.value = fullShareText;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      console.warn('Falha ao copiar:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[115] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-parchment-100 text-parchment-900 border-4 border-parchment-300 rounded-2xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto font-serif">
        {/* Cabeçalho do Pergaminho */}
        <div className="flex items-start justify-between border-b-2 border-parchment-300 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold tracking-widest text-parchment-700 bg-parchment-200 px-2 py-0.5 rounded border border-parchment-300">
                Diário Oficial da Crônica
              </span>
              <span className="text-xs text-parchment-700">{generatedDate}</span>
            </div>
            <h3 className="font-bold text-xl sm:text-2xl text-obsidian-950 mt-1">
              Síntese do Capítulo {chapter.number}: {chapter.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-700 hover:text-obsidian-950 hover:bg-parchment-200 transition-colors"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resumo Dinâmico da Trama */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-parchment-800 uppercase tracking-wider flex items-center gap-1.5">
              <BookMarked className="w-4 h-4 text-gold-700" />
              <span>O Desenrolar da Investigação</span>
            </h4>
            <button
              onClick={handleCopy}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs font-sans font-semibold rounded-md transition-all shadow-sm ${
                copied
                  ? 'bg-emerald-700 text-white'
                  : 'bg-parchment-200 hover:bg-parchment-300 text-parchment-900 border border-parchment-400'
              }`}
              title="Copiar texto formatado para colar no WhatsApp ou Discord"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar para WhatsApp</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs sm:text-sm text-parchment-900 leading-relaxed italic bg-parchment-50 p-4 rounded-xl border border-parchment-200 shadow-inner">
            &ldquo;{dynamicSummaryText}&rdquo;
          </p>
        </div>

        {/* Quem Participou */}
        {participants.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-bold text-xs uppercase tracking-wider text-parchment-800 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-obsidian-700" />
              <span>Investigadores Ativos ({participants.length})</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {participants.map((name, i) => (
                <span
                  key={i}
                  className="text-xs font-sans font-medium bg-parchment-200 text-obsidian-900 px-2.5 py-1 rounded-full border border-parchment-300 shadow-xs"
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Evidências Conquistadas */}
        <div className="space-y-2">
          <h4 className="font-bold text-xs uppercase tracking-wider text-parchment-800 flex items-center gap-1">
            <KeyRound className="w-3.5 h-3.5 text-gold-700" />
            <span>Evidências Fixadas no Mural ({revealedClues.length})</span>
          </h4>
          {revealedClues.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {revealedClues.map((clue) => (
                <div
                  key={clue.id}
                  className="bg-parchment-200/90 border border-parchment-300 p-2.5 rounded-lg text-xs"
                >
                  <div className="font-bold text-obsidian-950 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-crimson-600 inline-block" />
                    {clue.title}
                  </div>
                  <div className="text-[11px] text-parchment-700 line-clamp-2 mt-0.5">
                    {clue.content}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-parchment-600 italic">
              Nenhuma evidência tornada pública no mural ainda.
            </p>
          )}
        </div>

        {/* Momentos Críticos de Tensão (3d6) */}
        {criticalRolls.length > 0 && (
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-parchment-800 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-crimson-700" />
              <span>Momentos Críticos e Reviravoltas dos Dados</span>
            </h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {criticalRolls.map((roll) => {
                const isTriple =
                  roll.diceRoll?.dice &&
                  roll.diceRoll.dice[0] === roll.diceRoll.dice[1] &&
                  roll.diceRoll.dice[1] === roll.diceRoll.dice[2];
                return (
                  <div
                    key={roll.id}
                    className="bg-parchment-200/70 border border-parchment-300 p-2 rounded-lg text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-obsidian-950 truncate">
                      {roll.characterName || roll.authorName}: {roll.diceRoll?.intent || 'Rolagem investigativa'}
                    </span>
                    <span
                      className={`font-mono font-bold whitespace-nowrap px-1.5 py-0.5 rounded text-[11px] ${
                        roll.diceRoll?.tier === 'critico_historico'
                          ? 'bg-gold-500/20 text-gold-900 border border-gold-600/30'
                          : roll.diceRoll?.tier === 'falha_grave'
                          ? 'bg-crimson-500/20 text-crimson-900 border border-crimson-600/30'
                          : 'bg-parchment-300 text-obsidian-900'
                      }`}
                    >
                      {isTriple ? '✨ TRINCA! ' : ''}Total {roll.diceRoll?.total} (
                      {roll.diceRoll?.tier.replace('_', ' ')})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Resumo Editável & Configuração do Próximo Capítulo */}
        {onCloseAndOpenNextChapter && (
          <div className="bg-parchment-200/70 border border-parchment-300 rounded-xl p-3.5 space-y-3 font-sans">
            <div>
              <label className="block text-[11px] font-serif font-bold text-obsidian-950 mb-1">
                Resumo Oficial a Arquivar no Diário (Editável)
              </label>
              <textarea
                rows={3}
                value={editableSummary}
                onChange={(e) => setEditableSummary(e.target.value)}
                className="w-full bg-parchment-100 border border-parchment-400 rounded-lg p-2 text-xs text-obsidian-950 focus:outline-none focus:border-crimson-700 resize-none"
              />
            </div>

            {showNextChapterForm && (
              <div className="space-y-2.5 pt-2 border-t border-parchment-300 animate-in fade-in">
                <span className="block text-xs font-serif font-bold text-crimson-900">
                  Configurar Capítulo {chapter.number + 1}
                </span>
                <input
                  type="text"
                  value={nextTitle}
                  onChange={(e) => setNextTitle(e.target.value)}
                  placeholder="Título do próximo capítulo"
                  className="w-full bg-parchment-100 border border-parchment-400 rounded-lg px-2.5 py-1.5 text-xs text-obsidian-950 focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={nextOpening}
                  onChange={(e) => setNextOpening(e.target.value)}
                  placeholder="Narrativa de abertura..."
                  className="w-full bg-parchment-100 border border-parchment-400 rounded-lg px-2.5 py-1.5 text-xs text-obsidian-950 focus:outline-none resize-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={nextAtmosphere}
                    onChange={(e) => setNextAtmosphere(e.target.value as AtmosphereType)}
                    className="bg-parchment-100 border border-parchment-400 rounded-lg px-2 py-1.5 text-xs text-obsidian-950"
                  >
                    {HISTORICAL_ATMOSPHERE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                    <option value="silencio">Silêncio</option>
                  </select>
                  <select
                    value={nextClockHours}
                    onChange={(e) => setNextClockHours(Number(e.target.value) as 24 | 48)}
                    className="bg-parchment-100 border border-parchment-400 rounded-lg px-2 py-1.5 text-xs text-obsidian-950"
                  >
                    <option value={24}>Relógio: 24 horas</option>
                    <option value={48}>Relógio: 48 horas</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Rodapé com Estatísticas e Ações */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-parchment-300 text-xs text-parchment-700 font-sans">
          <span>{narrativeTurns.length} turnos narrativos arquivados</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 font-serif font-semibold text-xs bg-parchment-200 hover:bg-parchment-300 text-obsidian-950 rounded-lg border border-parchment-400 shadow-sm transition-colors flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="px-3 py-1.5 font-serif font-bold text-xs bg-obsidian-800 hover:bg-obsidian-700 text-gold-300 rounded-lg border border-gold-600/60 shadow-sm transition-colors flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Exportar Dossiê</span>
            </button>
            {onCloseAndOpenNextChapter && (
              <button
                type="button"
                disabled={isClosingChapter}
                onClick={async () => {
                  if (!showNextChapterForm) {
                    setShowNextChapterForm(true);
                    return;
                  }
                  if (!nextTitle.trim()) return;
                  setIsClosingChapter(true);
                  try {
                    await onCloseAndOpenNextChapter({
                      summary: editableSummary.trim() || dynamicSummaryText,
                      nextChapter: {
                        title: nextTitle.trim(),
                        openingNarrative: nextOpening.trim() || 'Um novo capítulo se inicia...',
                        atmosphere: nextAtmosphere,
                        worldClockDurationHours: nextClockHours,
                      },
                    });
                    onClose();
                  } finally {
                    setIsClosingChapter(false);
                  }
                }}
                className="px-4 py-1.5 font-serif font-bold text-xs bg-crimson-800 hover:bg-crimson-700 text-parchment-100 rounded-lg shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <span>
                  {isClosingChapter
                    ? 'Encerrando...'
                    : showNextChapterForm
                    ? 'Confirmar Encerramento & Abrir Próximo'
                    : 'Encerrar Capítulo & Abrir Próximo'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 font-serif font-bold text-xs bg-obsidian-900 hover:bg-obsidian-800 text-parchment-100 rounded-lg shadow-md transition-colors"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>

      <ExportDossierModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        campaignTitle={campaignTitle}
        historicalPeriod={historicalPeriod}
        chapter={chapter}
        characters={characters}
        entries={entries}
        clues={clues}
      />
    </div>
  );
};
