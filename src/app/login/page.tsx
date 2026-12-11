'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  consumePostLoginRedirect,
  savePostLoginRedirect,
  translateAuthError,
} from '@/lib/supabase/authHelpers';
import { AnansiLogo } from '@/components/brand/AnansiLogo';
import {
  Mail,
  Lock,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';
  const safeNext = nextPath.startsWith('/') ? nextPath : '/';
  const urlError = searchParams.get('error_description') || searchParams.get('error');

  const [authMode, setAuthMode] = useState<'password' | 'magic'>('password');
  const [isSignUp, setIsSignUp] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState(
    urlError ? translateAuthError(urlError) : ''
  );

  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    if (urlError) {
      setErrorMsg(translateAuthError(urlError));
    }
  }, [urlError]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    const supabase = getBrowserSupabaseClient();

    const redirectIfAuthenticated = () => {
      const target =
        safeNext !== '/' ? safeNext : consumePostLoginRedirect() || '/';
      router.replace(target);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        redirectIfAuthenticated();
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          redirectIfAuthenticated();
        }
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [supabaseEnabled, router, safeNext]);

  const handleSendMagicLink = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim() || !supabaseEnabled || isSending || resendCooldown > 0) return;

    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      savePostLoginRedirect(safeNext);
      const supabase = getBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        safeNext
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
      setIsSending(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabaseEnabled || isSending) return;
    if (!email.trim()) {
      setErrorMsg('Informe seu e-mail acima para receber o link de redefinição de senha.');
      setInfoMsg('');
      return;
    }

    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const supabase = getBrowserSupabaseClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/redefinir-senha`,
      });
      if (error) {
        setErrorMsg(translateAuthError(error.message));
      } else {
        setInfoMsg('Enviamos um link de redefinição de senha para o seu e-mail.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? translateAuthError(err.message) : 'Erro ao solicitar redefinição.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || !supabaseEnabled || isSending) return;

    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      savePostLoginRedirect(safeNext);
      const supabase = getBrowserSupabaseClient();
      if (isSignUp) {
        if (!displayName.trim()) {
          setErrorMsg('Informe seu nome de exibição para criar a conta.');
          setIsSending(false);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('As senhas não conferem.');
          setIsSending(false);
          return;
        }
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          safeNext
        )}`;
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: { display_name: displayName.trim() },
          },
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
        } else if (data.session) {
          const target =
            safeNext !== '/' ? safeNext : consumePostLoginRedirect() || '/';
          router.replace(target);
        } else {
          setInfoMsg(
            'Conta criada! Confira seu e-mail para confirmar o acesso ou peça ao Mestre para desmarcar "Confirm email" no Supabase.'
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
          const target =
            safeNext !== '/' ? safeNext : consumePostLoginRedirect() || '/';
          router.replace(target);
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? translateAuthError(err.message) : 'Erro ao autenticar.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#24211D_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="max-w-md w-full bg-obsidian-900 border border-gold-600/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 relative z-10">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <AnansiLogo size="md" showWordmark subtitle="Teia de Crônicas" />
          </div>
          <h1 className="font-serif font-bold text-xl sm:text-2xl text-parchment-100">
            Entrar na Crônica
          </h1>
          <p className="text-xs text-parchment-300/80 leading-relaxed">
            {safeNext.startsWith('/entrar/')
              ? 'Faça login em ANANSI — Teia de Crônicas para ingressar automaticamente na mesa convidada.'
              : 'Acesse sua mesa em ANANSI — Teia de Crônicas para ligar pistas, NPCs e turnos.'}
          </p>
        </div>

        {!supabaseEnabled ? (
          <div className="bg-obsidian-850 border border-gold-600/40 rounded-2xl p-4 space-y-3 text-center">
            <div className="flex items-center justify-center gap-2 text-gold-400 font-serif font-bold text-sm">
              <Sparkles className="w-4 h-4" />
              <span>Modo Demo Ativo (LocalStorage)</span>
            </div>
            <p className="text-xs text-parchment-300/80 leading-relaxed">
              As variáveis do Supabase não estão configuradas neste ambiente. Você pode jogar localmente no Modo Demo sem precisar de login.
            </p>
            <Link
              href={safeNext}
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl transition-all shadow-gold-glow"
            >
              <span>Continuar em Modo Demo</span>
            </Link>
          </div>
        ) : (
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
                <div className="space-y-1.5">
                  <label className="block text-xs font-serif text-parchment-200">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                    />
                  </div>
                </div>

                {isSignUp && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-serif text-parchment-200">
                      Nome de Exibição
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Como os jogadores verão você"
                      className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl px-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-serif text-parchment-200">
                    Senha (mínimo 6 caracteres)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                    />
                  </div>
                  {!isSignUp && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        disabled={isSending}
                        className="text-[11px] font-serif text-gold-400 hover:text-gold-300 underline-offset-2 hover:underline disabled:opacity-50"
                      >
                        Esqueci minha senha
                      </button>
                    </div>
                  )}
                </div>

                {isSignUp && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-serif text-parchment-200">
                      Confirmar Senha
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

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
                  disabled={isSending || !email.trim() || password.length < 6}
                  className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSending && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isSending
                      ? 'Autenticando...'
                      : isSignUp
                      ? 'Criar Conta e Entrar'
                      : 'Entrar com Senha'}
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
                    : 'Primeiro acesso? Criar conta com e-mail e senha'}
                </button>
              </form>
            ) : magicSent ? (
              <div className="bg-emerald-950/40 border border-emerald-600/50 rounded-2xl p-5 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <h2 className="font-serif font-bold text-base text-parchment-100">
                  Link Mágico Enviado!
                </h2>
                <p className="text-xs text-parchment-300 leading-relaxed">
                  Enviamos o acesso para <strong className="text-gold-300">{email}</strong>. Abra seu e-mail neste mesmo navegador e toque no link para entrar.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isSending}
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
                <div className="space-y-1.5">
                  <label className="block text-xs font-serif text-parchment-200">
                    Seu e-mail de jogador
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gold-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="w-full bg-obsidian-850 border border-obsidian-600 focus:border-gold-500 rounded-xl pl-9 pr-3 py-2.5 text-sm text-parchment-100 placeholder-parchment-300/40 focus:outline-none"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-xl p-2.5 flex items-start gap-2 text-xs text-red-200">
                    <AlertCircle className="w-4 h-4 text-crimson-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSending || !email.trim()}
                  className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSending && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isSending ? 'Enviando link mágico...' : 'Enviar Link Mágico'}
                  </span>
                </button>
              </form>
            )}
          </>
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

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-obsidian-950 flex items-center justify-center text-parchment-300 text-xs font-serif">
          Carregando acesso...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
