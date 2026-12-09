import React, { useState, useEffect } from 'react';
import { Character, CharacterWeapon, CharacterInventoryItem } from '@/types/game';
import { IChronicleRepository } from '@/lib/repository';

type PersonagemTemplate = {
  nome: string;
  idade: number | null;
  caracteristicas: string[];
  historico: string;
  resistenciaMarcada: number;
  danoCriticoMarcado: number;
  defesa: 'passiva' | 'ativa' | '';
  energia: string;
  habilidades: Array<{ nome: string; nivel: 1 | 2 | 3 }>;
  dinheiroEBens: string;
  armas: { nome: string; dano: string }[];
};

const personagensTemplate: PersonagemTemplate[] = [
  {
    nome: 'Caramuru',
    idade: 18,
    caracteristicas: ['Audaz', '', ''],
    historico: 'Campeão da aldeia goytacá, orgulhoso de suas tradições, que acredita que por meio da união dos povos e da harmonia entre as culturas que é possível sobreviver e prosperar.',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: 'passiva',
    energia: '',
    habilidades: [
      { nome: 'Força física', nivel: 3 },
      { nome: 'Rastrear', nivel: 2 },
      { nome: 'Armas de golpe', nivel: 2 },
      { nome: 'Folclore', nivel: 1 },
      { nome: 'Fauna silvestre', nivel: 1 },
      { nome: 'Cavalgar', nivel: 1 },
      { nome: 'Natação', nivel: 1 },
      { nome: 'Língua portuguesa', nivel: 1 },
      { nome: 'Língua goytacá', nivel: 1 },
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
    historico: 'Escravo liberto, pai de santo e organizador da resistência à escravidão.',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: 'ativa',
    energia: '20',
    habilidades: [
      { nome: 'Ifá', nivel: 3 },
      { nome: 'Energia negativa', nivel: 2 },
      { nome: 'Manuseio espiritual', nivel: 2 },
      { nome: 'Saúde', nivel: 1 },
      { nome: 'Proteção', nivel: 1 },
      { nome: 'Língua iorubá', nivel: 1 },
      { nome: 'Língua portuguesa', nivel: 1 },
      { nome: 'Furtividade', nivel: 1 },
      { nome: 'Herbalismo', nivel: 1 },
      { nome: 'Influência', nivel: 1 },
    ],
    dinheiroEBens: '750 / adaga / roupa simples / uma rede / mochila / okink (16 nozes) / bastão iroke ifá',
    armas: [
      { nome: 'Adaga (de ritual) (energia negativa)', dano: '+2' },
    ],
  },
  {
    nome: 'Bretãs',
    idade: 20,
    caracteristicas: ['', 'Amante da natureza — se sente muito bem na natureza e é contra qualquer destruição', 'Leal — nunca abandona um amigo'],
    historico: 'Detectar (Boto)\nNível 1 — Funciona como o sonar dos golfinhos, embaixo d\'água eu percebo os animais marinhos, embarcações, elevações de terreno, distância entre eu e um ponto sólido.\nNível 2 — Detectar Magia (como poder nível 2 normal)',
    resistenciaMarcada: 10,
    danoCriticoMarcado: 0,
    defesa: '',
    energia: '20',
    habilidades: [
      { nome: 'Ifá', nivel: 3 },
      { nome: 'Encantar', nivel: 2 },
      { nome: 'Esgrima', nivel: 2 },
      { nome: 'Detectar', nivel: 1 },
      { nome: 'Arma de Fogo', nivel: 1 },
      { nome: 'Náutica', nivel: 1 },
      { nome: 'Transformação (Homem-Boto)', nivel: 1 },
      { nome: 'Carpintaria', nivel: 1 },
      { nome: 'Acrobacia', nivel: 1 },
      { nome: 'Português', nivel: 1 },
      { nome: 'Goytacá', nivel: 0 },
      { nome: 'Natação', nivel: 1 },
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
    historico: 'Filho do Barão Vianna Leão, família rica, não concorda com a escravidão após seu amigo escravo, que lhe ensinou a língua e seus costumes, ter sido castigado até a morte pelo seu pai. Fugiu de casa e se aliou aos abolicionistas.',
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
      { nome: 'Navegação Terrestre', nivel: 1 },
      { nome: 'Português', nivel: 1 },
      { nome: 'Iorubá', nivel: 1 },
      { nome: 'Militar', nivel: 1 },
      { nome: 'Força Física', nivel: 1 },
    ],
    dinheiroEBens: 'Conjunto de roupas / Mochila / Rede de Dormir / Arcabuz / Pistola / Acessórios para arma de fogo / 198 réis / pilão / pele de onça / 10 cartazes de procurado',
    armas: [
      { nome: 'Pistola', dano: '2' },
      { nome: 'Arcabuz', dano: '3' },
    ],
  },
];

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
  const [name, setName] = useState(character?.name ?? '');
  const [age, setAge] = useState(character?.age ?? 18);
  const [characteristics, setCharacteristics] = useState<string[]>(
    character?.characteristics || ['', '', '']
  );
  const [historicalConcept, setHistoricalConcept] = useState(
    character?.historicalConcept ?? ''
  );
  const [resistance, setResistance] = useState(character?.woundsCurrent ?? 0);
  const [criticalDamage, setCriticalDamage] = useState(
    character?.criticalWoundsCurrent ?? 0
  );
  const [defensePassive, setDefensePassive] = useState(
    character?.defensePassive ?? 0
  );
  const [defenseActive, setDefenseActive] = useState(
    character?.defenseActive ?? 0
  );
  const [energy, setEnergy] = useState(character?.energy ?? '');
  const [moneyAndGoods, setMoneyAndGoods] = useState<
    string
  >(character?.inventory
    ? character.inventory
        .map((i) => `${i.name} (x${i.quantity})`)
        .join('\n')
    : '');
  const [weapons, setWeapons] = useState<CharacterWeapon[]>(
    character?.weapons || [
      { id: '1', name: '', damage: '' },
      { id: '2', name: '', damage: '' },
      { id: '3', name: '', damage: '' },
    ]
  );

  const [personagemSelecionado, setPersonagemSelecionado] = useState<number | null>(
    null
  );

  // Habilidades padrão do sistema "A Bandeira" vistas nas fichas
  const defaultSkillsList = [
    'Força física',
    'Rastrear',
    'Armas de golpe',
    'Folclore',
    'Fauna Silvestre',
    'Cavalgar',
    'Natação',
    'Língua portuguesa',
    'Língua goytacá',
    'Herbalismo',
  ];

  const [skillsMap, setSkillsMap] = useState<Record<string, number>>(
    character?.skills ||
      defaultSkillsList.reduce((acc, sk) => ({ ...acc, [sk]: 0 }), {})
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (personagemSelecionado !== null) {
      const template = personagensTemplate[personagemSelecionado];
      if (template) {
        setName(template.nome);
        setAge(template.idade ?? 18);
        setCharacteristics(template.caracteristicas);
        setHistoricalConcept(template.historico);
        // Resistance: mark first N circles out of 10
        setResistance(template.resistenciaMarcada);
        // Critical damage
        setCriticalDamage(template.danoCriticoMarcado ?? 0);
        // Defense
        setDefensePassive(template.defesa === 'passiva' ? 2 : 0);
        setDefenseActive(template.defesa === 'ativa' ? 1 : 0);
        // Energy
        setEnergy(template.energia ?? '');
        // Skills
        const skillsFromTemplate: Record<string, number> = {};
        template.habilidades.forEach((h) => {
          skillsFromTemplate[h.nome] = h.nivel;
        });
        setSkillsMap(skillsFromTemplate);
        // Money and goods
        setMoneyAndGoods(template.dinheiroEBens);
        // Weapons
        const armasTemplate = template.armas.map((a) => ({
          id: Math.random().toString(36).substr(2, 9),
          name: a.nome,
          dano: a.dano,
        }));
        setWeapons(armasTemplate);
      }
    }
  }, [personagemSelecionado]);

  const handleSkillLevelChange = (skillName: string, level: number) => {
    setSkillsMap((prev) => ({
      ...prev,
      [skillName]: prev[skillName] === level ? 0 : level,
    }));
  };

  const handleWeaponChange = (index: number, field: 'name' | 'damage', value: string) => {
    setWeapons((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo) {
      setMessage('Repositório não disponível.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      // Converte o texto de Dinheiro e bens em array de inventário
      const inventoryItems: CharacterInventoryItem[] = moneyAndGoods
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => ({
          id: `inv-${idx}`,
          name: line,
          category: 'pertence',
          quantity: 1,
        }));

      const updates: Partial<Character> = {
        name: name.trim(),
        age: Number(age) || 18,
        characteristics: characteristics.filter(Boolean),
        historicalConcept: historicalConcept.trim(),
        woundsCurrent: resistance,
        criticalWoundsCurrent: criticalDamage,
        defensePassive: Number(defensePassive) || 0,
        defenseActive: Number(defenseActive) || 0,
        energy: typeof energy === 'number' ? energy : 10,
        skills: skillsMap,
        inventory: inventoryItems,
        weapons: weapons.filter((w) => w.name.trim()),
      };

      await repo.updateCharacter(character!.id, {
        ...character!,
        ...updates,
      } as Character);

      setMessage('Ficha salva com sucesso!');
    } catch (err) {
      console.error(err);
      setMessage('Erro ao salvar ficha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="ficha-page">
      <form className="ficha" onSubmit={handleSave}>
        {/* Seletor de personagem */}
        <section className="identidade" style={{ marginBottom: '16px' }}>
          <h3 style={{ margin: '0 0 8px', textTransform: 'uppercase', fontSize: '10px', letterSpacing: '.1em', color: '#5a5a5a' }}>
            Personagens pré-definidos
          </h3>
          <div style={{ display: 'grid', gap: '8px' }}>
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
                onClick={() => setPersonagemSelecionado(i)}
              >
                {p.nome}
              </button>
            ))}
          </div>
        </section>

        {/* Cabeçalho */}
        <header className="cabecalho">
          <div className="titulo-bloco">
            <h1>{titulo}</h1>
            <p>A Bandeira • Elefante e da Arara</p>
          </div>
          <div className="marca" aria-label="ANANSI">
            <span className="marca-simbolo" aria-hidden="true">✦</span>
            <span>ANANSI</span>
            <small>Teia de Crônicas</small>
          </div>
        </header>

        {/* Linha Nome e Idade */}
        <section className="identidade grade-identidade">
          <label className="campo nome-campo">
            <span>Nome</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do personagem"
            />
          </label>
          <label className="campo idade-campo">
            <span>Idade</span>
            <input
              type="number"
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
            />
          </label>
        </section>

        <div className="corpo-ficha">
          {/* Coluna Esquerda: Características, Histórico e Habilidades */}
          <div className="coluna-principal">
            {/* Características */}
            <section className="painel">
              <h2>Características</h2>
              <div className="caracteristicas-lista">
                {characteristics.map((char, idx) => (
                  <div key={idx} className="caracteristica-linha">
                    <span>{idx + 1}</span>
                    <input
                      value={char}
                      onChange={(e) => {
                        const next = [...characteristics];
                        next[idx] = e.target.value;
                        setCharacteristics(next);
                      }}
                      placeholder={`Característica ${idx + 1}`}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Histórico */}
            <section className="painel historico-painel">
              <h2>Histórico</h2>
              <textarea
                rows={4}
                value={historicalConcept}
                onChange={(e) => setHistoricalConcept(e.target.value)}
                placeholder="Histórico, biografia e motivações..."
              />
            </section>

            {/* Tabela de Habilidades */}
            <section className="painel habilidades-painel">
              <h2>Habilidades</h2>
              <div className="tabela-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Habilidade</th>
                      <th className="celula-nivel">
                        Nível 1<br />
                        <small>Aprendiz (+3)</small>
                      </th>
                      <th className="celula-nivel">
                        Nível 2<br />
                        <small>Praticante (+6)</small>
                      </th>
                      <th className="celula-nivel">
                        Nível 3<br />
                        <small>Mestre (+9)</small>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(skillsMap).map((skillName) => {
                      const currentLevel = skillsMap[skillName] || 0;
                      return (
                        <tr key={skillName}>
                          <td>
                            <input
                              value={skillName}
                              readOnly
                              className="skill-name-input"
                            />
                          </td>
                          <td className="celula-nivel">
                            <button
                              type="button"
                              className={`circulo ${currentLevel >= 1 ? 'marcado' : ''}`}
                              onClick={() => handleSkillLevelChange(skillName, 1)}
                              title="Nível 1 (Aprendiz)"
                            />
                          </td>
                          <td className="celula-nivel">
                            <button
                              type="button"
                              className={`circulo ${currentLevel >= 2 ? 'marcado' : ''}`}
                              onClick={() => handleSkillLevelChange(skillName, 2)}
                              title="Nível 2 (Praticante)"
                            />
                          </td>
                          <td className="celula-nivel">
                            <button
                              type="button"
                              className={`circulo ${currentLevel >= 3 ? 'marcado' : ''}`}
                              onClick={() => handleSkillLevelChange(skillName, 3)}
                              title="Nível 3 (Mestre)"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Coluna Direita: Condição Física, Defesa/Energia, Dinheiro e Armas */}
          <aside className="coluna-lateral">
            {/* Condição Física */}
            <section className="painel">
              <h2>Condição Física</h2>
              <div className="subtitulo">Resistência</div>
              <div className="trilha-marcadores">
                {Array.from({ length: 10 }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`circulo ${i < resistance ? 'marcado' : ''}`}
                    onClick={() =>
                      setResistance(
                        i + 1 === resistance ? i : Math.min(i + 1, 10)
                      )
                    }
                  />
                ))}
              </div>
              <div className="subtitulo espaco-topo">Dano crítico</div>
              <div className="trilha-marcadores curta">
                {Array.from({ length: 5 }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`circulo ${i < criticalDamage ? 'marcado' : ''}`}
                    onClick={() =>
                      setCriticalDamage(
                        i + 1 === criticalDamage ? i : Math.min(i + 1, 5)
                      )
                    }
                  />
                ))
              </div>
            </section>

            {/* Defesa e Energia */}
            <div className="grade-dupla">
              <fieldset className="painel defesa">
                <legend>Defesa</legend>
                <label>
                  <span>Passiva</span>
                  <input
                    type="number"
                    value={defensePassive}
                    onChange={(e) => setDefensePassive(Number(e.target.value))}
                  />
                </label>
                <label>
                  <span>Ativa</span>
                  <input
                    type="number"
                    value={defenseActive}
                    onChange={(e) => setDefenseActive(Number(e.target.value))}
                  />
                </label>
              </fieldset>
              <fieldset className="painel energia">
                <legend>Energia</legend>
                <input
                  type="number"
                  value={energy}
                  onChange={(e) => setEnergy(Number(e.target.value))}
                />
              </fieldset>
            </div>

            {/* Dinheiro e Bens */}
            <section className="painel bens-painel">
              <h2>Dinheiro e Bens</h2>
              <textarea
                rows={8}
                value={moneyAndGoods}
                onChange={(e) => setMoneyAndGoods(e.target.value)}
                placeholder="Um item por linha (ex: Machado de guerra, 200 moedas...)"
              />
            </section>

            {/* Armas */}
            <section className="painel armas-painel">
              <h2>Armas</h2>
              <div className="armas-cabecalho">
                <span>Nome</span>
                <span>Dano</span>
              </div>
              {weapons.map((w, idx) => (
                <div key={w.id || idx} className="linha-arma">
                  <input
                    value={w.name}
                    onChange={(e) => handleWeaponChange(idx, 'name', e.target.value)}
                    placeholder="Nome da arma"
                  />
                  <input
                    value={w.damage}
                    onChange={(e) => handleWeaponChange(idx, 'damage', e.target.value)}
                    placeholder="Dano"
                  />
                </div>
              ))}
            </section>
          </aside>
        </div>

        {/* Rodapé */}
        <footer className="rodape">
          <span>{message || 'Ficha pronta para evolução e jogo.'}</span>
          <button type="submit" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar Ficha'}
          </button>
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