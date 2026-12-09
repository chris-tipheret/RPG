'use client';

import React, { useState } from 'react';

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
  habilidades: Array<{ nome: string; nivel: NivelHabilidade | null }>;
  dinheiroEBens: string;
  armas: LinhaArma[];
};

type PersonagemTemplate = {
  nome: string;
  idade: number | null;
  caracteristicas: string[];
  historico: string;
  resistenciaMarcada: number;
  danoCriticoMarcado: number;
  defesa: Defesa;
  energia: string;
  habilidades: Array<{ nome: string; nivel: NivelHabilidade | null }>;
  dinheiroEBens: string;
  armas: LinhaArma[];
};

const TOTAL_RESISTENCIA = 20;
const TOTAL_DANO_CRITICO = 6;
const TOTAL_HABILIDADES = 14;
const TOTAL_ARMAS = 3;

const criarLinhasHabilidade = (): LinhaHabilidade[] =>
  Array.from({ length: TOTAL_HABILIDADES }, () => ({ nome: '', nivel: null }));

const criarLinhasArma = (): LinhaArma[] =>
  Array.from({ length: TOTAL_ARMAS }, () => ({ nome: '', dado: '' }));

const niveis = [
  { nome: 'NÃ­vel 1 / Aprendiz', custo: 1, bonus: +3 },
  { nome: 'NÃ­vel 2 / Praticante', custo: 3, bonus: +6 },
  { nome: 'NÃ­vel 3 / Mestre', custo: 7, bonus: +9 },
];

const personagensTemplate: PersonagemTemplate[] = [
  {
    nome: 'Caramuru',
    idade: 18,
    caracteristicas: ['Audaz', '', ''],
    historico: 'CampeÃ£o da aldeia goytacÃ¡, orgulhoso de suas tradiÃ§Ãµes, que acredita que por meio da uniÃ£o dos povos e da harmonia entre as culturas que Ã© possÃ­vel sobreviver e prosperar.',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: 'passiva',
    energia: '',
    habilidades: [
      { nome: 'ForÃ§a fÃ­sica', nivel: 3 },
      { nome: 'Rastrear', nivel: 2 },
      { nome: 'Armas de golpe', nivel: 2 },
      { nome: 'Folclore', nivel: 1 },
      { nome: 'Fauna silvestre', nivel: 1 },
      { nome: 'Cavalgar', nivel: 1 },
      { nome: 'NataÃ§Ã£o', nivel: 1 },
      { nome: 'LÃ­ngua portuguesa', nivel: 1 },
      { nome: 'LÃ­ngua goytacÃ¡', nivel: 1 },
      { nome: 'Herbalismo', nivel: 1 },
    ],
    dinheiroEBens: 'Machados de guerra / Cavalo 1 / Traje simples / Rede / Arco e 100 flechas / 200 moedas',
    armas: [
      { nome: 'Machado de guerra', dano: '3' },
      { nome: 'Arco e flechas', dano: '1' },
    ],
  },
  {
    nome: 'Malungo d\'Angola',
    idade: 22,
    caracteristicas: ['', '', ''],
    historico: 'Escravo liberto, pai de santo e organizador da resistÃªncia Ã  escravidÃ£o.',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: 'ativa',
    energia: '20',
    habilidades: [
      { nome: 'IfÃ¡', nivel: 3 },
      { nome: 'Energia negativa', nivel: 2 },
      { nome: 'Manuseio espiritual', nivel: 2 },
      { nome: 'SaÃºde', nivel: 1 },
      { nome: 'ProteÃ§Ã£o', nivel: 1 },
      { nome: 'LÃ­ngua iorubÃ¡', nivel: 1 },
      { nome: 'LÃ­ngua portuguesa', nivel: 1 },
      { nome: 'Furtividade', nivel: 1 },
      { nome: 'Herbalismo', nivel: 1 },
      { nome: 'InfluÃªncia', nivel: 1 },
    ],
    dinheiroEBens: '750 / adaga / roupa simples / uma rede / mochila / okink (16 nozes) / bastÃ£o iroke ifÃ¡',
    armas: [
      { nome: 'Adaga (de ritual) (energia negativa)', dano: '+2' },
    ],
  },
  {
    nome: 'BretÃ£s',
    idade: 20,
    caracteristicas: ['', 'Amante da natureza â€” se sente muito bem na natureza e Ã© contra qualquer destruiÃ§Ã£o', 'Leal â€” nunca abandona um amigo'],
    historico: 'Detectar (Boto)\nNÃ­vel 1 â€” Funciona como o sonar dos golfinhos, embaixo d\'Ã¡gua eu percebo os animais marinhos, embarcaÃ§Ãµes, elevaÃ§Ãµes de terreno, distÃ¢ncia entre eu e um ponto sÃ³lido.\nNÃ­vel 2 â€” Detectar Magia (como poder nÃ­vel 2 normal)',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: '',
    energia: '20',
    habilidades: [
      { nome: 'IfÃ¡', nivel: 3 },
      { nome: 'Encantar', nivel: 2 },
      { nome: 'Esgrima', nivel: 2 },
      { nome: 'Detectar', nivel: 1 },
      { nome: 'Arma de Fogo', nivel: 1 },
      { nome: 'NÃ¡utica', nivel: 1 },
      { nome: 'TransformaÃ§Ã£o (Homem-Boto)', nivel: 1 },
      { nome: 'Carpintaria', nivel: 1 },
      { nome: 'Acrobacia', nivel: 1 },
      { nome: 'PortuguÃªs', nivel: 1 },
      { nome: 'GoytacÃ¡', nivel: 0 },
      { nome: 'NataÃ§Ã£o', nivel: 1 },
    ],
    dinheiroEBens: '',
    armas: [
      { nome: 'Rapieira', dano: '' },
      { nome: 'Pistola', dano: '2' },
    ],
  },
  {
    nome: 'Teodoro',
    idade: 18,
    caracteristicas: ['Determinado', 'Leal', ''],
    historico: 'Filho do BarÃ£o Vianna LeÃ£o, famÃ­lia rica, nÃ£o concorda com a escravidÃ£o apÃ³s seu amigo escravo, que lhe ensinou a lÃ­ngua e seus costumes, ter sido castigado atÃ© a morte pelo seu pai. Fugiu de casa e se aliou aos abolicionistas.',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: 'passiva',
    energia: '',
    habilidades: [
      { nome: 'Arma de fogo', nivel: 3 },
      { nome: 'Capoeira', nivel: 2 },
      { nome: 'Furtividade', nivel: 2 },
      { nome: 'Rastreamento', nivel: 1 },
      { nome: 'Comida Silvestre', nivel: 1 },
      { nome: 'NavegaÃ§Ã£o Terrestre', nivel: 1 },
      { nome: 'PortuguÃªs', nivel: 1 },
      { nome: 'IorubÃ¡', nivel: 1 },
      { nome: 'Militar', nivel: 1 },
      { nome: 'ForÃ§a FÃ­sica', nivel: 1 },
    ],
    dinheiroEBens: 'Conjunto de roupas / Mochila / Rede de Dormir / Arcabuz / Pistola / AcessÃ³rios para arma de fogo / 198 rÃ©is / pilÃ£o / pele de onÃ§a / 10 cartazes de procurado',
    armas: [
      { nome: 'Pistola', dano: '2' },
      { nome: 'Arcabuz', dano: '3' },
    ],
  },
];

export default function FichaBandeiraVazia({
  onSave,
  titulo = 'Ficha de Personagem',
}: FichaBandeiraVaziaProps) {
  const [nome, setNome] = useState('');
  const [idade, setIdade] = useState('');
  const [caracteristicas, setCaracteristicas] = useState(['', '', '']);
  const [historico, setHistorico] = useState('');
  const [resistencia, setResistencia] = useState<boolean[]>(
    Array(TOTAL_RESISTENCIA).fill(false)
  );
  const [danoCritico, setDanoCritico] = useState<boolean[]>(
    Array(TOTAL_DANO_CRITICO).fill(false)
  );
  const [defesa, setDefesa] = useState<Defesa>('');
  const [energia, setEnergia] = useState('');
  const [habilidades, setHabilidades] = useState<LinhaHabilidade[]>(
    criarLinhasHabilidade
  );
  const [dinheiroEBens, setDinheiroEBens] = useState('');
  const [armas, setArmas] = useState<LinhaArma[]>(criarLinhasArma);
  const [personagemSelecionado, setPersonagemSelecionado] = useState<number | null>(
    null
  );

  const alternarMarcador = (
    valores: boolean[],
    setValores: React.Dispatch<React.SetStateAction<boolean[]>>,
    indice: number
  ) => {
    setValores((atuais) => atuais.map((valor, i) => (i === indice ? !valor : valor)));
  };

  const atualizarHabilidade = (
    indice: number,
    campo: keyof LinhaHabilidade,
    valor: string | NivelHabilidade | null
  ) => {
    setHabilidades((atuais) =>
      atuais.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha))
    );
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
      habilidades: habilidades
        .filter((linha) => linha.nome.trim())
        .map((linha) => ({ ...linha, nome: linha.nome.trim() })),
      dinheiroEBens: dinheiroEBens.trim(),
      armas: armas
        .filter((linha) => linha.nome.trim() || linha.dano.trim())
        .map((linha) => ({ nome: linha.nome.trim(), dano: linha.dano.trim() })),
    });
  };

  const selecionarPersonagem = (indice: number) => {
    const template = personagensTemplate[indice];
    if (!template) return;

    setPersonagemSelecionado(indice);
    setNome(template.nome);
    setIdade(template.idade ?? '');
    setCaracteristicas(template.caracteristicas);
    setHistorico(template.historico);
    setResistencia(
      Array(TOTAL_RESISTENCIA).fill(
        template.resistenciaMarcada > 0 ? template.resistenciaMarcada >= TOTAL_RESISTENCIA ? true : template.resistenciaMarcada < TOTAL_RESISTENCIA ? false : resistencia : false
      )
    );
    // Simplified resistance filling - mark first N circles
    const newResistencia = Array(TOTAL_RESISTENCIA).fill(false);
    const qtd = template.resistenciaMarcada;
    for (let i = 0; i < qtd && i < TOTAL_RESISTENCIA; i++) {
      newResistencia[i] = true;
    }
    setResistencia(newResistencia);

    setDanoCritico(
      Array(TOTAL_DANO_CRITICO).fill(false)
    );
    const dcQtd = template.danoCriticoMarcado;
    for (let i = 0; i < dcQtd && i < TOTAL_DANO_CRITICO; i++) {
      setDanoCritico((prev) => [...prev, true]);
    }

    setDefesa(template.defesa);
    setEnergia(template.energia ?? '');
    setHabilidades(
      template.habilidades.map((h) => ({
        nome: h.nome,
        nivel: h.nivel,
      }))
    );
    setDinheiroEBens(template.dinheiroEBens);
    setArmas(
      template.armas.map((a) => ({
        nome: a.nome,
        dano: a.dano,
      }))
    );
  };

  return (
    <main className="ficha-page">
      <form className="ficha" onSubmit={enviarFicha}>
        <header className="cabecalho">
          <div className="titulo-bloco">
            <h1>{titulo}</h1>
            <svg className="seta-direita" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </div>
          <div className="logo-direita" aria-label="a Bandeira do Elefante e da Arara">
            <svg viewBox="0 0 100 100" fill="currentColor">
              <path d="M10 40 T 20,80 T 40,40 T 60,80 T 80,40"/>
            </svg>
          </div>
        </header>

        <section className="identidade" aria-label="IdentificaÃ§Ã£o">
          <div className="linha-campo">
            <div className="caixa-escura">
              <span>Nome</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="caixa-escura">
              <span>Idade</span>
              <input
                type="number"
                min="0"
                max="100"
                value={idade}
                onChange={(e) => setIdade(e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Seletor de personagem */}
        <section className="identidade" style={{ marginBottom: '16px' }}>
          <h3 style={{ margin: '0 0 8px', textTransform: 'uppercase', fontSize: '10px', letterSpacing: '.1em', color: '#5a5a5a' }}>Personagens prÃ©-definidos</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill', gap: '8px' }}>
            {personagensTemplate.map((p, i) => (
              <button
                key={p.nome}
                style={{
                  padding: '6px 10px',
                  border: '1px solid #3a3a3a',
                  background: personagemSelecionado === i ? '#1a1a1a' : '#fff',
                  color: '#1a1a1a',
                  fontSize: '10px',
                  textTransform: 'uppercase',
                  letterSpacing: '.1em',
                  cursor: 'pointer',
                  '&:hover': { background: '#e0d8d0' },
                }}
                onClick={() => selecionarPersonagem(i)}
              >
                {p.nome}
              </button>
            ))}
          </div>
        </section>

        <div className="corpo-ficha">
          <div className="coluna-esquerda">
            <section className="painel-caracteristicas">
              <h2>CaracterÃ­sticas</h2>
              {['1', '2', '3'].map((num) => (
                <div key={num} className="linha-caracteristica">
                  <span>TraÃ§o {num}</span>
                  <input
                    value={caracteristicas[num - 1]}
                    onChange={(e) =>
                      setCaracteristicas((atuais) =>
                        atuais.map((item, i) => (i === num - 1 ? e.target.value : item))
                      )
                    }
                  />
                </div>
              ))}
            </section>

            <section className="painel-historico">
              <h2>HistÃ³rico</h2>
              <textarea
                rows={6}
                value={historico}
                onChange={(e) => setHistorico(e.target.value)}
                aria-label="HistÃ³rico do personagem"
              />
            </section>

            <section className="painel-habilidades">
              <h2>Habilidades</h2>
              <div className="pontos-gastar">Pontos a gastar: {habilidades.length}</div>
              <div className="tabela-habilidades">
                <table>
                  <thead>
                    <tr>
                      <th>Habilidade</th>
                      {niveis.map((nivel) => (
                        <th className="cabecalho-nivel">
                          {nivel.nome.split(' / ')[0]}<br/>
                          <small>{nivel.custo} / BÃ´nus {nivel.bonus}</small>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {habilidades.map((linha, indice) => (
                      <tr key={indice}>
                        <td>
                          <input
                            value={linha.nome}
                            onChange={(e) => atualizarHabilidade(indice, 'nome', e.target.value)}
                          />
                        </td>
                        {niveis.map((nivel, nIndice) => (
                          <td className="celula-nivel" key={nIndice}>
                            <button
                              type="button"
                              className={`circulo ${linha.nivel === nivel.nivel ? 'marcado' : ''}`}
                              aria-label={`NÃ­vel ${nivel.nivel} da habilidade ${indice + 1}`}
                              aria-pressed={linha.nivel === nivel.nivel}
                              onClick={() =>
                                atualizarHabilidade(
                                  indice,
                                  'nivel',
                                  linha.nivel === nivel.nivel ? null : nivel.nivel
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

          <div className="coluna-direita">
            <section className="painel-condicao">
              <h2>CondiÃ§Ã£o fÃ­sica</h2>
              <div className="subtitulo">ResistÃªncia</div>
              <div className="trilha-marcadores" aria-label="ResistÃªncia">
                {resistencia.map((marcado, indice) => (
                  <button
                    type="button"
                    key={indice}
                    className={`circulo ${marcado ? 'marcado' : ''}`}
                    aria-label={`ResistÃªncia ${indice + 1}`}
                    aria-pressed={marcado}
                    onClick={() => alternarMarcador(resistencia, setResistencia, indice)}
                  />
                ))}
              </div>
              <div className="subtitulo espaco-topo">Dano crÃ­tico</div>
              <div className="trilha-marcadores curta" aria-label="Dano crÃ­tico">
                {danoCritico.map((marcado, indice) => (
                  <button
                    type="button"
                    key={indice}
                    className={`circulo ${marcado ? 'marcado' : ''}`}
                    aria-label={`Dano crÃ­tico ${indice + 1}`}
                    aria-pressed={marcado}
                    onClick={() => alternarMarcador(danoCritico, setDanoCritico, indice)}
                  />
                ))}
              </div>
              <label className="campo anotacoes">
                <span>AnotaÃ§Ãµes:</span>
                <textarea
                  rows={3}
                  value={historico}
                  onChange={(e) => setHistorico(e.target.value)}
                  aria-label="AnotaÃ§Ãµes do personagem"
                />
              </label>
            </section>

            <section className="painel-grau-duplo">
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
                  <span className="valor-defesa">0</span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="defesa"
                    checked={defesa === 'ativa'}
                    onChange={() => setDefesa('ativa')}
                  />
                  Ativa
                  <span className="valor-defesa">0</span>
                </label>
              </fieldset>
              <label className="campo energia">
                <span>Energia</span>
                <input
                  value={energia}
                  onChange={(e) => setEnergia(e.target.value)}
                  aria-label="Energia do personagem"
                />
              </label>
            </section>

            <section className="painel-dinheiro">
              <h2>Dinheiro e bens</h2>
              <div className="lista-pautada">
                <span>Moedas:</span>
                <input type="text" placeholder="ouro" />
                <span>prata</span>
                <input type="text" placeholder="silver" />
                <span>cobre</span>
                <input type="text" placeholder="copper" />
                <span>Equipamentos:</span>
                <input type="text" placeholder="arma" />
                <span>Roupas:</span>
                <input type="text" placeholder="traje" />
                <span>Itens:</span>
                <input type="text" placeholder="poÃ§Ã£o" />
              </div>
            </section>

            <section className="painel-armas">
              <h2>Armas</h2>
              <div className="linhas-armas">
                {armas.map((arma, indice) => (
                  <div key={indice} className="linha-arma">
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
              </div>
            </section>
          </div>
        </div>

        <footer className="rodape">
          <span>Preencha os campos conforme a personagem.</span>
          <button type="submit">Salvar ficha</button>
        </footer>
      </form>

      <style jsx>{`
        :global(*) { box-sizing: border-box; }
        .ficha-page { min-height: 100vh; padding: 20px; background: #f5f0e8; color: #1a1a1a; font-family: 'Adobe Garamond', Georgia, serif; }
        .ficha { width: min(100%, 1000px); margin: 0 auto; padding: 24px; border: 2px solid #1a1a1a; background: #ffffff; box-shadow: 0 0 0 1px #e0d8d0 inset; }
        .cabecalho { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding-bottom: 18px; border-bottom: 2px solid #1a1a1a; margin-bottom: 20px; }
        .titulo-bloco { display: flex; flex-direction: column; gap: 6px; }
        .titulo-bloco h1 { margin: 0; text-transform: uppercase; font-size: clamp(24px, 5vw, 36px); letter-spacing: .04em; font-weight: normal; }
        .seta-direita { width: 24px; height: 24px; }
        .logo-direita { display: flex; align-items: center; gap: 8px; }
        .logo-direita svg { width: 32px; height: 32px; }
        .identidade { width: 100%; }
        .linha-campo { display: grid; grid-template-columns: 1fr 100px; gap: 12px; margin-bottom: 16px; }
        .caixa-escura { background: #2a2a2a; color: #f0e6d2; padding: 8px 12px; border-radius: 4px; min-height: 36px; display: flex; align-items: center; }
        .caixa-escura span { margin-right: 8px; font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: .1em; }
        .caixa-escura input { width: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: 16px 'Adobe Garamond', serif; }
        .idade-campo input { text-align: center; min-width: 40px; }
        .corpo-ficha { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
        .coluna-esquerda, .coluna-direita { width: 100%; }
        .painel-caracteristicas, .painel-historico, .painel-habilidades, .painel-condicao, .painel-grau-duplo, .painel-dinheiro, .painel-armas { padding: 10px; border: 1px solid #3a3a3a; margin-bottom: 16px; }
        .painel-habilidades .pontos-gastar { margin-bottom: 12px; font: 10px Arial, sans-serif; text-transform: uppercase; letter-spacing: .15em; color: #5a5a5a; }
        .tabela-habilidades { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 8px; }
        .cabecalho-nivel { font: 10px Arial, sans-serif; text-transform: uppercase; letter-spacing: .1em; color: #5a5a5a; padding: 4px 0; border-bottom: 1px solid #5a5a5a; }
        .tabela-habilidades th, .tabela-habilidades td { padding: 4px 3px; border-bottom: 1px solid #7a7a7a; }
        .tabela-habilidades th:first-child { width: 40%; text-align: left; font-weight: 700; }
        .painel-historico textarea { width: 100%; border: 0; border-bottom: 1px solid #5a5a5a; outline: 0; background: transparent; color: inherit; font: 14px 'Adobe Garamond', serif; resize: vertical; min-height: 120px; }
        .subtitulo { margin: 4px 0 8px; font: 11px Arial, sans-serif; text-transform: uppercase; letter-spacing: .1em; color: #5a5a5a; }
        .trilha-marcadores { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px 2px; }
        .trilha-marcadores.curta { display: flex; gap: 3px; }
        .trilha-marcadores .circulo { width: 12px; height: 12px; }
        .circulo { display: inline-block; width: 12px; height: 12px; border: 1.3px solid #1a1a1a; border-radius: 50%; background: #fff; vertical-align: middle; cursor: pointer; }
        .circulo.marcado { background: #1a1a1a; }
        .espaco-topo { margin-top: 12px; }
        .painel-grau-duplo { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
        .defesa { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 8px; padding: 6px; }
        .defesa legend { margin: 0 auto; font: 10px Arial, sans-serif; text-transform: uppercase; letter-spacing: .1em; }
        .defesa label { display: inline-flex; align-items: center; gap: 2px; font: 9px Arial, sans-serif; }
        .defesa input { accent-color: #1a1a1a; }
        .defesa .valor-defesa { margin-left: 4px; font: 12px 'Adobe Garamond', serif; }
        .campo.energia { display: flex; flex-direction: column; gap: 4px; }
        .campo.energia input { text-align: center; min-width: 40px; }
        .painel-dinheiro .lista-pautada { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; font: 12px Arial, sans-serif; }
        .painel-dinheiro span { margin-right: 4px; text-transform: uppercase; font-size: 10px; letter-spacing: .1em; color: #5a5a5a; }
        .painel-dinheiro input { width: 100%; border: 0; border-bottom: 1px solid #5a5a5a; outline: 0; background: transparent; color: inherit; font: 12px Georgia, serif; padding: 2px 0; }
        .painel-armas .linhas-armas { display: grid; gap: 8px; margin-top: 8px; }
        .painel-armas .linha-arma { display: grid; grid-template-columns: 1fr 40px; gap: 8px; align-items: center; min-height: 28px; border-bottom: 1px solid #7a7a7a; padding: 2px 0; }
        .painel-armas input { width: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: 12px Georgia, serif; }
        .rodape { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-top: 24px; padding-top: 16px; border-top: 1px solid #3a3a3a; font: 10px Arial, sans-serif; }
        .rodape button { padding: 8px 16px; border: 1px solid #1a1a1a; background: #1a1a1a; color: #f0e6d2; font: 700 12px Arial, sans-serif; cursor: pointer; }
        .rodape button:hover { background: #2a2a2a; }
        @media (max-width: 900px) {
          .corpo-ficha { grid-template-columns: 1fr; }
          .coluna-direita { order: -1; }
          .painel-grau-duplo { grid-template-columns: 1fr; }
          .painel-dinheiro .lista-pautada { grid-template-columns: 1fr; }
        }
        @media (max-width: 600px) {
          .cabecalho { flex-direction: column; align-items: flex-start; }
          .identidade { margin-top: 8px; }
          .linha-campo { grid-template-columns: 1fr; }
          .painel-caracteristicas { margin-bottom: 12px; }
          .defesa { justify-content: flex-start; }
        }
        @media print {
          .ficha-page { min-height: 0; padding: 0; background: white; }
          .ficha { width: 100%; padding: 16mm; border: 1px solid #1a1a1a; box-shadow: none; }
          .rodape button { display: none; }
        }
      `}</style>
    </main>
  );
}
