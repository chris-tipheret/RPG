'use client';

import React, { useEffect, useState } from 'react';
import { Character } from '@/types/game';
import { SupabaseRepository } from '@/lib/repository';

type NivelHabilidade = '1' | '2' | '3';

type LinhaHabilidade = {
  nome: string;
  nivel: NivelHabilidade | null;
};

type LinhaArma = {
  nome: string;
  dano: string;
};

interface CharacterSheetProps {
  character: Character | null;
  repo?: SupabaseRepository;
  onSave?: (character: Character) => void;
  titulo?: string;
}

const TOTAL_RESISTENCIA = 20;
const TOTAL_DANO_CRITICO = 6;
const TOTAL_HABILIDADES_INICIAIS = 10;
const TOTAL_ARMAS_INICIAIS = 3;

const criarHabilidadesIniciais = (): LinhaHabilidade[] =>
  Array.from({ length: TOTAL_HABILIDADES_INICIAIS }, () => ({ nome: '', nivel: null }));

const criarArmasIniciais = (): LinhaArma[] =>
  Array.from({ length: TOTAL_ARMAS_INICIAIS }, () => ({ nome: '', dano: '' }));

export default function CharacterSheet({
  character,
  repo,
  onSave,
  titulo = 'Ficha de Personagem',
}: CharacterSheetProps) {
  const [nome, setNome] = useState('');
  const [idade, setIdade] = useState('');
  const [caracteristicas, setCaracteristicas] = useState<string[]>(['', '', '']);
  const [historico, setHistorico] = useState('');
  const [pontosAGastar, setPontosAGastar] = useState<number>(20);
  const [resistenciaMarcada, setResistenciaMarcada] = useState<boolean[]>(
    Array(TOTAL_RESISTENCIA).fill(false)
  );
  const [danoCriticoMarcado, setDanoCriticoMarcado] = useState<boolean[]>(
    Array(TOTAL_DANO_CRITICO).fill(false)
  );
  const [anotacoes, setAnotacoes] = useState('');
  const [defesaPassiva, setDefesaPassiva] = useState<number>(0);
  const [defesaAtiva, setDefesaAtiva] = useState<number>(0);
  const [energia, setEnergia] = useState('');
  const [dinheiroEBens, setDinheiroEBens] = useState('');
  const [habilidades, setHabilidades] = useState<LinhaHabilidade[]>(criarHabilidadesIniciais);
  const [armas, setArmas] = useState<LinhaArma[]>(criarArmasIniciais);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!character) return;

    const record = character as unknown as Record<string, unknown>;
    setNome(character.name ?? '');
    setIdade(character.age !== undefined && character.age !== null ? String(character.age) : '');
    setHistorico(character.historicalConcept ?? '');

    const rawChars = Array.isArray(record.caracteristicas)
      ? record.caracteristicas.map((item) => String(item ?? ''))
      : Array.isArray(character.qualities)
        ? character.qualities.map((item) => String(item ?? ''))
        : [];
    setCaracteristicas([rawChars[0] ?? '', rawChars[1] ?? '', rawChars[2] ?? '']);

    const qtdRes =
      typeof record.resistenciaMarcada === 'number'
        ? Math.max(0, Math.min(TOTAL_RESISTENCIA, record.resistenciaMarcada))
        : typeof character.woundsCurrent === 'number'
          ? Math.max(0, Math.min(TOTAL_RESISTENCIA, character.woundsCurrent))
          : 0;
    setResistenciaMarcada(
      Array.from({ length: TOTAL_RESISTENCIA }, (_, idx) => idx < qtdRes)
    );

    const qtdCrit =
      typeof record.danoCriticoMarcado === 'number'
        ? Math.max(0, Math.min(TOTAL_DANO_CRITICO, record.danoCriticoMarcado))
        : 0;
    setDanoCriticoMarcado(
      Array.from({ length: TOTAL_DANO_CRITICO }, (_, idx) => idx < qtdCrit)
    );

    setAnotacoes(typeof record.anotacoes === 'string' ? record.anotacoes : '');
    setDefesaPassiva(typeof record.defesaPassiva === 'number' ? record.defesaPassiva : 0);
    setDefesaAtiva(typeof record.defesaAtiva === 'number' ? record.defesaAtiva : 0);

    setEnergia(
      typeof record.energia === 'string'
        ? record.energia
        : typeof character.breathCurrent === 'number'
          ? String(character.breathCurrent)
          : ''
    );
    setPontosAGastar(
      typeof record.pontosAGastar === 'number' ? record.pontosAGastar : 20
    );
    setDinheiroEBens(
      typeof record.dinheiroEBens === 'string' ? record.dinheiroEBens : ''
    );

    if (Array.isArray(record.habilidades) && record.habilidades.length > 0) {
      const mapeadas: LinhaHabilidade[] = record.habilidades.map((h) => {
        const item = h as { nome?: unknown; nivel?: unknown };
        const nivelStr =
          item.nivel === '1' || item.nivel === '2' || item.nivel === '3'
            ? item.nivel
            : item.nivel === 1 || item.nivel === 2 || item.nivel === 3
              ? String(item.nivel) as NivelHabilidade
              : null;
        return {
          nome: typeof item.nome === 'string' ? item.nome : '',
          nivel: nivelStr,
        };
      });
      while (mapeadas.length < TOTAL_HABILIDADES_INICIAIS) {
        mapeadas.push({ nome: '', nivel: null });
      }
      setHabilidades(mapeadas);
    } else {
      setHabilidades(criarHabilidadesIniciais());
    }

    if (Array.isArray(record.armas) && record.armas.length > 0) {
      const mapeadasArmas: LinhaArma[] = record.armas.map((a) => {
        const item = a as { nome?: unknown; dano?: unknown };
        return {
          nome: typeof item.nome === 'string' ? item.nome : '',
          dano: typeof item.dano === 'string' ? item.dano : '',
        };
      });
      while (mapeadasArmas.length < TOTAL_ARMAS_INICIAIS) {
        mapeadasArmas.push({ nome: '', dano: '' });
      }
      setArmas(mapeadasArmas);
    } else {
      setArmas(criarArmasIniciais());
    }

    setFeedback(null);
  }, [character]);

  if (!character) {
    return null;
  }

  const alternarResistencia = (indice: number) => {
    setResistenciaMarcada((atuais) =>
      atuais.map((valor, i) => (i === indice ? !valor : valor))
    );
  };

  const alternarDanoCritico = (indice: number) => {
    setDanoCriticoMarcado((atuais) =>
      atuais.map((valor, i) => (i === indice ? !valor : valor))
    );
  };

  const atualizarHabilidade = (
    indice: number,
    campo: 'nome' | 'nivel',
    valor: string | NivelHabilidade | null
  ) => {
    setHabilidades((atuais) =>
      atuais.map((linha, i) => {
        if (i !== indice) return linha;
        if (campo === 'nome') {
          return { ...linha, nome: typeof valor === 'string' ? valor : '' };
        }
        const proximoNivel =
          valor === '1' || valor === '2' || valor === '3' ? valor : null;
        return {
          ...linha,
          nivel: linha.nivel === proximoNivel ? null : proximoNivel,
        };
      })
    );
  };

  const adicionarLinhaHabilidade = () => {
    setHabilidades((atuais) => [...atuais, { nome: '', nivel: null }]);
  };

  const atualizarArma = (indice: number, campo: keyof LinhaArma, valor: string) => {
    setArmas((atuais) =>
      atuais.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha))
    );
  };

  const adicionarLinhaArma = () => {
    setArmas((atuais) => [...atuais, { nome: '', dano: '' }]);
  };

  const enviarFicha = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    const resistenciaTotal = resistenciaMarcada.filter(Boolean).length;
    const danoCriticoTotal = danoCriticoMarcado.filter(Boolean).length;

    const payload: Record<string, unknown> = {
      name: nome.trim() || character.name,
      age: idade.trim() ? Number(idade) : null,
      historicalConcept: historico.trim(),
      caracteristicas: caracteristicas.map((c) => c.trim()),
      anotacoes: anotacoes.trim(),
      defesaPassiva: Math.max(0, Math.min(5, Number(defesaPassiva) || 0)),
      defesaAtiva: Math.max(0, Math.min(5, Number(defesaAtiva) || 0)),
      resistenciaMarcada: resistenciaTotal,
      danoCriticoMarcado: danoCriticoTotal,
      woundsCurrent: resistenciaTotal,
      energia: energia.trim(),
      pontosAGastar: Number(pontosAGastar) || 0,
      habilidades: habilidades
        .filter((linha) => linha.nome.trim() || linha.nivel !== null)
        .map((linha) => ({ nome: linha.nome.trim(), nivel: linha.nivel })),
      dinheiroEBens: dinheiroEBens.trim(),
      armas: armas
        .filter((arma) => arma.nome.trim() || arma.dano.trim())
        .map((arma) => ({ nome: arma.nome.trim(), dano: arma.dano.trim() })),
    };

    try {
      if (repo) {
        const personagemAtualizado = await repo.updateCharacter(
          character.id,
          payload as Partial<Character>
        );
        onSave?.(personagemAtualizado);
      } else {
        onSave?.({
          ...character,
          ...(payload as Partial<Character>),
        });
      }
      setFeedback('Ficha salva com sucesso.');
    } catch (err) {
      console.error('Erro ao salvar ficha:', err);
      setFeedback('Não foi possível salvar a ficha.');
      onSave?.({
        ...character,
        ...(payload as Partial<Character>),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 pb-24 px-3 sm:px-6 pt-4">
      <form
        className="max-w-4xl mx-auto bg-parchment-100 text-obsidian-950 p-4 sm:p-6 rounded-2xl border border-gold-600/50 shadow-xl space-y-6"
        onSubmit={enviarFicha}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-obsidian-900/20 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-serif font-extrabold uppercase tracking-wider">
              {titulo}
            </h1>
            <p className="text-xs text-obsidian-950/70">
              A Bandeira do Elefante e da Arara • Nível 1 (+3) · Nível 2 (+6) · Nível 3 (+9)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-obsidian-900 text-gold-400 flex items-center justify-center text-xs font-bold">
              A
            </span>
            <span className="text-xs font-semibold text-obsidian-950/80">A Bandeira</span>
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="sm:col-span-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-obsidian-950/70 mb-1">
              Nome
            </label>
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full px-3 py-2 bg-white/80 border border-obsidian-900/30 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-obsidian-950/70 mb-1">
              Idade
            </label>
            <input
              type="number"
              min="0"
              value={idade}
              onChange={(e) => setIdade(e.target.value)}
              placeholder="18–22"
              className="w-full px-3 py-2 bg-white/80 border border-obsidian-900/30 rounded-lg text-sm text-center"
            />
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-obsidian-900/25 rounded-xl p-3 bg-white/60 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider">Características</h2>
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="text-xs font-bold w-4">{idx + 1}.</span>
                <input
                  value={caracteristicas[idx] ?? ''}
                  onChange={(e) =>
                    setCaracteristicas((atuais) =>
                      atuais.map((item, i) => (i === idx ? e.target.value : item))
                    )
                  }
                  placeholder={`Característica ${idx + 1}`}
                  className="w-full px-2 py-1.5 bg-white border border-obsidian-900/20 rounded text-sm"
                />
              </div>
            ))}
          </div>

          <div className="border border-obsidian-900/25 rounded-xl p-3 bg-white/60 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider">Condição Física, Defesa e Energia</h2>
            <div>
              <div className="text-xs font-semibold mb-1">
                Resistência ({resistenciaMarcada.filter(Boolean).length}/{TOTAL_RESISTENCIA})
              </div>
              <div className="grid grid-cols-10 gap-1.5">
                {resistenciaMarcada.map((marcado, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => alternarResistencia(idx)}
                    aria-label={`Resistência ${idx + 1}`}
                    aria-pressed={marcado}
                    className={`w-5 h-5 rounded-full border border-obsidian-900 transition-colors ${marcado ? 'bg-obsidian-900' : 'bg-white'
                      }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold mb-1">
                Dano Crítico ({danoCriticoMarcado.filter(Boolean).length}/{TOTAL_DANO_CRITICO})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {danoCriticoMarcado.map((marcado, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => alternarDanoCritico(idx)}
                    aria-label={`Dano crítico ${idx + 1}`}
                    aria-pressed={marcado}
                    className={`w-6 h-6 rounded border border-obsidian-900 text-[11px] font-bold ${marcado ? 'bg-crimson-600 text-white' : 'bg-white text-obsidian-950'
                      }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs font-semibold">
                Def. Passiva
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={defesaPassiva}
                  onChange={(e) => setDefesaPassiva(Number(e.target.value) || 0)}
                  className="mt-1 w-full px-2 py-1 bg-white border border-obsidian-900/25 rounded text-sm text-center"
                />
              </label>
              <label className="text-xs font-semibold">
                Def. Ativa
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={defesaAtiva}
                  onChange={(e) => setDefesaAtiva(Number(e.target.value) || 0)}
                  className="mt-1 w-full px-2 py-1 bg-white border border-obsidian-900/25 rounded text-sm text-center"
                />
              </label>
              <label className="text-xs font-semibold">
                Energia
                <input
                  value={energia}
                  onChange={(e) => setEnergia(e.target.value)}
                  placeholder="0 / 5 / 10 / 20"
                  className="mt-1 w-full px-2 py-1 bg-white border border-obsidian-900/25 rounded text-sm text-center"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold">
              Anotações
              <input
                value={anotacoes}
                onChange={(e) => setAnotacoes(e.target.value)}
                placeholder="Condições, doenças, venenos ou efeitos..."
                className="mt-1 w-full px-2 py-1.5 bg-white border border-obsidian-900/25 rounded text-sm"
              />
            </label>
          </div>
        </section>

        <section className="border border-obsidian-900/25 rounded-xl p-3 bg-white/60">
          <label className="block text-xs font-bold uppercase tracking-wider mb-1">
            Histórico
          </label>
          <textarea
            rows={4}
            value={historico}
            onChange={(e) => setHistorico(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-obsidian-900/20 rounded-lg text-sm resize-y"
          />
        </section>

        <section className="border border-obsidian-900/25 rounded-xl p-3 bg-white/60 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider">Habilidades</h2>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold flex items-center gap-1.5">
                Pontos a gastar:
                <input
                  type="number"
                  min="0"
                  value={pontosAGastar}
                  onChange={(e) => setPontosAGastar(Number(e.target.value) || 0)}
                  className="w-16 px-2 py-1 bg-white border border-obsidian-900/25 rounded text-sm text-center"
                />
              </label>
              <button
                type="button"
                onClick={adicionarLinhaHabilidade}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-obsidian-900 text-gold-400"
              >
                + Linha
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-obsidian-900/25">
                  <th className="text-left py-1.5 pr-2">Habilidade</th>
                  <th className="py-1.5 px-1 text-center">N1 (+3)</th>
                  <th className="py-1.5 px-1 text-center">N2 (+6)</th>
                  <th className="py-1.5 px-1 text-center">N3 (+9)</th>
                </tr>
              </thead>
              <tbody>
                {habilidades.map((linha, idx) => (
                  <tr key={idx} className="border-b border-obsidian-900/10">
                    <td className="py-1 pr-2">
                      <input
                        value={linha.nome}
                        onChange={(e) => atualizarHabilidade(idx, 'nome', e.target.value)}
                        placeholder={`Habilidade ${idx + 1}`}
                        className="w-full px-2 py-1 bg-white border border-obsidian-900/15 rounded text-xs"
                      />
                    </td>
                    {(['1', '2', '3'] as NivelHabilidade[]).map((nivel) => {
                      const selecionado = linha.nivel === nivel;
                      return (
                        <td key={nivel} className="py-1 px-1 text-center">
                          <button
                            type="button"
                            onClick={() => atualizarHabilidade(idx, 'nivel', nivel)}
                            aria-pressed={selecionado}
                            className={`w-5 h-5 rounded-full border border-obsidian-900 inline-flex items-center justify-center text-[10px] font-bold ${selecionado
                                ? 'bg-obsidian-900 text-gold-400'
                                : 'bg-white text-obsidian-950/60'
                              }`}
                          >
                            {nivel}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-obsidian-900/25 rounded-xl p-3 bg-white/60">
            <label className="block text-xs font-bold uppercase tracking-wider mb-1">
              Dinheiro e Bens
            </label>
            <textarea
              rows={5}
              value={dinheiroEBens}
              onChange={(e) => setDinheiroEBens(e.target.value)}
              placeholder="Moedas, roupas, mochila, rede, ferramentas..."
              className="w-full px-3 py-2 bg-white border border-obsidian-900/20 rounded-lg text-sm resize-y"
            />
          </div>

          <div className="border border-obsidian-900/25 rounded-xl p-3 bg-white/60 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider">Armas</h2>
              <button
                type="button"
                onClick={adicionarLinhaArma}
                className="px-2 py-0.5 text-xs font-semibold rounded bg-obsidian-900 text-gold-400"
              >
                + Arma
              </button>
            </div>
            {armas.map((arma, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  value={arma.nome}
                  onChange={(e) => atualizarArma(idx, 'nome', e.target.value)}
                  placeholder={`Arma ${idx + 1}`}
                  className="col-span-8 px-2 py-1 bg-white border border-obsidian-900/20 rounded text-xs"
                />
                <input
                  value={arma.dano}
                  onChange={(e) => atualizarArma(idx, 'dano', e.target.value)}
                  placeholder="Dano"
                  className="col-span-4 px-2 py-1 bg-white border border-obsidian-900/20 rounded text-xs text-center"
                />
              </div>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-obsidian-900/20">
          <div className="text-xs font-medium text-obsidian-950/80">{feedback ?? ''}</div>
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2 bg-obsidian-900 text-gold-400 font-semibold rounded-lg hover:bg-obsidian-800 disabled:opacity-50 transition-colors"
          >
            {isSaving ? 'Salvando...' : 'Salvar Ficha'}
          </button>
        </footer>
      </form>
    </main>
  );
}