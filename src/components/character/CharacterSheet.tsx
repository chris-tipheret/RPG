import React, { useState } from 'react';
import { Character } from '@/types/game';
import { SupabaseRepository } from '@/lib/repository';

interface CharacterSheetProps {
  character: Character | null;
  repo?: SupabaseRepository;
  onSave?: (character: Character) => void;
  titulo?: string;
}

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
  const [idade, setIdade] = useState(character.age ?? '');
  const [historico, setHistorico] = useState(character.historicalConcept ?? '');
  const [resistenciaValores, setResistenciaValores] = useState<number[]>(Array(20).fill(0));
  const [danoCriticoValores, setDanoCriticoValores] = useState<number[]>(Array(5).fill(0));
  const [defesaPassiva, setDefesaPassiva] = useState<number>(0);
  const [defesaAtiva, setDefesaAtiva] = useState<number>(0);
  const [energia, setEnergia] = useState(character.voiceProfile ? 'Com voz' : '');
  const [dinheiroEBens, setDinheiroEBens] = useState(character.dinheiroEBens ?? '');
  const [habilidades, setHabilidades] = useState<Array<{ nome: string; nivel: '1' | '2' | '3' | null }>>(
    Array(5).fill({ nome: '', nivel: null })
  );
  const [armas, setArmas] = useState<Array<{ nome: string; dano: string }>>(
    Array(3).fill({ nome: '', dano: '' })
  );

  const alternarMarcador = (
    valores: number[],
    setValores: React.Dispatch<React.SetStateAction<number[]>>,
    indice: number,
    max: number
  ) => {
    setValores((atuais) =>
      atuais.map((v, i) => (i === indice ? Math.max(0, Math.min(max, v + 1)) : v))
    );
  };

  const decrementarMarcador = (
    valores: number[],
    setValores: React.Dispatch<React.SetStateAction<number[]>>,
    indice: number,
    max: number
  ) => {
    setValores((atuais) =>
      atuais.map((v, i) => (i === indice ? Math.max(0, v - 1) : v))
    );
  };

  const atualizarHabilidade = (
    indice: number,
    campo: 'nome' | 'nivel',
    valor: string | '1' | '2' | '3' | null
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
      age: idade ? Number(idade) : null,
      historicalConcept: historico.trim(),
      resistenciaMarcada: resistenciaValores.reduce((a, b) => a + b, 0),
      danoCriticoMarcado: danoCriticoValores.reduce((a, b) => a + b, 0),
      defesa: defesaPassiva + defesaAtiva,
      energia,
      // Mapear habilidades para o formato do Character
      habilidades: habilidades
        .filter((linha) => linha.nome.trim())
        .map((linha) => ({ ...linha, nome: linha.nome.trim() })),
      dinheiroEBens: dinheiroEBens.trim(),
      armas: armas
        .filter((arma) =>arma.nome.trim() ||arma.dano.trim())
        .map((arma) => ({ nome:arma.nome.trim(), dano:arma.dano.trim() })),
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
          age: idade ? Number(idade) : null,
          historicalConcept: historico.trim(),
        } as Character);
      }
    } else if (onSave) {
      onSave({
        ...character,
        name: nome.trim(),
        age: idade ? Number(idade) : null,
        historicalConcept: historico.trim(),
      } as Character);
    }
  };

  return (
    <main className="min-h-screen bg-gray-900 text-gray-100">
      <form className="max-w-2xl mx-auto p-6 space-y-6" onSubmit={enviarFicha}>
        <div className="bg-gray-200 text-gray-900 p-6 rounded-xl shadow-xl">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold uppercase tracking-wider">{titulo}</h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-gray-300 text-gray-600 text-xs font-bold">A</span>
              <span className="text-gray-400 text-xs">a Bandeira</span>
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
                Idade
              </label>
              <input
                value={idade}
                onChange={(e) => setIdade(e.target.value)}
                type="number"
                min="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-500 mb-2">
              Histórico
            </label>
            <textarea
              rows={4}
              value={historico}
              onChange={(e) => setHistorico(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md resize-y"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                Características
              </h2>
              <div className="grid grid-cols-3 gap-1">
                {[1, 2, 3].map(num => (
                  <div key={num} className="border rounded p-1 text-sm">
                    <label className="block text-xs font-medium text-gray-400 mb-1">
                      Característica {num}
                    </label>
                    <input
                      value={caracteristicas[num - 1]}
                      onChange={(e) =>
                        setCaracteristicas((atuais) =>
                          [...atuais.map((x, i) => i === num - 1 ? e.target.value : x)])
                      }
                      className="w-full px-1 border-none focus:outline-none text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                Defesa Passiva
              </h2>
              <input
                type="number"
                value={defesaPassiva}
                onChange={(e) => setDefesaPassiva(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                min="0"
                max="5"
                placeholder="0-5"
              />
            </div>
            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                Defesa Ativa
              </h2>
              <input
                value={defesaAtiva}
                onChange={(e) => setDefesaAtiva(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                min="0"
                max="5"
                placeholder="0-5"
              />
            </div>
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              Energia
            </h2>
            <p className="text-gray-300">{energia}</p>
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              Dinheiro e Bens
            </h2>
            <textarea
              rows={3}
              value={dinheiroEBens}
              onChange={(e) => setDinheiroEBens(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md resize-y"
              placeholder="Itens, moedas (réis), roupas..."
            />
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              Resistência
            </div>
            <div className="grid grid-cols-20 gap-1">
              {resistenciaValores.map((valor, indice) => (
                <button
                  key={indice}
                  className="w-1 h-1 rounded-full bg-gray-200 border border-gray-400 hover:bg-gray-300 transition-colors"
                  onClick={() => alternarMarcador(resistenciaValores, setResistenciaValores, indice, 20)}
                />
              )}
            </div>

            <div>
              <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                Dano Crítico
              </div>
              <div className="grid grid-cols-5 gap-1">
                {danoCriticoValores.map((valor, indice) => (
                  <button
                    key={indice}
                    className="w-1 h-1 rounded-full bg-gray-200 border border-gray-400 hover:bg-gray-300 transition-colors"
                    onClick={() => alternarMarcador(danoCriticoValores, setDanoCriticoValores, indice, 5)}
                    aria-label={`Dano crítico ${indice + 1}`}
                  >
                    <span className="text-xs">{indice + 1}</span>
                  </button>
                })
              </div>
              <textarea
                rows={1}
                value={anotacoes}
                onChange={(e) => setAnotacoes(e.target.value)}
                className="w-full mt-1 px-2 py-1 border border-gray-300 rounded-md resize-y text-xs text-gray-300"
                placeholder="Anotações..."
              /></textarea>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              Armas
            </div>
            <div className="grid grid-cols-2 gap-2">
              {armas.map((arma, indice) => (
                <div key={indice} className="border rounded p-2 text-xs">
                  <div className="flex justify-between mb-1">
                    <span>Nome</span>
                    <span>Dano</span>
                  </div>
                  <input
                    value={arma.nome}
                    onChange={(e) => atualizarArma(indice, 'nome', e.target.value)}
                    className="w-full px-1 border-none focus:outline-none text-sm"
                  />
                  <input
                    value={arma.dano}
                    onChange={(e) => atualizarArma(indice, 'dano', e.target.value)}
                    className="w-full px-1 border-none focus:outline-none text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              Habilidades
            </div>
            <div className="grid grid-cols-3 gap-1">
              <div>
                <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                  Pontos a gastar
                </label>
                <p className="text-xl font-bold" style={{ color: '#10b981' }}>
                  {resistenciaValores.reduce((a, b) => a + b, 0)}/15
                </p>
              </div>
              {habilidades.map((habilidade, indice) => (
                <div key={indice} className="border rounded p-1 text-center">
                  <div className="text-xs font-medium">{habilidade.nome || 'Habilidade'}</div>
                  <div className="text-sm font-bold" style={{ color: '#10b981' }}>
                    N{habilidade.nivel}
                  </div>
                  <button
                    className="w-3 h-1 bg-green-500 text-white text-xs rounded mt-1"
                    onClick={() => atualizarHabilidade(indice, 'nivel', '1')}
                    title="Nível 1 (Aprendiz, custo 1, +3)"
                  >
                    1
                  </button>
                  <button
                    className="w-3 h-1 bg-yellow-500 text-black text-xs rounded mt-1"
                    onClick={() => atualizarHabilidade(indice, 'nivel', '2')}
                    title="Nível 2 (Praticante, custo 3, +6)"
                  >
                    2
                  </button>
                  <button
                    className="w-3 h-1 bg-red-500 text-white text-xs rounded mt-1"
                    onClick={() => atualizarHabilidade(indice, 'nivel', '3')}
                    title="Nível 3 (Mestre, custo 7, +9)"
                  >
                    3
                  </button>
                </div>
              ))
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
        </div>
      </form>
    </main>
  </>