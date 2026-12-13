'use client';

import React, { useEffect, useRef, useState } from 'react';

type NivelHabilidade = 1 | 2 | 3;
type Defesa = 'passiva' | 'ativa' | '';

type LinhaHabilidade = {
  nome: string;
  nivel: NivelHabilidade | null;
};

type LinhaArma = {
  nome: string;
  dano: string;
};

export type DadosFichaBandeira = {
  nome: string;
  idade: number | null;
  caracteristicas: string[];
  historico: string;
  resistenciaMarcada: number;
  danoCriticoMarcado: number;
  defesa: Defesa;
  energia: string;
  pontosAGastar: string;
  habilidades: Array<{ nome: string; nivel: NivelHabilidade | null }>;
  dinheiroEBens: string;
  armas: LinhaArma[];
};

type FichaBandeiraVaziaProps = {
  initialData?: Partial<DadosFichaBandeira> | null;
  characterKey?: string;
  onSave?: (ficha: DadosFichaBandeira) => Promise<void> | void;
  onSkillClick?: (skillName: string, level: NivelHabilidade | null, bonus: number) => void;
  chronicleName?: string;
  titulo?: string;
  readOnly?: boolean;
  isSaving?: boolean;
  saveStatus?: 'idle' | 'saved' | 'error';
  saveError?: string | null;
};

const TOTAL_RESISTENCIA = 20;
const TOTAL_DANO_CRITICO = 6;
const TOTAL_HABILIDADES = 14;
const TOTAL_ARMAS = 3;

const criarLinhasHabilidade = (): LinhaHabilidade[] =>
  Array.from({ length: TOTAL_HABILIDADES }, () => ({ nome: '', nivel: null }));

const criarLinhasArma = (): LinhaArma[] =>
  Array.from({ length: TOTAL_ARMAS }, () => ({ nome: '', dano: '' }));

export default function FichaBandeiraVazia({
  initialData,
  characterKey,
  onSave,
  onSkillClick,
  chronicleName,
  titulo = 'Ficha de Personagem',
  readOnly = false,
  isSaving = false,
  saveStatus = 'idle',
  saveError = null,
}: FichaBandeiraVaziaProps) {
  const [nome, setNome] = useState(initialData?.nome ?? '');
  const [idade, setIdade] = useState(
    initialData?.idade !== null && initialData?.idade !== undefined ? String(initialData.idade) : ''
  );
  const [caracteristicas, setCaracteristicas] = useState(() => {
    const base = initialData?.caracteristicas ?? [];
    return [base[0] ?? '', base[1] ?? '', base[2] ?? ''];
  });
  const [historico, setHistorico] = useState(initialData?.historico ?? '');
  const [resistencia, setResistencia] = useState<boolean[]>(() => {
    const marcadas = initialData?.resistenciaMarcada ?? 0;
    return Array.from({ length: TOTAL_RESISTENCIA }, (_, i) => i < marcadas);
  });
  const [danoCritico, setDanoCritico] = useState<boolean[]>(() => {
    const marcadas = initialData?.danoCriticoMarcado ?? 0;
    return Array.from({ length: TOTAL_DANO_CRITICO }, (_, i) => i < marcadas);
  });
  const [defesa, setDefesa] = useState<Defesa>(initialData?.defesa ?? '');
  const [energia, setEnergia] = useState(initialData?.energia ?? '');
  const [pontosAGastar, setPontosAGastar] = useState(initialData?.pontosAGastar ?? '');
  const [habilidades, setHabilidades] = useState<LinhaHabilidade[]>(() => {
    const base = criarLinhasHabilidade();
    (initialData?.habilidades ?? []).forEach((h, i) => {
      if (i < base.length) base[i] = { nome: h.nome ?? '', nivel: h.nivel ?? null };
    });
    return base;
  });
  const [dinheiroEBens, setDinheiroEBens] = useState(initialData?.dinheiroEBens ?? '');
  const [armas, setArmas] = useState<LinhaArma[]>(() => {
    const base = criarLinhasArma();
    (initialData?.armas ?? []).forEach((a, i) => {
      if (i < base.length) base[i] = { nome: a.nome ?? '', dano: a.dano ?? '' };
    });
    return base;
  });

  const lastSyncedKeyRef = useRef<string | undefined>(characterKey);

  useEffect(() => {
    if (characterKey === undefined || characterKey === lastSyncedKeyRef.current) return;
    lastSyncedKeyRef.current = characterKey;

    setNome(initialData?.nome ?? '');
    setIdade(
      initialData?.idade !== null && initialData?.idade !== undefined ? String(initialData.idade) : ''
    );
    const baseCarac = initialData?.caracteristicas ?? [];
    setCaracteristicas([baseCarac[0] ?? '', baseCarac[1] ?? '', baseCarac[2] ?? '']);
    setHistorico(initialData?.historico ?? '');
    const resMarc = initialData?.resistenciaMarcada ?? 0;
    setResistencia(Array.from({ length: TOTAL_RESISTENCIA }, (_, i) => i < resMarc));
    const critMarc = initialData?.danoCriticoMarcado ?? 0;
    setDanoCritico(Array.from({ length: TOTAL_DANO_CRITICO }, (_, i) => i < critMarc));
    setDefesa(initialData?.defesa ?? '');
    setEnergia(initialData?.energia ?? '');
    setPontosAGastar(initialData?.pontosAGastar ?? '');
    const baseHab = criarLinhasHabilidade();
    (initialData?.habilidades ?? []).forEach((h, i) => {
      if (i < baseHab.length) baseHab[i] = { nome: h.nome ?? '', nivel: h.nivel ?? null };
    });
    setHabilidades(baseHab);
    setDinheiroEBens(initialData?.dinheiroEBens ?? '');
    const baseArmas = criarLinhasArma();
    (initialData?.armas ?? []).forEach((a, i) => {
      if (i < baseArmas.length) baseArmas[i] = { nome: a.nome ?? '', dano: a.dano ?? '' };
    });
    setArmas(baseArmas);
  }, [characterKey, initialData]);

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
    valor: string | NivelHabilidade | null
  ) => {
    setHabilidades((atuais) => atuais.map((linha, i) => {
      if (i !== indice) return linha;
      if (campo === 'nome') return { ...linha, nome: typeof valor === 'string' ? valor : '' };
      return { ...linha, nivel: valor === 1 || valor === 2 || valor === 3 ? valor : null };
    }));
  };

  const atualizarArma = (indice: number, campo: keyof LinhaArma, valor: string) => {
    setArmas((atuais) =>
      atuais.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha))
    );
  };

  const enviarFicha = (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    onSave?.({
      nome: nome.trim(),
      idade: idade ? Number(idade) : null,
      caracteristicas,
      historico: historico.trim(),
      resistenciaMarcada: resistencia.filter(Boolean).length,
      danoCriticoMarcado: danoCritico.filter(Boolean).length,
      defesa,
      energia,
      pontosAGastar,
      habilidades: habilidades.map((linha) => ({
        ...linha,
        nome: linha.nome.trim(),
      })),
      dinheiroEBens: dinheiroEBens.trim(),
      armas: armas
        .filter((linha) => linha.nome.trim() || linha.dano.trim())
        .map((linha) => ({ nome: linha.nome.trim(), dano: linha.dano.trim() })),
    });
  };

  return (
    <div className="ficha-page">
      <form className="ficha" onSubmit={enviarFicha}>
        <header className="cabecalho">
          <div className="titulo-bloco">
            <h1>{titulo}</h1>
            <p>Documento de personagem • {chronicleName || 'Crônica'}</p>
          </div>
          <div className="marca" aria-label={chronicleName || 'Crônica'}>
            <span className="marca-simbolo" aria-hidden="true">✦</span>
            <span>{chronicleName || 'Crônica'}</span>
            <small>Élan e Aura</small>
          </div>
        </header>

        <section className="identidade grade-identidade" aria-label="Identificação">
          <label className="campo nome-campo">
            <span>Nome</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} />
          </label>
          <label className="campo idade-campo">
            <span>Idade</span>
            <input
              type="number"
              min="0"
              value={idade}
              onChange={(e) => setIdade(e.target.value)}
            />
          </label>
          <fieldset className="painel caracteristicas">
            <legend>Características</legend>
            {caracteristicas.map((valor, indice) => (
              <input
                key={indice}
                aria-label={`Característica ${indice + 1}`}
                value={valor}
                onChange={(e) =>
                  setCaracteristicas((atuais) =>
                    atuais.map((item, i) => (i === indice ? e.target.value : item))
                  )
                }
              />
            ))}
          </fieldset>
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

            <label className="campo pontos-campo">
              <span>Pontos a gastar</span>
              <input
                type="number"
                min="0"
                value={pontosAGastar}
                onChange={(e) => setPontosAGastar(e.target.value)}
                aria-label="Pontos a gastar"
              />
            </label>

            <section className="painel habilidades-painel">
              <h2>Habilidades</h2>
              <div className="tabela-scroll">
                <table>
                  <thead>
                    <tr>
                      <th className="nome-habilidade">Habilidade</th>
                      <th>Nível 1<br /><small>Aprendiz · Bônus +3</small></th>
                      <th>Nível 2<br /><small>Praticante · Bônus +6</small></th>
                      <th>Nível 3<br /><small>Mestre · Bônus +9</small></th>
                    </tr>
                  </thead>
                  <tbody>
                    {habilidades.map((linha, indice) => (
                      <tr key={indice}>
                        <td>
                          <div className="habilidade-celula">
                            <input
                              value={linha.nome}
                              onChange={(e) => atualizarHabilidade(indice, 'nome', e.target.value)}
                              aria-label={`Nome da habilidade ${indice + 1}`}
                            />
                            {onSkillClick && linha.nome.trim() && (
                              <button
                                type="button"
                                className="btn-rolar-habilidade"
                                title={`Rolar 3d6 com ${linha.nome.trim()}`}
                                onClick={() => {
                                  const bonus =
                                    linha.nivel === 3 ? 9 : linha.nivel === 2 ? 6 : linha.nivel === 1 ? 3 : 0;
                                  onSkillClick(linha.nome.trim(), linha.nivel, bonus);
                                }}
                              >
                                3d6 {linha.nivel ? `+${linha.nivel === 3 ? 9 : linha.nivel === 2 ? 6 : 3}` : '+0'}
                              </button>
                            )}
                          </div>
                        </td>
                        {[1, 2, 3].map((nivel) => (
                          <td className="celula-nivel" key={nivel}>
                            <button
                              type="button"
                              className={`circulo ${linha.nivel === nivel ? 'marcado' : ''}`}
                              aria-label={`Nível ${nivel} da habilidade ${indice + 1}`}
                              aria-pressed={linha.nivel === nivel}
                              onClick={() =>
                                atualizarHabilidade(
                                  indice,
                                  'nivel',
                                  linha.nivel === nivel ? null : (nivel as NivelHabilidade)
                                )
                              }
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <aside className="coluna-lateral">
            <section className="painel">
              <h2>Condição física</h2>
              <div className="subtitulo">Resistência</div>
              <div className="trilha-marcadores" aria-label="Resistência">
                {resistencia.map((marcado, indice) => (
                  <button
                    type="button"
                    key={indice}
                    className={`circulo ${marcado ? 'marcado' : ''}`}
                    aria-label={`Resistência ${indice + 1}`}
                    aria-pressed={marcado}
                    onClick={() => alternarMarcador(resistencia, setResistencia, indice)}
                  />
                ))}
              </div>
              <div className="subtitulo espaco-topo">Dano crítico</div>
              <div className="trilha-marcadores curta" aria-label="Dano crítico">
                {danoCritico.map((marcado, indice) => (
                  <button
                    type="button"
                    key={indice}
                    className={`circulo ${marcado ? 'marcado' : ''}`}
                    aria-label={`Dano crítico ${indice + 1}`}
                    aria-pressed={marcado}
                    onClick={() => alternarMarcador(danoCritico, setDanoCritico, indice)}
                  />
                ))}
              </div>
            </section>

            <section className="painel grade-dupla">
              <fieldset className="defesa">
                <legend>Defesa</legend>
                <label>
                  <input
                    type="radio"
                    name="defesa"
                    checked={defesa === 'passiva'}
                    onChange={() => setDefesa('passiva')}
                  />
                  Passiva
                </label>
                <label>
                  <input
                    type="radio"
                    name="defesa"
                    checked={defesa === 'ativa'}
                    onChange={() => setDefesa('ativa')}
                  />
                  Ativa
                </label>
              </fieldset>
              <label className="campo energia">
                <span>Energia</span>
                <input value={energia} onChange={(e) => setEnergia(e.target.value)} />
              </label>
            </section>

            <section className="painel bens-painel">
              <h2>Dinheiro e bens</h2>
              <textarea
                rows={8}
                value={dinheiroEBens}
                onChange={(e) => setDinheiroEBens(e.target.value)}
                aria-label="Dinheiro e bens"
              />
            </section>

            <section className="painel armas-painel">
              <h2>Armas</h2>
              <div className="armas-cabecalho"><span>Nome</span><span>Dano</span></div>
              {armas.map((arma, indice) => (
                <div className="linha-arma" key={indice}>
                  <input
                    value={arma.nome}
                    onChange={(e) => atualizarArma(indice, 'nome', e.target.value)}
                    aria-label={`Arma ${indice + 1}`}
                  />
                  <input
                    value={arma.dano}
                    onChange={(e) => atualizarArma(indice, 'dano', e.target.value)}
                    aria-label={`Dano da arma ${indice + 1}`}
                  />
                </div>
              ))}
            </section>
          </aside>
        </div>

        <div className="regras-rapidas" aria-label="Referência rápida de regras">
          <span><strong>Habilidades:</strong> Nível 1 (Custo 1 / +3) · Nível 2 (Custo 3 / +6) · Nível 3 (Custo 7 / +9)</span>
          <span><strong>Energia diária:</strong> 5 / 10 / 20 (conforme nível de Fé, Fôlego ou Ifá)</span>
          <span><strong>Armas:</strong> Bônus/penalidade conforme porte e alcance</span>
          <span><strong>Façanhas:</strong> Fácil 12 · Intermediária 15 · Difícil 18 · Lendária 21</span>
          <span><strong>Poderes Sobrenaturais:</strong> Nível 1 = Fácil (1 Energia) · Nível 2 = Intermediário (2 Energia) · Nível 3 = Difícil (4 Energia)</span>
          <span><strong>Armaduras:</strong> Gibão/Peitoral/Couraça +1 Defesa Passiva (0 mãos) · Capacete +1 Defesa Passiva (0 mãos) · Escudo +1 Defesa Ativa (1 mão)</span>
          <span><strong>Descansos Longos:</strong> Fim do dia (recupera Energia/Resistência parcial) · 1 semana · 1 mês · Descanso ruim: penalidade de -1 acumulativo</span>
          <span><strong>Habilidades Curativas:</strong> Medicina de Campo, Medicina Acadêmica, Herbalismo, Musical/Artística, Comida Silvestre</span>
          <span><strong>Árvores (Níveis 1–3):</strong> Fé, Fôlego e Ifá exigem nível equivalente na habilidade-base para poderes de Nível 1, 2 ou 3</span>
        </div>

        <footer className="rodape">
          <span>
            {readOnly
              ? 'Modo visualização (somente leitura).'
              : saveStatus === 'saved'
                ? '✓ Ficha salva com sucesso.'
                : saveStatus === 'error'
                  ? `Erro ao salvar: ${saveError ?? 'tente novamente.'}`
                  : onSave
                    ? 'Alterações prontas para salvar na crônica.'
                    : 'Ficha em branco · salvamento não configurado nesta página.'}
          </span>
          {onSave && !readOnly && (
            <button type="submit" disabled={isSaving}>
              {isSaving ? 'Salvando...' : 'Salvar ficha'}
            </button>
          )}
        </footer>
      </form>

      <style jsx>{`
        .ficha, .ficha * { box-sizing: border-box; }
        .ficha-page { min-height: 100vh; padding: 24px 24px calc(96px + env(safe-area-inset-bottom, 0px)); overflow-x: hidden; background: #e7e1d4; color: #211d18; font-family: Georgia, 'Times New Roman', serif; }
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
        .idade-campo input { text-align: center; }
        .caracteristicas { grid-column: 1 / -1; display: grid; gap: 4px; padding: 7px; }
        .painel { min-width: 0; padding: 8px; border: 1.4px solid #211d18; }
        .painel h2, .painel legend { margin: 0 0 6px; padding: 0 3px; font-size: 13px; font-weight: 700; text-align: center; text-transform: uppercase; }
        .caracteristicas input, .historico-painel textarea, .bens-painel textarea { width: 100%; border: 0; border-bottom: 1px solid #777066; outline: 0; background: transparent; color: inherit; font: 14px Georgia, serif; resize: vertical; }
        .corpo-ficha { display: grid; grid-template-columns: minmax(0, 1fr) 285px; align-items: start; gap: 10px; margin-top: 10px; }
        .coluna-principal, .coluna-lateral { display: grid; gap: 10px; }
        .historico-painel textarea { min-height: 115px; border: 0; }
        .pontos-campo { max-width: 280px; justify-content: space-between; }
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
        .habilidade-celula { display: flex; align-items: center; gap: 4px; }
        .btn-rolar-habilidade { flex-shrink: 0; padding: 2px 6px; border: 1px solid #211d18; border-radius: 4px; background: #211d18; color: #f8f4e9; font: 700 10px Arial, sans-serif; cursor: pointer; }
        .btn-rolar-habilidade:hover { background: #42392e; }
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
        .regras-rapidas { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 10px; padding: 7px 10px; border: 1px dashed #777066; background: #efe9da; font: 11px Arial, sans-serif; line-height: 1.4; }
        .rodape { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 12px; font: 11px Arial, sans-serif; }
        .rodape button { padding: 8px 14px; border: 1px solid #211d18; background: #211d18; color: #f8f4e9; font: 700 12px Arial, sans-serif; cursor: pointer; }
        .rodape button:hover { background: #42392e; }
        @media (max-width: 720px) {
          .ficha-page { padding: 10px; }
          .ficha { padding: 12px; }
          .corpo-ficha { grid-template-columns: 1fr; }
          .coluna-lateral { grid-template-columns: 1fr 1fr; }
          .bens-painel, .armas-painel { grid-column: 1 / -1; }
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
    </div>
  );
}
