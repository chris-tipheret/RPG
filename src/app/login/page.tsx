'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { Compass, Mail, Sparkles, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';
  const safeNext = nextPath.startsWith('/') ? nextPath : '/';

  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    if (!supabaseEnabled) return;
    const supabase = getBrowserSupabaseClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        router.replace(safeNext);
      }
    });
  }, [supabaseEnabled, router, safeNext]);

  const handleSendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !supabaseEnabled) return;

    setIsSending(true);
    setErrorMsg('');
    try {
      const supabase = getBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        safeNext
      )}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: redirectTo,
        },
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setSent(true);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao enviar link de acesso.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#24211D_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="max-w-md w-full bg-obsidian-900 border border-gold-600/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 relative z-10">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full wax-seal mx-auto flex items-center justify-center border border-gold-500/40 shadow-lg">
            <Compass className="w-6 h-6 text-parchment-200" />
          </div>
          <h1 className="font-serif font-bold text-2xl text-parchment-100">
            Entrar no Dossiê
          </h1>
          <p className="text-xs text-parchment-300/80 leading-relaxed">
            Acesse sua mesa de RPG histórico assíncrono com link mágico por e-mail — sem precisar decorar senhas.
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
        ) : sent ? (
          <div className="bg-emerald-950/40 border border-emerald-600/50 rounded-2xl p-5 text-center space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <h2 className="font-serif font-bold text-base text-parchment-100">
              Despacho Enviado!
            </h2>
            <p className="text-xs text-parchment-300 leading-relaxed">
              Enviamos um link mágico para <strong className="text-gold-300">{email}</strong>. Abra seu e-mail neste celular e toque no link para entrar direto na crônica.
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="text-xs text-gold-400 hover:text-gold-300 underline font-serif"
            >
              Usar outro e-mail
            </button>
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
              className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50"
            >
              {isSending ? 'Enviando link mágico...' : 'Enviar Link Mágico'}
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
