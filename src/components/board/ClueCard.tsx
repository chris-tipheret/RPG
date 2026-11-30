'use client';

import React from 'react';
import { Clue, ClueCategory } from '@/types/game';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  Mail,
  FileText,
  Image as ImageIcon,
  Package,
  FileQuestion,
  Pin,
  Lock,
  ExternalLink,
} from 'lucide-react';

interface ClueCardProps {
  clue: Clue;
  isPocketView?: boolean;
  canPinToBoard?: boolean;
  onPinToBoard?: (clueId: string) => void;
  onSelectForConnection?: (clueId: string) => void;
  isSelectedForConnection?: boolean;
  isConnectionMode?: boolean;
  onViewDetails?: (clue: Clue) => void;
}

export const ClueCard: React.FC<ClueCardProps> = ({
  clue,
  isPocketView = false,
  canPinToBoard = false,
  onPinToBoard,
  onSelectForConnection,
  isSelectedForConnection = false,
  isConnectionMode = false,
  onViewDetails,
}) => {
  const categoryIcons: Record<ClueCategory, React.ComponentType<{ className?: string }>> = {
    carta: Mail,
    documento: FileText,
    retrato: ImageIcon,
    objeto: Package,
    anotacao: FileQuestion,
  };

  const Icon = categoryIcons[clue.category] || FileText;

  return (
    <div
      onClick={() => {
        if (isConnectionMode && onSelectForConnection) {
          onSelectForConnection(clue.id);
        } else if (onViewDetails) {
          try {
            getAtmosphereEngine().playParchmentOpen();
          } catch (e) {}
          onViewDetails(clue);
        }
      }}
      className={`relative group rounded-xl p-4 sm:p-5 transition-all duration-300 cursor-pointer parchment-sheet ${
        isSelectedForConnection
          ? 'ring-2 ring-crimson-500 scale-[1.02] shadow-wax-seal'
          : isConnectionMode
          ? 'hover:ring-2 hover:ring-gold-500 hover:scale-[1.01]'
          : 'hover:shadow-parchment hover:-translate-y-1'
      } border border-parchment-300`}
    >
      {/* Selo de Lacre ou Alfinete de Latão no Topo */}
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex items-center justify-center z-10">
        {isPocketView ? (
          <div className="w-6 h-6 rounded-full bg-crimson-900 text-parchment-100 flex items-center justify-center shadow-md border border-crimson-600">
            <Lock className="w-3 h-3 text-parchment-200" />
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full wax-seal-premium flex items-center justify-center">
            <div className="w-2.5 h-2.5 brass-pin" />
          </div>
        )}
      </div>

      {/* Cabeçalho do Card */}
      <div className="flex items-start justify-between gap-2 mt-1 border-b border-parchment-300/80 pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-4 h-4 text-parchment-700 shrink-0" />
          <span className="text-[10px] uppercase font-bold tracking-widest text-parchment-800 font-serif">
            {clue.category}
          </span>
        </div>
        {isPocketView ? (
          <span className="text-[9px] font-serif bg-crimson-800 text-parchment-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider shadow-sm">
            No Seu Bolso
          </span>
        ) : (
          <span className="text-[9px] font-serif text-parchment-700 uppercase tracking-widest opacity-75">
            Dossiê 1808
          </span>
        )}
      </div>

      {/* Título */}
      <h4 className="font-serif font-bold text-sm sm:text-base text-parchment-900 mt-2.5 line-clamp-2 leading-snug">
        {clue.title}
      </h4>

      {/* Imagem da Pista (se houver) */}
      {clue.imageUrl && (
        <div className="mt-2 rounded-lg overflow-hidden border border-parchment-300/80 bg-obsidian-900/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={clue.imageUrl}
            alt={clue.title}
            className="w-full h-28 object-cover"
          />
        </div>
      )}

      {/* Conteúdo / Fragmento */}
      <p className="text-xs text-parchment-800 font-serif line-clamp-3 mt-2 leading-relaxed italic border-l-2 border-parchment-300 pl-2.5">
        &ldquo;{clue.content}&rdquo;
      </p>

      {/* Nota Histórica Resumida */}
      {clue.historicalNote && (
        <div className="mt-3 pt-2 border-t border-parchment-300/80 text-[11px] text-parchment-700 line-clamp-2">
          <span className="font-bold text-obsidian-950 font-serif">Registro Histórico: </span>
          {clue.historicalNote}
        </div>
      )}

      {/* Ações Específicas do Bolso */}
      {isPocketView && canPinToBoard && onPinToBoard && (
        <div className="mt-3 pt-2.5 border-t border-parchment-300 flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              try {
                getAtmosphereEngine().playWaxSealStamp();
              } catch (e) {}
              onPinToBoard(clue.id);
            }}
            className="flex-1 py-1.5 bg-crimson-800 hover:bg-crimson-700 text-parchment-100 font-serif font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95"
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Fixar no Mural do Grupo</span>
          </button>
        </div>
      )}

      {/* Indicador de Conexão */}
      {isConnectionMode && (
        <div className="mt-2 text-[10px] text-center font-bold text-crimson-700 font-serif tracking-wider uppercase">
          {isSelectedForConnection ? '● Ponto de Ligação Ativo' : 'Toque para esticar o fio'}
        </div>
      )}
    </div>
  );
};
