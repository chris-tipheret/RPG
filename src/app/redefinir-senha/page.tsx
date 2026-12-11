'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { translateAuthError } from '@/lib/supabase/authHelpers';
import { AnansiLogo } from '@/components/brand/AnansiLogo';
import { Lock, ArrowLeft, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const supabaseEnabled = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseEnabled || isSaving) return;

    if (password.length < 6) {
      setErrorMsg('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('As senhas não conferem.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const supabase = getBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(translateAuthError(error.message));
      } else {
        setSuccessMsg('Senha atualizada com sucesso! Redirecionando para o lobby...');
        setTimeout(() => {
          router.replace('/');
        }, 1200);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? translateAuthError(err.message) : 'Erro ao atualizar senha.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#24211D_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="max-w-md w-full bg-obsidian-900 border border-gold-600/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 relative z-10">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <AnansiLogo size="md" showWordmark={false} />
          </div>
          <h1 className="font-serif text-xl sm:text-2xl font-bold text-gold-400">
            Redefinir Senha
          </h1>
          <p className="text-xs text-parchment-300/80">
            Escolha uma nova senha para acessar suas crônicas.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-serif text-parchment-200">
              Nova Senha (mínimo 6 caracteres)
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

          <div className="space-y-1.5">
            <label className="block text-xs font-serif text-parchment-200">
              Confirmar Nova Senha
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

          {errorMsg && (
            <div className="bg-crimson-950/70 border border-crimson-700/70 rounded-xl p-2.5 flex items-start gap-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-crimson-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-950/60 border border-emerald-600/60 rounded-xl p-2.5 flex items-start gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving || !supabaseEnabled}
            className="w-full py-3 bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-obsidian-950 font-serif font-extrabold text-sm rounded-xl shadow-gold-glow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isSaving ? 'Salvando...' : 'Salvar Nova Senha'}</span>
          </button>
        </form>

        <div className="pt-2 border-t border-obsidian-800 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-parchment-300 hover:text-gold-300 font-serif"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para o login</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
