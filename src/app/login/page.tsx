'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  Compass,
  Mail,
  Lock,
  Sparkles,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';
  const safeNext = nextPath.startsWith('/') ? nextPath : '/';
  const urlError = searchParams.get('error_description') || searchParams.get('error');

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState(urlError || '');

  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    if (urlError) {
      setErrorMsg(urlError);
    }
  }, [urlError]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    const supabase = getBrowserSupabaseClient();

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        router.replace(safeNext);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        router.replace(safeNext);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [supabaseEnabled, router, safeNext]);

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || !supabaseEnabled) return;

    setIsSending(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const supabase = getBrowserSupabaseClient();
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(error.message);
        } else if (data.session) {
          router.replace(safeNext);
        } else {
          setInfoMsg(
            'Conta criada! Confira seu e-mail para confirmar ou peça ao Mestre para desativar "Confirm email" no painel do Supabase.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          router.replace(safeNext);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#24211D_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="max-w-md w-full bg-obsidian-900 border border-gold-600/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 relative z-10">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full wax-seal mx-auto flex items-center justify-center border border-gold-500/40 shadow-lg">
            <Compass className="w-6 h-6 text-parchment-200" />
          </div>
          <h1 className="font-serif font-bold text-2xl text-parchment-100">
            Entrar no Dossiê
          </h1>
          <p className="text-xs text-parchment-300/80 leading-relaxed">
            {isSignUp
              ? 'Crie sua conta com e-mail e senha para entrar na mesa.'
              : 'Acesse sua mesa de RPG histórico assíncrono com e-mail e senha.'}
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
              disabled={isSending || !email.trim() || password.length < 6}
              className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50"
            >
              {isSending
                ? 'Aguarde...'
                : isSignUp
                ? 'Criar Conta e Entrar'
                : 'Entrar com Senha'}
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
