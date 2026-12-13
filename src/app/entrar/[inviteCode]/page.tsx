'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getRepository,
  isSupabaseConfigured,
  SupabaseRepository,
} from '@/lib/repository';
import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import {
  savePostLoginRedirect,
  translateAuthError,
} from '@/lib/supabase/authHelpers';
import { Campaign, Character } from '@/types/game';
import { CharacterWizard } from '@/components/character/CharacterWizard';
import { AnansiLogo } from '@/components/brand/AnansiLogo';
import {
  Mail,
  Lock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Scroll,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export default function JoinByInvitePage() {
  const params = useParams();
  const router = useRouter();
  const rawCode = (params?.inviteCode as string) || '';
  const inviteCode = rawCode.trim().toUpperCase();

  const repo = getRepository();
  const supabaseEnabled = isSupabaseConfigured();

  const [status, setStatus] = useState<
    'loading' | 'needs_auth' | 'needs_character' | 'not_found' | 'error'
  >('loading');
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [authMode, setAuthMode] = useState<'password' | 'magic'>('password');
  const [isSignUp, setIsSignUp] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const runOnboarding = useCallback(async () => {
    if (!inviteCode) {
      setStatus('not_found');
      return;
    }

    try {
      if (!supabaseEnabled) {
        const camp = await repo.getCampaignByInviteCode(inviteCode);
        if (camp) {
          router.replace(`/cronica/${camp.id}`);
        } else {
          setStatus('not_found');
        }
        return;
      }

      const supabase = getBrowserSupabaseClient();
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;

      if (!user) {
        const camp = await repo.getCampaignByInviteCode(inviteCode);
        if (!camp) {
          setStatus('not_found');
          return;
        }
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(
            `dossie_session_${camp.id}`,
            JSON.stringify({
              role: 'player',
              playerId: `guest_${Date.now()}`,
              playerName: 'Jogador Teste',
            })
          );
        }
        router.replace(`/cronica/${camp.id}`);
        return;
      }

      setUserId(user.id);

      const camp = await repo.getCampaignByInviteCode(inviteCode);
      if (!camp) {
        setStatus('not_found');
        return;
      }
      setCampaign(camp);

      const supaRepo = repo as SupabaseRepository;
      const membership = await supaRepo.joinCampaignAsPlayer(
        camp.id,
        user.email?.split('@')[0] || 'Viajante',
        inviteCode
      );

      const chars = await repo.getCharacters(camp.id);
      const myChar = chars.find((c) => c.playerId === user.id);

      if (myChar || membership.role === 'gm') {
        router.replace(`/cronica/${camp.id}`);
        return;
      }

      setStatus('needs_character');
    } catch (err) {
      console.error('Erro no onboarding por convite:', err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível processar o convite.'
      );
      setStatus('error');
    }
  }, [inviteCode, supabaseEnabled, repo, router]);

  useEffect(() => {
    runOnboarding();
  }, [runOnboarding]);

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      savePostLoginRedirect(`/entrar/${inviteCode}`);
      const supabase = getBrowserSupabaseClient();
      if (isSignUp) {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          `/entrar/${inviteCode}`
        )}`;
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
        } else if (data.session) {
          setStatus('loading');
          await runOnboarding();
        } else {
          setInfoMsg(
            'Conta criada! Confira seu e-mail ou peça ao Mestre para desmarcar "Confirm email" no painel do Supabase.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
        } else {
          setStatus('loading');
          await runOnboarding();
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? translateAuthError(err.message) : 'Erro ao autenticar.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMagicLink = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim() || isSubmitting || resendCooldown > 0) return;

    setIsSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      savePostLoginRedirect(`/entrar/${inviteCode}`);
      const supabase = getBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        `/entrar/${inviteCode}`
      )}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        setErrorMsg(translateAuthError(error.message));
      } else {
        setMagicSent(true);
        setResendCooldown(30);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? translateAuthError(err.message) : 'Erro ao enviar link.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCharacterCreated = async (newChar: Omit<Character, 'id'>) => {
    if (!campaign) return;
    await repo.createCharacter({
      ...newChar,
      playerId: userId || newChar.playerId,
    });
    router.replace(`/cronica/${campaign.id}`);
  };

  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-center p-4 text-parchment-200">
        <div className="w-10 h-10 rounded-full border-2 border-gold-500 border-t-transparent animate-spin mb-4" />
        <h2 className="font-serif text-lg font-bold">
          Verificando Convite {inviteCode}...
        </h2>
        <p className="text-xs text-parchment-300/60 mt-1">
          Preparando seu ingresso na teia da crônica — ANANSI.
        </p>
      </main>
    );
  }

  if (status === 'needs_character' && campaign) {
    return (
      <main className="min-h-screen bg-obsidian-950 text-parchment-200 p-4 flex flex-col items-center justify-center">
        <div className="max-w-lg w-full text-center space-y-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/30 text-gold-400 font-serif text-xs">
            <Scroll className="w-3.5 h-3.5" />
            <span>Convite Aceito: {campaign.title}</span>
          </span>
          <p className="text-xs text-parchment-300/80">
            Antes de entrar na cena, forje sua ficha histórica (Modelo A).
          </p>
        </div>

        <CharacterWizard
          isOpen={true}
          onClose={() => router.replace(`/cronica/${campaign.id}`)}
          campaignId={campaign.id}
          onCharacterCreated={handleCharacterCreated}
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#24211D_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="max-w-md w-full bg-obsidian-900 border border-gold-600/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 relative z-10">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <AnansiLogo size="md" showWordmark subtitle="Teia de Crônicas" />
          </div>
          <span className="inline-block text-[11px] font-mono text-gold-400 bg-obsidian-850 border border-gold-600/40 px-2.5 py-0.5 rounded-full">
            Convite: {inviteCode}
          </span>
          <h1 className="font-serif font-bold text-xl sm:text-2xl text-parchment-100">
            {status === 'not_found'
              ? 'Crônica não encontrada'
              : status === 'error'
              ? 'Erro ao entrar'
              : 'Entre para jogar na mesa'}
          </h1>
          <p className="text-[11px] text-parchment-300/70">
            ANANSI — Teia de Crônicas
          </p>
        </div>

        {status === 'needs_auth' && (
          <>
            <div className="grid grid-cols-2 gap-1.5 bg-obsidian-950 p-1 rounded-xl border border-obsidian-800 text-xs font-serif">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('password');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-2 rounded-lg font-semibold transition-colors ${
                  authMode === 'password'
                    ? 'bg-gold-500 text-obsidian-950'
                    : 'text-parchment-300/70 hover:text-parchment-100'
                }`}
              >
                E-mail e Senha
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('magic');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-2 rounded-lg font-semibold transition-colors ${
                  authMode === 'magic'
                    ? 'bg-gold-500 text-obsidian-950'
                    : 'text-parchment-300/70 hover:text-parchment-100'
                }`}
              >
                Link Mágico
              </button>
            </div>

            {authMode === 'password' ? (
              <form onSubmit={handlePasswordAuth} className="space-y-3.5">
                <p className="text-xs text-parchment-300/80 text-center leading-relaxed">
                  {isSignUp
                    ? 'Crie seu e-mail e senha para entrar na crônica e montar sua ficha.'
                    : 'Entre com seu e-mail e senha para acessar a crônica.'}
                </p>

                <div className="relative">
                  <Mail className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu-email@exemplo.com"
                    className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Senha (mínimo 6 caracteres)"
                    className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                  />
                </div>

                {errorMsg && (
                  <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-xl p-2.5 flex items-start gap-2 text-xs text-red-200">
                    <AlertCircle className="w-4 h-4 text-crimson-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="bg-emerald-950/50 border border-emerald-600/60 rounded-xl p-2.5 text-xs text-emerald-200">
                    {infoMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || password.length < 6}
                  className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isSubmitting
                      ? 'Autenticando...'
                      : isSignUp
                      ? 'Criar Conta e Entrar'
                      : 'Entrar na Crônica'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(!isSignUp);
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="w-full text-center text-xs text-gold-400 hover:text-gold-300 font-serif underline pt-1"
                >
                  {isSignUp
                    ? 'Já tenho conta — quero entrar'
                    : 'Primeiro acesso? Criar conta agora'}
                </button>
              </form>
            ) : magicSent ? (
              <div className="bg-emerald-950/40 border border-emerald-600/50 rounded-2xl p-5 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <p className="text-xs text-parchment-200 leading-relaxed">
                  Link mágico enviado para{' '}
                  <strong className="text-gold-300">{email}</strong>! Toque no link do seu e-mail para entrar na crônica.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isSubmitting}
                    onClick={() => handleSendMagicLink()}
                    className="w-full py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/40 text-gold-300 text-xs font-serif font-semibold rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {resendCooldown > 0
                        ? `Reenviar em ${resendCooldown}s`
                        : 'Reenviar Link Mágico'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMagicSent(false);
                      setErrorMsg('');
                    }}
                    className="text-xs text-parchment-300/70 hover:text-gold-300 underline font-serif"
                  >
                    Usar outro e-mail
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendMagicLink} className="space-y-4">
                <p className="text-xs text-parchment-300/80 text-center leading-relaxed">
                  Informe seu e-mail para receber o link de acesso e entrar direto nesta crônica.
                </p>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu-email@exemplo.com"
                    className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                  />
                </div>
                {errorMsg && (
                  <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-xl p-2.5 flex items-start gap-2 text-xs text-red-200">
                    <AlertCircle className="w-4 h-4 text-crimson-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim()}
                  className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Enviando...' : 'Receber Link Mágico'}</span>
                </button>
              </form>
            )}
          </>
        )}

        {(status === 'not_found' || status === 'error') && (
          <div className="bg-crimson-950/50 border border-crimson-700/60 rounded-2xl p-4 text-center space-y-3">
            <AlertCircle className="w-7 h-7 text-crimson-400 mx-auto" />
            <p className="text-xs text-red-200">
              {status === 'not_found'
                ? `Nenhuma crônica encontrada com o código "${inviteCode}". Peça ao Mestre para confirmar o código.`
                : errorMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                setStatus('loading');
                void runOnboarding();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tentar novamente</span>
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-obsidian-800 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-parchment-300/70 hover:text-gold-400 transition-colors font-serif"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para a Página Inicial</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
