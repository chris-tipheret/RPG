'use client';

import React, { useState, useEffect } from 'react';
import {
  CampaignSettings,
  Character,
  CharacterInventoryItem,
  InventoryCategory,
  RoleType,
} from '@/types/game';
import {
  getMergedInventoryPresets,
  INVENTORY_CATEGORY_META,
} from '@/lib/rules/inventoryCatalog';
import { PT_BR_VOICE_PRESETS } from '@/lib/audio/ttsCatalog';
import {
  Flame,
  HeartCrack,
  Backpack,
  Plus,
  Minus,
  Trash2,
  Sparkles,
  Check,
  User,
} from 'lucide-react';

interface LiveSheetPanelProps {
  characters: Character[];
  activeCharacter?: Character;
  userRole: RoleType;
  currentUserId: string;
  campaignSettings?: CampaignSettings;
  onUpdateCharacter: (characterId: string, updates: Partial<Character>) => Promise<void>;
  onEmitSystemLog: (message: string) => Promise<void>;
  compact?: boolean;
}

export const LiveSheetPanel: React.FC<LiveSheetPanelProps> = ({
  characters,
  activeCharacter,
  userRole,
  currentUserId,
  campaignSettings,
  onUpdateCharacter,
  onEmitSystemLog,
  compact = false,
}) => {
  const breathLabel = campaignSettings?.breathLabel?.trim() || 'Fôlego';
  const inventoryPresets = getMergedInventoryPresets(
    campaignSettings?.customInventoryPresets
  );
  const [selectedCharId, setSelectedCharId] = useState<string>(
    activeCharacter?.id || characters[0]?.id || ''
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<InventoryCategory>('utensilio');
  const [newItemNote, setNewItemNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (activeCharacter?.id) {
      setSelectedCharId(activeCharacter.id);
    } else if (!selectedCharId && characters.length > 0) {
      setSelectedCharId(characters[0].id);
    }
  }, [activeCharacter?.id, characters, selectedCharId]);

  const targetChar =
    characters.find((c) => c.id === selectedCharId) || activeCharacter || characters[0];

  if (!targetChar) {
    return (
      <div className="bg-obsidian-900 border border-obsidian-700 rounded-2xl p-4 text-center space-y-2">
        <User className="w-6 h-6 text-gold-400/70 mx-auto" />
        <p className="text-xs font-serif font-bold text-parchment-200">
          Ficha Viva Indisponível
        </p>
        <p className="text-[11px] text-parchment-300/70">
          Crie uma ficha na aba &ldquo;Ficha&rdquo; para acompanhar {breathLabel}, Ferimentos e Inventário em cena.
        </p>
      </div>
    );
  }

  const canEdit = userRole === 'gm' || targetChar.playerId === currentUserId;
  const breathMax = targetChar.breathMax ?? 3;
  const breathCurrent = Math.max(0, Math.min(breathMax, targetChar.breathCurrent ?? breathMax));
  const woundsMax = targetChar.woundsMax ?? 3;
  const woundsCurrent = Math.max(0, Math.min(woundsMax, targetChar.woundsCurrent ?? 0));
  const inventory = targetChar.inventory || [];

  const handleAdjustBreath = async (nextVal: number) => {
    if (!canEdit || busy) return;
    const clamped = Math.max(0, Math.min(breathMax, nextVal));
    if (clamped === breathCurrent) return;

    setBusy(true);
    try {
      await onUpdateCharacter(targetChar.id, { breathCurrent: clamped });
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustWounds = async (delta: 1 | -1) => {
    if (!canEdit || busy) return;
    const nextVal = Math.max(0, Math.min(woundsMax, woundsCurrent + delta));
    if (nextVal === woundsCurrent) return;

    setBusy(true);
    try {
      await onUpdateCharacter(targetChar.id, { woundsCurrent: nextVal });
      if (delta > 0) {
        await onEmitSystemLog(
          `${targetChar.name} sofreu 1 Ferimento (${nextVal}/${woundsMax}).`
        );
      } else {
        await onEmitSystemLog(
          `${targetChar.name} recuperou 1 Ferimento (${nextVal}/${woundsMax}).`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddItem = async (
    name: string,
    category: InventoryCategory,
    note?: string
  ) => {
    if (!canEdit || busy) return;
    const trimmed = name.trim();
    if (!trimmed) return;

    const existingIdx = inventory.findIndex(
      (i) => i.name.toLowerCase() === trimmed.toLowerCase() && i.category === category
    );

    let nextInventory: CharacterInventoryItem[];
    if (existingIdx >= 0) {
      nextInventory = inventory.map((item, idx) =>
        idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
      );
    } else {
      const newItem: CharacterInventoryItem = {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        category,
        quantity: 1,
        note: note?.trim() || undefined,
      };
      nextInventory = [...inventory, newItem];
    }

    setBusy(true);
    try {
      await onUpdateCharacter(targetChar.id, { inventory: nextInventory });
      setNewItemName('');
      setNewItemNote('');
      setShowAddForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleUseItem = async (item: CharacterInventoryItem) => {
    if (!canEdit || busy) return;

    setBusy(true);
    try {
      const catLabel = INVENTORY_CATEGORY_META[item.category]?.label || 'Item';
      if (item.quantity > 1) {
        const nextInventory = inventory.map((entry) =>
          entry.id === item.id ? { ...entry, quantity: entry.quantity - 1 } : entry
        );
        await onUpdateCharacter(targetChar.id, { inventory: nextInventory });
      }
      await onEmitSystemLog(`${targetChar.name} usou ${item.name} (${catLabel}).`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!canEdit || busy) return;
    setBusy(true);
    try {
      await onUpdateCharacter(targetChar.id, {
        inventory: inventory.filter((i) => i.id !== itemId),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`bg-obsidian-900 border border-gold-600/40 rounded-2xl ${
        compact ? 'p-3.5' : 'p-4'
      } space-y-3.5 shadow-xl`}
    >
      {/* Cabeçalho da Ficha Viva */}
      <div className="flex items-center justify-between gap-2 border-b border-obsidian-750 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {targetChar.avatarUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={targetChar.avatarUrl}
              alt={targetChar.name}
              className="w-8 h-8 rounded-full object-cover border border-gold-500/70 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-obsidian-800 border border-gold-500/50 flex items-center justify-center font-serif font-bold text-xs text-gold-300 shrink-0">
              {targetChar.avatarInitials || targetChar.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <span className="text-[10px] font-serif uppercase tracking-widest text-gold-400 font-bold block">
              Ficha Viva na Cena
            </span>
            {userRole === 'gm' && characters.length > 1 ? (
              <select
                value={targetChar.id}
                onChange={(e) => setSelectedCharId(e.target.value)}
                className="bg-obsidian-950 border border-obsidian-700 rounded-md px-1.5 py-0.5 text-xs font-serif font-bold text-parchment-100 focus:outline-none focus:border-gold-500 max-w-[180px]"
              >
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <h3 className="font-serif font-bold text-xs sm:text-sm text-parchment-100 truncate">
                {targetChar.name}
              </h3>
            )}
          </div>
        </div>
      </div>

      {/* Bloco Fôlego & Ferimentos em 1 Clique */}
      <div className="grid grid-cols-2 gap-2">
        {/* Fôlego */}
        <div className="bg-obsidian-950/75 border border-obsidian-750 rounded-xl p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-serif font-bold uppercase tracking-wider text-gold-300 flex items-center gap-1">
              <Flame className="w-3 h-3 text-gold-400" />
              <span className="truncate">{breathLabel}</span>
            </span>
            <span className="font-mono font-bold text-xs text-parchment-100">
              {breathCurrent}/{breathMax}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              disabled={!canEdit || busy || breathCurrent <= 0}
              onClick={() => handleAdjustBreath(breathCurrent - 1)}
              className="w-7 h-7 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-650 text-parchment-200 flex items-center justify-center disabled:opacity-35"
              title={`Reduzir ${breathLabel}`}
            >
              <Minus className="w-3 h-3" />
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: breathMax }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={!canEdit || busy}
                  onClick={() =>
                    handleAdjustBreath(i + 1 === breathCurrent ? i : i + 1)
                  }
                  className={`w-3 h-3 rounded-full border transition-all ${
                    i < breathCurrent
                      ? 'bg-gold-500 border-gold-300 shadow-gold-glow'
                      : 'bg-obsidian-800 border-obsidian-600'
                  }`}
                  title={`Ajustar ${breathLabel} para ${i + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!canEdit || busy || breathCurrent >= breathMax}
              onClick={() => handleAdjustBreath(breathCurrent + 1)}
              className="w-7 h-7 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-650 text-gold-300 flex items-center justify-center disabled:opacity-35"
              title={`Recuperar ${breathLabel}`}
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Ferimentos */}
        <div className="bg-obsidian-950/75 border border-crimson-800/40 rounded-xl p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-serif font-bold uppercase tracking-wider text-red-300 flex items-center gap-1">
              <HeartCrack className="w-3 h-3 text-crimson-400" />
              <span>Ferimentos</span>
            </span>
            <span className="font-mono font-bold text-xs text-red-200">
              {woundsCurrent}/{woundsMax}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              disabled={!canEdit || busy || woundsCurrent <= 0}
              onClick={() => handleAdjustWounds(-1)}
              className="w-7 h-7 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-650 text-emerald-300 flex items-center justify-center disabled:opacity-35"
              title="Recuperar 1 Ferimento (loga no Feed)"
            >
              <Minus className="w-3 h-3" />
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: woundsMax }).map((_, i) => (
                <span
                  key={i}
                  className={`w-3 h-3 rounded-full border transition-all ${
                    i < woundsCurrent
                      ? 'bg-crimson-600 border-red-400 shadow-wax-seal'
                      : 'bg-obsidian-800 border-obsidian-600'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!canEdit || busy || woundsCurrent >= woundsMax}
              onClick={() => handleAdjustWounds(1)}
              className="w-7 h-7 rounded-lg bg-crimson-900/70 hover:bg-crimson-800 border border-crimson-600/60 text-red-200 flex items-center justify-center disabled:opacity-35"
              title="Sofrer 1 Ferimento (loga no Feed)"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Condições Ativas Resumidas (se houver) */}
      {targetChar.conditions && targetChar.conditions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {targetChar.conditions.map((cond) => (
            <span
              key={cond.id}
              className="text-[10px] px-2 py-0.5 rounded-full bg-crimson-950/60 border border-crimson-700/60 text-red-200 font-serif"
            >
              {cond.label}
            </span>
          ))}
        </div>
      )}

      {/* Inventário de Época */}
      <div className="space-y-2.5 pt-1 border-t border-obsidian-750">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-serif font-bold text-gold-300 flex items-center gap-1.5">
            <Backpack className="w-3.5 h-3.5 text-gold-400" />
            <span>Inventário de Época ({inventory.length})</span>
          </span>

          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="text-[10px] font-serif font-bold px-2 py-1 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-gold-600/40 text-gold-300 flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>{showAddForm ? 'Fechar' : 'Item'}</span>
            </button>
          )}
        </div>

        {/* Formulário Rápido + Sugestões de 1808 */}
        {showAddForm && canEdit && (
          <div className="bg-obsidian-950/85 border border-gold-600/40 rounded-xl p-2.5 space-y-2 animate-in fade-in">
            <div className="space-y-1.5">
              <span className="text-[10px] font-serif text-parchment-300/80 block">
                Sugestões rápidas de época (1 toque):
              </span>
              <div className="flex flex-wrap gap-1">
                {inventoryPresets.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={busy}
                    onClick={() => handleAddItem(preset.name, preset.category, preset.note)}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-obsidian-850 hover:bg-gold-500/20 border border-obsidian-650 hover:border-gold-500 text-parchment-200 transition-colors"
                    title={preset.note}
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-1.5 border-t border-obsidian-800">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Nome do item..."
                  className="flex-1 min-w-0 bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                />
                <select
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value as InventoryCategory)}
                  className="bg-obsidian-900 border border-obsidian-700 rounded-lg px-2 py-1.5 text-[11px] text-parchment-100 focus:outline-none focus:border-gold-500"
                >
                  <option value="arma">Arma</option>
                  <option value="documento">Documento</option>
                  <option value="utensilio">Utensílio</option>
                  <option value="pertence">Pertence</option>
                </select>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newItemNote}
                  onChange={(e) => setNewItemNote(e.target.value)}
                  placeholder="Nota opcional (ex.: 2 cargas, selado)..."
                  className="flex-1 min-w-0 bg-obsidian-900 border border-obsidian-700 rounded-lg px-2.5 py-1 text-[11px] text-parchment-200 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                />
                <button
                  type="button"
                  disabled={!newItemName.trim() || busy}
                  onClick={() => handleAddItem(newItemName, newItemCategory, newItemNote)}
                  className="px-3 py-1 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-[11px] flex items-center gap-1 disabled:opacity-40"
                >
                  <Check className="w-3 h-3" />
                  <span>Salvar</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lista de Itens */}
        {inventory.length === 0 ? (
          <p className="text-[11px] text-parchment-300/60 italic text-center py-2">
            Nenhum item registrado no inventário de cena ainda.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
            {inventory.map((item) => {
              const catMeta =
                INVENTORY_CATEGORY_META[item.category] || INVENTORY_CATEGORY_META.pertence;

              return (
                <div
                  key={item.id}
                  className="bg-obsidian-950/70 border border-obsidian-750 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-serif font-bold text-parchment-100 truncate">
                        {item.name}
                      </span>
                      {item.quantity > 1 && (
                        <span className="text-[10px] font-mono text-gold-300 bg-obsidian-800 px-1.5 rounded">
                          x{item.quantity}
                        </span>
                      )}
                      <span
                        className={`text-[9px] font-serif px-1.5 py-0.5 rounded border ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                    </div>
                    {item.note && (
                      <p className="text-[10px] text-parchment-300/70 truncate mt-0.5">
                        {item.note}
                      </p>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleUseItem(item)}
                        className="px-2 py-1 rounded-lg bg-gold-500/15 hover:bg-gold-500/30 border border-gold-500/50 text-gold-300 font-serif font-bold text-[10px] flex items-center gap-1 transition-colors"
                        title="Registrar uso deste item no Feed Central"
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>Usar</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-1 rounded-lg text-parchment-300/50 hover:text-crimson-400 hover:bg-obsidian-800 transition-colors"
                        title="Remover item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Seletor de Voz PT-BR para Narração (TTS) */}
      <div className="pt-2 border-t border-obsidian-800 space-y-1.5">
        <label className="text-[10px] font-serif font-bold text-gold-400 uppercase tracking-wider block">
          Voz de Narração (PT-BR)
        </label>
        <select
          disabled={!canEdit || busy}
          value={targetChar.voiceProfile?.voiceName || 'pt-BR-Neural2-B'}
          onChange={async (e) => {
            setBusy(true);
            try {
              await onUpdateCharacter(targetChar.id, {
                voiceProfile: {
                  voiceName: e.target.value,
                  speakingRate: targetChar.voiceProfile?.speakingRate ?? 1.0,
                },
              });
            } finally {
              setBusy(false);
            }
          }}
          className="w-full bg-obsidian-950 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-[11px] text-parchment-200 focus:outline-none focus:border-gold-500 disabled:opacity-50"
        >
          {PT_BR_VOICE_PRESETS.map((v) => (
            <option key={v.voiceName} value={v.voiceName}>
              {v.label} — {v.style}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
