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
    return (
      <main className="ficha-page">
        <p>Carregando ficha...</p>
      </main>
    );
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
    <main className="ficha-page">
      <form className="ficha" onSubmit={enviarFicha}>
        <header className="cabecalho">
          <div className="titulo-bloco">
            <h1>{titulo}</h1>
            <p>Documento de personagem • ANANSI</p>
          </div>
          <div className="marca" aria-label="ANANSI">
            <span className="marca-simbolo" aria-hidden="true">✦</span>
            <span>ANANSI</span>
            <small>Teia de Crônicas</small>
          </div>
        </header>

        <section className="identidade grade-identidade">
          <label className="campo nome-campo">
            <span>Nome</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} />
          </label>
          <label className="campo idade-campo">
            <span>Histórico</span>
            <input
              value={historico}
              onChange={(e) => setHistorico(e.target.value)}
            />
          </label>
        </section>

        <div className="corpo-ficha">
          <div className="coluna-principal">
            <section className="painel historico-painel">
              <h2>Histórico</h2>
              <textarea
                rows={5}
                value={historico}
                onChange={(e) => setHistorico(e.target.value)}
                aria-label="Histórico do personagem"
              />
            </section>
          </div>

          <aside className="coluna-lateral">
            <section className="painel">
              <h2>Informações</h2>
              <p>Personagem: {nome}</p>
              <p>Conceito: {historico || 'Não informado'}</p>
            </section>

            <section className="painel bens-painel">
              <h2>Informações Adicionais</h2>
              <p>Salvo no histórico acima.</p>
            </section>

            <section className="painel armas-painel">
              <h2>Armas</h2>
              <p>Consulte o personagem completo.</p>
            </section>
          </aside>
        </div>

        <footer className="rodape">
          <span>Ficha de personagem ANANSI.</span>
          <button type="submit">Salvar</button>
        </footer>
      </form>
    </main>
  );
}