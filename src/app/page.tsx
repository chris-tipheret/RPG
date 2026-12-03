'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Campaign } from '@/types/game';
import { DEMO_CAMPAIGN_ID } from '@/lib/repository/seedData';
import { getRepository, isSupabaseConfigured } from '@/lib/repository';
import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import { consumePostLoginRedirect } from '@/lib/supabase/authHelpers';
import Link from 'next/link';
import {
  Compass,
  KeyRound,
  PlusCircle,
  Play,
  Scroll,
  Clock,
  Sparkles,
  ShieldCheck,
  BookOpen,
  Copy,
  Check,
  Share2,
  RefreshCw,
} from 'lucide-react';

export default function LobbyPage() {
  const router = useRouter();
  const repo = getRepository();
  const supabaseEnabled = isSupabaseConfigured();

  const [inviteCode, setInviteCode] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [copiedDemo, setCopiedDemo] = useState(false);

  // Copiar link/código da crônica demo
  const handleCopyDemoLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/cronica/${DEMO_CAMPAIGN_ID}`;
      navigator.clipboard.writeText(url);
      setCopiedDemo(true);
      setTimeout(() => setCopiedDemo(false), 2000);
    }
  };

  // Modal de Criação de Nova Crônica
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPeriod, setNewPeriod] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(supabaseEnabled);
  const [myCampaigns, setMyCampaigns] = useState<Campaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(false);
  const [campaignsError, setCampaignsError] = useState('');
  const [copiedCampaignId, setCopiedCampaignId] = useState<string | null>(null);

  const loadMyCampaigns = async () => {
    setIsLoadingCampaigns(true);
    setCampaignsError('');
    try {
      const list = await repo.getMyCampaigns();
      setMyCampaigns(list);
    } catch (err) {
      setCampaignsError(
        err instanceof Error ? err.message : 'Erro ao carregar suas crônicas.'
      );
    } finally {
      setIsLoadingCampaigns(false);
    }
  };

  useEffect(() => {
    if (!supabaseEnabled) {
      setIsCheckingAuth(false);
      loadMyCampaigns();
      return;
    }
    const supabase = getBrowserSupabaseClient();
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email || null;
      setUserEmail(email);
      setIsCheckingAuth(false);
      if (email) {
        const pendingInvite = consumePostLoginRedirect();
        if (pendingInvite) {
          router.replace(pendingInvite);
          return;
        }
        loadMyCampaigns();
      } else {
        setMyCampaigns([]);
      }
    }).catch(() => {
      setIsCheckingAuth(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email || null;
      setUserEmail(email);
      setIsCheckingAuth(false);
      if (email) {
        loadMyCampaigns();
      } else {
        setMyCampaigns([]);
      }
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [supabaseEnabled]);

  // Entrar na Campanha Demo de 1808
  const handleEnterDemo = () => {
    router.push(`/cronica/${DEMO_CAMPAIGN_ID}`);
  };

  // Entrar com Código de Convite
  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (!code) return;

    setIsJoining(true);
    setInviteError('');
    try {
      if (supabaseEnabled) {
        router.push(`/entrar/${code}`);
        return;
      }
      const camp = await repo.getCampaignByInviteCode(code);
      if (camp) {
        router.push(`/cronica/${camp.id}`);
      } else {
        setInviteError('Código de convite não encontrado. Tente o código demo "BR1808".');
      }
    } catch {
      setInviteError('Erro ao buscar crônica.');
    } finally {
      setIsJoining(false);
    }
  };

  // Criar Nova Crônica
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setIsCreating(true);
    setCreateError('');
    try {
      let currentUserId = 'gm-user-id';
      if (supabaseEnabled) {
        const supabase = getBrowserSupabaseClient();
        const { data } = await supabase.auth.getUser();
        if (!data.user) {
          router.push('/login?next=/');
          return;
        }
        currentUserId = data.user.id;
      }
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const camp = await repo.createCampaign({
        title: newTitle.trim(),
        historicalPeriod: newPeriod.trim() || 'Período Histórico Personalizado',
        inviteCode: code,
        currentChapterId: '',
      });

      if (!camp.currentChapterId) {
        const chapter = await repo.createChapter({
          campaignId: camp.id,
          number: 1,
          title: 'Capítulo 1: O Primeiro Encontro',
          openingNarrative: 'A trama tem início com a chegada dos primeiros mensageiros...',
          atmosphere: 'porto_noite',
          worldClockDurationHours: 48,
          worldClockEndsAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          isClockPaused: false,
          status: 'active',
        });

        await repo.updateCampaign(camp.id, { currentChapterId: chapter.id });

        await repo.createSceneEntry({
          chapterId: chapter.id,
          authorRole: 'gm',
          authorId: currentUserId,
          authorName: 'Mestre (Narrador)',
          type: 'narrative',
          textContent: 'Sejam bem-vindos a esta crônica histórica. O relógio do mundo já está correndo.',
        });
      }

      router.push(`/cronica/${camp.id}`);
    } catch (e) {
      console.error(e);
      setCreateError(
        e instanceof Error
          ? e.message
          : 'Não foi possível criar a crônica. Verifique o Supabase.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden">
      {/* Background decorativo sutil com grid de pergaminho escuro */}
      <div className="absolute inset-0 bg-[radial-gradient(#24211D_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      {/* Cabeçalho */}
      <header className="max-w-4xl mx-auto w-full flex flex-wrap items-center justify-between gap-2 z-10 pt-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-full wax-seal flex items-center justify-center border border-gold-500/40 shadow-lg">
            <Compass className="w-5 h-5 text-parchment-200" />
          </div>
          <div>
            <span className="font-serif font-bold text-base sm:text-lg tracking-wider text-parchment-100 block">
              Dossiê Histórico
            </span>
            <span className="text-[10px] text-parchment-300/60 uppercase tracking-widest font-sans">
              RPG de Mesa Assíncrono de Investigação
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {supabaseEnabled &&
            (isCheckingAuth ? (
              <div className="w-28 h-8 rounded-full bg-obsidian-900 border border-obsidian-800 animate-pulse" />
            ) : userEmail ? (
              <div className="flex items-center gap-2 bg-obsidian-900 border border-emerald-600/40 px-3 py-1.5 rounded-full text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-parchment-200 max-w-[130px] truncate font-sans">
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await getBrowserSupabaseClient().auth.signOut();
                    setUserEmail(null);
                  }}
                  className="text-crimson-400 hover:text-crimson-300 font-serif font-semibold pl-1 border-l border-obsidian-700"
                >
                  Sair
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="text-xs font-serif font-semibold text-gold-300 bg-obsidian-900 hover:bg-obsidian-800 border border-gold-500/40 px-3 py-1.5 rounded-full transition-colors"
              >
                Entrar
              </Link>
            ))}
          <div className="hidden sm:flex items-center gap-2 text-xs font-serif text-gold-400 bg-obsidian-900 border border-gold-600/30 px-3 py-1.5 rounded-full">
            <ShieldCheck className="w-4 h-4 text-gold-500" />
            <span>Foco Humano + IA na Coxia</span>
          </div>
        </div>
      </header>

      {/* Conteúdo Central */}
      <div className="max-w-3xl mx-auto w-full my-auto py-10 z-10 space-y-8">
        {/* Título Principal & Apresentação */}
        <div className="text-center space-y-3">
          <span className="inline-block px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/30 text-gold-400 font-serif text-xs font-semibold uppercase tracking-widest">
            Investigação, Cartas & História Real
          </span>
          <h1 className="font-serif font-extrabold text-3xl sm:text-5xl text-parchment-100 tracking-tight leading-tight">
            Resolva o problema de agenda jogando no seu tempo.
          </h1>
          <p className="text-xs sm:text-base text-parchment-300 max-w-xl mx-auto leading-relaxed">
            Turnos curtos em áudio e texto, relógio do mundo de 24h a 48h, mural de evidências com segredos no bolso e fatos reais pouco conhecidos nos bastidores dos grandes acontecimentos.
          </p>
        </div>

        {/* Minhas Crônicas (Mesas Criadas ou Participantes) */}
        {supabaseEnabled && isCheckingAuth ? (
          <section className="bg-obsidian-900/90 border border-obsidian-800 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="w-40 h-5 bg-obsidian-800 rounded animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-28 rounded-2xl bg-obsidian-850 border border-obsidian-800 animate-pulse" />
              <div className="h-28 rounded-2xl bg-obsidian-850 border border-obsidian-800 animate-pulse" />
            </div>
          </section>
        ) : (!supabaseEnabled || userEmail) ? (
          <section className="bg-obsidian-900/90 border border-gold-600/40 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-obsidian-800 pb-3">
              <div className="flex items-center gap-2">
                <Scroll className="w-4 h-4 text-gold-400" />
                <h2 className="font-serif font-bold text-base sm:text-lg text-parchment-100">
                  Minhas Crônicas
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-gold-400/80">
                  {myCampaigns.length} {myCampaigns.length === 1 ? 'mesa' : 'mesas'}
                </span>
                <button
                  type="button"
                  onClick={loadMyCampaigns}
                  disabled={isLoadingCampaigns}
                  title="Atualizar lista de crônicas"
                  className="p-1.5 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 text-parchment-300 hover:text-gold-300 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCampaigns ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {campaignsError && (
              <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-xl px-3 py-2 text-xs text-red-200">
                {campaignsError}
              </div>
            )}

            {isLoadingCampaigns ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-obsidian-850 border border-obsidian-800 animate-pulse"
                  />
                ))}
              </div>
            ) : myCampaigns.length === 0 ? (
              <p className="text-xs text-parchment-300/70 text-center py-4 font-serif">
                Você ainda não participa de nenhuma crônica. Crie uma nova abaixo ou entre com um código de convite!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myCampaigns.map((camp) => {
                  const isCopied = copiedCampaignId === camp.id;
                  return (
                    <div
                      key={camp.id}
                      className="bg-obsidian-850 border border-obsidian-700 hover:border-gold-500/60 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono text-gold-400 bg-obsidian-900 border border-gold-600/30 px-2 py-0.5 rounded-full">
                            Código: {camp.inviteCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof window !== 'undefined') {
                                navigator.clipboard.writeText(
                                  `${window.location.origin}/entrar/${camp.inviteCode}`
                                );
                                setCopiedCampaignId(camp.id);
                                setTimeout(() => setCopiedCampaignId(null), 2000);
                              }
                            }}
                            className="text-[11px] text-parchment-200 hover:text-gold-300 flex items-center gap-1 px-2 py-0.5 rounded-md bg-obsidian-800 border border-obsidian-650"
                            title="Copiar link de convite"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">Copiado!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 text-gold-400" />
                                <span>Copiar Link</span>
                              </>
                            )}
                          </button>
                        </div>
                        <h3 className="font-serif font-bold text-sm sm:text-base text-parchment-100 truncate">
                          {camp.title}
                        </h3>
                        <p className="text-[11px] text-parchment-300/70 truncate">
                          {camp.historicalPeriod}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => router.push(`/cronica/${camp.id}`)}
                        className="w-full py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-obsidian-950" />
                        <span>Abrir Mesa</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="bg-obsidian-900/90 border border-obsidian-700 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="space-y-1 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 text-gold-400 font-serif font-bold text-sm">
                <Scroll className="w-4 h-4" />
                <span>Minhas Crônicas & Mesas Ativas</span>
              </div>
              <p className="text-xs text-parchment-300/80">
                Entre com seu e-mail para acessar as campanhas em que você participa ou criar uma mesa como Mestre.
              </p>
            </div>
            <Link
              href="/login"
              className="shrink-0 px-5 py-2.5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl shadow-gold-glow transition-all"
            >
              Entrar na Minha Conta
            </Link>
          </section>
        )}

        {/* Card Destaque: Campanha de Demonstração 1808 (visível no Modo Demo) */}
        {!supabaseEnabled && (
        <div className="bg-gradient-to-br from-obsidian-850 via-obsidian-900 to-obsidian-850 border-2 border-gold-500/60 rounded-3xl p-5 sm:p-8 shadow-2xl relative group overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="bg-crimson-800 text-parchment-100 text-[10px] font-serif font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
                  Crônica Pronta para Jogar
                </span>
                <span className="text-xs text-gold-400 font-mono font-semibold">
                  Código: BR1808
                </span>
                <button
                  type="button"
                  onClick={handleCopyDemoLink}
                  className="px-2 py-0.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-[11px] text-parchment-200 font-serif rounded-md transition-colors flex items-center gap-1"
                  title="Copiar link da crônica para amigos"
                >
                  {copiedDemo ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400 font-sans">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-gold-400" />
                      <span>Copiar Link</span>
                    </>
                  )}
                </button>
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-parchment-100">
                1808: Os Bastidores da Travessia
              </h2>
              <p className="text-xs sm:text-sm text-parchment-300/80 max-w-lg leading-relaxed">
                A bordo da nau Príncipe Real castigada por uma tempestade no Atlântico. Um caixote de manuscritos reais sumiu e as pistas apontam para conspirações antes do desembarque na Bahia.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-parchment-300/70 pt-1">
                <span className="text-gold-400/90 font-medium">● 5 Personagens Prontos (5+ Jogadores)</span>
                <span>● Pistas & Fios Vermelhos no Mural</span>
                <span>● Relógio de 34h Restantes</span>
                <span className="text-emerald-400/90 font-mono">● Memória Compartilhada no Servidor</span>
              </div>
            </div>

            <button
              onClick={handleEnterDemo}
              className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-gold-glow transition-all shrink-0 active:scale-95"
            >
              <Play className="w-4 h-4 fill-obsidian-950" />
              <span>Jogar Campanha Demo</span>
            </button>
          </div>
        </div>
        )}

        {/* Grid de Opções Secundárias (Código ou Nova Crônica) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Entrar com Código */}
          <div className="bg-obsidian-900 border border-obsidian-700 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-gold-400 font-serif font-bold text-sm">
              <KeyRound className="w-4 h-4" />
              <span>Entrar com Código de Convite</span>
            </div>
            <form onSubmit={handleJoinByCode} className="space-y-2.5">
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Ex: BR1808"
                maxLength={6}
                className="w-full bg-obsidian-800 border border-obsidian-600 rounded-xl px-3 py-2 text-center text-sm font-mono tracking-widest text-parchment-100 placeholder-parchment-300/30 uppercase focus:outline-none focus:border-gold-500"
              />
              {inviteError && (
                <p className="text-[11px] text-crimson-400 font-sans">{inviteError}</p>
              )}
              <button
                type="submit"
                disabled={!inviteCode.trim() || isJoining}
                className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-400 text-xs font-serif font-bold rounded-xl transition-colors disabled:opacity-40"
              >
                {isJoining ? 'Verificando...' : 'Acessar Crônica'}
              </button>
            </form>
          </div>

          {/* Criar Nova Crônica */}
          <div className="bg-obsidian-900 border border-obsidian-700 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-gold-400 font-serif font-bold text-sm">
                <PlusCircle className="w-4 h-4" />
                <span>Iniciar Nova Crônica</span>
              </div>
              <p className="text-xs text-parchment-300">
                Seja o Mestre e crie uma campanha personalizada (Brasil Colônia, Guerra de Canudos, Roma Antiga, etc.).
              </p>
            </div>
            <button
              onClick={() => {
                if (supabaseEnabled && !userEmail) {
                  router.push('/login?next=/');
                  return;
                }
                setCreateError('');
                setShowCreateModal(true);
              }}
              className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-600 text-parchment-200 text-xs font-serif font-bold rounded-xl transition-colors"
            >
              {supabaseEnabled && !userEmail ? 'Entrar para Forjar Campanha' : 'Forjar Nova Campanha'}
            </button>
          </div>
        </div>
      </div>

      {/* Rodapé */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-parchment-300/40 border-t border-obsidian-800 pt-4 z-10 font-serif">
        Dossiê Histórico © 1808 — PWA Mobile-First para RPG Assíncrono Investigativo.
      </footer>

      {/* Modal de Nova Crônica */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-obsidian-900 border border-gold-600/70 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif font-bold text-lg text-parchment-100">
              Forjar Nova Crônica Histórica
            </h3>
            <form onSubmit={handleCreateCampaign} className="space-y-3.5">
              <div>
                <label className="block text-xs font-serif text-parchment-200 mb-1">
                  Título da Crônica
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex: 1530: O Naufrágio do Caramuru..."
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-serif text-parchment-200 mb-1">
                  Período Histórico / Cenário
                </label>
                <input
                  type="text"
                  value={newPeriod}
                  onChange={(e) => setNewPeriod(e.target.value)}
                  placeholder="Ex: Século XVI — Litoral da Bahia"
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                />
              </div>

              {createError && (
                <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-lg px-3 py-2 text-xs text-red-200">
                  {createError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-obsidian-750">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 text-xs text-parchment-300 hover:text-parchment-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newTitle.trim() || isCreating}
                  className="px-4 py-2 text-xs font-serif font-bold bg-gold-500 hover:bg-gold-400 text-obsidian-950 rounded-lg shadow-gold-glow transition-all"
                >
                  {isCreating ? 'Criando...' : 'Iniciar Mesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
