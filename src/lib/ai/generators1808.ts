export type SocialClass1808 = 'nobreza' | 'clero' | 'povo' | 'estrangeiros';
export type LocationKind1808 = 'cais' | 'taverna' | 'corte' | 'viela' | 'convento';

export interface RecapContextPayload {
  campaignTitle: string;
  chapterTitle: string;
  openingNarrative?: string;
  entries: Array<{
    authorName: string;
    characterName?: string;
    type: string;
    textContent: string;
    diceTotal?: number;
    diceTier?: string;
    createdAt: string;
  }>;
  publicClues: Array<{
    title: string;
    category: string;
    content: string;
  }>;
}

export interface StructuredRecap {
  whatHappened: string[];
  cluesDiscovered: string[];
  currentSituation: string;
}

const NAMES_1808: Record<
  SocialClass1808,
  Array<{ name: string; titleRole: string; appearance: string }>
> = {
  nobreza: [
    {
      name: 'D. Rodrigo de Vasconcelos e Sá',
      titleRole: 'Fidalgo da Casa Real',
      appearance: 'Casaca de veludo azul-marinho, punhos de renda puídos e anel sinete de ouro.',
    },
    {
      name: 'D. Mariana Joaquina de Noronha',
      titleRole: 'Dama do Paço de D. Carlota',
      appearance: 'Turbante de linho branco ao gosto da travessia e leque de marfim com cifras.',
    },
    {
      name: 'Conselheiro Baltazar Teixeira',
      titleRole: 'Desembargador do Paço',
      appearance: 'Peruca empoada desalinhada, luneta presa por corrente de prata e olhar severo.',
    },
    {
      name: 'Visconde de Vila Nova do Rio',
      titleRole: 'Comissário de Abastecimento',
      appearance: 'Colete de seda bordada com manchas de rapé e bengala com castão de prata.',
    },
    {
      name: 'D. Francisca Teles de Meneses',
      titleRole: 'Viúva de Contratador de Diamantes',
      appearance: 'Manto negro de seda espanhola, rosário de coral e perfume forte de sândalo.',
    },
  ],
  clero: [
    {
      name: 'Frei Tomás de Santa Escolástica',
      titleRole: 'Bibliotecário Beneditino',
      appearance: 'Hábito gasto de lã parda, dedos manchados de tinta ferrogálica e óculos tortos.',
    },
    {
      name: 'Cônego Anselmo da Conceição',
      titleRole: 'Prebendado da Sé',
      appearance: 'Batina impecável com botões de azeviche, voz grave e passos silenciosos.',
    },
    {
      name: 'Soror Beatriz das Chagas',
      titleRole: 'Escrivã do Convento da Ajuda',
      appearance: 'Véu espesso, postura rígida e chaveiro de ferro atado à cintura.',
    },
    {
      name: 'Padre Inácio de Gusmão',
      titleRole: 'Capelão de Regimento',
      appearance: 'Bota lamacenta sob a sotaina, cicatriz discreta na têmpora e olhar alerta.',
    },
    {
      name: 'Frei Lourenço do Carmo',
      titleRole: 'Botânico e Confessor',
      appearance: 'Bolsa de couro com frascos de ervas secas e sandálias gastas pelas ladeiras.',
    },
  ],
  povo: [
    {
      name: 'Mestre Bento Calafate',
      titleRole: 'Mestre Carpinteiro Naval',
      appearance: 'Mãos calejadas negras de piche, barrete de lã vermelho e risada rouca.',
    },
    {
      name: 'Rosa Maria das Mercês',
      titleRole: 'Quituteira e Informante da Prainha',
      appearance: 'Saia rodada de algodão listado, pano da Costa nos ombros e memória afiada.',
    },
    {
      name: 'Sebastião "Gavião" Ribeiro',
      titleRole: 'Barqueiro do Trapiche',
      appearance: 'Camisa aberta ao peito, faca curta na faixa e olhos semicerrados pelo sol.',
    },
    {
      name: 'Cosme Velho da Imprensa',
      titleRole: 'Oficial Tipógrafo',
      appearance: 'Avental de couro sujo de chumbo, fala rápida e bolsos cheios de panfletos.',
    },
    {
      name: 'Cabo Ezequiel Moura',
      titleRole: 'Ronda da Intendência Geral',
      appearance: 'Uniforme desbotado, alabarda pesada e lanterna de chifre amassada.',
    },
  ],
  estrangeiros: [
    {
      name: 'Lt. Alistair MacLeod',
      titleRole: 'Oficial de Ligação da Marinha Real Britânica',
      appearance: 'Casaca azul-real impecável, sotaque escocês seco e caderno de cifras cifrado.',
    },
    {
      name: 'Jean-Baptiste Moreau',
      titleRole: 'Relojoeiro e Suposto Emissário de Paris',
      appearance: 'Lente de joalheiro no bolso do colete, gestos refinados e cheiro de lavanda.',
    },
    {
      name: 'Don Esteban Valdivia',
      titleRole: 'Comerciante de Prata do Rio da Prata',
      appearance: 'Capa escura de viagem, botas de montaria e patacões espanhóis na algibeira.',
    },
    {
      name: 'Dr. Giovanni Bellini',
      titleRole: 'Naturalista e Gravador Veneziano',
      appearance: 'Chapéu de abas largas, pasta de desenhos a carvão e pronúncia cantada.',
    },
    {
      name: 'Mr. Samuel Whitmore',
      titleRole: 'Agente Consular Inglês',
      appearance: 'Sobretudo de lã inglesa apesar do calor, cachimbo apagado e modos frios.',
    },
  ],
};

const LOCATIONS_1808: Record<LocationKind1808, string[]> = {
  cais: [
    'Trapiche do Cais sob névoa salgada: barris de bacalhau e caixotes da Real Fazenda empilhados entre poças de óleo e piche. Marinheiros descarregam à luz trêmula de tochas enquanto escaleres ingleses patrulham silenciosos ao largo.',
    'Cais de Belém / Prainha ao cair da noite: o cheiro de salmoura mistura-se ao fumo de rolo e suor. Guardas aduaneiros conferem salvos-condutos com lanternas de sebo enquanto sombras deslizam atrás das pilhas de cordame.',
  ],
  taverna: [
    'Estalagem da Cruz Quebrada: vigas enegrecidas por lamparinas de óleo de baleia, mesas de pinho riscadas por navalhas e cheiro acre de aguardente de cana. Um marujo dedilha viola num canto enquanto oficiais cochicham sobre cargas extraviadas.',
    'Taberna do Arco do Teles: meia-luz abafada, garrafas de vinho do Porto cobertas de pó e balcão úmido. Cada vez que a porta range, conversas morrem de súbito e olhares medem os recém-chegados.',
  ],
  corte: [
    'Antecâmara do Paço: tapeçarias apressadamente desencaixotadas de Lisboa cobrem paredes úmidas de cal. Castiçais de prata iluminam lacres partidos sobre escrivaninhas de jacarandá; criados sussurram intrigas entre reverências rígidas.',
    'Salão das Audiências Reservadas: ar perfumado com água-de-colônia e rapé, disfarçando o calor tropical. Mapas do Prata e despachos com selo carmesim repousam sob o olhar atento de secretários de Estado.',
  ],
  viela: [
    'Beco estreito calçado de pedras irregulares e esgoto a céu aberto: sobrados de taipa com rótulas de madeira entreabertas deixam escapar frestas de vela e olhares curiosos. O sino distante marca a ronda da Intendência de Polícia.',
    'Ladeira íngreme cercada por muros caiados e bananeiras na penumbra: passos ecoam nas lajes úmidas após a garoa, e um pano vermelho pendurado numa janela indica ponto de recados clandestinos.',
  ],
  convento: [
    'Claustro do Convento em penumbra: arcadas de pedra fria refletem a chama solitária de círios votivos. O cheiro de cera de abelha e livros antigos de pergaminho preenche o ar, quebrado apenas pelo farfalhar distante de hábitos.',
    'Sacristia e Arquivo Eclesiástico: armários pesados de jacarandá guardam livros de batismo, testamentos lacrados e cartas vindas do Reino sem registro alfandegário.',
  ],
};

const RUMOR_HOOKS_1808: Array<{
  title: string;
  hook: string;
  suggestedNpc: string;
}> = [
  {
    title: 'Carregamento Trocado na Alfândega',
    hook: 'Três caixotes marcados como "Livros Devotos da Ajuda" pesavam muito mais que papel e foram retirados de madrugada por um escaler sem bandeira.',
    suggestedNpc: 'Escrivão da Mesa Grande (subornado com dobrões espanhóis)',
  },
  {
    title: 'A Lista dos Afrancesados',
    hook: 'Um caderno de capa verde com nomes de fidalgos que trocaram cartas com o General Junot circula em segredo; quem o detém exige proteção ou ouro para calar.',
    suggestedNpc: 'Dama de companhia endividada buscando salvo-conduto',
  },
  {
    title: 'Tipos de Chumbo Clandestinos',
    hook: 'Antes mesmo da Imprensa Régia funcionar, alguém imprimiu um pasquim anônimo denunciando desvios no Tesouro Real — e a tinta ainda cheira a óleo de linhaça fresco.',
    suggestedNpc: 'Tipógrafo foragido escondido nos fundos de uma botica',
  },
  {
    title: 'O Sinete Falso da Chancelaria',
    hook: 'Foram encontrados dois salvo-condutos idênticos assinados pelo mesmo ministro, mas um deles traz uma minúscula falha no brasão das quinas.',
    suggestedNpc: 'Gravador de metais que recebeu uma encomenda às escuras',
  },
  {
    title: 'Reunião Secreta sob a Regra do Véu',
    hook: 'Serviçais juram que um oficial ferido procurou uma benzedeira no morro levando uma caixa de prata fria ao toque, seguida de perto por agentes britânicos.',
    suggestedNpc: 'Curandeira respeitada que guarda segredos de duas casas rivais',
  },
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function generate1808GmOutput(
  generatorType: 'names' | 'location' | 'rumor',
  subType?: string
): {
  title: string;
  content: string;
  npcDraft?: { name: string; titleRole: string; appearance: string; hiddenGoal: string };
} {
  if (generatorType === 'names') {
    const cls = (
      subType && subType in NAMES_1808 ? subType : 'nobreza'
    ) as SocialClass1808;
    const pool = [...NAMES_1808[cls]];
    const picked = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    const primary = picked[0];

    return {
      title: `Nomes Históricos (${cls.toUpperCase()})`,
      content: picked
        .map((p, idx) => `${idx + 1}. ${p.name} — ${p.titleRole}\n   Aparência: ${p.appearance}`)
        .join('\n\n'),
      npcDraft: {
        name: primary.name,
        titleRole: primary.titleRole,
        appearance: primary.appearance,
        hiddenGoal: 'Proteger seus interesses durante a turbulência de 1808.',
      },
    };
  }

  if (generatorType === 'location') {
    const loc = (
      subType && subType in LOCATIONS_1808 ? subType : 'cais'
    ) as LocationKind1808;
    const desc = pickRandom(LOCATIONS_1808[loc]);
    return {
      title: `Ambientação de 1808 (${loc.toUpperCase()})`,
      content: desc,
    };
  }

  const rumor = pickRandom(RUMOR_HOOKS_1808);
  return {
    title: rumor.title,
    content: `${rumor.hook}\n\nSugestão de ligação: ${rumor.suggestedNpc}.`,
    npcDraft: {
      name: rumor.suggestedNpc.split('(')[0].trim(),
      titleRole: 'Contato envolvido no rumor',
      appearance: 'Discreto, atento aos arredores e pouco dado a longas conversas.',
      hiddenGoal: rumor.hook,
    },
  };
}

export function buildDeterministicRecap(ctx: RecapContextPayload): StructuredRecap {
  const recentEntries = ctx.entries.slice(-12);
  const whatHappened: string[] = [];

  for (const entry of recentEntries) {
    const actor = entry.characterName || entry.authorName;
    const cleanText = entry.textContent.replace(/\s+/g, ' ').trim();
    const snippet = cleanText.length > 130 ? `${cleanText.slice(0, 127)}...` : cleanText;

    if (entry.type === 'roll_request') {
      whatHappened.push(`Pedido de teste emitido por ${actor}: ${snippet}`);
    } else if (entry.type === 'dice_roll' && entry.diceTotal !== undefined) {
      whatHappened.push(
        `${actor} agiu e rolou 3d6 (Total ${entry.diceTotal}): "${snippet}"`
      );
    } else if (entry.type === 'system_event') {
      whatHappened.push(`[Evento] ${snippet}`);
    } else if (entry.type === 'audio_turn') {
      whatHappened.push(`${actor} enviou turno em áudio: "${snippet}"`);
    } else if (snippet) {
      whatHappened.push(`${actor}: "${snippet}"`);
    }
  }

  if (whatHappened.length === 0) {
    whatHappened.push(
      ctx.openingNarrative
        ? `Abertura do capítulo "${ctx.chapterTitle}": ${ctx.openingNarrative.slice(0, 180)}`
        : `O capítulo "${ctx.chapterTitle}" acaba de começar e aguarda as primeiras ações da comitiva.`
    );
  }

  const cluesDiscovered =
    ctx.publicClues.length > 0
      ? ctx.publicClues.slice(-6).map((c) => `${c.title} (${c.category.toUpperCase()})`)
      : ['Nenhuma pista foi afixada no Mural Público até o momento.'];

  const lastEntry = recentEntries[recentEntries.length - 1];
  const currentSituation = lastEntry
    ? `Última movimentação registrada por ${lastEntry.characterName || lastEntry.authorName}: "${lastEntry.textContent.slice(0, 140)}${lastEntry.textContent.length > 140 ? '...' : ''}"`
    : `A cena "${ctx.chapterTitle}" está aberta para o próximo turno dos investigadores.`;

  return {
    whatHappened: whatHappened.slice(-6),
    cluesDiscovered,
    currentSituation,
  };
}
