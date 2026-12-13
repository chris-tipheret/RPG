'use client';

import React, { useState } from 'react';
import { uploadOrCompressImage } from '@/lib/media/imageUpload';
import { Check, Copy, ImagePlus, Loader2, Sparkles, User } from 'lucide-react';

interface CharacterAvatarPanelProps {
  characterName: string;
  avatarUrl?: string;
  mapTokenUrl?: string;
  initials: string;
  onChangeAvatarUrl: (url: string) => Promise<void> | void;
  onChangeMapTokenUrl?: (url: string) => Promise<void> | void;
  readOnly?: boolean;
}

const PROMPT_BASE =
  'Retrato de personagem de RPG histórico, estilo pintura a óleo realista com iluminação dramática de época, busto centralizado com margem ao redor, fundo neutro escuro, proporção 1:1 (512x512 a 1024x1024 px), sem texto, sem moldura e sem marca d\'água.';

export function CharacterAvatarPanel({
  characterName,
  avatarUrl = '',
  mapTokenUrl = '',
  initials,
  onChangeAvatarUrl,
  onChangeMapTokenUrl,
  readOnly = false,
}: CharacterAvatarPanelProps) {
  const [urlInput, setUrlInput] = useState(avatarUrl);
  const [tokenUrlInput, setTokenUrlInput] = useState(mapTokenUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingToken, setIsUploadingToken] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || readOnly) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione apenas arquivos de imagem (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('A imagem deve ter no máximo 5 MB.');
      return;
    }

    setIsUploading(true);
    setErrorMsg('');
    setSavedMsg('');
    try {
      const uploadedUrl = await uploadOrCompressImage(file, 'avatars');
      setUrlInput(uploadedUrl);
      await onChangeAvatarUrl(uploadedUrl);
      setSavedMsg('Avatar atualizado com sucesso.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao enviar imagem.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setIsSaving(true);
    setErrorMsg('');
    setSavedMsg('');
    try {
      await onChangeAvatarUrl(urlInput.trim());
      setSavedMsg('URL do avatar salva.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar URL do avatar.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(PROMPT_BASE);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // ignore
    }
  };

  const previewUrl = urlInput.trim() || avatarUrl;

  return (
    <div className="bg-obsidian-900 border border-obsidian-750 rounded-2xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* Retrato */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border-2 border-gold-500/60 bg-obsidian-950 overflow-hidden flex items-center justify-center shadow-lg">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={characterName || 'Avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-10 h-10 text-gold-500/50" />
            )}
          </div>
          <span className="text-[11px] text-parchment-400 font-serif">
            Retrato completo
          </span>
        </div>

        {/* Miniatura circular (Mapa/Mesa) */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-full border-2 border-gold-400 bg-obsidian-950 overflow-hidden flex items-center justify-center shadow-md text-sm font-bold text-gold-200">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={characterName || 'Miniatura'}
                className="w-full h-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          <span className="px-1.5 py-0.5 rounded bg-obsidian-950/90 border border-obsidian-700 text-[10px] text-parchment-100 max-w-[100px] truncate">
            {characterName || 'Personagem'}
          </span>
          <span className="text-[11px] text-parchment-400 font-serif">
            Token na Mesa
          </span>
        </div>

        {/* Upload e URL */}
        {!readOnly && (
          <div className="flex-1 w-full space-y-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs cursor-pointer transition-colors">
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImagePlus className="w-4 h-4" />
              )}
              <span>{isUploading ? 'Enviando...' : 'Enviar Imagem (máx. 5 MB)'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <form onSubmit={handleSaveUrl} className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Ou cole a URL da imagem..."
                className="flex-1 bg-obsidian-850 border border-obsidian-650 focus:border-gold-500 rounded-xl px-3 py-2 text-xs text-parchment-100 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/40 text-gold-300 font-serif font-bold text-xs disabled:opacity-50"
              >
                {isSaving ? 'Salvando...' : 'Aplicar URL'}
              </button>
            </form>

            {errorMsg && <p className="text-xs text-red-300">{errorMsg}</p>}
            {savedMsg && <p className="text-xs text-emerald-300">{savedMsg}</p>}
          </div>
        )}
      </div>

      {/* Orientação e Prompt-base */}
      {onChangeMapTokenUrl && (
        <div className="border-t border-obsidian-800 pt-5 space-y-3">
          <h3 className="text-xs font-serif font-bold text-gold-300 uppercase tracking-wider">
            2. Avatar / Token no Mapa (Aba MESA — suporta PNG transparente)
          </h3>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div
              className="w-20 h-20 rounded-xl border border-gold-500/50 overflow-hidden flex items-center justify-center shrink-0"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #1b1815 25%, transparent 25%), linear-gradient(-45deg, #1b1815 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1815 75%), linear-gradient(-45deg, transparent 75%, #1b1815 75%)',
                backgroundSize: '14px 14px',
                backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
                backgroundColor: '#2a2520',
              }}
            >
              {(tokenUrlInput.trim() || mapTokenUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tokenUrlInput.trim() || mapTokenUrl}
                  alt="Token do Mapa"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-parchment-400 font-serif">Sem token</span>
              )}
            </div>

            {!readOnly && (
              <div className="flex-1 w-full space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs cursor-pointer">
                    {isUploadingToken ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>{isUploadingToken ? 'Enviando...' : 'Enviar Token PNG'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setIsUploadingToken(true);
                        setErrorMsg('');
                        setSavedMsg('');
                        try {
                          const uploaded = await uploadOrCompressImage(file, 'avatars');
                          setTokenUrlInput(uploaded);
                          await onChangeMapTokenUrl(uploaded);
                          setSavedMsg('Token do mapa atualizado.');
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error ? err.message : 'Erro ao enviar token.'
                          );
                        } finally {
                          setIsUploadingToken(false);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const source = urlInput.trim() || avatarUrl;
                      setTokenUrlInput(source);
                      await onChangeMapTokenUrl(source);
                      setSavedMsg('Token definido igual ao Avatar.');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-600 text-xs text-parchment-200 font-serif"
                  >
                    Usar mesmo do Avatar
                  </button>
                  {(tokenUrlInput.trim() || mapTokenUrl) && (
                    <button
                      type="button"
                      onClick={async () => {
                        setTokenUrlInput('');
                        await onChangeMapTokenUrl('');
                        setSavedMsg('Token removido.');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-crimson-950/60 border border-crimson-700/60 text-xs text-crimson-200 font-serif"
                    >
                      Remover Token
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={tokenUrlInput}
                    onChange={(e) => setTokenUrlInput(e.target.value)}
                    placeholder="Ou cole a URL do token..."
                    className="flex-1 bg-obsidian-850 border border-obsidian-650 focus:border-gold-500 rounded-xl px-3 py-1.5 text-xs text-parchment-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onChangeMapTokenUrl(tokenUrlInput.trim());
                      setSavedMsg('URL do token salva.');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-obsidian-800 border border-gold-500/40 text-gold-300 text-xs font-serif font-bold"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Orientação e Prompt-base */}
      <div className="bg-obsidian-950/80 border border-obsidian-800 rounded-xl p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-serif font-bold text-gold-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Prompt-base para gerar retrato (1:1 · 512x512 a 1024x1024 px)</span>
          </span>
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="px-2.5 py-1 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-700 text-[11px] text-parchment-200 flex items-center gap-1"
          >
            {copiedPrompt ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </div>
        <p className="text-[11px] text-parchment-300/85 leading-relaxed select-all">
          {PROMPT_BASE}
        </p>
      </div>
    </div>
  );
}
