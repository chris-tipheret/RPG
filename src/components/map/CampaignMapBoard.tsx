'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CampaignMap,
  CampaignNpc,
  Character,
  MapToken,
} from '@/types/game';
import { uploadOrCompressImage } from '@/lib/media/imageUpload';
import {
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  Move,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';

interface CampaignMapBoardProps {
  campaignId: string;
  chapterId?: string;
  isGm: boolean;
  activeCharacterId?: string;
  characters: Character[];
  npcs: CampaignNpc[];
  maps: CampaignMap[];
  onSaveMap: (
    map: Omit<CampaignMap, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<CampaignMap>;
  onLoadTokens: (mapId: string) => Promise<MapToken[]>;
  onUpsertToken: (
    token: Omit<MapToken, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<MapToken>;
  onDeleteToken: (tokenId: string) => Promise<void>;
}

export function CampaignMapBoard({
  campaignId,
  chapterId,
  isGm,
  activeCharacterId,
  characters,
  npcs,
  maps,
  onSaveMap,
  onLoadTokens,
  onUpsertToken,
  onDeleteToken,
}: CampaignMapBoardProps) {
  const [selectedMapId, setSelectedMapId] = useState<string>(maps[0]?.id ?? '');
  const activeMap = maps.find((m) => m.id === selectedMapId) ?? maps[0] ?? null;

  const [tokens, setTokens] = useState<MapToken[]>([]);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [fogEditMode, setFogEditMode] = useState(false);

  // Formulário de criação/edição de mapa (Mestre)
  const [showMapForm, setShowMapForm] = useState(false);
  const [mapTitle, setMapTitle] = useState('');
  const [mapImageUrl, setMapImageUrl] = useState('');
  const [gridSize, setGridSize] = useState<4 | 5>(5);
  const [isUploading, setIsUploading] = useState(false);
  const [isSavingMap, setIsSavingMap] = useState(false);

  // Formulário de criação rápida de NPC na mesa (Mestre)
  const [showQuickNpcForm, setShowQuickNpcForm] = useState(false);
  const [quickNpcName, setQuickNpcName] = useState('');
  const [quickNpcAvatar, setQuickNpcAvatar] = useState('');
  const [isAddingNpc, setIsAddingNpc] = useState(false);

  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedMapId && maps[0]?.id) {
      setSelectedMapId(maps[0].id);
    }
  }, [maps, selectedMapId]);

  const refreshTokens = useCallback(async () => {
    if (!activeMap?.id) {
      setTokens([]);
      return;
    }
    const list = await onLoadTokens(activeMap.id);
    setTokens(list);
  }, [activeMap?.id, onLoadTokens]);

  useEffect(() => {
    void refreshTokens();
  }, [refreshTokens]);

  const getCellIndex = (xPercent: number, yPercent: number, cols: number, rows: number) => {
    const col = Math.min(cols - 1, Math.max(0, Math.floor((xPercent / 100) * cols)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor((yPercent / 100) * rows)));
    return row * cols + col;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const url = await uploadOrCompressImage(file, 'covers');
      setMapImageUrl(url);
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateMap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapImageUrl.trim()) return;
    setIsSavingMap(true);
    try {
      const saved = await onSaveMap({
        campaignId,
        chapterId,
        title: mapTitle.trim() || 'Mapa da Crônica',
        imageUrl: mapImageUrl.trim(),
        gridCols: gridSize,
        gridRows: gridSize,
        revealedCells: [],
        isActive: true,
      });
      setSelectedMapId(saved.id);
      setShowMapForm(false);
      setMapTitle('');
      setMapImageUrl('');
    } finally {
      setIsSavingMap(false);
    }
  };

  const toggleCellReveal = async (cellIndex: number) => {
    if (!activeMap || !isGm) return;
    const isRevealed = activeMap.revealedCells.includes(cellIndex);
    const nextCells = isRevealed
      ? activeMap.revealedCells.filter((c) => c !== cellIndex)
      : [...activeMap.revealedCells, cellIndex];
    await onSaveMap({
      ...activeMap,
      revealedCells: nextCells,
    });
  };

  const revealAllCells = async () => {
    if (!activeMap || !isGm) return;
    const total = activeMap.gridCols * activeMap.gridRows;
    await onSaveMap({
      ...activeMap,
      revealedCells: Array.from({ length: total }, (_, i) => i),
    });
  };

  const hideAllCells = async () => {
    if (!activeMap || !isGm) return;
    await onSaveMap({
      ...activeMap,
      revealedCells: [],
    });
  };

  const handleBoardClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeMap || !selectedTokenId || fogEditMode) return;
    const token = tokens.find((t) => t.id === selectedTokenId);
    if (!token) return;

    // Jogador só pode mover o próprio personagem
    if (!isGm && (token.kind !== 'character' || token.refId !== activeCharacterId)) {
      return;
    }

    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPercent = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
    const yPercent = Math.min(96, Math.max(4, ((e.clientY - rect.top) / rect.height) * 100));

    // Jogador só pode mover para células reveladas
    if (!isGm) {
      const targetCell = getCellIndex(xPercent, yPercent, activeMap.gridCols, activeMap.gridRows);
      if (!activeMap.revealedCells.includes(targetCell)) {
        return;
      }
    }

    const updated = await onUpsertToken({
      ...token,
      xPercent: Number(xPercent.toFixed(2)),
      yPercent: Number(yPercent.toFixed(2)),
    });
    setTokens((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTokenId(null);
  };

  const handleAddCharacterToken = async (char: Character) => {
    if (!activeMap) return;
    const saved = await onUpsertToken({
      mapId: activeMap.id,
      campaignId,
      kind: 'character',
      refId: char.id,
      label: char.name,
      avatarUrl: char.mapTokenUrl || char.avatarUrl,
      initials: char.avatarInitials || char.name.slice(0, 2).toUpperCase(),
      xPercent: 50,
      yPercent: 50,
      visibleToPlayers: true,
    });
    setTokens((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [...prev, saved];
    });
  };

  const handleAddNpcToken = async (npc: CampaignNpc) => {
    if (!activeMap) return;
    const saved = await onUpsertToken({
      mapId: activeMap.id,
      campaignId,
      kind: 'npc',
      refId: npc.id,
      label: npc.name,
      avatarUrl: npc.mapTokenUrl || npc.avatarUrl,
      initials: npc.name.slice(0, 2).toUpperCase(),
      xPercent: 50,
      yPercent: 50,
      visibleToPlayers: true,
    });
    setTokens((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [...prev, saved];
    });
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Cabeçalho e controles do Mestre */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-obsidian-900 border border-obsidian-750 rounded-2xl p-3">
        <div className="flex items-center gap-2 min-w-0">
          <MapIcon className="w-4 h-4 text-gold-400 shrink-0" />
          <h2 className="font-serif text-sm sm:text-base font-bold text-parchment-100 truncate">
            {activeMap ? activeMap.title : 'Mapa da Crônica'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {maps.length > 1 && (
            <select
              value={activeMap?.id ?? ''}
              onChange={(e) => setSelectedMapId(e.target.value)}
              className="bg-obsidian-850 border border-obsidian-700 rounded-lg px-2 py-1 text-xs text-parchment-200"
            >
              {maps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          )}

          {isGm && (
            <>
              <button
                type="button"
                onClick={() => setShowMapForm((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-gold-500/20 border border-gold-500/50 text-gold-300 text-xs font-serif flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo Mapa</span>
              </button>
              {activeMap && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setFogEditMode((v) => !v);
                      setSelectedTokenId(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-serif border ${
                      fogEditMode
                        ? 'bg-gold-500 text-obsidian-950 border-gold-400 font-bold'
                        : 'bg-obsidian-850 text-parchment-200 border-obsidian-700'
                    }`}
                  >
                    {fogEditMode ? 'Editando Névoa' : 'Editar Névoa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void revealAllCells()}
                    className="px-2 py-1 rounded-lg bg-emerald-900/50 border border-emerald-600/50 text-emerald-200 text-xs font-serif"
                  >
                    Revelar Tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => void hideAllCells()}
                    className="px-2 py-1 rounded-lg bg-obsidian-850 border border-obsidian-700 text-parchment-300 text-xs font-serif"
                  >
                    Ocultar Tudo
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Formulário de Novo Mapa (Mestre) */}
      {isGm && showMapForm && (
        <form
          onSubmit={handleCreateMap}
          className="bg-obsidian-900 border border-gold-600/40 rounded-2xl p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={mapTitle}
              onChange={(e) => setMapTitle(e.target.value)}
              placeholder="Título do mapa (ex.: Porto de Santos)"
              className="bg-obsidian-850 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100"
            />
            <select
              value={gridSize}
              onChange={(e) => setGridSize(Number(e.target.value) as 4 | 5)}
              className="bg-obsidian-850 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100"
            >
              <option value={4}>Grade 4x4 (16 setores)</option>
              <option value={5}>Grade 5x5 (25 setores)</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              required
              value={mapImageUrl}
              onChange={(e) => setMapImageUrl(e.target.value)}
              placeholder="Cole a URL da imagem ou envie abaixo..."
              className="flex-1 bg-obsidian-850 border border-obsidian-700 rounded-xl px-3 py-2 text-xs text-parchment-100"
            />
            <label className="px-3 py-2 rounded-xl bg-obsidian-800 border border-obsidian-600 text-xs text-parchment-200 cursor-pointer flex items-center justify-center gap-1.5 shrink-0">
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5" />
              )}
              <span>{isUploading ? 'Enviando...' : 'Upload'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMapForm(false)}
              className="px-3 py-1.5 rounded-xl bg-obsidian-800 text-xs text-parchment-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSavingMap || !mapImageUrl.trim()}
              className="px-4 py-1.5 rounded-xl bg-gold-500 text-obsidian-950 font-serif font-bold text-xs disabled:opacity-50"
            >
              {isSavingMap ? 'Salvando...' : 'Salvar Mapa'}
            </button>
          </div>
        </form>
      )}

      {/* Área do Mapa */}
      {!activeMap ? (
        <div className="bg-obsidian-900 border border-obsidian-750 rounded-2xl p-8 text-center space-y-2">
          <MapIcon className="w-8 h-8 text-gold-500/60 mx-auto" />
          <p className="text-sm font-serif text-parchment-200">
            Nenhum mapa cadastrado para esta crônica.
          </p>
          {isGm && (
            <p className="text-xs text-parchment-400">
              Clique em &ldquo;Novo Mapa&rdquo; acima para enviar uma imagem e configurar a névoa.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {selectedTokenId && (
            <div className="bg-gold-500/15 border border-gold-500/50 rounded-xl px-3 py-2 text-xs text-gold-200 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5" />
                Toque no mapa para mover o marcador selecionado.
              </span>
              <button
                type="button"
                onClick={() => setSelectedTokenId(null)}
                className="text-gold-300 underline"
              >
                Cancelar
              </button>
            </div>
          )}

          <div
            ref={boardRef}
            onClick={handleBoardClick}
            className="relative w-full overflow-hidden rounded-2xl border border-gold-600/40 bg-obsidian-950 select-none"
          >
            {/* Imagem do mapa */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeMap.imageUrl}
              alt={activeMap.title}
              className="w-full h-auto block pointer-events-none"
            />

            {/* Grade de Névoa (Fog of War) */}
            <div
              className="absolute inset-0 grid"
              style={{
                gridTemplateColumns: `repeat(${activeMap.gridCols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${activeMap.gridRows}, minmax(0, 1fr))`,
                pointerEvents: isGm && fogEditMode ? 'auto' : 'none',
              }}
            >
              {Array.from({ length: activeMap.gridCols * activeMap.gridRows }, (_, idx) => {
                const revealed = activeMap.revealedCells.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isGm || !fogEditMode}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void toggleCellReveal(idx);
                    }}
                    aria-label={`Setor ${idx + 1}`}
                    className={`border transition-colors flex items-center justify-center ${
                      isGm
                        ? revealed
                          ? 'border-emerald-400/20 bg-transparent'
                          : 'border-obsidian-700/60 bg-obsidian-950/65'
                        : revealed
                          ? 'border-transparent bg-transparent'
                          : 'border-obsidian-900/40 bg-obsidian-950/95'
                    }`}
                  >
                    {isGm && fogEditMode && !revealed && (
                      <EyeOff className="w-4 h-4 text-parchment-400/70" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Mini Avatares (Tokens) */}
            {tokens.map((token) => {
              const cellIdx = getCellIndex(
                token.xPercent,
                token.yPercent,
                activeMap.gridCols,
                activeMap.gridRows
              );
              const isInRevealedCell = activeMap.revealedCells.includes(cellIdx);
              if (!isGm && (!isInRevealedCell || (token.kind === 'npc' && !token.visibleToPlayers))) {
                return null;
              }

              const canMove =
                isGm || (token.kind === 'character' && token.refId === activeCharacterId);
              const isSelected = selectedTokenId === token.id;
              const linkedChar =
                token.kind === 'character'
                  ? characters.find((c) => c.id === token.refId)
                  : undefined;
              const displayAvatar =
                linkedChar?.mapTokenUrl || linkedChar?.avatarUrl || token.avatarUrl;
              const displayLabel = linkedChar?.name || token.label;

              return (
                <button
                  key={token.id}
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (canMove) {
                      setSelectedTokenId(isSelected ? null : token.id);
                    }
                  }}
                  title={displayLabel}
                  style={{
                    left: `${token.xPercent}%`,
                    top: `${token.yPercent}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center z-10 ${
                    canMove ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center overflow-hidden shadow-lg text-[10px] font-bold transition-transform ${
                      isSelected ? 'scale-125 ring-2 ring-gold-400' : ''
                    } ${
                      token.kind === 'character'
                        ? 'border-gold-400 bg-obsidian-900 text-gold-200'
                        : 'border-crimson-400 bg-crimson-950 text-crimson-100'
                    } ${!token.visibleToPlayers && isGm ? 'opacity-50' : ''}`}
                  >
                    {displayAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={displayAvatar}
                        alt={displayLabel}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      token.initials
                    )}
                  </span>
                  <span className="mt-0.5 px-1.5 py-0.5 rounded bg-obsidian-950/90 border border-obsidian-700 text-[9px] text-parchment-100 whitespace-nowrap max-w-[90px] truncate">
                    {displayLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Barra de Tokens (Mestre) */}
          {isGm && (
            <div className="bg-obsidian-900 border border-obsidian-750 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-300">
                  <Users className="w-3.5 h-3.5" />
                  <span>Marcadores no Mapa</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickNpcForm((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-crimson-950/60 hover:bg-crimson-900/60 border border-crimson-500/40 text-[11px] font-serif text-crimson-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Novo NPC na Mesa</span>
                </button>
              </div>

              {showQuickNpcForm && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!activeMap || !quickNpcName.trim()) return;
                    setIsAddingNpc(true);
                    try {
                      const nome = quickNpcName.trim();
                      const saved = await onUpsertToken({
                        mapId: activeMap.id,
                        campaignId,
                        kind: 'npc',
                        refId: `npc_${Date.now()}`,
                        label: nome,
                        avatarUrl: quickNpcAvatar.trim() || undefined,
                        initials: nome.slice(0, 2).toUpperCase(),
                        xPercent: 50,
                        yPercent: 50,
                        visibleToPlayers: true,
                      });
                      setTokens((prev) => [...prev, saved]);
                      setQuickNpcName('');
                      setQuickNpcAvatar('');
                      setShowQuickNpcForm(false);
                    } finally {
                      setIsAddingNpc(false);
                    }
                  }}
                  className="bg-obsidian-950 border border-crimson-700/40 rounded-xl p-3 space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={quickNpcName}
                      onChange={(e) => setQuickNpcName(e.target.value)}
                      placeholder="Nome do NPC..."
                      className="bg-obsidian-850 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100"
                    />
                    <input
                      type="url"
                      value={quickNpcAvatar}
                      onChange={(e) => setQuickNpcAvatar(e.target.value)}
                      placeholder="URL do avatar (opcional)"
                      className="bg-obsidian-850 border border-obsidian-700 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickNpcForm(false)}
                      className="px-2.5 py-1 rounded-lg bg-obsidian-800 text-[11px] text-parchment-300"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isAddingNpc || !quickNpcName.trim()}
                      className="px-3 py-1 rounded-lg bg-crimson-700 hover:bg-crimson-600 text-white text-[11px] font-serif font-bold disabled:opacity-50"
                    >
                      {isAddingNpc ? 'Adicionando...' : 'Adicionar NPC'}
                    </button>
                  </div>
                </form>
              )}
              <div className="flex flex-wrap gap-1.5">
                {characters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void handleAddCharacterToken(c)}
                    className="px-2.5 py-1 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-gold-500/40 text-[11px] text-gold-200"
                  >
                    + {c.name}
                  </button>
                ))}
                {npcs.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void handleAddNpcToken(n)}
                    className="px-2.5 py-1 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-crimson-500/40 text-[11px] text-crimson-200"
                  >
                    + NPC: {n.name}
                  </button>
                ))}
              </div>

              {tokens.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-obsidian-800">
                  {tokens.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-1 bg-obsidian-850 border border-obsidian-700 rounded-lg px-2 py-1 text-[11px] text-parchment-200"
                    >
                      <span>{t.label}</span>
                      {t.kind === 'npc' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = await onUpsertToken({
                              ...t,
                              visibleToPlayers: !t.visibleToPlayers,
                            });
                            setTokens((prev) =>
                              prev.map((item) => (item.id === updated.id ? updated : item))
                            );
                          }}
                          title={t.visibleToPlayers ? 'Ocultar NPC' : 'Mostrar NPC'}
                          className="text-parchment-400 hover:text-gold-300"
                        >
                          {t.visibleToPlayers ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteToken(t.id);
                          setTokens((prev) => prev.filter((item) => item.id !== t.id));
                        }}
                        title="Remover marcador"
                        className="text-parchment-400 hover:text-crimson-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
