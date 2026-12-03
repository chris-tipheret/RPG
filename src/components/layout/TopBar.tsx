'use client';

import React, { useState } from 'react';
import { ActiveUserSession, AtmosphereType } from '@/types/game';
import { AudioMixerPopover } from './AudioMixerPopover';
import { RulesGuideModal } from './RulesGuideModal';
import {
  ShieldAlert,
  UserCheck,
  RotateCcw,
  SlidersHorizontal,
  Compass,
  Share2,
  Check,
  Music,
  LogOut,
  RefreshCw,
  HelpCircle,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/client';

interface TopBarProps {
  campaignTitle: string;
  historicalPeriod?: string;
  inviteCode?: string;
  activeSession: ActiveUserSession;
  onRoleChange: (session: ActiveUserSession) => void;
  availableCharacters: Array<{ id: string; name: string; concept: string; playerId: string }>;
  onOpenGMPanel: () => void;
  currentAtmosphere: AtmosphereType;
  onAtmosphereChange?: (atm: AtmosphereType) => void;
  onResetDemo: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
  syncStatus?: 'live' | 'syncing' | 'offline';
  onManualSync?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  campaignTitle,
  historicalPeriod,
  inviteCode,
  activeSession,
  onRoleChange,
  availableCharacters,
  onOpenGMPanel,
  onResetDemo,
  userEmail,
  onSignOut,
  syncStatus = 'live',
  onManualSync,
}) => {
  const isDemoMode = !isSupabaseConfigured();
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showAudioMixer, setShowAudioMixer] = useState(false);
  const [showRulesGuide, setShowRulesGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      const targetUrl =
        !isDemoMode && inviteCode
          ? `${window.location.origin}/entrar/${inviteCode}`
          : window.location.href;
      navigator.clipboard.writeText(targetUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const sealBadge = (() => {
    const yearMatch =
      campaignTitle.match(/\b\d{3,4}\b/)?.[0] ||
      historicalPeriod?.match(/\b\d{3,4}\b/)?.[0];
    if (yearMatch) return yearMatch;
    const words = campaignTitle.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}`.toUpperCase();
    }
    return campaignTitle.slice(0, 2).toUpperCase() || 'DH';
  })();

  return (
    <>
      <header className="sticky top-0 z-30 bg-obsidian-900/95 backdrop-blur-md border-b border-obsidian-600 px-3 py-2.5 sm:px-6">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Lado Esquerdo: Identidade da Crônica */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full wax-seal flex items-center justify-center shrink-0 border border-gold-500/40 shadow-sm">
            <span className="font-serif text-[11px] font-bold text-parchment-200">{sealBadge}</span>
          </div>
          <div className="min-w-0">
            <h1 className="font-serif font-bold text-sm sm:text-base text-parchment-100 truncate tracking-wide flex items-center gap-1.5">
              <span>{campaignTitle}</span>
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-parchment-300/70 font-sans truncate">
              <Compass className="w-3 h-3 text-gold-500 shrink-0" />
              <span className="truncate">{historicalPeriod || 'Câmara de Investigação Histórica'}</span>
            </div>
          </div>
        </div>

        {/* Lado Direito: Role Switcher + Clima + Painel do Mestre */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Indicador de Sincronização em Tempo Real */}
          <button
            type="button"
            onClick={onManualSync}
            title={
              syncStatus === 'offline'
                ? 'Conexão instável — toque para tentar sincronizar novamente'
                : syncStatus === 'syncing'
                ? 'Sincronizando registros da mesa...'
                : 'Sincronizado em tempo real — toque para atualizar agora'
            }
            className={`flex items-center gap-1.5 text-[10px] font-mono px-2 py-1 rounded-lg border shadow-sm transition-colors ${
              syncStatus === 'offline'
                ? 'text-red-200 bg-crimson-950/80 border-crimson-600/60'
                : syncStatus === 'syncing'
                ? 'text-gold-300 bg-obsidian-800 border-gold-500/50'
                : 'text-emerald-400 bg-emerald-950/70 border-emerald-600/40 hover:border-emerald-400'
            }`}
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw className="w-2.5 h-2.5 animate-spin text-gold-400" />
            ) : (
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'offline' ? 'bg-red-400' : 'bg-emerald-400 animate-pulse'
                }`}
              />
            )}
            <span className="hidden xl:inline">
              {syncStatus === 'offline'
                ? 'Sem conexão'
                : syncStatus === 'syncing'
                ? 'Sincronizando...'
                : 'Ao Vivo'}
            </span>
          </button>

          {/* Botão Copiar Link para Amigos */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="p-1.5 sm:px-2.5 sm:py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-650 hover:border-gold-600/50 text-parchment-200 text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
            title={
              inviteCode
                ? `Copiar link de convite (Código: ${inviteCode})`
                : 'Copiar link da mesa para convidar amigos'
            }
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline text-emerald-400 font-sans">Copiado!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-gold-400" />
                <span className="hidden sm:inline font-serif">
                  {inviteCode ? `Convidar (${inviteCode})` : 'Convidar'}
                </span>
              </>
            )}
          </button>

          {/* Botão Mixer Sonoro & Música de Época */}
          <button
            type="button"
            onClick={() => setShowAudioMixer(true)}
            className="p-1.5 sm:px-2.5 sm:py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/50 text-gold-400 text-xs rounded-lg transition-all flex items-center gap-1.5 shadow-sm"
            title="Música de Época, Ambiência e Volumes"
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden md:inline font-serif">Música &amp; Som</span>
          </button>

          {/* Botão Guia Rápido de Regras (Cola do Jogador 3d6) */}
          <button
            type="button"
            onClick={() => setShowRulesGuide(true)}
            className="p-1.5 sm:px-2 sm:py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-650 hover:border-gold-500/60 text-gold-300 text-xs rounded-lg transition-colors flex items-center gap-1 shadow-sm"
            title="Cola do Jogador: Regras rápidas do sistema 3d6"
            aria-label="Abrir guia rápido de regras 3d6"
          >
            <HelpCircle className="w-3.5 h-3.5 text-gold-400" />
            <span className="hidden lg:inline font-serif">Regras</span>
          </button>

          {/* Role Switcher (Visível APENAS em Modo Demo) */}
          {isDemoMode ? (
            <div className="relative">
              <button
                onClick={() => setShowRoleMenu(!showRoleMenu)}
                className="flex items-center gap-1.5 bg-obsidian-800 hover:bg-obsidian-700 border border-gold-600/60 text-parchment-200 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all shadow-sm"
                title="Alternar Papel (Mestre ou Jogadores)"
              >
                <UserCheck className="w-3.5 h-3.5 text-gold-500" />
                <div className="text-left flex flex-col items-start leading-tight">
                  <span className="text-[10px] text-gold-400 uppercase tracking-wider font-semibold">
                    {activeSession.role === 'gm' ? 'Narrador' : 'Jogador'}
                  </span>
                  <span className="max-w-[85px] sm:max-w-[130px] truncate text-parchment-100 font-serif">
                    {activeSession.characterName || activeSession.playerName}
                  </span>
                </div>
              </button>

              {/* Menu Dropdown de Papéis */}
              {showRoleMenu && (
                <>
                  {/* Backdrop invisível para fechar ao clicar fora */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowRoleMenu(false)}
                  />
                  <div className="absolute right-0 mt-3 w-64 bg-obsidian-850 border border-obsidian-600 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-2.5 py-1.5 text-[11px] font-semibold text-parchment-300/80 border-b border-obsidian-700 flex justify-between items-center">
                      <span>Alternar Ponto de Vista</span>
                      <span className="text-[9px] bg-gold-900/50 text-gold-400 px-1.5 py-0.5 rounded border border-gold-700/50">
                        Modo Demo
                      </span>
                    </div>

                    {/* Opção Mestre */}
                    <button
                      onClick={() => {
                        onRoleChange({
                          role: 'gm',
                          playerId: 'gm-user-id',
                          playerName: 'Mestre (Narrador)',
                        });
                        setShowRoleMenu(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 mt-1 rounded-lg text-xs flex items-center justify-between transition-colors ${
                        activeSession.role === 'gm'
                          ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40 font-semibold'
                          : 'hover:bg-obsidian-750 text-parchment-200'
                      }`}
                    >
                      <div>
                        <div className="font-serif">Mestre (Narrador)</div>
                        <div className="text-[10px] text-parchment-300/70">Acesso irrestrito e Coxia</div>
                      </div>
                      {activeSession.role === 'gm' && <span className="text-gold-400 text-xs">●</span>}
                    </button>

                    {/* Personagens Jogadores */}
                    {availableCharacters.map((char) => {
                      const isCurrent =
                        activeSession.role === 'player' && activeSession.characterId === char.id;
                      return (
                        <button
                          key={char.id}
                          onClick={() => {
                            onRoleChange({
                              role: 'player',
                              playerId: char.playerId,
                              playerName: char.name,
                              characterId: char.id,
                              characterName: char.name,
                            });
                            setShowRoleMenu(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 mt-1 rounded-lg text-xs flex items-center justify-between transition-colors ${
                            isCurrent
                              ? 'bg-gold-500/20 text-gold-300 border border-gold-500/40 font-semibold'
                              : 'hover:bg-obsidian-750 text-parchment-200'
                          }`}
                        >
                          <div className="min-w-0 pr-1">
                            <div className="font-serif truncate">{char.name}</div>
                            <div className="text-[10px] text-parchment-300/70 truncate">{char.concept}</div>
                          </div>
                          {isCurrent && <span className="text-gold-400 text-xs shrink-0">●</span>}
                        </button>
                      );
                    })}

                    {/* Divisor e Reset Demo */}
                    <div className="border-t border-obsidian-700 mt-2 pt-1.5">
                      <button
                        onClick={() => {
                          setShowResetConfirm(true);
                          setShowRoleMenu(false);
                        }}
                        className="w-full text-left px-2 py-1.5 text-[11px] text-crimson-500 hover:text-crimson-400 flex items-center gap-1.5 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restaurar Crônica Inicial (1808)</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-1.5">
              <div
                className="flex items-center gap-1.5 bg-obsidian-800 border border-obsidian-650 text-parchment-200 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg text-xs"
                title={userEmail ? `Logado como ${userEmail}` : undefined}
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <div className="text-left flex flex-col items-start leading-tight">
                  <span className="text-[9px] sm:text-[10px] text-gold-400 uppercase tracking-wider font-semibold">
                    {activeSession.role === 'gm' ? 'Narrador' : 'Jogador'}
                  </span>
                  <span className="max-w-[68px] sm:max-w-[140px] truncate text-parchment-100 font-serif text-[11px] sm:text-xs">
                    {activeSession.characterName || activeSession.playerName}
                  </span>
                  {userEmail && (
                    <span className="hidden lg:block max-w-[140px] truncate text-[9px] text-parchment-300/60">
                      {userEmail}
                    </span>
                  )}
                </div>
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="p-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-650 text-parchment-300 hover:text-crimson-400 rounded-lg transition-colors flex items-center gap-1 text-xs"
                  title="Sair da conta"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Sair</span>
                </button>
              )}
            </div>
          )}

          {/* Botão Painel do Mestre (Visível apenas quando Mestre está ativo) */}
          {activeSession.role === 'gm' && (
            <button
              onClick={onOpenGMPanel}
              className="bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shadow-gold-glow animate-in fade-in"
              title="Abrir Painel do Mestre e Coxia com IA"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Coxia & Painel</span>
              <span className="sm:hidden">Mestre</span>
            </button>
          )}
        </div>
      </div>
    </header>

    {/* Popover Completo do Mixer de Áudio e Música de Época (fora do header para não ser preso pelo backdrop-blur) */}
    <AudioMixerPopover
      isOpen={showAudioMixer}
      onClose={() => setShowAudioMixer(false)}
    />

    {/* Guia Rápido de Regras In-App (Cola do Jogador) */}
    <RulesGuideModal
      isOpen={showRulesGuide}
      onClose={() => setShowRulesGuide(false)}
    />

    {/* Modal de Confirmação de Reset dos Dados de Demonstração (fora do header) */}
    {showResetConfirm && (
      <div className="fixed inset-0 bg-black/80 z-[110] flex items-center justify-center p-4">
        <div className="bg-obsidian-850 border border-crimson-600/70 p-5 rounded-2xl max-w-sm w-full shadow-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-crimson-900/60 border border-crimson-500 mx-auto flex items-center justify-center text-crimson-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-serif text-base font-bold text-parchment-100">
              Restaurar Dados Originais?
            </h3>
            <p className="text-xs text-parchment-300 mt-1.5">
              Isso recarregará as pistas originais, o histórico inicial de 1808 e as anotações padrão da nau Príncipe Real.
            </p>
          </div>
          <div className="flex gap-2 justify-center pt-2">
            <button
              onClick={() => setShowResetConfirm(false)}
              className="px-4 py-2 text-xs rounded-lg bg-obsidian-700 text-parchment-300 hover:bg-obsidian-600 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={() => {
                onResetDemo();
                setShowResetConfirm(false);
              }}
              className="px-4 py-2 text-xs rounded-lg bg-crimson-600 hover:bg-crimson-500 text-parchment-100 font-semibold transition-colors"
            >
              Sim, Restaurar
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
};
