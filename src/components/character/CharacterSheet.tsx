'use client';

import React, { useState } from 'react';
import { Character } from '@/types/game';
import { IChronicleRepository } from '@/lib/repository';

interface CharacterSheetProps {
  character: Character | null;
  repo?: IChronicleRepository;
  titulo?: string;
}

export default function CharacterSheet({
  character,
  repo,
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
  const [senha, setSenha] = useState('');

  // Campos que realmente existem em Character
  const [historicoVisu, setHistoricoVisu] = useState(character.historicalConcept ?? '');
  const [habilidadesNome, setHabilidadeNome] = useState('');
  const [totalHabilidades, setTotalHabilidades] = useState(0);

  const salvarNoRepositorio = async (atualizacoes: Partial<Character>) => {
    if (!repo) return;
    try {
      // O repositório espera o objeto Character completo, então espalhamos o character existente
      // e mesclamos apenas as alterações que o usuário fez no formulário
      await repo.updateCharacter(character.id, {
        ...character,
        ...atualizacoes,
      } as Character);
    } catch (err) {
      console.error('Erro ao salvar ficha no repositório:', err);
    }
  };

  const enviarFicha = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const atualizacoes: Partial<Character> = {
      ...character,
      name: nome.trim(),
      historicalConcept: historico.trim(),
    };
    await salvarNoRepositorio(atualizacoes);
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

      <style jsx>{`
        :global(*) { box-sizing: border-box; }
        .ficha-page { min-height: 100vh; padding: 24px; background: #e7e1d4; color: #211d18; font-family: Georgia, 'Times New Roman', serif; }
        .ficha { width: min(100%, 980px); margin: 0 auto; padding: 22px; background: #f8f4e9; border: 2px solid #211d18; box-shadow: 0 12px 35px #382d1c22; }
        .cabecalho { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding-bottom: 12px; border-bottom: 2px solid #211d18; }
        .titulo-bloco h1 { margin: 0; text-transform: uppercase; font-size: clamp(22px, 4vw, 34px); letter-spacing: .035em; }
        .titulo-bloco p { margin: 4px 0 0; font: 11px Arial, sans-serif; letter-spacing: .12em; text-transform: uppercase; }
        .marca { display: grid; grid-template-columns: 36px auto; align-items: center; column-gap: 7px; font-weight: 700; font-size: 19px; }
        .marca small { grid-column: 2; margin-top: -3px; font-size: 10px; font-weight: 400; }
        .marca-simbolo { grid-row: span 2; display: grid; place-items: center; width: 36px; height: 36px; border: 1px solid #211d18; border-radius: 50%; font-size: 24px; }
        .identidade { margin-top: 12px; }
        .grade-identidade { display: grid; grid-template-columns: minmax(0, 1fr) 100px; gap: 8px; }
        .campo { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 4px 7px; border: 1px solid #211d18; font-size: 12px; font-weight: 700; }
        .campo input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: 16px Georgia, serif; }
        .painel { min-width: 0; padding: 8px; border: 1.4px solid #211d18; }
        .painel h2, .painel legend { margin: 0 0 6px; padding: 0 3px; font-size: 13px; font-weight: 700; text-align: center; text-transform: uppercase; }
        .caracteristicas input, .historico-painel textarea, .bens-painel textarea { width: 100%; border: 0; border-bottom: 1px solid #777066; outline: 0; background: transparent; color: inherit; font: 14px Georgia, serif; resize: vertical; }
        .corpo-ficha { display: grid; grid-template-columns: minmax(0, 1fr) 285px; align-items: start; gap: 10px; margin-top: 10px; }
        .coluna-principal, .coluna-lateral { display: grid; gap: 10px; }
        .historico-painel textarea { min-height: 115px; border: 0; }
        .habilidades-painel { padding: 0; overflow: hidden; }
        .habilidades-painel h2 { margin: 0; padding: 8px; border-bottom: 1px solid #211d18; }
        .tabela-scroll { overflow-x: auto; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { padding: 4px 3px; border-bottom: 1px solid #aaa397; border-right: 1px solid #c2baac; }
        th { font-size: 11px; line-height: 1.2; }
        th small { font-size: 9px; font-weight: 400; }
        th:first-child { width: 46%; text-align: left; }
        td { height: 27px; }
        td input { width: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: 12px Georgia, serif; }
        .celula-nivel { text-align: center; }
        .circulo { display: inline-block; width: 15px; height: 15px; padding: 0; border: 1.3px solid #211d18; border-radius: 50%; background: #f8f4e9; vertical-align: middle; cursor: pointer; }
        .circulo.marcado { background: #211d18; box-shadow: inset 0 0 0 3px #f8f4e9; }
        .subtitulo { margin: 2px 0 5px; font-size: 11px; font-weight: 700; }
        .trilha-marcadores { display: grid; grid-template-columns: repeat(10, 1fr); gap: 5px 3px; }
        .trilha-marcadores.curta { display: flex; flex-wrap: wrap; gap: 5px; }
        .trilha-marcadores .circulo { width: 14px; height: 14px; }
        .espaco-topo { margin-top: 10px; }
        .grade-dupla { display: grid; grid-template-columns: 1fr 82px; gap: 7px; align-items: stretch; }
        fieldset { min-width: 0; margin: 0; border: 1px solid #211d18; }
        .defesa { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px 9px; padding: 4px; }
        .defesa legend { margin: 0 auto; }
        .defesa label { display: inline-flex; align-items: center; gap: 3px; font: 10px Arial, sans-serif; }
        .defesa input { accent-color: #211d18; }
        .energia { flex-direction: column; justify-content: center; gap: 3px; text-align: center; }
        .energia input { text-align: center; }
        .bens-painel textarea { min-height: 155px; border: 0; background: repeating-linear-gradient(to bottom, transparent 0, transparent 21px, #b8b0a2 22px); }
        .armas-painel { padding-bottom: 4px; }
        .armas-cabecalho, .linha-arma { display: grid; grid-template-columns: 1fr 52px; gap: 8px; align-items: center; }
        .armas-cabecalho { margin-bottom: 2px; font-size: 10px; font-weight: 700; }
        .linha-arma { min-height: 28px; border-bottom: 1px solid #aaa397; }
        .linha-arma input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: 12px Georgia, serif; }
        .rodape { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 12px; font: 11px Arial, sans-serif; }
        .rodape button { padding: 8px 14px; border: 1px solid #211d18; background: #211d18; color: #f8f4e9; font: 700 12px Arial, sans-serif; cursor: pointer; }
        .rodape button:hover { background: #42392e; }
        @media (max-width: 720px) {
          .ficha-page { padding: 10px; }
          .ficha { padding: 12px; }
          .corpo-ficha { grid-template-columns: 1fr; }
          .coluna-lateral { grid-template-columns: 1fr 1fr; }
          .bens-painel, .armas-painel { grid-column: 1 / -1; }
          .rodape { align-items: flex-start; flex-direction: column; }
        }
        @media (max-width: 440px) {
          .cabecalho { align-items: flex-start; }
          .marca { grid-template-columns: 28px auto; font-size: 15px; }
          .marca-simbolo { width: 28px; height: 28px; font-size: 19px; }
          .coluna-lateral { grid-template-columns: 1fr; }
          .bens-painel, .armas-painel { grid-column: auto; }
          .rodape { align-items: flex-start; flex-direction: column; }
        }
        @media print {
          .ficha-page { min-height: 0; padding: 0; background: white; }
          .ficha { width: 100%; padding: 8mm; border: 1px solid #211d18; box-shadow: none; }
          .rodape button { display: none; }
        }
      `}</style>
    </main>
  );
}