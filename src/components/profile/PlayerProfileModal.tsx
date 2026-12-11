'use client';

import React, { useEffect, useState } from 'react';
import { Campaign, PlayerProfile } from '@/types/game';
import { X, User, Check, Loader2, Play, Scroll } from 'lucide-react';

const PLAYSTYLE_TAG_OPTIONS = [
  'Investigação',
  'Interpretação',
  'História',
  'Narrador',
  'Mistério',
  'Ação',
];

interface PlayerProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialProfile: PlayerProfile | null;
  linkedCampaigns?: Campaign[];
  onOpenCampaign?: (campaignId: string) => void;
  onSave: (profile: Partial<PlayerProfile>) => Promise<void>;
}

export function PlayerProfileModal({
  isOpen,
  onClose,
  initialProfile,
  linkedCampaigns = [],
  onOpenCampaign,
  onSave,
}: PlayerProfileModalProps) {
  const [displayName, setDisplayName] = useState(initialProfile?.displayName ?? '');
  const [avatarUrl, setAvatarUrl] = useState(initialProfile?.avatarUrl ?? '');
  const [bio, setBio] = useState(initialProfile?.bio ?? '');
  const [playstyleTags, setPlaystyleTags] = useState<string[]>(
    initialProfile?.playstyleTags ?? []
  );
  const [openToTables, setOpenToTables] = useState(
    initialProfile?.openToTables ?? true
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(initialProfile?.displayName ?? '');
    setAvatarUrl(initialProfile?.avatarUrl ?? '');
    setBio(initialProfile?.bio ?? '');
    setPlaystyleTags(initialProfile?.playstyleTags ?? []);
    setOpenToTables(initialProfile?.openToTables ?? true);
    setErrorMsg('');
  }, [isOpen, initialProfile]);

  if (!isOpen) return null;

  const toggleTag = (tag: string) => {
    setPlaystyleTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg('Informe um nome de exibição.');
      return;
    }
    setIsSaving(true);
    setErrorMsg('');
    try {
      await onSave({
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
        bio: bio.trim(),
        playstyleTags,
        openToTables,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar perfil.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-gold-600/40 bg-obsidian-900 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-obsidian-750 pb-3">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-gold-400" />
            <h2 className="font-serif text-lg font-bold text-parchment-100">
              Meu Perfil de Jogador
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-serif text-parchment-200">
              Nome de Exibição
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Seu nome nas mesas"
              className="w-full rounded-xl border border-obsidian-600 bg-obsidian-850 px-3 py-2 text-sm text-parchment-100 focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-serif text-parchment-200">
              URL do Avatar (opcional)
            </label>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-obsidian-600 bg-obsidian-850 px-3 py-2 text-sm text-parchment-100 focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-serif text-parchment-200">
              Bio curta
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Conte um pouco sobre seu estilo de jogo..."
              className="w-full rounded-xl border border-obsidian-600 bg-obsidian-850 px-3 py-2 text-sm text-parchment-100 focus:border-gold-500 focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-serif text-parchment-200">
              Tags de estilo
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PLAYSTYLE_TAG_OPTIONS.map((tag) => {
                const active = playstyleTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-serif border transition-colors ${
                      active
                        ? 'bg-gold-600/25 border-gold-500 text-gold-300'
                        : 'bg-obsidian-850 border-obsidian-700 text-parchment-300 hover:border-obsidian-500'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={openToTables}
              onChange={(e) => setOpenToTables(e.target.checked)}
              className="accent-gold-500 w-4 h-4"
            />
            <span className="text-xs font-serif text-parchment-200">
              Aberto a novas mesas
            </span>
          </label>

          {errorMsg && (
            <p className="text-xs text-red-300 bg-crimson-950/60 border border-crimson-700/60 rounded-lg p-2">
              {errorMsg}
            </p>
          )}

          {linkedCampaigns.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-obsidian-800">
              <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-300">
                <Scroll className="w-3.5 h-3.5" />
                <span>Minhas Mesas Vinculadas ({linkedCampaigns.length})</span>
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {linkedCampaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="flex items-center justify-between gap-2 bg-obsidian-850 border border-obsidian-750 rounded-xl px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-serif font-bold text-parchment-100 truncate">
                        {camp.title}
                      </p>
                      <p className="text-[10px] text-parchment-400 truncate">
                        {camp.historicalPeriod}
                      </p>
                    </div>
                    {onOpenCampaign && (
                      <button
                        type="button"
                        onClick={() => onOpenCampaign(camp.id)}
                        className="px-2.5 py-1 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-[11px] font-serif font-bold flex items-center gap-1 shrink-0"
                      >
                        <Play className="w-3 h-3 fill-obsidian-950" />
                        <span>Abrir</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-obsidian-600 text-xs font-serif text-parchment-300 hover:bg-obsidian-850"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-serif font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? 'Salvando...' : 'Salvar Perfil'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
