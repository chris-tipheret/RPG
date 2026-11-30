'use client';

import React, { useState, useEffect } from 'react';
import { AbilityId, Character, RollRequestData, SkillId } from '@/types/game';
import { ABILITIES_CATALOG, SKILLS_CATALOG } from '@/lib/rules/catalogs';
import { Dices, X, Send } from 'lucide-react';

interface RollRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  characters: Character[];
  onSubmitRollRequest: (request: RollRequestData) => Promise<void>;
}

export const RollRequestModal: React.FC<RollRequestModalProps> = ({
  isOpen,
  onClose,
  characters,
  onSubmitRollRequest,
}) => {
  const [targetCharacterId, setTargetCharacterId] = useState<string>('');
  const [abilityId, setAbilityId] = useState<AbilityId>('perspicacia');
  const [skillId, setSkillId] = useState<SkillId | 'none'>('none');
  const [situationalMod, setSituationalMod] = useState<number>(0);
  const [challengeDescription, setChallengeDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && characters.length > 0 && !targetCharacterId) {
      setTargetCharacterId(characters[0].id);
    }
  }, [isOpen, characters, targetCharacterId]);

  if (!isOpen) return null;

  const targetChar = characters.find((c) => c.id === targetCharacterId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetChar || !challengeDescription.trim()) return;

    setIsSubmitting(true);
    try {
      await onSubmitRollRequest({
        targetCharacterId: targetChar.id,
        targetCharacterName: targetChar.name,
        targetPlayerId: targetChar.playerId,
        abilityId,
        skillId: skillId === 'none' ? undefined : skillId,
        situationalMod,
        challengeDescription: challengeDescription.trim(),
        status: 'pending',
      });
      setChallengeDescription('');
      setSituationalMod(0);
      setSkillId('none');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[105] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-obsidian-900 border border-gold-600/70 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-obsidian-750 pb-3">
          <div className="flex items-center gap-2 text-gold-400 font-serif font-bold text-base">
            <Dices className="w-5 h-5" />
            <span>Solicitar Teste 3d6</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-parchment-300 hover:text-parchment-100 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-serif text-parchment-200 mb-1">
              Personagem Alvo
            </label>
            <select
              value={targetCharacterId}
              onChange={(e) => setTargetCharacterId(e.target.value)}
              className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-parchment-100 focus:outline-none focus:border-gold-500"
              required
            >
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.historicalConcept})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-serif text-parchment-200 mb-1">
                Habilidade Base
              </label>
              <select
                value={abilityId}
                onChange={(e) => setAbilityId(e.target.value as AbilityId)}
                className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-2 text-parchment-100 focus:outline-none focus:border-gold-500"
              >
                {ABILITIES_CATALOG.map((ab) => (
                  <option key={ab.id} value={ab.id}>
                    {ab.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-serif text-parchment-200 mb-1">
                Perícia (Opcional)
              </label>
              <select
                value={skillId}
                onChange={(e) => setSkillId(e.target.value as SkillId | 'none')}
                className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-2 text-parchment-100 focus:outline-none focus:border-gold-500"
              >
                <option value="none">Nenhuma</option>
                {SKILLS_CATALOG.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-serif text-parchment-200 mb-1">
              Modificador Situacional ({situationalMod > 0 ? `+${situationalMod}` : situationalMod})
            </label>
            <div className="flex gap-1.5">
              {[-2, -1, 0, 1, 2].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSituationalMod(val)}
                  className={`flex-1 py-1.5 rounded-lg border font-mono font-bold transition-colors ${
                    situationalMod === val
                      ? 'bg-gold-500 text-obsidian-950 border-gold-400'
                      : 'bg-obsidian-800 border-obsidian-700 text-parchment-300 hover:bg-obsidian-750'
                  }`}
                >
                  {val > 0 ? `+${val}` : val}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-serif text-parchment-200 mb-1">
              Descrição do Desafio
            </label>
            <textarea
              rows={2}
              value={challengeDescription}
              onChange={(e) => setChallengeDescription(e.target.value)}
              placeholder="Ex: Examinar o lacre partido antes que o vigia volte..."
              className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500 resize-none"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-obsidian-750">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-parchment-300 hover:text-parchment-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !targetChar || !challengeDescription.trim()}
              className="px-4 py-2 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold rounded-lg flex items-center gap-1.5 shadow-gold-glow disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Enviando...' : 'Publicar Pedido'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
