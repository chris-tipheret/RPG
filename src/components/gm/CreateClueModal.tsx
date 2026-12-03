'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Clue, ClueCategory, Character } from '@/types/game';
import { uploadOrCompressImage } from '@/lib/media/imageUpload';
import { X, FileText, Pin, Lock, Sparkles, Check, Upload, Image as ImageIcon, Trash2, Loader2 } from 'lucide-react';

interface CreateClueModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId: string;
  characters: Character[];
  initialData?: Partial<Clue>;
  onCreateClue: (clue: Omit<Clue, 'id' | 'createdAt'>) => Promise<void>;
}

export const CreateClueModal: React.FC<CreateClueModalProps> = ({
  isOpen,
  onClose,
  campaignId,
  characters,
  initialData,
  onCreateClue,
}) => {
  const [title, setTitle] = useState(initialData?.title || '');
  const [category, setCategory] = useState<ClueCategory>(initialData?.category || 'documento');
  const [content, setContent] = useState(initialData?.content || '');
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl || '');
  const [historicalNote, setHistoricalNote] = useState(initialData?.historicalNote || '');
  const [destination, setDestination] = useState<'board' | 'pocket'>(
    initialData?.visibility || 'board'
  );
  const [ownerCharacterId, setOwnerCharacterId] = useState<string>(
    initialData?.ownerCharacterId || (characters[0]?.id ?? '')
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageError, setImageError] = useState('');
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle(initialData?.title || '');
      setCategory(initialData?.category || 'documento');
      setContent(initialData?.content || '');
      setImageUrl(initialData?.imageUrl || '');
      setHistoricalNote(initialData?.historicalNote || '');
      setDestination(initialData?.visibility || 'board');
      setOwnerCharacterId(initialData?.ownerCharacterId || (characters[0]?.id ?? ''));
      setImageError('');
    }
  }, [isOpen, initialData, characters]);

  if (!isOpen) return null;

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError('');
    setIsUploadingImage(true);
    try {
      const url = await uploadOrCompressImage(file, 'clues', campaignId);
      setImageUrl(url);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Erro ao carregar imagem.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setIsSubmitting(true);
    try {
      await onCreateClue({
        campaignId,
        title: title.trim(),
        category,
        content: content.trim(),
        imageUrl: imageUrl.trim() || undefined,
        historicalNote: historicalNote.trim() || undefined,
        visibility: destination,
        ownerCharacterId: destination === 'pocket' ? ownerCharacterId : undefined,
        posX: Math.floor(Math.random() * 200) + 50,
        posY: Math.floor(Math.random() * 200) + 50,
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in">
      <div className="bg-obsidian-900 border border-gold-600/60 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between border-b border-obsidian-750 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-gold-400" />
            <h3 className="font-serif font-bold text-base text-parchment-100">
              Forjar Nova Evidência Histórica
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-parchment-300 hover:text-parchment-100 hover:bg-obsidian-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-serif font-bold text-parchment-200 mb-1">
              Título da Pista
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Carta com Lacre Quebrado de Junot..."
              className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs sm:text-sm text-parchment-100 focus:outline-none focus:border-gold-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-serif font-bold text-parchment-200 mb-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
              >
                <option value="documento">Documento Oficial</option>
                <option value="carta">Carta Pessoal</option>
                <option value="objeto">Objeto Físico</option>
                <option value="retrato">Retrato / Ilustração</option>
                <option value="anotacao">Anotação Clandestina</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-serif font-bold text-parchment-200 mb-1">
                Destino Inicial
              </label>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value as any)}
                className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-3 py-2 text-xs text-parchment-100 focus:outline-none focus:border-gold-500"
              >
                <option value="board">Mural do Grupo (Público)</option>
                <option value="pocket">Bolso de um Personagem (Secreto)</option>
              </select>
            </div>
          </div>

          {destination === 'pocket' && (
            <div className="bg-crimson-950/60 border border-crimson-800 p-2.5 rounded-xl space-y-1 animate-in fade-in">
              <label className="block text-xs font-serif font-bold text-crimson-300">
                Entregar no Bolso Secreto de:
              </label>
              <select
                value={ownerCharacterId}
                onChange={(e) => setOwnerCharacterId(e.target.value)}
                className="w-full bg-obsidian-850 border border-crimson-700/80 rounded-lg px-3 py-1.5 text-xs text-parchment-100 focus:outline-none"
              >
                {characters.map((char) => (
                  <option key={char.id} value={char.id}>
                    {char.name} ({char.historicalConcept})
                  </option>
                ))}
              </select>
              <span className="text-[10px] text-parchment-300/70 block mt-1">
                Apenas este jogador poderá examinar o card e decidir a hora de fixá-lo no mural do grupo.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-serif font-bold text-parchment-200 mb-1">
              Conteúdo da Pista / Transcrição
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="O texto envelhecido do documento ou a descrição do achado..."
              className="w-full bg-parchment-100 text-parchment-900 font-serif text-xs sm:text-sm p-3 rounded-xl border border-gold-600/40 focus:outline-none resize-none shadow-inner leading-relaxed"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-serif font-bold text-parchment-200 mb-1">
              Imagem / Ilustração da Pista (Opcional)
            </label>
            <div className="bg-obsidian-850 border border-obsidian-700 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploadingImage}
                  onClick={() => imageInputRef.current?.click()}
                  className="px-3 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-300 text-xs font-serif font-semibold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {isUploadingImage ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Processando...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Subir Imagem</span>
                    </>
                  )}
                </button>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Ou cole a URL da imagem..."
                  className="flex-1 min-w-[160px] bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
                />
              </div>

              {imageError && (
                <p className="text-[11px] text-crimson-400">{imageError}</p>
              )}

              {imageUrl && (
                <div className="relative rounded-lg overflow-hidden border border-obsidian-600 bg-obsidian-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Preview da pista"
                    className="w-full max-h-40 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="absolute top-2 right-2 p-1 bg-black/75 hover:bg-crimson-700 text-parchment-100 rounded-full transition-colors"
                    title="Remover imagem"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-serif font-bold text-parchment-200 mb-1">
              Nota Histórica Real (Contexto de Bastidores)
            </label>
            <textarea
              rows={2}
              value={historicalNote}
              onChange={(e) => setHistoricalNote(e.target.value)}
              placeholder="Explicação do fato histórico que inspirou este artefato..."
              className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg p-2.5 text-xs text-parchment-200 focus:outline-none focus:border-gold-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-obsidian-750">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs rounded-lg bg-obsidian-800 text-parchment-300 hover:bg-obsidian-750"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim() || !content.trim()}
              className="px-4 py-2 text-xs font-serif font-bold rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 shadow-gold-glow flex items-center gap-1.5 transition-all disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? 'Gravando...' : 'Publicar Evidência'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
