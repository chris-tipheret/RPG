'use client';

import React, { useRef, useState } from 'react';
import { uploadOrCompressImage } from '@/lib/media/imageUpload';
import { HISTORICAL_PORTRAIT_PRESETS } from '@/lib/media/portraitGallery';
import { Upload, Loader2, Sparkles, X } from 'lucide-react';

interface PortraitSelectorProps {
  value: string;
  onChange: (url: string) => void;
  campaignId?: string;
  compact?: boolean;
}

export const PortraitSelector: React.FC<PortraitSelectorProps> = ({
  value,
  onChange,
  campaignId = 'general',
  compact = false,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showGallery, setShowGallery] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setIsUploading(true);
    try {
      const url = await uploadOrCompressImage(file, 'avatars', campaignId);
      onChange(url);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Erro ao processar retrato.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {value ? (
          <div className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Retrato selecionado"
              className={`${
                compact ? 'w-11 h-11' : 'w-14 h-14'
              } rounded-full object-cover border-2 border-gold-500/80 shadow-gold-glow bg-obsidian-900`}
            />
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-obsidian-950 border border-obsidian-600 text-parchment-300 hover:text-crimson-400 flex items-center justify-center"
              title="Remover retrato"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        ) : (
          <div
            className={`${
              compact ? 'w-11 h-11' : 'w-14 h-14'
            } rounded-full border-2 border-dashed border-gold-600/40 bg-obsidian-900 flex items-center justify-center text-gold-500/60 shrink-0 text-[10px] font-serif`}
          >
            1808
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[160px]">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileRef.current?.click()}
            className="px-2.5 py-1.5 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-600/40 text-gold-300 text-xs font-serif font-semibold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Enviando...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Subir Foto</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowGallery((prev) => !prev)}
            className="px-2.5 py-1.5 bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/50 text-gold-300 text-xs font-serif font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{showGallery ? 'Fechar Galeria' : 'Galeria de Época'}</span>
          </button>
        </div>
      </div>

      {!compact && (
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ou cole a URL de um retrato..."
          className="w-full bg-obsidian-800 border border-obsidian-600 rounded-lg px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500"
        />
      )}

      {uploadError && <p className="text-[11px] text-crimson-400">{uploadError}</p>}

      {showGallery && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 bg-obsidian-900 border border-gold-600/40 rounded-xl p-2.5 animate-in fade-in">
          {HISTORICAL_PORTRAIT_PRESETS.map((preset) => {
            const isSelected = value === preset.dataUrl;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onChange(preset.dataUrl);
                  setShowGallery(false);
                }}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all ${
                  isSelected
                    ? 'bg-gold-500/20 border-gold-400'
                    : 'bg-obsidian-850 border-obsidian-750 hover:border-gold-500/60'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preset.dataUrl}
                  alt={preset.label}
                  className="w-11 h-11 rounded-full object-cover border border-gold-500/60"
                />
                <span className="text-[9px] text-parchment-200 font-serif text-center leading-tight line-clamp-2">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
