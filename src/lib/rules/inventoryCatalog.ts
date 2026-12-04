import { CustomInventoryPreset, InventoryCategory } from '@/types/game';

export const INVENTORY_CATEGORY_META: Record<
  InventoryCategory,
  { label: string; badgeClass: string }
> = {
  arma: {
    label: 'Arma',
    badgeClass: 'bg-crimson-950/70 text-red-200 border-crimson-600/60',
  },
  documento: {
    label: 'Documento',
    badgeClass: 'bg-amber-950/60 text-gold-300 border-gold-600/60',
  },
  utensilio: {
    label: 'Utensílio',
    badgeClass: 'bg-emerald-950/60 text-emerald-300 border-emerald-600/50',
  },
  pertence: {
    label: 'Pertence',
    badgeClass: 'bg-obsidian-800 text-parchment-200 border-obsidian-600',
  },
};

export interface HistoricalItemPreset {
  name: string;
  category: InventoryCategory;
  note: string;
}

export const HISTORICAL_1808_ITEM_PRESETS: HistoricalItemPreset[] = [
  {
    name: 'Pistola de Pederneira',
    category: 'arma',
    note: 'Tiro único com pólvora seca',
  },
  {
    name: 'Salvo-Conduto Real',
    category: 'documento',
    note: 'Carimbado pela Casa Real',
  },
  {
    name: 'Lanterna de Óleo',
    category: 'utensilio',
    note: 'Chama protegida do vento marinho',
  },
  {
    name: 'Selo de Cera',
    category: 'pertence',
    note: 'Bastão de cera carmesim e sinete',
  },
  {
    name: 'Adaga de Bordo',
    category: 'arma',
    note: 'Lâmina curta ocultável sob o gibão',
  },
  {
    name: 'Pena e Tinteiro de Viagem',
    category: 'utensilio',
    note: 'Frasco fechado com tinta ferrogálica',
  },
];

export function getMergedInventoryPresets(
  customPresets?: CustomInventoryPreset[]
): HistoricalItemPreset[] {
  if (!customPresets || customPresets.length === 0) {
    return HISTORICAL_1808_ITEM_PRESETS;
  }
  const existingNames = new Set(
    HISTORICAL_1808_ITEM_PRESETS.map((item) => item.name.trim().toLowerCase())
  );
  const extras: HistoricalItemPreset[] = customPresets
    .filter(
      (item) =>
        item.name?.trim() && !existingNames.has(item.name.trim().toLowerCase())
    )
    .map((item) => ({
      name: item.name.trim(),
      category: item.category,
      note: item.note || '',
    }));
  return [...HISTORICAL_1808_ITEM_PRESETS, ...extras];
}
