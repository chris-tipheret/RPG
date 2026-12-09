import {
  Campaign,
  Chapter,
  SubScene,
  Character,
  SceneEntry,
  Clue,
  StickyNote,
  BoardConnection,
  CodexEntry,
  OffGameMessage,
} from '@/types/game';

export const DEMO_CAMPAIGN_ID = 'demo-1808-travessia';
export const DEMO_CHAPTER_ID = 'cap-1-nau-principe-real';
export const DEMO_SUBSCENE_PORAO_ID = 'sub-porao-proa';
export const DEMO_SUBSCENE_ENFERMARIA_ID = 'sub-enfermaria-damas';

export const DEMO_CHARACTERS = {
  mateus: {
    id: 'char-mateus-ferraz',
    campaignId: DEMO_CAMPAIGN_ID,
    playerId: 'player-mateus',
    playerName: 'Mateus Ferraz',
    name: 'Mateus Ferraz',
    age: 32,
    avatarInitials: 'MF',
    historicalConcept: 'Aprendiz de Tipógrafo',
    eventBond:
      'Embarcou no cais de Belém escondendo tipos móveis de bronze da futura Imprensa Régia entre seus pertences.',
    secretMotivation:
      'No cais de Belém, viu um oficial da comitiva aceitar um saco de moedas francesas de um emissário de Junot, mas teme denunciar o homem errado a bordo.',
    abilities: {
      perspicacia: 2,
      desenvoltura: 1,
      tempera: 0,
      presenca: -1,
    },
    skills: {
      escrutinio: 2,
      oficios: 1,
      sombra: 1,
      ruas: 1,
      erudicao: 0,
      saberes_mitos: 0,
      labia: 0,
      etiqueta: 0,
      empatia: 0,
      sertao_mata_mar: 0,
      prontidao: 0,
      confronto: 0,
    },
    craftSpecialty: 'Tipografia e Gravura',
    qualities: [
      { id: 'olho_clinico', usedThisChapter: false },
      { id: 'rosto_comum', usedThisChapter: false },
    ],
    flaws: [
      {
        id: 'curiosidade_obsessiva',
        detail: 'Não consegue deixar um lacre rompido ou papel cifrado sem ler até o fim.',
        triggeredThisChapter: false,
      },
    ],
    breathCurrent: 3,
    breathMax: 3,
    conditions: [],
  } as Character,
  helena: {
    id: 'char-helena-vasconcelos',
    campaignId: DEMO_CAMPAIGN_ID,
    playerId: 'player-helena',
    playerName: 'Helena Vasconcelos',
    name: 'Helena Vasconcelos',
    age: 28,
    avatarInitials: 'HV',
    historicalConcept: 'Cirurgiã e Boticária de Bordo',
    eventBond:
      'Recrutada às pressas no Hospital Real de São José para conter os surtos de febre e escorbuto nos conveses inferiores da Nau Príncipe Real.',
    secretMotivation:
      'Carrega no fundo falso do estojo de bisturis uma carta codificada destinada a um desembargador em Salvador que pode comprometer sua família.',
    abilities: {
      presenca: 2,
      perspicacia: 1,
      tempera: 0,
      desenvoltura: -1,
    },
    skills: {
      empatia: 2,
      oficios: 1,
      saberes_mitos: 1,
      labia: 1,
      escrutinio: 0,
      erudicao: 0,
      etiqueta: 0,
      ruas: 0,
      sombra: 0,
      sertao_mata_mar: 0,
      prontidao: 0,
      confronto: 0,
    },
    craftSpecialty: 'Boticaria e Cirurgia Naval',
    qualities: [
      {
        id: 'iniciado_tradicao',
        specialization: 'Ervas e Rezas Populares (Tradição Luso-Brasileira)',
        usedThisChapter: false,
      },
      { id: 'oficina_portatil', usedThisChapter: false },
      { id: 'sangue_frio', usedThisChapter: false },
    ],
    flaws: [
      {
        id: 'segredo_comprometedor',
        detail: 'A correspondência escondida no fundo falso de sua maleta de frascos.',
        triggeredThisChapter: false,
      },
      {
        id: 'marcado_poder',
        detail: 'Suas práticas com ervas e rezas já despertaram desconfiança de um vigário a bordo.',
        triggeredThisChapter: false,
      },
    ],
    breathCurrent: 3,
    breathMax: 3,
    conditions: [],
  } as Character,
  joaquim: {
    id: 'char-joaquim-nobrega',
    campaignId: DEMO_CAMPAIGN_ID,
    playerId: 'player-joaquim',
    playerName: 'Joaquim da Nóbrega',
    name: 'Joaquim da Nóbrega',
    age: 41,
    avatarInitials: 'JN',
    historicalConcept: 'Piloto-Sota e Navegador da Esquadra',
    eventBond:
      'Conhece as correntes e baixios do Atlântico e tem a custódia das cartas de marear para a barra de Salvador.',
    secretMotivation:
      'Recebeu ordens veladas de um oficial da escolta britânica para entregar as cartas de marear do Rio da Prata em caso de ataque.',
    abilities: {
      tempera: 2,
      desenvoltura: 1,
      perspicacia: 0,
      presenca: -1,
    },
    skills: {
      sertao_mata_mar: 2,
      prontidao: 1,
      oficios: 1,
      confronto: 1,
      escrutinio: 0,
      erudicao: 0,
      saberes_mitos: 0,
      labia: 0,
      etiqueta: 0,
      empatia: 0,
      ruas: 0,
      sombra: 0,
    },
    craftSpecialty: 'Cartografia e Instrumentos Náuticos',
    qualities: [
      { id: 'sangue_frio', usedThisChapter: false },
      { id: 'oficina_portatil', usedThisChapter: false },
    ],
    flaws: [
      {
        id: 'divida_honra',
        detail: 'Deve a própria patente a um comodoro britânico que agora cobra lealdade silenciosa.',
        triggeredThisChapter: false,
      },
    ],
    breathCurrent: 3,
    breathMax: 3,
    conditions: [],
  } as Character,
  beatriz: {
    id: 'char-beatriz-alencastro',
    campaignId: DEMO_CAMPAIGN_ID,
    playerId: 'player-beatriz',
    playerName: 'Dona Beatriz de Alencastro',
    name: 'Dona Beatriz de Alencastro',
    age: 35,
    avatarInitials: 'BA',
    historicalConcept: 'Dama de Companhia e Copista Cifrada',
    eventBond:
      'Frequenta a ante-câmara das infantas e auxiliou na correspondência reservada com cortes estrangeiras.',
    secretMotivation:
      'Decorou a chave da cifra diplomática do Conde da Barca e esconde uma miniatura em marfim comprometendo um alto ministro com os franceses.',
    abilities: {
      presenca: 2,
      desenvoltura: 1,
      perspicacia: 0,
      tempera: -1,
    },
    skills: {
      etiqueta: 2,
      labia: 1,
      sombra: 1,
      escrutinio: 1,
      erudicao: 0,
      oficios: 0,
      saberes_mitos: 0,
      empatia: 0,
      ruas: 0,
      sertao_mata_mar: 0,
      prontidao: 0,
      confronto: 0,
    },
    qualities: [
      { id: 'transito_bastidores', usedThisChapter: false },
      { id: 'lingua_solta', usedThisChapter: false },
    ],
    flaws: [
      {
        id: 'segredo_comprometedor',
        detail: 'A miniatura em marfim costurada na bainha de seu vestido de viagem.',
        triggeredThisChapter: false,
      },
    ],
    breathCurrent: 3,
    breathMax: 3,
    conditions: [],
  } as Character,
  vicente: {
    id: 'char-frei-vicente',
    campaignId: DEMO_CAMPAIGN_ID,
    playerId: 'player-vicente',
    playerName: 'Frei Vicente do Desterro',
    name: 'Frei Vicente do Desterro',
    age: 45,
    avatarInitials: 'FV',
    historicalConcept: 'Capelão e Arquivista da Real Biblioteca',
    eventBond:
      'Trabalhou semanas no Palácio da Ajuda catalogando e empacotando os 60 mil volumes da Real Biblioteca sob o avanço das tropas francesas.',
    secretMotivation:
      'Ocultou no forro de seu breviário em latim um panfleto clandestino impresso por Hipólito da Costa em Londres, livrando-o da Inquisição.',
    abilities: {
      perspicacia: 2,
      tempera: 1,
      presenca: 0,
      desenvoltura: -1,
    },
    skills: {
      erudicao: 2,
      escrutinio: 1,
      saberes_mitos: 1,
      empatia: 1,
      oficios: 0,
      labia: 0,
      etiqueta: 0,
      ruas: 0,
      sombra: 0,
      sertao_mata_mar: 0,
      prontidao: 0,
      confronto: 0,
    },
    qualities: [
      { id: 'olho_clinico', usedThisChapter: false },
      { id: 'transito_bastidores', usedThisChapter: false },
    ],
    flaws: [
      {
        id: 'voto_tabu',
        detail: 'Jurou proteger os manuscritos proibidos do fogo, mesmo à custa da própria batina.',
        triggeredThisChapter: false,
      },
    ],
    breathCurrent: 3,
    breathMax: 3,
    conditions: [],
  } as Character,
};

export function createInitialSeedData(): {
  campaign: Campaign;
  chapters: Chapter[];
  subScenes: SubScene[];
  characters: Character[];
  sceneEntries: SceneEntry[];
  clues: Clue[];
  stickyNotes: StickyNote[];
  boardConnections: BoardConnection[];
  codexEntries: CodexEntry[];
  offGameMessages: OffGameMessage[];
} {
  // Relógio do Mundo: 34 horas a partir de agora
  const now = new Date();
  const endsAt = new Date(now.getTime() + 34 * 60 * 60 * 1000).toISOString();

  const campaign: Campaign = {
    id: DEMO_CAMPAIGN_ID,
    title: '1808: Os Bastidores da Travessia',
    historicalPeriod: 'Novembro de 1807 – Janeiro de 1808 (A Fuga da Família Real para o Brasil)',
    inviteCode: 'BR1808',
    currentChapterId: DEMO_CHAPTER_ID,
    createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  };

  const chapters: Chapter[] = [
    {
      id: DEMO_CHAPTER_ID,
      campaignId: DEMO_CAMPAIGN_ID,
      number: 1,
      title: 'A Tormenta na Nau Príncipe Real',
      openingNarrative:
        '9 de Dezembro de 1807. Atlântico Norte, altura do arquipélago da Madeira. Um vendaval furioso rompeu a formação da esquadra real portuguesa, separando as naus na escuridão oceânica. A bordo da nau capitânia de 84 canhões Príncipe Real, o cheiro sufocante de vinagre, breu quente, mofo e vômito impregna as cobertas onde mil fidalgos e damas da corte jazem amontoados, muitos de cabeça rapada até o couro vivo pela peste dos piolhos. Nas entranhas do navio, sob o ranger tenebroso das cavernas de carvalho fustigadas pelas vagas, soa um alarme que não pode subir ao convés: o caixote nº 9 da Real Biblioteca — lacrado pessoalmente pelo Conde da Barca em Belém com "Tratados Secretos & Manuscritos Ultramarinos de 1640 a 1790" — sumiu do paiol de popa. Há documentos que Napoleão jamais poderia ler, e minutas com a Grã-Bretanha que a corte teme mais do que o próprio mar revolto.',
      atmosphere: 'mar_caravela',
      worldClockDurationHours: 48,
      worldClockEndsAt: endsAt,
      isClockPaused: false,
      status: 'active',
    },
  ];

  const characters: Character[] = [
    DEMO_CHARACTERS.mateus,
    DEMO_CHARACTERS.helena,
    DEMO_CHARACTERS.joaquim,
    DEMO_CHARACTERS.beatriz,
    DEMO_CHARACTERS.vicente,
  ];

  const subScenes: SubScene[] = [
    {
      id: DEMO_SUBSCENE_PORAO_ID,
      chapterId: DEMO_CHAPTER_ID,
      name: 'Porão de Proa',
      locationNote: 'Entre caixotes molhados, tonéis de pólvora e o cheiro de breu quente.',
      participantCharacterIds: [
        DEMO_CHARACTERS.mateus.id,
        DEMO_CHARACTERS.joaquim.id,
      ],
      isPrivate: false,
      status: 'active',
      createdAt: new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: DEMO_SUBSCENE_ENFERMARIA_ID,
      chapterId: DEMO_CHAPTER_ID,
      name: 'Enfermaria das Damas',
      locationNote: 'Cortinas de lona úmida, frascos de vinagre e sussurros febris.',
      participantCharacterIds: [
        DEMO_CHARACTERS.helena.id,
        DEMO_CHARACTERS.beatriz.id,
      ],
      isPrivate: true,
      status: 'active',
      createdAt: new Date(now.getTime() - 3.5 * 60 * 60 * 1000).toISOString(),
    },
  ];

  const sceneEntries: SceneEntry[] = [
    {
      id: 'entry-1',
      chapterId: DEMO_CHAPTER_ID,
      authorRole: 'gm',
      authorId: 'gm-user-id',
      authorName: 'Mestre (Narrador)',
      type: 'narrative',
      textContent:
        'A chuva de sal fustiga as vigias fechadas com breu. As lanternas a óleo oscilam violentamente no teto baixo. O Conde da Barca passou apressado há pouco, com a capa encharcada e o semblante lívido, descendo rumo ao porão das cartas. Qualquer um com ouvidos atentos sabe: algo de valor incalculável sumiu e ninguém pode dar parte ao Príncipe Regente Dom João sob pena de pânico generalizado na esquadra.',
      createdAt: new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'entry-2',
      chapterId: DEMO_CHAPTER_ID,
      subSceneId: DEMO_SUBSCENE_ENFERMARIA_ID,
      authorRole: 'player',
      authorId: DEMO_CHARACTERS.helena.playerId,
      authorName: DEMO_CHARACTERS.helena.playerName,
      characterName: DEMO_CHARACTERS.helena.name,
      type: 'narrative',
      textContent:
        'Ajeito a fita do meu avental manchado de vinagre e tintura de ópio. Aproveito que os guardas do convés inferior estão com náuseas da mareação para circular perto dos alojamentos dos fidalgos. Cumprimento o mestre-carpinteiro com uma dose de aguardente e pergunto se notou algum movimento incomum de caixotes durante a última vigília.',
      createdAt: new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'entry-3',
      chapterId: DEMO_CHAPTER_ID,
      subSceneId: DEMO_SUBSCENE_PORAO_ID,
      authorRole: 'player',
      authorId: DEMO_CHARACTERS.mateus.playerId,
      authorName: DEMO_CHARACTERS.mateus.playerName,
      characterName: DEMO_CHARACTERS.mateus.name,
      type: 'dice_roll',
      textContent: 'Examino a fechadura do depósito e as marcas de arraste no chão de carvalho molhado.',
      diceRoll: {
        dice: [3, 4, 2],
        baseSum: 9,
        abilityId: 'perspicacia',
        abilityBonus: 2,
        skillId: 'escrutinio',
        skillBonus: 2,
        qualityBonus: 0,
        breathSpentBefore: false,
        breathSpentReroll: false,
        conditionPenalty: 0,
        situationalMod: 0,
        total: 13,
        intent: 'Inspecionar vestígios de arrombamento no paiol de manuscritos',
        tier: 'sucesso_custo',
      },
      createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'entry-4',
      chapterId: DEMO_CHAPTER_ID,
      subSceneId: DEMO_SUBSCENE_PORAO_ID,
      authorRole: 'gm',
      authorId: 'gm-user-id',
      authorName: 'Mestre (Narrador)',
      type: 'whisper',
      textContent:
        'Você examina as marcas: a tranca não foi forçada, foi aberta com chave mestra engraxada com sebo de carneiro. Porém, ao se abaixar na penumbra, sua navalha bateu num tonel de pólvora vazando um estalo metálico. O sentinela de plantão virou o rosto na sua direção.',
      recipientIds: [DEMO_CHARACTERS.mateus.playerId],
      createdAt: new Date(now.getTime() - 90 * 60 * 1000).toISOString(),
    },
    {
      id: 'entry-5',
      chapterId: DEMO_CHAPTER_ID,
      authorRole: 'player',
      authorId: DEMO_CHARACTERS.mateus.playerId,
      authorName: DEMO_CHARACTERS.mateus.playerName,
      characterName: DEMO_CHARACTERS.mateus.name,
      type: 'narrative',
      textContent:
        'Oculto atrás de duas pipas de aguardente na antepara do convés de baterias, vejo um homem de óculos redondos e casaca verde-garrafa passar apressado. Ele guarda um estojo de latão na cinta e sussurra em francês com um oficial fardado com dragonas da esquadra de escolta inglesa.',
      createdAt: new Date(now.getTime() - 45 * 60 * 1000).toISOString(),
    },
    {
      id: 'entry-6',
      chapterId: DEMO_CHAPTER_ID,
      authorRole: 'gm',
      authorId: 'gm-user-id',
      authorName: 'Mestre (Narrador)',
      type: 'narrative',
      textContent:
        'Um golpe colossal de uma vaga arrebenta contra as amuradas de bombordo, fazendo a Príncipe Real adernar bruscamente. O ranger do tabuado e o clamor de ave-marias em latim abafam tudo. As lamparinas de azeite apagam-se na coberta inferior, e um marinheiro berra das sombras: a porta do paiol de popa está aberta e há um rastro de óleo de amêndoas pelo chão!',
      createdAt: new Date(now.getTime() - 15 * 60 * 1000).toISOString(),
    },
  ];

  const clues: Clue[] = [
    {
      id: 'clue-1',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Manifesto de Carga Rasgado',
      category: 'documento',
      content:
        'Folha grossa em papel de trapo timbrado pela Secretaria de Estado de Lisboa. Relaciona 14 caixotes remetidos da Real Biblioteca. O item nº 9 — contendo "Tratados Secretos & Manuscritos Ultramarinos de 1640 a 1790" — foi riscado grosseiramente com tinta fresca de nanquim.',
      historicalNote:
        'Na vida real, a Real Biblioteca com mais de 60 mil volumes foi embarcada às pressas no Cais de Belém sob ordens do Conde da Barca, salvando séculos de memória cartográfica e diplomática.',
      visibility: 'board',
      posX: 80,
      posY: 80,
      createdAt: new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-2',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Selo de Cera Partido com Flor-de-Lis',
      category: 'objeto',
      content:
        'Fragmento de lacre carmesim encontrado preso à reentrância da antepara do porão de proa. Ao contraplacado da luz da lamparina, distingue-se uma flor-de-lis cercada por louros, cortada com lâmina cirúrgica sobre fio de seda negra desfiado.',
      historicalNote:
        'Muitos nobres e intelectuais em Lisboa mantinham simpatias secretas pelos ideais da Revolução Francesa ou foram aliciados por espiões do general Junot antes da partida.',
      visibility: 'board',
      posX: 380,
      posY: 100,
      createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-3-secret',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Bilhete Anônimo Molhado de Sal',
      category: 'carta',
      content:
        '"O mar engolirá o silêncio de Belém. Não confie no homem dos óculos redondos da comitiva de Dona Carlota antes de alcançarmos a barra de Salvador. Ele fala de botânica, mas conta moedas de prata de Napoleão."',
      historicalNote:
        'Dona Carlota Joaquina e Dom João viajavam em embarcações separadas e a corte estava repleta de facções que desconfiavam abertamente entre si.',
      visibility: 'pocket',
      ownerCharacterId: DEMO_CHARACTERS.mateus.id,
      posX: 220,
      posY: 220,
      createdAt: new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-4',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Folha do Livro de Quarto da Vigília',
      category: 'documento',
      content:
        'Anotação a lápis de grafite na calada da tempestade (quarto das 3h às 5h): "Vulto com casaca de veludo escuro e chapéu armado desceu às cobertas inferiores com caixas rasas atadas em lona alcatroada. Marinheiros de guarda dispensados por portaria verbal de fidalgo."',
      historicalNote:
        'A bordo da Príncipe Real, com mais de 1.100 passageiros amontoados, a disciplina naval ruiu com frequência diante da interferência arrogante dos fidalgos da corte.',
      visibility: 'board',
      posX: 120,
      posY: 280,
      createdAt: new Date(now.getTime() - 50 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-5',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Frasco de Vidro com Óleo de Amêndoas Amargas',
      category: 'objeto',
      content:
        'Frasco de vidro verde escuro com resíduo aromático pungente de amêndoas amargas e álcool de terebintina. Mistura química usada por peritos em correspondência para dissolver e descolar selos de lacre sem deixar fissuras aparentes.',
      historicalNote:
        'A espionagem postal no século XVIII e XIX refinou técnicas sofisticadas de violação de correspondência diplomática, combatidas pelo uso de fios de seda trançados no lacre.',
      visibility: 'board',
      posX: 440,
      posY: 260,
      createdAt: new Date(now.getTime() - 35 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-6-secret',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Pente de Osso com Banha e Enxofre',
      category: 'objeto',
      content:
        'Pente de osso de baleia finamente dentado, envolvido em retalho de musselina sujo de pomada fétida de toucinho e flor de enxofre. Tufos de cabelos castanhos cortados rente atestam o drama silencioso das damas e infantas que tiveram as cabeças rapadas por conta da praga dos piolhos.',
      historicalNote:
        'A epidemia de pediculose a bordo foi tão devastadora que a própria princesa D. Carlota Joaquina e todas as fidalgas tiveram de raspar o cabelo e usar turbantes de linho branco na chegada ao Brasil.',
      visibility: 'pocket',
      ownerCharacterId: DEMO_CHARACTERS.helena.id,
      posX: 280,
      posY: 340,
      createdAt: new Date(now.getTime() - 25 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-7-secret',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Carta Hidrográfica Sigilosa do Rio da Prata',
      category: 'documento',
      content:
        'Carta náutica com sondagens da baía de Paranaguá e estuário do Prata, com anotações em inglês a grafite: "Entregar a bordo do HMS London se a nau capitânia alterar o rumo para a Bahia". O papel traz a chancela naval britânica discretamente picotada no canto.',
      historicalNote:
        'A marinha britânica escoltava a corte mas mantinha interesse estratégico e comercial agressivo na bacia do Rio da Prata e no controle de portos coloniais.',
      visibility: 'pocket',
      ownerCharacterId: DEMO_CHARACTERS.joaquim.id,
      posX: 160,
      posY: 380,
      createdAt: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-8-secret',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Miniatura em Marfim com Chave Cifrada',
      category: 'objeto',
      content:
        'Medalhão oval em marfim com o retrato de um diplomata da corte luso-francesa. Sob uma lâmina oca na moldura de tartaruga, esconde-se uma fita de seda com a tabela de substituição alfanumérica usada nas cifras secretas do Conde da Barca.',
      historicalNote:
        'As damas da corte e a comitiva de Carlota Joaquina operavam canais de correspondência paralelos, muitas vezes transportando cifras e mensagens secretas em artigos de adorno pessoal.',
      visibility: 'pocket',
      ownerCharacterId: DEMO_CHARACTERS.beatriz.id,
      posX: 340,
      posY: 380,
      createdAt: new Date(now.getTime() - 15 * 60 * 1000).toISOString(),
    },
    {
      id: 'clue-9-secret',
      campaignId: DEMO_CAMPAIGN_ID,
      title: 'Panfleto Iluminista Oculto no Breviário',
      category: 'documento',
      content:
        'Folhas dobradas de um opúsculo clandestino impresso em Londres por Hipólito José da Costa, pregando a liberdade de imprensa e denunciando a corrupção do Antigo Regime. As folhas estavam costuradas entre os salmos penitenciais do breviário em latim.',
      historicalNote:
        'Muitos religiosos letrados simpatizavam com as Luzes e arriscavam penas de masmorra ou degredo pela Mesa do Santo Ofício da Inquisição para preservar livros proibidos.',
      visibility: 'pocket',
      ownerCharacterId: DEMO_CHARACTERS.vicente.id,
      posX: 480,
      posY: 360,
      createdAt: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
    },
  ];

  const stickyNotes: StickyNote[] = [
    {
      id: 'sticky-1',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Helena Vasconcelos',
      text: 'Quem riscou o caixote nº 9 no manifesto tinha livre acesso à cabine do escrivão-mor. O nanquim ainda estava úmido após a saída do Tejo!',
      color: 'yellow',
      posX: 200,
      posY: 260,
    },
    {
      id: 'sticky-2',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Mateus Ferraz',
      text: 'O homem dos óculos redondos cheira a cânfora e amêndoas amargas — exatamente o aroma do frasco encontrado no corredor das cartas!',
      color: 'blue',
      posX: 400,
      posY: 380,
    },
  ];

  const boardConnections: BoardConnection[] = [
    {
      id: 'conn-1',
      campaignId: DEMO_CAMPAIGN_ID,
      fromId: 'clue-1',
      toId: 'clue-2',
      label: 'Cera do mesmo lote da chancelaria?',
    },
    {
      id: 'conn-2',
      campaignId: DEMO_CAMPAIGN_ID,
      fromId: 'clue-2',
      toId: 'clue-5',
      label: 'Lacre descolado com solvente químico',
    },
    {
      id: 'conn-3',
      campaignId: DEMO_CAMPAIGN_ID,
      fromId: 'clue-4',
      toId: 'clue-1',
      label: 'Horário do sumiço do caixote coincide com a troca da vigília',
    },
  ];

  const codexEntries: CodexEntry[] = [
    {
      id: 'codex-conde-barca',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Antônio de Araújo e Azevedo (Conde da Barca)',
      lifespan: '1754 – 1817',
      roleTitle: 'Ministro da Marinha e Mentor Científico da Corte',
      inGameContext: 'Proprietário dos baús mais vigiados da nau capitânia e mecenas dos livros raros salvos da invasão napoleônica.',
      realHistorySummary:
        'Diplomata brilhante, erudito e químico amador. Foi o grande arquiteto do salvamento do acervo da futura Imprensa Régia e do Jardim Botânico. Trouxe para o Brasil sua própria tipografia e uma fabulosa biblioteca particular de milhares de volumes.',
      funFact:
        'Montou o primeiro laboratório químico do Brasil em sua própria chácara no Rio de Janeiro e inventou um sistema próprio de cifras diplomáticas inexpugnáveis.',
      isUnlocked: true,
    },
    {
      id: 'codex-frei-veloso',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Frei José Mariano da Conceição Veloso',
      lifespan: '1742 – 1811',
      roleTitle: 'Botânico de Minas Gerais e Tipógrafo Régio',
      inGameContext: 'Figura de bastidor que conhece segredos botânicos e as redes clandestinas de correspondência entre Portugal e a América.',
      realHistorySummary:
        'Primo de Tiradentes e um dos maiores naturalistas coloniais. Dirigiu em Lisboa a célebre Oficina Tipográfica do Arco do Cego, publicando tratados práticos sobre agricultura, mineração e manufaturas para o império luso-brasileiro.',
      funFact:
        'Foi ele quem catalogou as primeiras centenas de espécies da flora fluminense na obra monumental "Flora Fluminensis", trabalhando anos no coração da Mata Atlântica.',
      isUnlocked: true,
    },
    {
      id: 'codex-santos-marrocos',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Luís Joaquim dos Santos Marrocos',
      lifespan: '1781 – 1838',
      roleTitle: 'Guarda da Real Biblioteca e Escrivão dos Manuscritos',
      inGameContext: 'O jovem burocrata encarregado de conferir se os baús mais sigilosos do reino chegarão intactos ao outro lado do oceano.',
      realHistorySummary:
        'Famoso por suas cartas íntimas e detalhadíssimas ("Cartas de Marrocos") enviadas a seu pai em Lisboa, que constituem até hoje um dos retratos mais humanos, fofoqueiros e sinceros do cotidiano do Rio joanino.',
      funFact:
        'Passou semanas em Lisboa dormindo no meio de caixotes no palácio abandonado da Ajuda, empacotando às pressas livros enquanto as tropas do general Junot batiam às portas da cidade.',
      isUnlocked: false,
    },
    {
      id: 'codex-eusebio-vandelli',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Dr. Eusébio Vandelli de Castelo-Branco',
      lifespan: '1768 – 1824',
      roleTitle: 'Médico-Herborista e Discípulo da Casa de Vandelli (Ajuda)',
      inGameContext: 'O misterioso homem dos óculos redondos que transita com passe livre pelas cobertas e carrega solventes químicos na cinta.',
      realHistorySummary:
        'Ligado aos círculos ilustrados e científicos de Coimbra e de Lisboa. Seu mentor, o célebre naturalista Domingos Vandelli, diretor do Jardim Botânico da Ajuda, manteve simpatias pelos franceses e foi preso e deportado em 1810 durante a conspiração da Setembrizada.',
      funFact:
        'Era perito em tintas simpáticas (tintas invisíveis à base de sumo de limão, leite e alho) usadas por conspiradores liberais para trocar mensagens em folhas em branco.',
      isUnlocked: false,
    },
    {
      id: 'codex-carlota-joaquina',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Dona Carlota Joaquina de Bourbon',
      lifespan: '1775 – 1830',
      roleTitle: 'Princesa do Brasil e Infanta da Espanha',
      inGameContext: 'Viaja separada de Dom João na nau Afonso de Albuquerque, liderando uma facção própria com emissários no Rio da Prata.',
      realHistorySummary:
        'Astuta, enérgica e impiedosa adversária do marido Dom João. Durante a travessia de 1807–1808, teve de raspar a cabeça devido à infestação de piolhos e desenhou uma ousada estratégia para assumir a regência das colônias espanholas na América (o Carlotismo).',
      funFact:
        'Ao desembarcar na Bahia com a cabeça rapada e um turbante de pano branco, iniciou sem querer uma febre de moda entre as mulheres soteropolitanas, que rasparam suas cabeças para imitá-la.',
      isUnlocked: false,
    },
    {
      id: 'codex-sidney-smith',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Sir William Sidney Smith',
      lifespan: '1764 – 1828',
      roleTitle: 'Almirante da Royal Navy e Comandante da Escolta Britânica',
      inGameContext: 'O imponente oficial inglês cujas fragatas cercam a esquadra portuguesa, zelando tanto pela proteção quanto pelo controle britânico das rotas coloniais.',
      realHistorySummary:
        'Herói britânico que derrotou Napoleão no Cerco de São João de Acre (1799). Comandou a esquadra que bloqueou o Tejo e garantiu o embarque dos Bragança. Teve papel decisivo na pressão para a assinatura da Abertura dos Portos às Nações Amigas em 1808.',
      funFact:
        'Napoleão lamentou amargamente em suas memórias de Santa Helena: "Aquele homem me fez perder meu destino".',
      isUnlocked: false,
    },
    {
      id: 'codex-intendente-camara',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Manoel Ferreira da Câmara Bittencourt e Sá',
      lifespan: '1762 – 1835',
      roleTitle: 'Filósofo Natural e Intendente-Geral dos Diamantes',
      inGameContext: 'Sábio colonial que esconde cadinhos químicos e tratados de metalurgia para fundar as primeiras siderurgias do Brasil.',
      realHistorySummary:
        'Nascido em Minas Gerais, formou-se em Coimbra e na Academia de Minas de Freiberg (Alemanha), convivendo com Alexander von Humboldt. Foi o pioneiro da siderurgia brasileira e amigo próximo de José Bonifácio de Andrada e Silva.',
      funFact:
        'Driblou a alfândega francesa transportando minerais raros e balanças de precisão rotulados como "frascos de boticário da Real Câmara".',
      isUnlocked: true,
    },
    {
      id: 'codex-hipolito-costa',
      campaignId: DEMO_CAMPAIGN_ID,
      personName: 'Hipólito José da Costa Pereira Furtado de Mendonça',
      lifespan: '1774 – 1823',
      roleTitle: 'Patriarca da Imprensa Brasileira e Fundador do Correio Braziliense',
      inGameContext: 'Suas cartas cifradas e panfletos liberais circulam clandestinamente entre marinheiros e fidalgos descontentes.',
      realHistorySummary:
        'Nascido na Colônia do Sacramento, foi preso pela Inquisição em Lisboa em 1802 por ser maçom e propagar o iluminismo. Fugiu espetacularmente dos cárceres da Inquisição em 1805 e refugiou-se em Londres, onde em 1808 começou a publicar o Correio Braziliense.',
      funFact:
        'A Inquisição emitiu mandados de prisão perpétua contra ele em todos os portos do império, fazendo de seu nome um símbolo de audácia para os liberais.',
      isUnlocked: false,
    },
  ];

  const offGameMessages: OffGameMessage[] = [
    {
      id: 'off-1',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Helena (Carol)',
      text: 'Gente, adorei o gancho do caixote 9! Na próxima rodada vou tentar embebedar o contramestre kkkkk 🍻',
      createdAt: new Date(now.getTime() - 100 * 60 * 1000).toISOString(),
      reactions: {
        '🔥': ['Mateus (Bruno)', 'Mestre (Rafael)'],
        '👏': ['Mestre (Rafael)'],
      },
    },
    {
      id: 'off-2',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Mateus (Bruno)',
      text: 'Se o sentinela me pegar com a navalha no porão eu digo que estava cortando pavio de lamparina! 😅',
      createdAt: new Date(now.getTime() - 40 * 60 * 1000).toISOString(),
      reactions: {
        '😂': ['Helena (Carol)'],
      },
    },
    {
      id: 'off-3',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Joaquim (André)',
      text: 'Já aviso: se o vento virar de través na tempestade eu vou precisar de um teste de Navegação pra não bater nos recifes! ⛵💨',
      createdAt: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
      reactions: {
        '⚓': ['Mestre (Rafael)', 'Helena (Carol)'],
      },
    },
    {
      id: 'off-4',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Beatriz (Mariana)',
      text: 'Dona Carlota não vai gostar nada se alguém desvendar a correspondência secreta antes da hora... 🤫👑',
      createdAt: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
      reactions: {
        '🔥': ['Mateus (Bruno)'],
      },
    },
    {
      id: 'off-5',
      campaignId: DEMO_CAMPAIGN_ID,
      authorName: 'Frei Vicente (Padre Tiago)',
      text: 'Que São Jerônimo proteja meus livros proibidos! Se o Mestre mandar o Santo Ofício me revistar tô frito kkkk 📜🙏',
      createdAt: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
      reactions: {
        '😂': ['Helena (Carol)', 'Beatriz (Mariana)'],
      },
    },
  ];

  return {
    campaign,
    chapters,
    subScenes,
    characters,
    sceneEntries,
    clues,
    stickyNotes,
    boardConnections,
    codexEntries,
    offGameMessages,
  };
}
