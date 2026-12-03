'use client';

import React, { useEffect } from 'react';
import {
  X,
  BookOpen,
  Dices,
  Flame,
  ShieldCheck,
  Compass,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

interface RulesGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const RESULT_TIERS = [
  {
    range: '≤ 6 ou 1-1-1',
    title: 'Falha Grave',
    desc: 'Complicação imediata: a guarda percebe, o documento rasga ou algo se agrava.',
    pillClass: 'bg-crimson-900/90 text-red-200 border-crimson-500',
  },
  {
    range: '7 – 9',
    title: 'Falha com Gancho',
    desc: 'Não alcança o objetivo direto, mas surge uma brecha arriscada ou pista parcial.',
    pillClass: 'bg-amber-950/80 text-amber-300 border-amber-700/70',
  },
  {
    range: '10 – 13',
    title: 'Sucesso com Custo',
    desc: 'Consegue o que queria, porém deixa rastros, perde tempo ou sofre desgaste.',
    pillClass: 'bg-parchment-200 text-obsidian-950 border-gold-600 font-semibold',
  },
  {
    range: '14 – 16',
    title: 'Sucesso Pleno',
    desc: 'Execução exemplar, discreta e precisa sem consequências indesejadas.',
    pillClass: 'bg-emerald-950/90 text-emerald-300 border-emerald-600',
  },
  {
    range: '17+ ou 6-6-6',
    title: 'Crítico Histórico',
    desc: 'Triunfo memorável nos bastidores de 1808! Revela mais e garante vantagem.',
    pillClass: 'bg-gold-500 text-obsidian-950 border-gold-300 font-bold',
  },
];

export const RulesGuideModal: React.FC<RulesGuideModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[105] bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-obsidian-900 border-2 border-gold-600/65 rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Cabeçalho */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-obsidian-750 bg-obsidian-850 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gold-500/15 border border-gold-500/45 flex items-center justify-center text-gold-400 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-sm sm:text-base text-parchment-100 truncate">
                Cola do Jogador • Sistema 3d6
              </h3>
              <p className="text-[11px] text-parchment-300/75 truncate">
                Guia rápido de bolso para ler em 1 minuto
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar guia rápido"
            className="p-1.5 rounded-lg text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo Rolável */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* 1. Faixas de Resultado */}
          <section className="space-y-2">
            <h4 className="font-serif font-bold text-xs uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
              <Dices className="w-3.5 h-3.5" />
              <span>1. Faixas de Resultado (3d6 + Bônus)</span>
            </h4>
            <div className="space-y-1.5">
              {RESULT_TIERS.map((tier) => (
                <div
                  key={tier.title}
                  className="bg-obsidian-850 border border-obsidian-750 rounded-xl p-2.5 flex items-start gap-2.5"
                >
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-mono ${tier.pillClass}`}
                  >
                    {tier.range}
                  </span>
                  <div className="min-w-0">
                    <span className="font-serif font-bold text-parchment-100 block">
                      {tier.title}
                    </span>
                    <p className="text-[11px] text-parchment-300/85 leading-snug">
                      {tier.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-obsidian-950/70 border border-gold-600/35 rounded-xl px-3 py-2 text-[11px] text-gold-300 flex items-center gap-2 font-serif">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-gold-400" />
              <span>
                <strong>Trinca (dados iguais):</strong> gera uma epifania ou pista bônus do Códice!
              </span>
            </div>
          </section>

          {/* 2. Soma de Bônus e Fôlego */}
          <section className="bg-obsidian-850 border border-obsidian-750 rounded-xl p-3.5 space-y-2.5">
            <h4 className="font-serif font-bold text-xs uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>2. Como Montar Sua Rolagem</span>
            </h4>
            <div className="bg-obsidian-950 border border-obsidian-750 rounded-lg px-2.5 py-2 font-mono text-[11px] text-gold-300 text-center">
              Total = 3d6 + Atributo + Perícia + Qualidade + Fôlego + Mod. - Condições
            </div>
            <ul className="space-y-1.5 text-[11px] text-parchment-200 leading-relaxed">
              <li>
                <strong className="text-parchment-50">Atributos (-1 a +2):</strong>{' '}
                <em>Perspicácia, Presença, Desenvoltura</em> e <em>Têmpera</em>.
              </li>
              <li>
                <strong className="text-parchment-50">Perícias (0, +1 ou +2):</strong>{' '}
                somam ao atributo quando sua especialidade ajuda na ação.
              </li>
              <li>
                <strong className="text-parchment-50">Qualidade (+1):</strong>{' '}
                marque quando um traço da ficha favorecer diretamente a cena.
              </li>
              <li>
                <strong className="text-parchment-50">Modificador (-2 a +2):</strong>{' '}
                vantagem tática, escuridão, pressa ou apoio definido pelo Mestre.
              </li>
            </ul>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div className="bg-obsidian-950/80 border border-gold-600/35 rounded-lg p-2.5 space-y-1">
                <span className="font-serif font-bold text-[11px] text-gold-300 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-gold-400" />
                  <span>Fôlego (+1)</span>
                </span>
                <p className="text-[10px] text-parchment-300/85 leading-snug">
                  Gaste 1 Fôlego antes de rolar (+1) ou em testes pedidos para rerrolar 1 dado. Recupere acionando um Defeito!
                </p>
              </div>
              <div className="bg-obsidian-950/80 border border-crimson-800/50 rounded-lg p-2.5 space-y-1">
                <span className="font-serif font-bold text-[11px] text-red-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-crimson-400" />
                  <span>Condições &amp; Ferimentos</span>
                </span>
                <p className="text-[10px] text-parchment-300/85 leading-snug">
                  Cada Condição ativa aplica <strong>-1</strong> (máx. -3). Registre Ferimentos e itens direto na Ficha Viva.
                </p>
              </div>
            </div>
          </section>

          {/* 3. Ritmo Assíncrono */}
          <section className="parchment-sheet rounded-xl p-3.5 space-y-2 border border-gold-600/50">
            <h4 className="font-serif font-bold text-xs uppercase tracking-wider text-obsidian-950 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-crimson-700" />
              <span>3. Ritmo Assíncrono em 3 Passos</span>
            </h4>
            <ol className="space-y-1 text-[11px] text-parchment-900 list-decimal pl-4 leading-relaxed font-sans">
              <li>
                <strong>Descreva primeiro na Cena:</strong> narre o que seu personagem faz para liberar o botão <em>Rolar e Enviar Ação</em>.
              </li>
              <li>
                <strong>Testes avulsos?</strong> Use a aba <em>Rolagens Soltas</em> para Iniciativa, Prontidão ou sorte sem narrativa longa.
              </li>
              <li>
                <strong>Investigue em equipe:</strong> confira o <em>Mural Público</em> para pistas coletivas e <em>Meu Bolso</em> para segredos recebidos do Mestre.
              </li>
            </ol>
          </section>
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-obsidian-750 bg-obsidian-950 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs shadow-gold-glow"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
