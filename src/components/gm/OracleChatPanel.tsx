'use client';

import React, { useState } from 'react';
import {
  CampaignNpc,
  Character,
  Clue,
  CustomRuleItem,
  HistoricalEraPresetId,
  WebNodeType,
  WebThreadColor,
} from '@/types/game';
import {
  Sparkles,
  Send,
  UserPlus,
  GitBranch,
  Award,
  FileText,
  Loader2,
  Check,
} from 'lucide-react';

export interface OracleSuggestionPayload {
  npc?: {
    name: string;
    titleRole: string;
    appearance: string;
    hiddenGoal: string;
  };
  thread?: {
    label: string;
    color: WebThreadColor;
    isSecret?: boolean;
  };
  quality?: {
    name: string;
    shortDesc: string;
  };
  noteExcerpt?: string;
}

interface OracleMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestions?: OracleSuggestionPayload;
  isSimulated?: boolean;
}

interface OracleChatPanelProps {
  campaignId: string;
  campaignTitle: string;
  historicalPeriod: string;
  eraPresetId?: HistoricalEraPresetId;
  characters: Character[];
  npcs: CampaignNpc[];
  clues: Clue[];
  connectionsCount?: number;
  onCreateNpc: (npc: Omit<CampaignNpc, 'id' | 'createdAt'>) => Promise<void>;
  onCreateWebThread?: (
    fromId: string,
    toId: string,
    label: string,
    meta: {
      fromType: WebNodeType;
      toType: WebNodeType;
      threadColor: WebThreadColor;
      isSecret?: boolean;
    }
  ) => Promise<void>;
  onAddCustomQuality?: (quality: CustomRuleItem) => Promise<void>;
  onAppendToGmNotes?: (text: string) => Promise<void>;
}

const QUICK_PROMPTS = [
  {
    label: 'Gerar NPC da época',
    prompt: 'Crie um NPC inédito desta época com aparência marcante, ofício e objetivo oculto.',
  },
  {
    label: 'Sugerir gancho de trama',
    prompt: 'Sugira um gancho de investigação conectando o elenco atual às pistas da mesa.',
  },
  {
    label: 'Criar fio na Teia',
    prompt: 'Proponha um fio narrativo oculto para conectar dois elementos da nossa Teia.',
  },
  {
    label: 'Criar qualidade temática',
    prompt: 'Sugira uma Qualidade mecânica (+1 quando aplicável) fiel à época da crônica.',
  },
  {
    label: 'Complicação para falha',
    prompt: 'Sugira uma complicação dramática (Falha com Gancho) que movimente a cena sem travar.',
  },
];

export const OracleChatPanel: React.FC<OracleChatPanelProps> = ({
  campaignId,
  campaignTitle,
  historicalPeriod,
  eraPresetId,
  characters,
  npcs,
  clues,
  connectionsCount = 0,
  onCreateNpc,
  onCreateWebThread,
  onAddCustomQuality,
  onAppendToGmNotes,
}) => {
  const [messages, setMessages] = useState<OracleMessage[]>([
    {
      id: 'oracle-welcome',
      role: 'assistant',
      content: `Sou o **Oráculo de Anansi**, seu co-criador nesta crônica (*${campaignTitle}* — ${historicalPeriod}). Conheço seus ${characters.length} PJs, ${npcs.length} NPCs e ${clues.length} pistas. Peça um gancho, NPC, fio para a Teia ou complicação de cena!`,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [actionDoneMap, setActionDoneMap] = useState<Record<string, boolean>>({});

  const availableNodes: Array<{ id: string; type: WebNodeType; label: string }> = [
    ...clues.map((c) => ({ id: c.id, type: 'clue' as const, label: c.title })),
    ...npcs.filter((n) => n.status === 'active').map((n) => ({ id: n.id, type: 'npc' as const, label: n.name })),
    ...characters.map((c) => ({ id: c.id, type: 'character' as const, label: c.name })),
  ];

  const markDone = (key: string) =>
    setActionDoneMap((prev) => ({ ...prev, [key]: true }));

  const sendPrompt = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || isLoading) return;

    const userMsg: OracleMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: clean,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'oracle_chat',
          prompt: clean,
          historicalPeriod,
          oracleContext: {
            campaignTitle,
            historicalPeriod,
            eraPresetId,
            characters: characters.map((c) => ({
              name: c.name,
              concept: c.historicalConcept,
            })),
            npcs: npcs.map((n) => ({
              name: n.name,
              role: n.titleRole,
            })),
            clues: clues.map((cl) => ({
              title: cl.title,
              category: cl.category,
            })),
            connectionsCount,
            history: nextMessages.slice(-6).map((m) => ({
              role: m.role,
              content: m.content,
            })),
          },
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.content || 'O Oráculo ponderou em silêncio.',
          suggestions: data.suggestions,
          isSimulated: Boolean(data.isSimulated),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Não foi possível consultar o Oráculo agora. Tente novamente em instantes.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Contexto Vivo */}
      <div className="bg-obsidian-950 border border-gold-600/30 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="font-serif font-bold text-gold-300 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-gold-400" />
          <span>Oráculo de Anansi</span>
        </span>
        <span className="font-mono text-parchment-300/75">
          {characters.length} PJs • {npcs.length} NPCs • {clues.length} Pistas • {connectionsCount} Fios
        </span>
      </div>

      {/* Atalhos Rápidos */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={isLoading}
            onClick={() => sendPrompt(q.prompt)}
            className="px-2.5 py-1 rounded-full bg-obsidian-850 hover:bg-obsidian-800 border border-gold-500/35 text-[10px] font-serif text-gold-300 transition-colors disabled:opacity-40"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Histórico do Chat */}
      <div className="flex-1 min-h-[240px] max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const sug = msg.suggestions;
          return (
            <div
              key={msg.id}
              className={`rounded-xl p-3 text-xs leading-relaxed border ${
                isUser
                  ? 'bg-gold-500/10 border-gold-500/40 text-parchment-100 ml-6'
                  : 'bg-obsidian-850 border-obsidian-700 text-parchment-200 mr-2'
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {!isUser && (sug || msg.id !== 'oracle-welcome') && (
                <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-obsidian-750">
                  {sug?.npc && (
                    <button
                      type="button"
                      disabled={actionDoneMap[`${msg.id}-npc`]}
                      onClick={async () => {
                        await onCreateNpc({
                          campaignId,
                          name: sug.npc!.name,
                          titleRole: sug.npc!.titleRole,
                          appearance: sug.npc!.appearance,
                          hiddenGoal: sug.npc!.hiddenGoal,
                          status: 'active',
                        });
                        markDone(`${msg.id}-npc`);
                      }}
                      className="px-2 py-1 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 border border-gold-500/40 text-[10px] font-serif font-semibold text-gold-300 flex items-center gap-1 disabled:opacity-60"
                    >
                      {actionDoneMap[`${msg.id}-npc`] ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <UserPlus className="w-3 h-3" />
                      )}
                      <span>
                        {actionDoneMap[`${msg.id}-npc`]
                          ? 'NPC Salvo'
                          : `Salvar NPC (${sug.npc.name})`}
                      </span>
                    </button>
                  )}

                  {sug?.thread && onCreateWebThread && availableNodes.length >= 2 && (
                    <button
                      type="button"
                      disabled={actionDoneMap[`${msg.id}-thread`]}
                      onClick={async () => {
                        const a = availableNodes[0];
                        const b = availableNodes[1];
                        await onCreateWebThread(a.id, b.id, sug.thread!.label, {
                          fromType: a.type,
                          toType: b.type,
                          threadColor: sug.thread!.color || 'amber',
                          isSecret: sug.thread!.isSecret,
                        });
                        markDone(`${msg.id}-thread`);
                      }}
                      className="px-2 py-1 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 border border-amber-500/40 text-[10px] font-serif font-semibold text-amber-300 flex items-center gap-1 disabled:opacity-60"
                    >
                      {actionDoneMap[`${msg.id}-thread`] ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <GitBranch className="w-3 h-3" />
                      )}
                      <span>
                        {actionDoneMap[`${msg.id}-thread`]
                          ? 'Fio Criado na Teia'
                          : `Criar Fio (${availableNodes[0].label} ↔ ${availableNodes[1].label})`}
                      </span>
                    </button>
                  )}

                  {sug?.quality && onAddCustomQuality && (
                    <button
                      type="button"
                      disabled={actionDoneMap[`${msg.id}-quality`]}
                      onClick={async () => {
                        await onAddCustomQuality({
                          id: `q-oracle-${Date.now()}`,
                          name: sug.quality!.name,
                          shortDesc: sug.quality!.shortDesc,
                        });
                        markDone(`${msg.id}-quality`);
                      }}
                      className="px-2 py-1 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 border border-emerald-500/40 text-[10px] font-serif font-semibold text-emerald-300 flex items-center gap-1 disabled:opacity-60"
                    >
                      {actionDoneMap[`${msg.id}-quality`] ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Award className="w-3 h-3" />
                      )}
                      <span>
                        {actionDoneMap[`${msg.id}-quality`]
                          ? 'Qualidade Adicionada'
                          : `+ Qualidade (${sug.quality.name})`}
                      </span>
                    </button>
                  )}

                  {onAppendToGmNotes && (
                    <button
                      type="button"
                      disabled={actionDoneMap[`${msg.id}-note`]}
                      onClick={async () => {
                        await onAppendToGmNotes(sug?.noteExcerpt || msg.content);
                        markDone(`${msg.id}-note`);
                      }}
                      className="px-2 py-1 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 border border-obsidian-600 text-[10px] font-serif text-parchment-200 flex items-center gap-1 disabled:opacity-60"
                    >
                      {actionDoneMap[`${msg.id}-note`] ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <FileText className="w-3 h-3" />
                      )}
                      <span>
                        {actionDoneMap[`${msg.id}-note`]
                          ? 'Enviado ao Rascunho'
                          : 'Enviar ao Rascunho'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-3 text-xs text-gold-300 flex items-center gap-2 mr-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span className="font-serif">O Oráculo está tecendo os fios da época...</span>
          </div>
        )}
      </div>

      {/* Campo de Mensagem */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex gap-2 pt-1"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Converse com o Oráculo sobre a trama, NPCs ou regras..."
          className="flex-1 bg-obsidian-850 border border-obsidian-650 focus:border-gold-500 rounded-xl px-3 py-2 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs flex items-center gap-1 disabled:opacity-40 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Consultar</span>
        </button>
      </form>
    </div>
  );
};
