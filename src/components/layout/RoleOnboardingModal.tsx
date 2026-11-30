'use client';

import React from 'react';
import { Character, ActiveUserSession } from '@/types/game';
import { getSignatureSkill } from '@/lib/rules/catalogs';
import {
  Compass,
  UserCheck,
  Plus,
  Shield,
  Sparkles,
  Award,
  Crown,
  Scroll,
} from 'lucide-react';

interface RoleOnboardingModalProps {
  isOpen: boolean;
  onClose?: () => void;
  campaignTitle: string;
  characters: Character[];
  onSelectCharacter: (char: Character) => void;
  onOpenCreateWizard: () => void;
  onSelectGM: () => void;
}

export const RoleOnboardingModal: React.FC<RoleOnboardingModalProps> = ({
  isOpen,
  campaignTitle,
  characters,
  onSelectCharacter,
  onOpenCreateWizard,
  onSelectGM,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-obsidian-900 border border-gold-600/60 rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl relative space-y-5 max-h-[90vh] overflow-y-auto dossier-border">
        {/* Cabeçalho do Dossiê */}
        <div className="text-center space-y-2 border-b border-obsidian-750 pb-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full wax-seal-premium mx-auto shadow-lg mb-1">
            <span className="font-serif text-sm font-extrabold text-parchment-100">1808</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-xs text-gold-400 font-serif uppercase tracking-widest">
            <Compass className="w-3.5 h-3.5 text-gold-500" />
            <span>Travessia Real • Nau Capitânia Príncipe Real</span>
          </div>
          <h2 className="font-serif font-bold text-xl sm:text-2xl text-parchment-100 tracking-wide">
            Quem é você a bordo da Nau?
          </h2>
          <p className="text-xs sm:text-sm text-parchment-300 max-w-lg mx-auto leading-relaxed">
            A comitiva real enfrenta vendavais no Atlântico e conspirações nas cobertas.
            Selecione uma das figuras históricas da travessia para assumir seu papel ou crie sua própria identidade.
          </p>
        </div>

        {/* Lista de Personagens Disponíveis */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-serif font-bold text-parchment-300 uppercase tracking-wider px-1">
            <span>Passageiros e Oficiais a Bordo ({characters.length})</span>
            <span className="text-[11px] text-gold-400/80 font-mono">Prontos para jogar</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {characters.map((char) => (
              <div
                key={char.id}
                className="bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 hover:border-gold-500/70 rounded-xl p-3.5 transition-all duration-200 flex flex-col justify-between space-y-3 group shadow-sm hover:shadow-gold-glow/20"
              >
                <div className="flex items-start gap-3">
                  {/* Brasão de Iniciais */}
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-obsidian-700 to-obsidian-900 border border-gold-500/50 flex items-center justify-center shrink-0 text-gold-300 font-serif font-bold text-xs shadow-inner group-hover:scale-105 transition-transform">
                    {char.avatarInitials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="font-serif font-bold text-sm text-parchment-100 truncate group-hover:text-gold-300 transition-colors">
                      {char.name}
                    </h4>
                    <span className="inline-block text-[11px] text-gold-400 font-sans tracking-tight truncate">
                      {char.historicalConcept}
                    </span>
                    {(() => {
                      const sig = getSignatureSkill(char);
                      if (!sig) return null;
                      return (
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-parchment-300/80">
                          <Award className="w-3 h-3 text-gold-500 shrink-0" />
                          <span className="font-semibold text-parchment-200">{sig.name}</span>
                          <span className="text-gold-400 font-bold bg-gold-950/60 px-1 rounded border border-gold-800/40">
                            +{sig.level}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Vínculo histórico resumido */}
                {char.eventBond && (
                  <p className="text-[11px] text-parchment-300/70 italic line-clamp-2 leading-relaxed border-t border-obsidian-750/70 pt-2 font-serif">
                    &ldquo;{char.eventBond}&rdquo;
                  </p>
                )}

                {/* Botão de Assumir Papel */}
                <button
                  type="button"
                  onClick={() => onSelectCharacter(char)}
                  className="w-full py-2 bg-obsidian-800 hover:bg-gold-500 text-parchment-200 hover:text-obsidian-950 border border-gold-600/40 hover:border-gold-400 font-serif font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95 group-hover:border-gold-500"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Assumir este Papel</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Ações Secundárias: Criar Novo ou Entrar como Mestre */}
        <div className="pt-2 border-t border-obsidian-750 space-y-3">
          <button
            type="button"
            onClick={onOpenCreateWizard}
            className="w-full py-2.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 hover:border-gold-400 text-gold-300 font-serif font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <Scroll className="w-4 h-4 text-gold-400" />
            <span>Criar Novo Personagem Histórico (Ofício Próprio)</span>
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onSelectGM}
              className="inline-flex items-center gap-1.5 text-xs text-parchment-300/60 hover:text-gold-400 transition-colors font-serif py-1 px-3 rounded-lg hover:bg-obsidian-800"
            >
              <Crown className="w-3.5 h-3.5 text-gold-500/80" />
              <span>Sou o Mestre / Narrador da Sessão (Acesso à Coxia e Segredos)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
