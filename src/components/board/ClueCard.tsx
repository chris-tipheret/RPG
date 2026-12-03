'use client';

import React from 'react';
import { Clue, ClueCategory } from '@/types/game';
import { getAtmosphereEngine } from '@/lib/audio/WebAudioAtmosphereEngine';
import {
  Mail,
  FileText,
  Image as ImageIcon,
  Package,
  Feather,
  Pin,
  Lock,
  ExternalLink,
} from 'lucide-react';

export interface ClueCategoryMeta {
  label: string;
  shortLabel: string;
  stamp: string;
  icon: React.ComponentType<{ className?: string }>;
  cardClass: string;
  sealType: 'crimson' | 'gold' | 'pin';
  isDark: boolean;
}

export const CLUE_CATEGORY_META: Record<ClueCategory, ClueCategoryMeta> = {
  carta: {
    label: 'Carta & Missiva',
    shortLabel: 'Cartas',
    stamp: 'Correspondência Selada',
    icon: Mail,
    cardClass: 'dossier-letter',
    sealType: 'crimson',
    isDark: false,
  },
  anotacao: {
    label: 'Bilhete Rasgado',
    shortLabel: 'Bilhetes',
    stamp: 'Recado Avulso',
    icon: Feather,
    cardClass: 'dossier-torn-note',
    sealType: 'pin',
    isDark: false,
  },
  documento: {
    label: 'Documento Oficial',
    shortLabel: 'Documentos',
    stamp: 'Arquivo Régio 1808',
    icon: FileText,
    cardClass: 'dossier-official-doc',
    sealType: 'gold',
    isDark: false,
  },
  objeto: {
    label: 'Prova Material',
    shortLabel: 'Objetos',
    stamp: 'Evidência Física',
    icon: Package,
    cardClass: 'dossier-evidence-folio',
    sealType: 'pin',
    isDark: true,
  },
  retrato: {
    label: 'Retrato / Efígie',
    shortLabel: 'Retratos',
    stamp: 'Gabinete de Efígies',
    icon: ImageIcon,
    cardClass: 'dossier-official-doc',
    sealType: 'gold',
    isDark: false,
  },
};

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
  const meta = CLUE_CATEGORY_META[clue.category] || CLUE_CATEGORY_META.documento;
  const Icon = meta.icon;
  const isSecretPocket = isPocketView || clue.visibility === 'pocket';
  const effectiveSeal = isSecretPocket ? 'crimson' : meta.sealType;

  return (
    <div
      onClick={() => {
        if (isConnectionMode && onSelectForConnection) {
          onSelectForConnection(clue.id);
        } else if (onViewDetails) {
          try {
            getAtmosphereEngine().playParchmentOpen();
          } catch {}
          onViewDetails(clue);
        }
      }}
      className={`relative group rounded-xl p-4 sm:p-5 pt-5 transition-all duration-300 cursor-pointer flex flex-col justify-between ${meta.cardClass} ${
        isSelectedForConnection
          ? 'ring-2 ring-crimson-500 scale-[1.02] shadow-wax-seal'
          : isConnectionMode
          ? 'hover:ring-2 hover:ring-gold-500 hover:scale-[1.01]'
          : isSecretPocket
          ? 'ring-1 ring-crimson-600/70 hover:-translate-y-1 hover:shadow-wax-seal'
          : 'hover:shadow-parchment hover:-translate-y-1'
      }`}
    >
      {/* Decoração de borda rasgada para bilhetes rápidos */}
      {clue.category === 'anotacao' && (
        <div
          aria-hidden="true"
          className="absolute inset-x-3 bottom-1 h-1 border-b-2 border-dotted border-parchment-700/35 pointer-events-none"
        />
      )}

      {/* Selo de Cera Vermelho/Dourado ou Alfinete de Latão no Topo */}
      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center justify-center z-10">
        {isSecretPocket ? (
          <div
            className="w-7 h-7 rounded-full wax-seal-premium flex items-center justify-center"
            title="Documento Secreto — No Seu Bolso"
          >
            <Lock className="w-3.5 h-3.5 text-parchment-100" />
          </div>
        ) : effectiveSeal === 'gold' ? (
          <div
            className="w-7 h-7 rounded-full wax-seal-gold flex items-center justify-center"
            title="Selo Oficial em Cera Dourada"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-obsidian-950/35 border border-gold-300/70" />
          </div>
        ) : effectiveSeal === 'crimson' ? (
          <div
            className="w-7 h-7 rounded-full wax-seal-premium flex items-center justify-center"
            title="Lacre de Cera Vermelha"
          >
            <div className="w-2.5 h-2.5 brass-pin" />
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full bg-obsidian-900/90 border border-gold-600/50 flex items-center justify-center shadow-md">
            <div className="w-3 h-3 brass-pin" />
          </div>
        )}
      </div>

      <div>
        {/* Cabeçalho do Dossiê */}
        <div
          className={`flex items-center justify-between gap-2 pb-2 border-b ${
            meta.isDark ? 'border-obsidian-600' : 'border-parchment-700/20'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Icon
              className={`w-4 h-4 shrink-0 ${
                meta.isDark ? 'text-gold-400' : 'text-crimson-700'
              }`}
            />
            <span
              className={`text-[10px] uppercase font-bold tracking-widest font-serif truncate ${
                meta.isDark ? 'text-gold-300' : 'text-parchment-900'
              }`}
            >
              {meta.label}
            </span>
          </div>

          {isSecretPocket ? (
            <span className="shrink-0 text-[9px] font-serif bg-crimson-700 text-parchment-50 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shadow-sm border border-crimson-500/70">
              Meu Bolso
            </span>
          ) : (
            <span
              className={`shrink-0 text-[9px] font-serif uppercase tracking-widest px-1.5 py-0.5 rounded border ${
                clue.category === 'documento'
                  ? 'border-gold-700/50 text-parchment-900 bg-gold-300/25 font-bold'
                  : meta.isDark
                  ? 'border-gold-600/40 text-gold-300 bg-obsidian-950/60'
                  : 'border-parchment-700/25 text-parchment-800 bg-parchment-50/40'
              }`}
            >
              {meta.stamp}
            </span>
          )}
        </div>

        {/* Título da Pista */}
        <h4
          className={`font-serif font-bold text-base sm:text-[17px] mt-2.5 line-clamp-2 leading-snug ${
            meta.isDark ? 'text-parchment-100' : 'text-obsidian-950'
          }`}
        >
          {clue.title}
        </h4>

        {/* Imagem / Ilustração / Retrato */}
        {clue.imageUrl && (
          <div
            className={`mt-2.5 rounded-lg overflow-hidden border ${
              clue.category === 'retrato'
                ? 'p-1.5 bg-obsidian-900/10 border-gold-700/50 shadow-inner'
                : meta.isDark
                ? 'border-gold-600/40 bg-obsidian-950'
                : 'border-parchment-700/30 bg-obsidian-900/10'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={clue.imageUrl}
              alt={clue.title}
              className={`w-full h-32 object-cover ${
                clue.category === 'retrato' ? 'rounded border border-gold-600/30 sepia-[0.2]' : ''
              }`}
            />
          </div>
        )}

        {/* Conteúdo / Transcrição */}
        <p
          className={`mt-2.5 line-clamp-3 leading-relaxed border-l-2 pl-2.5 ${
            clue.category === 'anotacao'
              ? 'font-handwriting text-lg leading-snug text-obsidian-950 border-crimson-600/60'
              : meta.isDark
              ? 'font-serif text-xs sm:text-[13px] italic text-parchment-200 border-gold-500/60'
              : 'font-serif text-xs sm:text-[13px] italic text-parchment-900 border-parchment-700/35'
          }`}
        >
          &ldquo;{clue.content}&rdquo;
        </p>

        {/* Contexto Histórico */}
        {clue.historicalNote && (
          <div
            className={`mt-3 pt-2 border-t text-[11px] line-clamp-2 ${
              meta.isDark
                ? 'border-obsidian-600 text-parchment-300'
                : 'border-parchment-700/20 text-parchment-800'
            }`}
          >
            <span
              className={`font-bold font-serif ${
                meta.isDark ? 'text-gold-300' : 'text-obsidian-950'
              }`}
            >
              Registro: {' '}
            </span>
            {clue.historicalNote}
          </div>
        )}
      </div>

      {/* Rodapé / Ações */}
      <div className="mt-3 pt-2">
        {isPocketView && canPinToBoard && onPinToBoard && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              try {
                getAtmosphereEngine().playWaxSealStamp();
              } catch {}
              onPinToBoard(clue.id);
            }}
            className="w-full py-2 bg-crimson-700 hover:bg-crimson-600 text-parchment-50 font-serif font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 mb-2"
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Fixar no Mural Público</span>
          </button>
        )}

        {isConnectionMode ? (
          <div className="text-[10px] text-center font-bold text-crimson-600 font-serif tracking-wider uppercase py-1">
            {isSelectedForConnection ? '● Ponto de Ligação Ativo' : 'Toque para esticar o fio'}
          </div>
        ) : (
          <div
            className={`flex items-center justify-between text-[11px] font-serif pt-1.5 border-t ${
              meta.isDark
                ? 'border-obsidian-700 text-gold-300/90'
                : 'border-parchment-700/15 text-parchment-800/80'
            }`}
          >
            <span>{isSecretPocket ? 'Acesso Restrito' : 'Acervo da Crônica'}</span>
            <span className="inline-flex items-center gap-1 font-bold group-hover:underline">
              <span>Ampliar</span>
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
