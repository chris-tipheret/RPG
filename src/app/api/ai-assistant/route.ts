import { NextRequest, NextResponse } from 'next/server';
import {
  buildDeterministicRecap,
  generate1808GmOutput,
  RecapContextPayload,
} from '@/lib/ai/generators1808';

interface OracleContextPayload {
  campaignTitle: string;
  historicalPeriod: string;
  eraPresetId?: string;
  characters: Array<{ name: string; concept: string }>;
  npcs: Array<{ name: string; role: string }>;
  clues: Array<{ title: string; category: string }>;
  connectionsCount?: number;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

interface AIAssistantRequestBody {
  mode: 'historian' | 'handout' | 'npc_helper' | 'recap' | 'gm_generator' | 'oracle_chat';
  prompt?: string;
  historicalPeriod?: string;
  npcContext?: {
    name: string;
    role: string;
    goal: string;
    limit: string;
  };
  recapContext?: RecapContextPayload;
  oracleContext?: OracleContextPayload;
  generatorType?: 'names' | 'location' | 'rumor';
  generatorSubType?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: AIAssistantRequestBody = await req.json();
    const {
      mode,
      prompt = '',
      historicalPeriod = '1808 (A Fuga da Corte Portuguesa para o Brasil)',
      npcContext,
      recapContext,
      oracleContext,
      generatorType = 'names',
      generatorSubType,
    } = body;

    if (mode === 'oracle_chat' && oracleContext) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey && prompt.trim()) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
          const historyText = (oracleContext.history || [])
            .map((h) => `${h.role === 'user' ? 'Mestre' : 'Oráculo'}: ${h.content}`)
            .join('\n');
          const castText = oracleContext.characters
            .map((c) => `${c.name} (${c.concept})`)
            .join(', ');
          const npcsText = oracleContext.npcs
            .map((n) => `${n.name} (${n.role})`)
            .join(', ');
          const cluesText = oracleContext.clues
            .map((c) => `${c.title} [${c.category}]`)
            .join(', ');

          const geminiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Você é o Oráculo de Anansi, co-criador de RPG histórico investigativo brasileiro (sistema 3d6).
Campanha: "${oracleContext.campaignTitle}" | Época: "${oracleContext.historicalPeriod}"
Elenco de PJs: ${castText || 'Nenhum ainda'}
NPCs atuais: ${npcsText || 'Nenhum ainda'}
Pistas no mural: ${cluesText || 'Nenhuma ainda'}
Fios na Teia: ${oracleContext.connectionsCount ?? 0}

Histórico recente:
${historyText}

Pedido atual do Mestre: ${prompt}

Responda EXCLUSIVAMENTE em JSON válido com esta estrutura:
{
  "reply": "Resposta objetiva, inspiradora e fiel à época em português (máximo 2 parágrafos).",
  "suggestions": {
    "npc": { "name": "Nome completo de época", "titleRole": "Ofício/Papel", "appearance": "1 frase visual", "hiddenGoal": "Objetivo oculto" },
    "thread": { "label": "Rótulo curto de conexão para a Teia", "color": "gold" | "crimson" | "amber", "isSecret": true },
    "quality": { "name": "Nome da Qualidade (+1)", "shortDesc": "Quando concede +1 no teste 3d6" },
    "noteExcerpt": "Resumo curto de 1-2 linhas para salvar no rascunho privado do Mestre"
  }
}
Inclua dentro de "suggestions" apenas os campos relevantes ao pedido do Mestre (por exemplo, sempre inclua noteExcerpt e pelo menos 1 item acionável).`,
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.65,
                maxOutputTokens: 900,
                responseMimeType: 'application/json',
              },
            }),
          });

          if (geminiRes.ok) {
            const data = await geminiRes.json();
            const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (generatedText) {
              const parsed = JSON.parse(generatedText);
              if (parsed.reply) {
                return NextResponse.json({
                  content: String(parsed.reply),
                  suggestions: parsed.suggestions || undefined,
                  isSimulated: false,
                });
              }
            }
          }
        } catch {
          // Fallback determinístico logo abaixo
        }
      }

      const fallback = buildOracleFallback(prompt, oracleContext);
      return NextResponse.json({
        content: fallback.content,
        suggestions: fallback.suggestions,
        isSimulated: true,
      });
    }

    if (mode === 'recap' && recapContext) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
          const turnsPreview = recapContext.entries
            .slice(-15)
            .map(
              (e) =>
                `- ${e.characterName || e.authorName} (${e.type}${
                  e.diceTotal !== undefined ? `, total ${e.diceTotal}` : ''
                }): ${e.textContent}`
            )
            .join('\n');
          const cluesPreview = recapContext.publicClues
            .map((c) => `- ${c.title} [${c.category}]: ${c.content}`)
            .join('\n');

          const geminiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Resuma de forma objetiva e atmosférica (em português) o estado atual desta crônica de RPG histórico (${historicalPeriod}) para um jogador que ficou dias sem acessar.
Responda EXCLUSIVAMENTE em JSON válido:
{
  "whatHappened": ["tópico curto 1", "tópico curto 2", "..."],
  "cluesDiscovered": ["pista ou descoberta 1", "..."],
  "currentSituation": "1 ou 2 frases resumindo o momento exato atual da cena"
}

Crônica: ${recapContext.campaignTitle} | Capítulo: ${recapContext.chapterTitle}
Abertura: ${recapContext.openingNarrative || ''}
Últimos turnos públicos:
${turnsPreview || '(Sem turnos recentes)'}
Pistas no Mural Público:
${cluesPreview || '(Nenhuma pista pública ainda)'}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 700,
                responseMimeType: 'application/json',
              },
            }),
          });

          if (geminiRes.ok) {
            const data = await geminiRes.json();
            const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (generatedText) {
              const parsed = JSON.parse(generatedText);
              if (Array.isArray(parsed.whatHappened) && parsed.currentSituation) {
                return NextResponse.json({
                  recap: {
                    whatHappened: parsed.whatHappened,
                    cluesDiscovered: Array.isArray(parsed.cluesDiscovered)
                      ? parsed.cluesDiscovered
                      : [],
                    currentSituation: String(parsed.currentSituation),
                  },
                  isSimulated: false,
                });
              }
            }
          }
        } catch {
          // Fallback determinístico logo abaixo
        }
      }

      return NextResponse.json({
        recap: buildDeterministicRecap(recapContext),
        isSimulated: true,
      });
    }

    if (mode === 'recap') {
      return NextResponse.json(
        { error: 'Contexto de resumo ausente.' },
        { status: 400 }
      );
    }

    if (mode === 'gm_generator') {
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
          const promptDesc =
            generatorType === 'names'
              ? `Gere 3 nomes oitocentistas verossímeis para o Brasil/Lisboa de 1808 na classe social "${generatorSubType || 'nobreza'}", com ocupação e aparência breve.`
              : generatorType === 'location'
              ? `Gere uma descrição sensorial curta (máx 4 linhas) de um local histórico de 1808 do tipo "${generatorSubType || 'cais'}" no Rio de Janeiro ou Lisboa.`
              : `Gere 1 gancho de rumor investigativo curto para uma mesa de RPG em 1808 com ligação a um NPC suspeito.`;

          const geminiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Você é um assistente histórico de RPG ambientado em ${historicalPeriod}. ${promptDesc}
Responda em JSON válido:
{
  "title": "Título curto",
  "content": "Texto pronto para o Mestre usar ou copiar",
  "npcName": "Nome sugerido opcional (se aplicável)",
  "npcRole": "Ocupação opcional",
  "npcAppearance": "Aparência breve opcional",
  "npcGoal": "Objetivo secreto curto opcional"
}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.8,
                maxOutputTokens: 500,
                responseMimeType: 'application/json',
              },
            }),
          });

          if (geminiRes.ok) {
            const data = await geminiRes.json();
            const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (generatedText) {
              const parsed = JSON.parse(generatedText);
              if (parsed.title && parsed.content) {
                return NextResponse.json({
                  generated: {
                    title: String(parsed.title),
                    content: String(parsed.content),
                    npcDraft: parsed.npcName
                      ? {
                          name: String(parsed.npcName),
                          titleRole: String(parsed.npcRole || 'Figura de 1808'),
                          appearance: String(parsed.npcAppearance || ''),
                          hiddenGoal: String(parsed.npcGoal || ''),
                        }
                      : undefined,
                  },
                  isSimulated: false,
                });
              }
            }
          }
        } catch {
          // Fallback determinístico logo abaixo
        }
      }

      return NextResponse.json({
        generated: generate1808GmOutput(generatorType, generatorSubType),
        isSimulated: true,
      });
    }

    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: 'O prompt não pode ser vazio.' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
      try {
        let systemInstruction = '';
        const isHandout = mode === 'handout';

        if (mode === 'historian') {
          systemInstruction = `Você é um historiador sênior especialista em História do Brasil e do mundo luso-brasileiro para RPG de mesa histórico. O período da campanha é: "${historicalPeriod}".
REGRAS RÍGIDAS DE PRECISÃO:
1. NUNCA invente fatos históricos, datas, tratados ou personagens reais. Se não tiver certeza de um detalhe histórico específico, admita claramente a incerteza ("Não há registro histórico seguro sobre...").
2. Separe SEMPRE sua resposta em duas seções explícitas:
   [Fato Histórico] — o que está documentado na historiografia real.
   [Ficção / Bastidor] — sugestões dramáticas ou ganchos para a mesa de RPG.
3. REGRA DO VÉU HISTÓRICO: Se o Mestre consultar elementos de mitologia brasileira, sincretismo religioso, benzeduras ou rituais sutis, sugira interpretações ambíguas que admitam tanto uma leitura espiritual/cultural quanto uma explicação racional/naturalista.
Seja conciso (máximo de 3 parágrafos objetivos).`;
        } else if (isHandout) {
          systemInstruction = `Você é um arquivista e dramaturgo de documentos históricos para RPG. O período é: "${historicalPeriod}".
Redija um handout em linguagem crível da época (carta, documento oficial, retrato, objeto ou anotação clandestina) e sugira um prompt visual para gerar/ilustrar a imagem do artefato.
Responda EXCLUSIVAMENTE em JSON válido com as seguintes chaves:
{
  "title": "Título curto do documento/pista",
  "category": "carta" | "documento" | "retrato" | "objeto" | "anotacao",
  "content": "Texto de época do documento ou descrição do achado",
  "historicalNote": "Nota breve separando o contexto histórico real do elemento de ficção",
  "imagePrompt": "Prompt visual detalhado (textura de pergaminho, tinta ferrogálica, selo de cera, iluminação)"
}`;
        } else if (mode === 'npc_helper') {
          systemInstruction = `Você é um assistente de atuação para coxia de RPG sob "COLEIRA CURTA".
REGRA DE OURO: Você NÃO substitui o Mestre. Respeite ESTRITAMENTE o objetivo e os limites definidos abaixo, sem revelar segredos proibidos.
Responda em NO MÁXIMO 1 PARÁGRAFO CURTO, contendo apenas a fala direta do NPC no tom da época e uma breve reação corporal.
Dados do NPC: Nome: ${npcContext?.name || 'Oficial de Bordo'}, Cargo: ${npcContext?.role || 'Tripulante'}, Objetivo: ${npcContext?.goal || 'Manter a ordem'}, Limite Estrito do Mestre: ${npcContext?.limit || 'Não revelar segredos da corte'}.`;
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

        const geminiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemInstruction}\n\nPedido do Mestre: ${prompt}` }],
              },
            ],
            generationConfig: {
              temperature: isHandout ? 0.6 : 0.5,
              maxOutputTokens: 1000,
              ...(isHandout ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        });

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (generatedText) {
            if (isHandout) {
              try {
                const parsed = JSON.parse(generatedText);
                const formatted = `1. TÍTULO: ${parsed.title || 'Documento Histórico'}\n2. CATEGORIA: ${parsed.category || 'documento'}\n3. TEXTO DE ÉPOCA:\n"${parsed.content || ''}"\n4. NOTA HISTÓRICA: ${parsed.historicalNote || ''}\n5. PROMPT VISUAL: ${parsed.imagePrompt || ''}`;
                return NextResponse.json({
                  content: formatted,
                  structured: {
                    title: parsed.title || 'Documento Histórico',
                    category: ['carta', 'documento', 'retrato', 'objeto', 'anotacao'].includes(parsed.category)
                      ? parsed.category
                      : 'documento',
                    content: parsed.content || '',
                    historicalNote: parsed.historicalNote || '',
                    imagePrompt: parsed.imagePrompt || '',
                  },
                  isSimulated: false,
                });
              } catch {
                // Se o modelo não retornar JSON estrito, retorna texto bruto
              }
            }
            return NextResponse.json({
              content: generatedText,
              isSimulated: false,
            });
          }
        }
      } catch (geminiError) {
        console.warn('Erro na chamada ao Gemini API, alternando para fallback simulado:', geminiError);
      }
    }

    if (mode === 'oracle_chat') {
      return NextResponse.json({ error: 'Contexto do Oráculo ausente.' }, { status: 400 });
    }

    // Fallback Simulado Rico e Especializado em 1808 (Suporte a 5+ Jogadores)
    const simulatedResponse = generateSimulated1808Response(mode, prompt, npcContext);
    const simulatedStructured =
      mode === 'handout'
        ? {
            title: 'Despacho Reservado de Bordo',
            category: 'documento' as const,
            content: simulatedResponse,
            historicalNote:
              '[Fato Histórico] A transferência da corte em 1807–1808 gerou ordens apressadas entre Belém e o Atlântico. [Ficção / Bastidor] Documento adaptado para investigação em mesa.',
            imagePrompt:
              'Pergaminho envelhecido de 1808 com tinta ferrogálica, dobra marcada e selo de cera carmesim partido, luz de lampião a óleo.',
          }
        : undefined;

    return NextResponse.json({
      content: simulatedResponse,
      ...(simulatedStructured ? { structured: simulatedStructured } : {}),
      isSimulated: true,
      note: 'Modo Simulado — configure GEMINI_API_KEY no .env.local para ativar IA ao vivo.',
    });
  } catch (error: any) {
    console.error('Erro na rota /api/ai-assistant:', error);
    return NextResponse.json(
      { error: 'Falha interna ao processar consulta da coxia.' },
      { status: 500 }
    );
  }
}

function generateSimulated1808Response(
  mode: 'historian' | 'handout' | 'npc_helper',
  prompt: string,
  npcContext?: { name: string; role: string; goal: string; limit: string }
): string {
  const p = prompt.toLowerCase();

  if (mode === 'historian') {
    // Consulta sobre os 5 Personagens / Investigadores Jogáveis
    if (
      p.includes('personagen') ||
      p.includes('elenco') ||
      p.includes('investigador') ||
      p.includes('jogador') ||
      p.includes('mateus') ||
      p.includes('helena') ||
      p.includes('joaquim') ||
      p.includes('beatriz') ||
      p.includes('vicente')
    ) {
      return `Elenco dos 5 Investigadores da Nau Príncipe Real (1807–1808):
1. Mateus Ferraz (Aprendiz de Tipógrafo | Investigação +2): Embarcou escondendo tipos de bronze da futura Imprensa Régia. Viu em Belém um oficial receber moedas francesas de Junot.
2. Helena Vasconcelos (Cirurgiã e Boticária | Lábia +2): Trata as damas com a cabeça rapada por piolhos e guarda no estojo cirúrgico uma carta maçônica lacrada para a Bahia.
3. Joaquim da Nóbrega (Piloto-Sota da Esquadra | Navegação +2): Conhece as correntes da Madeira e a rota para Salvador. Pressionado por oficiais ingleses para entregar cartas náuticas do Prata.
4. Dona Beatriz de Alencastro (Dama de Companhia e Copista | Furtividade +2): Acesso aos aposentos de Carlota Joaquina. Decorou a cifra secreta do Conde da Barca e oculta um camafeu comprometedor.
5. Frei Vicente do Desterro (Capelão e Arquivista | Erudição +2): Ajudou a encaixotar os 60 mil volumes da Real Biblioteca na Ajuda e salvou no breviário um panfleto proibido de Hipólito da Costa.`;
    }

    // Consulta sobre o Homem dos Óculos Redondos (Dr. Eusébio Vandelli)
    if (
      p.includes('eusebio') ||
      p.includes('vandelli') ||
      p.includes('óculos') ||
      p.includes('conspira') ||
      p.includes('afrancesado') ||
      p.includes('solvente')
    ) {
      return `O Suspeito Central: Dr. Eusébio Vandelli de Castelo-Branco:
- Perfil: Médico-herborista da comitiva da Infanta Dona Carlota Joaquina e discípulo direto do célebre naturalista italiano Domingos Vandelli (diretor do Real Jardim Botânico da Ajuda). Anda de casaca verde-garrafa com cheiro de cânfora e óculos redondos de aro escuro.
- Conexão Histórica: Seu mentor, Domingos Vandelli, era ligado à intelligentsia ilustrada de Coimbra e foi preso em 1810 na 'Setembrizada' como conspirador simpatizante dos franceses.
- O Crime a Bordo: Eusébio utiliza solventes de óleo de amêndoas amargas e terebintina para amolecer lacres de cera sem romper os fios de seda da chancelaria régia. Foi aliciado por emissários parisienses para furtar do Caixote nº 9 as minutas secretas dos acordos com George Canning e os mapas confidenciais das minas ultramarinas.`;
    }

    // Moedas e Economia da Travessia
    if (p.includes('moeda') || p.includes('dinheiro') || p.includes('pagamento') || p.includes('suborno')) {
      return `Sistema Monetário e Subornos em 1808:
- 1 vintém = 20 réis (comprava um trago de aguardente de cana ou fumo de rolo entre os marujos).
- 1 tostão = 100 réis (uma ração extra de biscoito ou sopa rala no cais de Belém).
- 1 pataca = 320 réis (moeda de prata colonial de grande circulação em Salvador e no Rio).
- 1 cruzado = 400 réis (diária de um mestre carpinteiro naval ou calafate).
- 1 dobrão de ouro = até 24.000 réis (moeda régia pesada em ouro de Minas Gerais).
Subornos a bordo e espionagem eram pagos discretamente em 'pesos de ocho' (patacões de prata espanhola) ou luíses de ouro franceses ocultos no forro das casacas ou dentro de frascos de meaim.`;
    }

    // Selos, Lacres e Criptografia
    if (p.includes('selo') || p.includes('lacre') || p.includes('cera') || p.includes('carta') || p.includes('papel') || p.includes('cifra')) {
      return `Chancelaria, Correspondência e Cifras Diplomáticas (1808):
- Lacre Régio: A Secretaria de Estado usava cera carmesim prensada com anéis sinetes ou prensas de latão de D. João. Para correspondências de segurança máxima, trançava-se um fio de seda negra sob a cera derretida.
- Espionagem Postal: O uso de vapores quentes de amêndoas amargas amolecia a cera, permitindo que a carta fosse lida e resselada sem fratura evidente.
- Cifras e Tintas Simpáticas: O Conde da Barca utilizava um sistema próprio de substituição polialfabética inspirado em cifras francesas. Bilhetes secretos usavam sumo de limão ou leite que só revelavam o texto quando a folha era aquecida na chama de uma vela de sebo.`;
    }

    // Caixote nº 9 e a Real Biblioteca
    if (p.includes('caixote') || p.includes('biblioteca') || p.includes('barca') || p.includes('livro') || p.includes('manuscrito')) {
      return `O Acervo da Real Biblioteca e o Mistério do Caixote nº 9:
- Resgate no Cais de Belém: Entre 27 e 29 de novembro de 1807, o Conde da Barca e os guardas da Real Biblioteca encaixotaram às pressas mais de 60 mil volumes no Palácio da Ajuda, incluindo a Bíblia de Mogúncia e prelos tipográficos completos.
- O que há no Caixote nº 9: Manuscritos diplomáticos ultrassecretos (Tratado de Madri de 1750, demarcações de Santo Ildefonso de 1777, mapas fluviais do Guaporé e da Bacia do Prata) e despachos confidenciais trocados com Napoleão e Talleyrand.
- A Tensão: Se esses papéis caírem em mãos dos oficiais da escolta britânica de Sir Sidney Smith, a duplicidade da diplomacia portuguesa será exposta, justificando uma intervenção militar inglesa no comando da frota.`;
    }

    // Rotas, Navegação e a Dispersão da Frota
    if (p.includes('rota') || p.includes('salvador') || p.includes('bahia') || p.includes('rio') || p.includes('navega') || p.includes('tormenta') || p.includes('tempestade')) {
      return `A Tempestade de 9 de Dezembro de 1807 e a Rota da Esquadra:
- A Dispersão: Ao sudoeste da Ilha da Madeira, um temporal quebrou mastros e espalhou os 15 navios de guerra e dezenas de mercantes.
- Destinos Divergentes: A nau Príncipe Real (levando Dom João) perdeu o contato com as demais e teve seu leme avariado, o que forçou o desembarque em Salvador da Bahia em 22 de janeiro de 1808 (onde foi assinada a Carta Régia de Abertura dos Portos). Já a nau Afonso de Albuquerque (onde viajava D. Carlota Joaquina e as princesas) aportou diretamente no Rio de Janeiro.
- As Correntes: O piloto Joaquim da Nóbrega precisa equilibrar as ordens de Dom João, a fúria das vagas do Atlântico e a intromissão dos oficiais ingleses da fragata Marlborough que queriam forçar a ida direta ao Rio.`;
    }

    // Cotidiano, Piolhos e Doenças
    if (p.includes('comida') || p.includes('água') || p.includes('doença') || p.includes('navio') || p.includes('piolho')) {
      return `Cotidiano Abafado da Nau Príncipe Real:
- Superlotação: Concebida para 700 tripulantes, acomodava mais de 1.100 nobres, criados e marinheiros jogados entre canhões e paióis.
- Alimentos e Água: Biscoito duro com gorgulhos, toucinho rançoso e meio quartilho (~350ml) diário de água lodosa com cheiro de ovo podre.
- Epidemia de Piolhos: A infestação foi tão violenta que Dona Carlota Joaquina e suas damas tiveram de raspar a cabeça até o couro e cobrir-se com turbantes de lençol untados com banha e enxofre. Ao chegarem a Salvador, as mulheres locais julgaram que os turbantes eram a última moda de Paris e também rasparam os cabelos!`;
    }

    return `Contexto Geral de 1808 (A Fuga da Corte para o Brasil):
Em novembro de 1807, a corte de Dom João VI embarcou no Tejo fugindo das tropas francesas do General Junot sob escolta da esquadra britânica de Sir William Sidney Smith.
A bordo da nau capitânia Príncipe Real, 1.100 passageiros convivem em meio a tempestades atlânticas, racionamento e conspirações secretas entre partidários de Napoleão (afrancesados), defensores do controle britânico e lealistas da Coroa. O sumiço do Caixote nº 9 da Real Biblioteca ameaça desestabilizar a travessia antes da chegada ao Brasil.`;
  }

  if (mode === 'handout') {
    if (p.includes('livro') || p.includes('quarto') || p.includes('vigilia') || p.includes('diario') || p.includes('marujo')) {
      return `### TÍTULO DO DOCUMENTO
Extrato do Livro de Quarto da Vigília do Cão — Nau Príncipe Real

### TIPO
documento

### TEXTO DE ÉPOCA
"Aos nove dias de Dezembro da Graça de 1807, pela vigília das três horas da madrugada, fustigando o mar vagas alterosas pela amurada de bombordo.
Fica registrado que desceu ao convés de baterias um cavalheiro de casaca escura e óculos redondos de prata, acompanhado por dois marinheiros que carregavam um baú forrado de oleado alcatroado. Indagado pelo cabo da guarda, exibiu alvará com sinete da Chancelaria e declarou transportar 'herbários secos da Real Quinta'. Os sentinelas do paiol de popa foram dispensados por três quartos de hora sob protesto do mestre-carpinteiro."

### NOTA HISTÓRICA DO MESTRE
Os livros de quarto náuticos eram os registros mais sagrados a bordo. Adulterações ou ordens verbais de fidalgos para dispensar sentinelas eram práticas recorrentes de nobres que desdenhavam a autoridade militar dos marinheiros.

### PROMPT VISUAL SUGERIDO
"Folha pautada à mão com tinta nanquim desbotada, papel de trapo com manchas circulares de azeite de lamparina e salitre seco, cantos puídos pelo manuseio."`;
    }

    if (p.includes('cifra') || p.includes('carta') || p.includes('limão') || p.includes('segredo') || p.includes('bilhete')) {
      return `### TÍTULO DO DOCUMENTO
Bilhete Cifrado em Tinta Oculta — Resgatado sob o Beliche da Enfermaria

### TIPO
carta

### TEXTO DE ÉPOCA
"Au Citoyen V...
Le grain a été semé à Belém avant le départ de la flotte. La cargaison numéro neuf contient les cartes du Rio de la Plata et les engagements de Lisbonne avec le Cabinet de Londres. Veillez à ce que les scellés soient levés avant la relâche de Bahia. Les nôtres attendent le signal au large des Canaries sous pavillon neutre.
N'ayez confiance ni dans les prêtres ni dans les chirurgiens de bord."

### NOTA HISTÓRICA DO MESTRE
A rede de correspondência afrancesada utilizava com frequência mensagens em francês disfarçadas sob tratados botânicos ou anotações médicas, já que muitos intelectuais portugueses eram fluentes no idioma e correspondiam-se com a Academia de Ciências de Paris.

### PROMPT VISUAL SUGERIDO
"Pequeno pedaço retangular de pergaminho amarelado, dobrado em quatro partes com vincos fundos, escrito em caligrafia francesa elegante com tinta marrom acinzentada, bordas levemente tostadas como se tivesse sido aquecido sobre uma lamparina."`;
    }

    return `### TÍTULO DO DOCUMENTO
Despacho Sigiloso da Secretaria de Estado — Cais de Belém

### TIPO
documento

### TEXTO DE ÉPOCA
"Faço saber a quem este vir que por expressa ordem de Sua Alteza Real o Príncipe Regente, nenhum caixote contendo caracteres móveis, prelos de ferro ou folhas manuscritas da Real Oficina Tipográfica do Tejo poderá ser desembarcado ou transferido entre embarcações sem a rubrica testemunhada de três ministros d'Estado.
Aqueles que ocultarem papéis vindos de França ou que tentarem subtrair o registro de sesmarias e minas da Capitania das Minas Gerais incorrerão na pena de degredo perpétuo nas galés ultramarinas.
Lavrado ao vigésimo sétimo dia de Novembro de 1807, sob o ribombar da artilharia nos arredores de Sintra."

### NOTA HISTÓRICA DO MESTRE
António de Araújo e Azevedo (Conde da Barca) conseguiu de fato embarcar uma prensa completa e centenas de caixas de tipos tipográficos no navio 'Medusa', o que permitiu fundar a Imprensa Régia no Rio de Janeiro poucos meses depois de desembarcarem.

### PROMPT VISUAL SUGERIDO
"Folha de papel de trapo oitocentista amarelada, bordas carcomidas pela água do mar, caligrafia cursiva inclinada a tinta ferrogálica marrom-escura, vestígios de lacre carmesim quebrado no canto inferior direito."`;
  }

  if (mode === 'npc_helper') {
    const name = npcContext?.name?.toLowerCase() || '';
    const limit = npcContext?.limit || 'Não revelar a rota nem o paradeiro dos cofres';

    // Atuação para o Dr. Eusébio Vandelli ("Homem dos Óculos Redondos")
    if (name.includes('eusebio') || name.includes('óculos') || name.includes('vandelli') || p.includes('eusebio') || p.includes('óculos')) {
      return `**Atuação Sugerida para [Dr. Eusébio Vandelli de Castelo-Branco (Médico-Herborista da Comitiva de D. Carlota)]:**

*"Vossa mercê perdoe o sobressalto... Recolho apenas fungos e líquens que brotam na madeira úmida destas anteparas antes que o bolor destrua os espécimes. O mar é um curioso dissolvente de lealdades, não acha? Em Lisboa éramos nobres ou vassalos; aqui, no meio do salitre e dos vômitos da corte, somos todos náufragos partilhando o mesmo biscoito com gorgulhos. Se busca remédios para a mareação, procure a boticária Helena; mas se anda farejando o que estava guardado no paiol de popa... aconselho a guardar suas indagações para quando avistarmos a terra firme."*

*(Reação corporal: ajusta com o indicador a ponte de prata dos óculos redondos de aro escuro, ocultando o brilho dos olhos sob o reflexo da lamparina; com a outra mão, fecha sutilmente uma pasta de couro manchada de tinta ferrogálica e cravo-da-índia, mantendo o corpo bloqueando a passagem do corredor.)*

**Lembrete de Limite:** ${limit}`;
    }

    // Atuação para o Piloto Joaquim da Nóbrega
    if (name.includes('joaquim') || name.includes('piloto') || name.includes('navegador') || p.includes('joaquim') || p.includes('piloto')) {
      return `**Atuação Sugerida para [Joaquim da Nóbrega (Piloto-Sota da Nau Príncipe Real)]:**

*"Mantenha a voz baixa, que o vento nas adriças leva os segredos direto pro castelo de popa! O temporal da Madeira desbaratou a esquadra inteira e o leme da capitânia geme a cada arfada das ondas. O tenente inglês da fragata de escolta quer me enfiar goela abaixo cartas de marear britânicas para rumarmos direto ao Rio de Janeiro... Mas quem conhece as correntes do Cabo de Santo Agostinho sou eu. Se o caixote do ministro sumiu, procure entre quem tem chave de bronze e anel de fidalgo, não no meu quarto de navegação!"*

*(Reação corporal: limpa o salitre da barba com o punho encardido da dólmã azul, cravando a ponta do compasso de latão no mapa de navegação úmido estendido sobre o barril.)*

**Lembrete de Limite:** ${limit}`;
    }

    // Atuação para Dona Beatriz de Alencastro
    if (name.includes('beatriz') || name.includes('dama') || name.includes('alencastro') || p.includes('beatriz')) {
      return `**Atuação Sugerida para [Dona Beatriz de Alencastro (Dama de Companhia e Copista Cifrada)]:**

*"Fale mais baixo, pelas chagas de Cristo! As infantas acabaram de conciliar o sono após as dores terríveis da raspagem das cabeças e o unguento fétido de enxofre. Sei exatamente o que os cavalheiros cochicham perto das baterias sobre a correspondência secreta da senhora Dona Carlota. Não me tome por uma dama ingênua que só entende de rendas e orações: já transcrevi despachos de Estado suficientes para saber que uma palavra fora do lugar manda um homem para as masmorras de Luanda."*

*(Reação corporal: ajeita com altivez o turbante de linho branco que cobre sua cabeça rapada, cruzando os braços e deixando entrever no pulso a fita negra de onde pende uma miniatura em marfim com sinete secreto.)*

**Lembrete de Limite:** ${limit}`;
    }

    // Atuação para Frei Vicente do Desterro
    if (name.includes('vicente') || name.includes('frei') || name.includes('capelão') || p.includes('vicente') || p.includes('padre')) {
      return `**Atuação Sugerida para [Frei Vicente do Desterro (Capelão e Arquivista da Real Biblioteca)]:**

*"A paz de Deus esteja convosco, meu filho. O que fizemos no cais de Lisboa foi salvar a alma e a história de Portugal das garras de um Anticristo devorador. Passei três noites em claro na Ajuda amarrando caixotes de livros raros enquanto a artilharia inimiga ribombava ao longe. Se entre os tratados sagrados havia papéis que a fúria dos homens prefere queimar... que o Senhor me perdoe se minha caridade com o saber foi além da prudência dos reis."*

*(Reação corporal: segura com mãos trêmulas um pesado breviário com fecho de prata sobre o peito, olhando de relance para o fundo do corredor como se temesse a chegada dos esbirros da Inquisição.)*

**Lembrete de Limite:** ${limit}`;
    }

    // Atuação para o Conde da Barca
    if (name.includes('barca') || name.includes('antonio') || name.includes('ministro') || p.includes('conde da barca')) {
      return `**Atuação Sugerida para [António de Araújo e Azevedo (Conde da Barca)]:**

*"Basta de murmúrios! Nenhuma palavra sobre a ausência do caixote deve transpor a antepara desta câmara. Se Dom João souber que documentos da embaixada de Paris e as cartas do gabinete de Talleyrand sumiram sob minha guarda, a discórdia tomará esta esquadra antes de cruzarmos a linha do Equador. E se o Almirante Sidney Smith suspeitar de uma fração de traição, a Inglaterra tomará nossos navios sob pretexto de custódia. Encontrem os fólios antes do amanhecer!"*

*(Reação corporal: passa a mão pela testa suada, desabotoa o colarinho apertado da casaca diplomática e atira sobre a escrivaninha uma pena de ganso partida pela raiva.)*

**Lembrete de Limite:** ${limit}`;
    }

    // Padrão: Mestre Diogo (Contramestre)
    const defaultName = npcContext?.name || 'Mestre Diogo, Contramestre da Nau Príncipe Real';
    const defaultRole = npcContext?.role || 'Marinheiro veterano de cabotagem';

    return `**Atuação Sugerida para [${defaultName} (${defaultRole})]:**

*"Seu moço, o senhor fale baixo que as tábuas deste navio têm ouvidos e o vento do mar leva as palavras direto pro camarote do capitão. Eu só sei que o marujo da vigília das quatro bebeu da pipa errada e acordou atordoado com a chave do paiol caída ao lado do colchão. Se o caixote sumiu, foi levado com licença de fidalgo, não com gazua de marujo. Agora me deixe consertar esta adriça antes que o mestre-de-armas nos veja juntos."*

*(Reação corporal: cospe fumo mascado pelo portaló, olha desconfiado para os lados e aperta o cabo da faca na cinta, evitando encarar seus olhos.)*

**Lembrete de Limite:** ${limit}`;
  }

  return 'Consulta processada com sucesso no gabinete de época.';
}

function buildOracleFallback(prompt: string, ctx: OracleContextPayload) {
  const p = prompt.toLowerCase();
  const periodLower = `${ctx.historicalPeriod} ${ctx.eraPresetId || ''}`.toLowerCase();
  const firstPj = ctx.characters[0]?.name || 'o grupo';
  const firstClue = ctx.clues[0]?.title || 'o indício principal';

  const eraFlavor = periodLower.includes('xvi') || periodLower.includes('colônia')
    ? {
        npc: {
          name: 'Pero Góis da Costa',
          titleRole: 'Língua (Intérprete) e Feitor de Engenho',
          appearance: 'Gibão de couro salgado, colar de sementes e caderno de anotações em latim e tupi.',
          hiddenGoal: 'Negociar pau-brasil clandestino com navios normandos sem alertar o capitão-mor.',
        },
        quality: {
          name: 'Língua da Costa',
          shortDesc: '+1 ao negociar, traduzir ou ler rastros entre aldeias e feitorias.',
        },
      }
    : periodLower.includes('ouro') || periodLower.includes('xviii')
    ? {
        npc: {
          name: 'Alferes Silvério de Mendonça',
          titleRole: 'Ensaiador da Casa de Fundição',
          appearance: 'Casaca empoeirada de ocre, lupa de latão presa ao colete e dedos manchados de mercúrio.',
          hiddenGoal: 'Ocultar o desvio de arrobas de ouro em pó destinadas a uma irmandade secreta.',
        },
        quality: {
          name: 'Olho de Fundição',
          shortDesc: '+1 ao avaliar documentos fiscais, contrabando ou passagens pelas serras.',
        },
      }
    : periodLower.includes('cangaço') || periodLower.includes('república')
    ? {
        npc: {
          name: 'Telegrafista Raimundo Nonato',
          titleRole: 'Operador da Estação Ferroviária',
          appearance: 'Chapéu de palha surrado, óculos tortos e alicate de chumbo sempre no bolso.',
          hiddenGoal: 'Interceptar telegramas dos coronéis para avisar o bando antes das volantes.',
        },
        quality: {
          name: 'Código do Sertão',
          shortDesc: '+1 ao decifrar avisos, sobreviver na caatinga ou negociar com chefes locais.',
        },
      }
    : periodLower.includes('império') || periodLower.includes('regência')
    ? {
        npc: {
          name: 'Dona Henriqueta Vasconcelos',
          titleRole: 'Tipógrafa e Anfitriã de Salão',
          appearance: 'Xale de seda bordô, manchas de tinta nos punhos e leque com cifra discreta.',
          hiddenGoal: 'Proteger a prensa clandestina oculta nos porões de sua chácara.',
        },
        quality: {
          name: 'Voz dos Folhetins',
          shortDesc: '+1 ao plantar boatos, investigar a imprensa ou circular em salões políticos.',
        },
      }
    : {
        npc: {
          name: 'Escrivão Baltazar Mascarenhas',
          titleRole: 'Tabelião de Alfândega',
          appearance: 'Peruca desalinhada, capa úmida de maresia e molho de chaves de ferro.',
          hiddenGoal: 'Apagar o registro de desembarque de um passageiro sem salvo-conduto.',
        },
        quality: {
          name: 'Selo de Bastidores',
          shortDesc: '+1 ao falsificar, verificar selos oficiais ou obter passagem discreta.',
        },
      };

  if (p.includes('falha') || p.includes('complica')) {
    return {
      content: `Para uma **Falha com Gancho** envolvendo **${firstPj}** e *${firstClue}*:\nO teste atinge parcialmente o objetivo, mas deixa um rastro: alguém ligado a **${eraFlavor.npc.name}** presencia a cena das sombras e passa a cobrar um favor em silêncio.`,
      suggestions: {
        thread: {
          label: `Rastro comprometedor (${firstPj})`,
          color: 'crimson' as const,
          isSecret: true,
        },
        noteExcerpt: `Gancho de falha (${ctx.historicalPeriod}): ${eraFlavor.npc.name} testemunhou a ação de ${firstPj} perto de "${firstClue}".`,
      },
    };
  }

  return {
    content: `Para **${ctx.campaignTitle}** (*${ctx.historicalPeriod}*), aqui está uma peça pronta para tecer na sua mesa:\n• **NPC sugerido:** ${eraFlavor.npc.name} (${eraFlavor.npc.titleRole}) — ${eraFlavor.npc.appearance}\n• **Gancho com a Teia:** Conecte-o a *${firstClue}* e observe como **${firstPj}** reage quando descobrir seu objetivo oculto.`,
    suggestions: {
      npc: eraFlavor.npc,
      thread: {
        label: 'Vínculo clandestino descoberto',
        color: 'amber' as const,
        isSecret: true,
      },
      quality: eraFlavor.quality,
      noteExcerpt: `[Oráculo] ${eraFlavor.npc.name} (${eraFlavor.npc.titleRole}) — Objetivo: ${eraFlavor.npc.hiddenGoal}`,
    },
  };
}
