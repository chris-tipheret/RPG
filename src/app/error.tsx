'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Erro inesperado na aplicação:', error);
  }, [error]);

  return (
    <main className="min-h-screen bg-obsidian-950 text-parchment-200 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-obsidian-900 border border-crimson-700/70 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-2xl">
        <div className="w-12 h-12 rounded-full bg-crimson-950 border border-crimson-600/60 mx-auto flex items-center justify-center text-crimson-400">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="font-serif font-bold text-xl text-parchment-100">
          Algo interrompeu o despacho
        </h2>
        <p className="text-xs text-parchment-300/80 leading-relaxed">
          Ocorreu uma falha momentânea ao carregar esta página. Tente novamente ou retorne para o Lobby.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            onClick={reset}
            className="flex-1 py-2.5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-xl flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Tentar Novamente</span>
          </button>
          <Link
            href="/"
            className="flex-1 py-2.5 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-600 text-parchment-200 font-serif font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Ir para o Lobby</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
