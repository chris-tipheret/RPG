'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Campaign, CampaignMemberInfo, HistoricalEraPresetId, PlayerProfile } from '@/types/game';
import { PlayerProfileModal } from '@/components/profile/PlayerProfileModal';
import { DEMO_CAMPAIGN_ID } from '@/lib/repository/seedData';
import { getRepository, isSupabaseConfigured, SupabaseRepository } from '@/lib/repository';
import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import { consumePostLoginRedirect } from '@/lib/supabase/authHelpers';
import { HISTORICAL_ERA_PRESETS, getEraPreset } from '@/lib/rules/erasCatalog';
import { uploadOrCompressImage } from '@/lib/media/imageUpload';
import { AnansiLogo } from '@/components/brand/AnansiLogo';
import Link from 'next/link';
import {
  KeyRound,
  PlusCircle,
  Play,
  Scroll,
  ShieldCheck,
  Copy,
  Check,
  RefreshCw,
  ImagePlus,
  Trash2,
  Loader2,
  X,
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
  const defaultEra = HISTORICAL_ERA_PRESETS[2]; // Corte no Rio — 1808
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [selectedEraId, setSelectedEraId] = useState<HistoricalEraPresetId>(defaultEra.id);
  const [newPeriod, setNewPeriod] = useState(defaultEra.periodTag);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [membershipMap, setMembershipMap] = useState<Record<string, CampaignMemberInfo | null>>({});
  const [requestingCampaignId, setRequestingCampaignId] = useState<string | null>(null);
  const [requestNote, setRequestNote] = useState('');
  const [localUserName, setLocalUserName] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginName, setLoginName] = useState('');
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [isInviteModalOpen, setShowInviteModal] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginInfo, setLoginInfo] = useState('');
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(supabaseEnabled);
  const [myCampaigns, setMyCampaigns] = useState<Campaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(false);
  const [campaignsError, setCampaignsError] = useState('');
  const [copiedCampaignId, setCopiedCampaignId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const loadMyCampaigns = async () => {
    setIsLoadingCampaigns(true);
    setCampaignsError('');
    try {
      const list = await repo.getMyCampaigns();
      setMyCampaigns(list);
      if (repo.getMyPlayerProfile) {
        const prof = await repo.getMyPlayerProfile();
        setPlayerProfile(prof);
      }
      if (repo.getMyCampaignMembership && list.length > 0) {
        const entries = await Promise.all(
          list.map(async (c) => [c.id, await repo.getMyCampaignMembership!(c.id)] as const)
        );
        setMembershipMap(Object.fromEntries(entries));
      }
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
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('anansi_local_user');
        if (saved) setLocalUserName(saved);
      }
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
      }
      loadMyCampaigns();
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

  const handleSelectEra = (eraId: HistoricalEraPresetId) => {
    setSelectedEraId(eraId);
    const preset = HISTORICAL_ERA_PRESETS.find((e) => e.id === eraId);
    if (!preset) return;
    if (eraId === 'epoca_livre') {
      const matchesPresetTag = HISTORICAL_ERA_PRESETS.some(
        (e) => e.id !== 'epoca_livre' && e.periodTag === newPeriod
      );
      if (matchesPresetTag) {
        setNewPeriod('');
      }
    } else {
      setNewPeriod(preset.periodTag);
    }
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingCover(true);
    setCoverError('');
    try {
      const url = await uploadOrCompressImage(file, 'covers', 'lobby');
      setCoverImageUrl(url);
    } catch (err) {
      setCoverError(
        err instanceof Error ? err.message : 'Não foi possível enviar a imagem de capa.'
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  const openCreateModal = () => {
    setNewTitle('');
    setSelectedEraId(defaultEra.id);
    setNewPeriod(defaultEra.periodTag);
    setCoverImageUrl('');
    setCoverError('');
    setCreateError('');
    setShowCreateModal(true);
  };

  // Criar Nova Crônica
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isUploadingCover) return;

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
        eraPresetId: selectedEraId,
        coverImageUrl: coverImageUrl || undefined,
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
        <AnansiLogo size="md" showWordmark subtitle="Teia de Crônicas" />

        <div className="flex items-center gap-2">
          {isCheckingAuth ? (
            <div className="w-28 h-8 rounded-full bg-obsidian-900 border border-obsidian-800 animate-pulse" />
          ) : (userEmail || localUserName) ? (
            <div className="flex items-center gap-2 bg-obsidian-900 border border-emerald-600/40 px-3 py-1.5 rounded-full text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-parchment-200 max-w-[130px] truncate font-sans">
                {playerProfile?.displayName || userEmail || localUserName}
              </span>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="text-gold-300 hover:text-gold-200 font-serif font-semibold pl-1 border-l border-obsidian-700"
              >
                Meu Perfil
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (supabaseEnabled) {
                    await getBrowserSupabaseClient().auth.signOut();
                    setUserEmail(null);
                  } else if (typeof window !== 'undefined') {
                    localStorage.removeItem('anansi_local_user');
                    setLocalUserName(null);
                  }
                }}
                className="text-crimson-400 hover:text-crimson-300 font-serif font-semibold pl-1 border-l border-obsidian-700"
              >
                Sair
              </button>
            </div>
          ) : (
            <a
              href="#login-rapido"
              className="text-xs font-serif font-semibold text-gold-300 bg-obsidian-900 hover:bg-obsidian-800 border border-gold-500/40 px-3 py-1.5 rounded-full transition-colors"
            >
              Entrar
            </a>
          )}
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
            ANANSI — Teia de Crônicas
          </span>
          <h1 className="font-serif font-extrabold text-3xl sm:text-5xl text-parchment-100 tracking-tight leading-tight">
            Resolva o problema de agenda jogando no seu tempo.
          </h1>
          <p className="text-xs sm:text-base text-parchment-300 max-w-xl mx-auto leading-relaxed">
            Ligar os pontos das histórias: pistas, NPCs, segredos e turnos em uma teia investigativa assíncrona — com relógio do mundo de 24h a 48h, mural de evidências e fatos reais.
          </p>
        </div>

        {/* Login Rápido na Página Inicial */}
        {!isCheckingAuth && !userEmail && !localUserName && (
          <section
            id="login-rapido"
            className="bg-obsidian-900/95 border border-gold-600/50 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif font-bold text-base sm:text-lg text-parchment-100">
                  {supabaseEnabled ? 'Entrar na sua Conta' : 'Identificação Rápida'}
                </h2>
                <p className="text-xs text-parchment-300/75">
                  {supabaseEnabled
                    ? 'Acesse suas crônicas com e-mail e senha ou crie sua conta em segundos.'
                    : 'Digite seu nome ou apelido de jogador para começar.'}
                </p>
              </div>
              {supabaseEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUpMode(!isSignUpMode);
                    setLoginError('');
                    setLoginInfo('');
                  }}
                  className="text-xs font-serif text-gold-400 hover:text-gold-300 underline"
                >
                  {isSignUpMode ? 'Já tenho conta' : 'Criar conta'}
                </button>
              )}
            </div>

            {supabaseEnabled ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!loginEmail.trim() || loginPassword.length < 6) return;
                  setIsLoggingIn(true);
                  setLoginError('');
                  setLoginInfo('');
                  try {
                    const supabase = getBrowserSupabaseClient();
                    if (isSignUpMode) {
                      const { data, error } = await supabase.auth.signUp({
                        email: loginEmail.trim(),
                        password: loginPassword,
                      });
                      if (error) {
                        setLoginError(error.message);
                      } else if (data.session?.user?.email) {
                        setUserEmail(data.session.user.email);
                      } else {
                        setLoginInfo('Conta criada! Verifique seu e-mail para confirmar.');
                      }
                    } else {
                      const { data, error } = await supabase.auth.signInWithPassword({
                        email: loginEmail.trim(),
                        password: loginPassword,
                      });
                      if (error) {
                        setLoginError('E-mail ou senha inválidos.');
                      } else if (data.user?.email) {
                        setUserEmail(data.user.email);
                      }
                    }
                  } catch {
                    setLoginError('Erro ao autenticar.');
                  } finally {
                    setIsLoggingIn(false);
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="bg-obsidian-850 border border-obsidian-650 focus:border-gold-500 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none"
                />
                <div className="space-y-1">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Senha (mín. 6 caracteres)"
                    className="w-full bg-obsidian-850 border border-obsidian-650 focus:border-gold-500 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none"
                  />
                  {!isSignUpMode && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isLoggingIn}
                        onClick={async () => {
                          if (!loginEmail.trim()) {
                            setLoginError('Informe seu e-mail ao lado para receber o link de redefinição de senha.');
                            setLoginInfo('');
                            return;
                          }
                          setIsLoggingIn(true);
                          setLoginError('');
                          setLoginInfo('');
                          try {
                            const supabase = getBrowserSupabaseClient();
                            const { error } = await supabase.auth.resetPasswordForEmail(
                              loginEmail.trim(),
                              {
                                redirectTo: `${window.location.origin}/auth/callback?next=/redefinir-senha`,
                              }
                            );
                            if (error) {
                              setLoginError(error.message);
                            } else {
                              setLoginInfo('Enviamos um link de redefinição de senha para o seu e-mail.');
                            }
                          } catch {
                            setLoginError('Erro ao enviar link de redefinição.');
                          } finally {
                            setIsLoggingIn(false);
                          }
                        }}
                        className="text-[11px] font-serif text-gold-400 hover:text-gold-300 underline-offset-2 hover:underline disabled:opacity-50"
                      >
                        Esqueci minha senha
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isLoggingIn || !loginEmail.trim() || loginPassword.length < 6}
                  className="py-2 px-4 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl transition-colors disabled:opacity-50"
                >
                  {isLoggingIn
                    ? 'Entrando...'
                    : isSignUpMode
                    ? 'Criar Conta'
                    : 'Entrar'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = loginName.trim();
                  if (!clean) return;
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('anansi_local_user', clean);
                  }
                  setLocalUserName(clean);
                  setLoginName('');
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="Seu nome ou apelido (ex: Rafael)"
                  className="flex-1 bg-obsidian-850 border border-obsidian-650 focus:border-gold-500 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!loginName.trim()}
                  className="py-2 px-5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl transition-colors disabled:opacity-50"
                >
                  Entrar
                </button>
              </form>
            )}

            {loginError && (
              <p className="text-xs text-crimson-400">{loginError}</p>
            )}
            {loginInfo && (
              <p className="text-xs text-emerald-300">{loginInfo}</p>
            )}
          </section>
        )}

        {/* Crônicas na Plataforma (sempre visível na tela inicial) */}
        {supabaseEnabled && isCheckingAuth ? (
          <section className="bg-obsidian-900/90 border border-obsidian-800 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="w-40 h-5 bg-obsidian-800 rounded animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-28 rounded-2xl bg-obsidian-850 border border-obsidian-800 animate-pulse" />
              <div className="h-28 rounded-2xl bg-obsidian-850 border border-obsidian-800 animate-pulse" />
            </div>
          </section>
        ) : (
          <section className="bg-obsidian-900/90 border border-gold-600/40 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-obsidian-800 pb-3">
              <div className="flex items-center gap-2">
                <Scroll className="w-4 h-4 text-gold-400" />
                <h2 className="font-serif font-bold text-base sm:text-lg text-parchment-100">
                  Crônicas na Plataforma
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
                  const era = getEraPreset(camp.eraPresetId, camp.historicalPeriod);
                  return (
                    <div
                      key={camp.id}
                      className="bg-obsidian-850 border border-obsidian-700 hover:border-gold-500/60 rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
                    >
                      <div className="h-16 relative w-full overflow-hidden border-b border-obsidian-750 shrink-0">
                        {camp.coverImageUrl ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={camp.coverImageUrl}
                              alt={`Capa de ${camp.title}`}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/90 via-obsidian-950/35 to-transparent" />
                          </>
                        ) : (
                          <div
                            className={`w-full h-full bg-gradient-to-r ${era.accentGradient}`}
                          />
                        )}
                        <span
                          className={`absolute bottom-2 left-3 text-[10px] font-serif px-2 py-0.5 rounded-full border backdrop-blur-sm max-w-[85%] truncate ${era.badgeColor}`}
                        >
                          {era.label}
                        </span>
                      </div>

                      <div className="p-4 flex flex-col justify-between gap-3 flex-1">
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

                        {confirmDeleteId === camp.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === camp.id}
                              onClick={async () => {
                                setDeletingId(camp.id);
                                try {
                                  await repo.deleteCampaign?.(camp.id);
                                  setMyCampaigns((prev) =>
                                    prev.filter((c) => c.id !== camp.id)
                                  );
                                  setConfirmDeleteId(null);
                                } catch (err) {
                                  setCampaignsError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Erro ao excluir campanha.'
                                  );
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
                              className="flex-1 py-2 bg-crimson-700 hover:bg-crimson-600 text-parchment-100 font-serif font-bold text-xs rounded-xl transition-colors disabled:opacity-50"
                            >
                              {deletingId === camp.id ? 'Excluindo...' : 'Confirmar Exclusão'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === camp.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-2 bg-obsidian-800 hover:bg-obsidian-750 text-parchment-300 text-xs rounded-xl"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                          {(() => {
                            const membership = membershipMap[camp.id];
                            if (supabaseEnabled && userEmail && membership?.status === 'pending') {
                              return (
                                <div className="flex-1 py-2 px-3 bg-amber-950/60 border border-amber-600/50 text-amber-200 font-serif text-xs rounded-xl text-center">
                                  Aguardando aprovação do Mestre
                                </div>
                              );
                            }
                            if (supabaseEnabled && userEmail && membership?.status === 'rejected') {
                              return (
                                <div className="flex-1 py-2 px-3 bg-crimson-950/60 border border-crimson-700/50 text-crimson-200 font-serif text-xs rounded-xl text-center">
                                  Pedido recusado
                                </div>
                              );
                            }
                            if (supabaseEnabled && userEmail && !membership) {
                              if (requestingCampaignId === camp.id) {
                                return (
                                  <div className="flex-1 space-y-2">
                                    <input
                                      type="text"
                                      value={requestNote}
                                      onChange={(e) => setRequestNote(e.target.value)}
                                      placeholder="Mensagem opcional ao Mestre..."
                                      className="w-full bg-obsidian-850 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100"
                                    />
                                    <div className="flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          if (!repo.requestCampaignJoin) return;
                                          setOpeningId(camp.id);
                                          try {
                                            const m = await repo.requestCampaignJoin(camp.id, requestNote);
                                            setMembershipMap((prev) => ({ ...prev, [camp.id]: m }));
                                            setRequestingCampaignId(null);
                                            setRequestNote('');
                                          } catch (err) {
                                            setCampaignsError(err instanceof Error ? err.message : 'Erro ao solicitar entrada.');
                                          } finally {
                                            setOpeningId(null);
                                          }
                                        }}
                                        disabled={openingId === camp.id}
                                        className="flex-1 py-1.5 bg-gold-500 text-obsidian-950 font-serif font-bold text-xs rounded-lg"
                                      >
                                        {openingId === camp.id ? 'Enviando...' : 'Enviar Pedido'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRequestingCampaignId(null);
                                          setRequestNote('');
                                        }}
                                        className="px-2.5 py-1.5 bg-obsidian-800 text-parchment-300 text-xs rounded-lg"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  </div>
                                );
                              }
                              return (
                                <button
                                  type="button"
                                  onClick={() => setRequestingCampaignId(camp.id)}
                                  className="flex-1 py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 text-gold-300 font-serif font-bold text-xs rounded-xl transition-colors"
                                >
                                  Pedir permissão para jogar
                                </button>
                              );
                            }
                            return (
                              <button
                                type="button"
                                disabled={openingId === camp.id}
                                onClick={async () => {
                                  setOpeningId(camp.id);
                                  try {
                                    if (supabaseEnabled && !membership) {
                                      const supaRepo = repo as SupabaseRepository;
                                      await supaRepo.joinCampaignAsPlayer(
                                        camp.id,
                                        userEmail || 'Viajante',
                                        camp.inviteCode
                                      );
                                    }
                                    router.push(`/cronica/${camp.id}`);
                                  } catch (err) {
                                    setCampaignsError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Erro ao entrar na crônica.'
                                    );
                                    setOpeningId(null);
                                  }
                                }}
                                className="flex-1 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                              >
                                {openingId === camp.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Play className="w-3.5 h-3.5 fill-obsidian-950" />
                                )}
                                <span>{openingId === camp.id ? 'Entrando...' : 'Abrir Mesa'}</span>
                              </button>
                            );
                          })()}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(camp.id)}
                              title="Excluir esta campanha"
                              className="p-2 rounded-xl bg-obsidian-800 hover:bg-crimson-950/70 border border-obsidian-700 hover:border-crimson-600/60 text-parchment-300/70 hover:text-crimson-400 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Card Destaque: Campanha de Demonstração 1808 (visível no Modo Demo) */}
        {!supabaseEnabled && (
        <div className="bg-gradient-to-br from-obsidian-850 via-obsidian-900 to-obsidian-850 border-2 border-gold-500/60 rounded-3xl p-5 sm:p-8 shadow-2xl relative group overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-crimson-800 text-parchment-100 text-[10px] font-serif font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
                  Cenário Demo • Corte no Rio — 1808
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
                openCreateModal();
              }}
              className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-600 text-parchment-200 text-xs font-serif font-bold rounded-xl transition-colors"
            >
              {supabaseEnabled && !userEmail ? 'Entrar para Forjar Crônica' : 'Forjar Nova Crônica'}
            </button>
            <button
              onClick={() => setShowInviteModal(true)}
              className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/40 text-gold-400 text-xs font-serif font-bold rounded-xl transition-colors disabled:opacity-40"
            >
              {isInviteModalOpen ? 'Fechar Convite' : 'Invitar Jogadores'}
            </button>
          </div>
          <div id="invite-modal" className="fixed inset-0 z-50 hidden bg-black/80 backdrop-blur-sm">
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 md:w-[400px] bg-obsidian-900 border border-gold-600/50 rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-base sm:text-lg text-parchment-100">Invitar Jogadores</h3>
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="p-1 text-parchment-300/70 hover:text-parchment-100 rounded-lg"
                  aria-label="Fechar modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-parchment-300/70">
                Digite os e-mails dos jogadores para enviar convites. Cada um receberá um link para entrar na crônica.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    placeholder="jogador@exemplo.com"
                    className="w-full bg-obsidian-850 border border-obsidian-600 rounded-lg px-3 py-2 text-sm text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Segunda Opção
                  </label>
                  <input
                    type="email"
                    placeholder="jogador2@exemplo.com"
                    className="w-full bg-obsidian-850 border border-obsidian-600 rounded-lg px-3 py-2 text-sm text-parchment-100 focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-1 bg-obsidian-700 text-parchment-200 text-xs font-serif rounded-md hover:bg-obsidian-600 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-1 bg-gold-500 text-obsidian-950 text-xs font-serif font-bold rounded-md hover:bg-gold-400 transition-colors"
                >
                  Enviar Convites
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rodapé */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-parchment-300/40 border-t border-obsidian-800 pt-4 z-10 font-serif">
        ANANSI — Teia de Crônicas • PWA Mobile-First para RPG Assíncrono Investigativo.
      </footer>

      {/* Modal de Nova Crônica */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-obsidian-900 border border-gold-600/70 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif font-bold text-base sm:text-lg text-parchment-100">
                Forjar Nova Crônica
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-parchment-300/70 hover:text-parchment-100 rounded-lg"
                aria-label="Fechar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-serif text-parchment-200 mb-1.5">
                  Época Histórica (6 Cenários)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {HISTORICAL_ERA_PRESETS.map((era) => {
                    const isSelected = selectedEraId === era.id;
                    return (
                      <button
                        key={era.id}
                        type="button"
                        onClick={() => handleSelectEra(era.id)}
                        className={`text-left px-3 py-2 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-gold-500/15 border-gold-500 text-gold-300 shadow-sm'
                            : 'bg-obsidian-850 border-obsidian-700 text-parchment-200 hover:border-obsidian-500'
                        }`}
                      >
                        <span className="block text-[11px] font-serif font-bold leading-snug">
                          {era.label}
                        </span>
                        <span className="block text-[10px] text-parchment-300/70 line-clamp-1 mt-0.5">
                          {era.summary}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-serif text-parchment-200 mb-1">
                  Título da Crônica
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={`Ex: ${
                    HISTORICAL_ERA_PRESETS.find((e) => e.id === selectedEraId)?.exampleTitle ||
                    '1534: Os Segredos da Baía'
                  }`}
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-serif text-parchment-200 mb-1">
                  {selectedEraId === 'epoca_livre'
                    ? 'Período Histórico / Cenário (Livre para digitar)'
                    : 'Período Histórico / Cenário (editável)'}
                </label>
                <input
                  type="text"
                  value={newPeriod}
                  onChange={(e) => setNewPeriod(e.target.value)}
                  placeholder={
                    selectedEraId === 'epoca_livre'
                      ? 'Ex: Roma Antiga, Guerra de Canudos, Lisboa 1755...'
                      : 'Descreva o recorte histórico da mesa'
                  }
                  className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-serif text-parchment-200 mb-1.5">
                  Imagem de Capa da Campanha (opcional)
                </label>
                {coverImageUrl ? (
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-gold-500/50 bg-obsidian-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverImageUrl}
                      alt="Prévia da capa da campanha"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setCoverImageUrl('')}
                      className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-obsidian-950/85 hover:bg-crimson-900 border border-obsidian-600 text-parchment-100 text-[11px] font-serif flex items-center gap-1 backdrop-blur-sm transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-crimson-400" />
                      <span>Remover</span>
                    </button>
                  </div>
                ) : (
                  <label className="aspect-video w-full rounded-xl border border-dashed border-obsidian-600 hover:border-gold-500/60 bg-obsidian-850/70 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors px-4 text-center">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverFileChange}
                      disabled={isUploadingCover}
                      className="sr-only"
                    />
                    {isUploadingCover ? (
                      <>
                        <Loader2 className="w-5 h-5 text-gold-400 animate-spin" />
                        <span className="text-xs font-serif text-gold-300">
                          Comprimindo e enviando capa...
                        </span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-5 h-5 text-gold-400" />
                        <span className="text-xs font-serif text-parchment-200">
                          Adicionar capa 16:9 da crônica
                        </span>
                        <span className="text-[10px] text-parchment-300/60">
                          JPG, PNG ou WebP (máx. 8 MB)
                        </span>
                      </>
                    )}
                  </label>
                )}
                {coverError && (
                  <p className="text-[11px] text-crimson-400 mt-1">{coverError}</p>
                )}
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
                  disabled={!newTitle.trim() || isCreating || isUploadingCover}
                  className="px-4 py-2 text-xs font-serif font-bold bg-gold-500 hover:bg-gold-400 text-obsidian-950 rounded-lg shadow-gold-glow transition-all disabled:opacity-50"
                >
                  {isCreating ? 'Criando...' : 'Iniciar Mesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <PlayerProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        initialProfile={playerProfile}
        linkedCampaigns={myCampaigns}
        onOpenCampaign={(campaignId) => {
          setIsProfileModalOpen(false);
          router.push(`/cronica/${campaignId}`);
        }}
        onSave={async (profile) => {
          if (!repo.upsertMyPlayerProfile) return;
          const saved = await repo.upsertMyPlayerProfile(profile);
          setPlayerProfile(saved);
        }}
      />
    </main>
  );
}
