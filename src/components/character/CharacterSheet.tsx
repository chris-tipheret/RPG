'use client';

import React, { useState } from 'react';
import { Character } from '@/types/game';
import { SupabaseRepository } from '@/lib/repository';

interface CharacterSheetProps {
  character: Character | null;
  repo?: SupabaseRepository;
  onSave?: (character: Character) => void;
  titulo?: string;
}

const TOTAL_HABILIDADES = 14;
const TOTAL_RESISTENCIA = 20;
const TOTAL_DANO_CRITICO = 6;
const TOTAL_ARMAS = 3;

const criarLinhasHabilidade = (): Array<{ nome: string; nivel: 1 | 2 | 3 | null }> =>
  Array.from({ length: TOTAL_HABILIDADES }, () => ({ nome: '', nivel: null }));

const criarLinhasArma = (): Array<{ nome: string; dano: string }> =>
  Array.from({ length: TOTAL_ARMAS }, () => ({ nome: '', dano: '' }));

export default function CharacterSheet({
  character,
  repo,
  onSave,
  titulo = 'Ficha de Personagem',
}: CharacterSheetProps) {
  if (!character) {
    return null;
  }

  const [nome, setNome] = useState(character.name);
  const [historico, setHistorico] = useState(character.historicalConcept ?? '');
  const [resistencia, setResistencia] = useState<boolean[]>(
    Array(TOTAL_RESISTENCIA).fill(false)
  );
  const [danoCritico, setDanoCritico] = useState<boolean[]>(
    Array(TOTAL_DANO_CRITICO).fill(false)
  );
  const [defesa, setDefesa] = useState<'passiva' | 'ativa' | ''>( '');
  const [energia, setEnergia] = useState(character.voiceProfile ? 'Com voz' : '');
  const [habilidades, setHabilidades] = useState<Array<{ nome: string; nivel: 1 | 2 | 3 | null }>>(
    criarLinhasHabilidade
  );
  const [dinheiroEBens, setDinheiroEBens] = useState('');
  const [armas, setArmas] = useState<Array<{ nome: string; dano: string }>>(
    criarLinhasArma
  );

  const abilityNames: Record<string, string> = {
    perspicacia: 'Perspicácia',
    presenca: 'Presença',
    desenvolvtura: 'Desenvoltura',
    tempera: 'Tempera',
  };

  const skillNames: Record<string, string> = {
    escrutinio: 'Escrutinio',
    erudicao: 'Erudicao',
    oficios: 'Oficios',
    saberes_mitos: 'Sabores Mitos',
    labia: 'Labia',
    empatia: 'Empatia',
    ruas: 'Ruas',
    sombra: 'Sombra',
    sertao_mata_mar: 'Sertao Mata Mar',
    prontidao: 'Prontidao',
    confronto: 'Confronto',
  };

  const alternarMarcador = (
    valores: boolean[],
    setValores: React.Dispatch<React.SetStateAction<boolean[]>>,
    indice: number
  ) => {
    setValores((atuais) => atuais.map((valor, i) => (i === indice ? !valor : valor)));
  };

  const atualizarHabilidade = (
    indice: number,
    campo: 'nome' | 'nivel',
    valor: string | 1 | 2 | 3 | null
  ) => {
    setHabilidades((atuais) =>
      atuais.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha))
    );
  };

  const atualizarArma = (indice: number, campo: 'nome' | 'dano', valor: string) => {
    setArmas((atuais) =>
      atuais.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha))
    );
  };

  const enviarFicha = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const dadosAtualizados: Partial<Character> = {
      name: nome.trim(),
      historicalConcept: historico.trim(),
    };

    if (repo && onSave) {
      try {
        const personagemAtualizado = await repo.updateCharacter(
          character.id,
          dadosAtualizados as Character
        );
        onSave(personagemAtualizado);
      } catch (err) {
        console.error('Erro ao salvar ficha:', err);
        onSave({
          ...character,
          name: nome.trim(),
          historicalConcept: historico.trim(),
        } as Character);
      }
    } else if (onSave) {
      onSave({
        ...character,
        name: nome.trim(),
        historicalConcept: historico.trim(),
      } as Character);
    }
  };

  return (
    <main className="min-h-screen bg-gray-900 text-gray-100">
      <form className="max-w-2xl mx-auto p-6 space-y-6">
        <div className="bg-gray-200 text-gray-900 p-6 rounded-xl shadow-xl">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold uppercase tracking-wider">{titulo}</h1>
              <p className="text-sm text-gray-500">Documento de personagem • ANANSI</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-gray-300 text-gray-600 text-xs font-bold">A</span>
              <span className="text-gray-400 text-xs">ANANSI</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">
                Nome
              </label>
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">
                Histórico
              </label>
              <textarea
                rows={4}
                value={historico}
                onChange={(e) => setHistorico(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary resize-y"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Resistência</h2>
              <div className="space-y-1">
                {resistencia.map((marcado, indice) => (
                  <button
                    key={indice}
                    className="w-2 h-2 rounded-full bg-gray-200 border border-gray-400 hover:bg-gray-300 transition-colors"
                    aria-label={`Resistência ${indice + 1}`}
                    aria-pressed={marcado}
                    onClick={() => alternarMarcador(resistencia, setResistencia, indice)}
                  />
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Dano Crítico</h2>
              <div className="space-y-1">
                {danoCritico.map((marcado, indice) => (
                  <button
                    key={indice}
                    className="w-2 h-2 rounded-full bg-gray-200 border border-gray-400 hover:bg-gray-300 transition-colors"
                    aria-label={`Dano crítico ${indice + 1}`}
                    aria-pressed={marcado}
                    onClick={() => alternarMarcador(danoCritico, setDanoCritico, indice)}
                  />
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Defesa</h2>
              <div className="flex space-x-2">
                <label>
                  <input
                    type="radio"
                    name="defesa"
                    checked={defesa === 'passiva'}
                    className="w-4 h-4 rounded bg-gray-200 border border-gray-400 focus:ring-2 focus:ring-primary"
                    onChange={() => setDefesa('passiva')}
                  />
                  <span className="ml-2 text-sm">Passiva</span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="defesa"
                    checked={defesa === 'ativa'}
                    className="w-4 h-4 rounded bg-gray-200 border border-gray-400 focus:ring-2 focus:ring-primary"
                    onChange={() => setDefesa('ativa')}
                  />
                  <span className="ml-2 text-sm">Ativa</span>
                </label>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Energia</h2>
            <p className="text-gray-300">{energia}</p>
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Dinheiro e Bens</h2>
            <textarea
              rows={3}
              value={dinheiroEBens}
              onChange={(e) => setDinheiroEBens(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md resize-y"
            />
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Armas</h2>
            <div className="space-y-2">
              {armas.map((arma, indice) => (
                <div key={indice} className="border rounded p-2">
                  <div className="flex justify-between text-xs">
                    <span>Nome</span>
                    <span>Dano</span>
                  </div>
                  <input
                    value={arma.nome}
                    onChange={(e) => atualizarArma(indice, 'nome', e.target.value)}
                    className="w-full px-1 border-none focus:outline-none"
                  />
                  <input
                    value={arma.dano}
                    onChange={(e) => atualizarArma(indice, 'dano', e.target.value)}
                    className="w-full px-1 border-none focus:outline-none text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-2 bg-primary text-white font-medium rounded-md hover:bg-primary/90 transition-colors"
          >
            Salvar Ficha
          </button>
        </div>
      </form>
    </main>
  );
}