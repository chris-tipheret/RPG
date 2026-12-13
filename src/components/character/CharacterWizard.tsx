'use client';

import React, { useState } from 'react';
import { CampaignSettings, Character, SkillId } from '@/types/game';
import FichaBandeiraVazia, { type DadosFichaBandeira } from '@/components/FichaBandeiraVazia';
import { CharacterAvatarPanel } from './CharacterAvatarPanel';
import { X, UserPlus } from 'lucide-react';

interface CharacterWizardProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId: string;
  chronicleName?: string;
  campaignSettings?: CampaignSettings;
  onCharacterCreated: (newChar: Omit<Character, 'id'> & { age: number }) => Promise<void>;
}

const DEFAULT_SKILLS: Record<SkillId, 0 | 1 | 2> = {
  escrutinio: 0,
  erudicao: 0,
  oficios: 0,
  saberes_mitos: 0,
  labia: 0,
  etiqueta: 0,
  empatia: 0,
  ruas: 0,
  sombra: 0,
  sertao_mata_mar: 0,
  prontidao: 0,
  confronto: 0,
};

export const CharacterWizard: React.FC<CharacterWizardProps> = ({
  isOpen,
  onClose,
  campaignId,
  chronicleName,
  onCharacterCreated,
}) => {
  const [avatarUrl, setAvatarUrl] = useState('');
  const [mapTokenUrl, setMapTokenUrl] = useState('');
  const [wizardTab, setWizardTab] = useState<'ficha' | 'avatar'>('ficha');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSave = async (ficha: DadosFichaBandeira) => {
    const nome = ficha.nome.trim();
    if (!nome) {
      setSaveError('Informe o nome do personagem antes de salvar.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const initials = nome
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || 'PJ';

      await onCharacterCreated({
        campaignId,
        playerId: 'local-player',
        playerName: 'Jogador',
        name: nome,
        age: ficha.idade ?? 25,
        avatarUrl: avatarUrl || undefined,
        mapTokenUrl: mapTokenUrl || undefined,
        avatarInitials: initials,
        historicalConcept: ficha.historico || 'Personagem da Crônica',
        eventBond: ficha.caracteristicas.filter(Boolean).join(' · '),
        secretMotivation: '',
        abilities: {
          perspicacia: 0,
          presenca: 0,
          desenvoltura: 0,
          tempera: 0,
        },
        skills: { ...DEFAULT_SKILLS },
        qualities: [],
        flaws: [],
        breathCurrent: ficha.resistenciaMarcada,
        breathMax: 20,
        woundsCurrent: ficha.danoCriticoMarcado,
        woundsMax: 6,
        inventory: [
          {
            id: '__ficha_bandeira__',
            name: '__ficha_bandeira__',
            category: 'documento',
            quantity: 1,
            note: JSON.stringify(ficha),
          },
        ],
        conditions: [],
      });
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao criar personagem.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-gold-600/40 bg-obsidian-950 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-obsidian-800 bg-obsidian-900">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-gold-400" />
            <h2 className="font-serif text-sm sm:text-base font-bold text-parchment-100">
              Criar Personagem — {chronicleName || 'Crônica'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-parchment-400 hover:text-parchment-100 p-1"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 border-b border-obsidian-800 bg-obsidian-900/60">
          <button
            type="button"
            onClick={() => setWizardTab('ficha')}
            className={`px-3 py-1 rounded-lg text-xs font-serif font-bold transition-colors ${
              wizardTab === 'ficha'
                ? 'bg-gold-500 text-obsidian-950'
                : 'bg-obsidian-850 text-parchment-300 hover:text-parchment-100'
            }`}
          >
            Ficha
          </button>
          <button
            type="button"
            onClick={() => setWizardTab('avatar')}
            className={`px-3 py-1 rounded-lg text-xs font-serif font-bold transition-colors ${
              wizardTab === 'avatar'
                ? 'bg-gold-500 text-obsidian-950'
                : 'bg-obsidian-850 text-parchment-300 hover:text-parchment-100'
            }`}
          >
            Avatar
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {wizardTab === 'avatar' ? (
            <div className="p-4">
              <CharacterAvatarPanel
                characterName="Novo Personagem"
                avatarUrl={avatarUrl}
                mapTokenUrl={mapTokenUrl}
                initials="PJ"
                onChangeAvatarUrl={(url) => setAvatarUrl(url)}
                onChangeMapTokenUrl={(url) => setMapTokenUrl(url)}
              />
            </div>
          ) : (
            <FichaBandeiraVazia
              chronicleName={chronicleName}
              titulo="Novo Personagem"
              onSave={handleSave}
              isSaving={isSaving}
              saveStatus={saveError ? 'error' : 'idle'}
              saveError={saveError}
            />
          )}
        </div>
      </div>
    </div>
  );
};
