import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';

export type ImageUploadFolder = 'clues' | 'avatars' | 'covers';

interface CompressionConfig {
  maxDimension: number;
  quality: number;
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB antes da compressão

const FOLDER_COMPRESSION_CONFIG: Record<ImageUploadFolder, CompressionConfig> = {
  clues: { maxDimension: 800, quality: 0.78 },
  avatars: { maxDimension: 800, quality: 0.78 },
  covers: { maxDimension: 1280, quality: 0.84 },
};

async function compressImageToBlobAndDataUrl(
  file: File,
  { maxDimension, quality }: CompressionConfig
): Promise<{ dataUrl: string; blob: Blob }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const fallbackUrl = reader.result as string;
          resolve({ dataUrl: fallbackUrl, blob: file });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime =
          file.type === 'image/png' || file.type === 'image/webp'
            ? file.type
            : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, quality);
        canvas.toBlob(
          (blob) => resolve({ dataUrl, blob: blob || file }),
          outputMime,
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Comprime a imagem no client (800px para pistas/avatares; 1280px para capas)
 * e faz upload para o bucket público `media` no Supabase.
 * Se o bucket não estiver configurado ou o app estiver em Modo Demo, retorna o dataUrl leve como fallback seguro.
 */
export async function uploadOrCompressImage(
  file: File,
  folder: 'clues' | 'avatars' | 'covers',
  campaignId = 'general'
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG, WebP).');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Imagem muito grande (máximo 8 MB).');
  }

  const compression = FOLDER_COMPRESSION_CONFIG[folder];
  const { dataUrl, blob } = await compressImageToBlobAndDataUrl(file, compression);

  if (!isSupabaseConfigured()) {
    return dataUrl;
  }

  try {
    const supabase = getBrowserSupabaseClient();
    const safeCampaignId = campaignId.trim() || 'general';
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 8);
    const path = `${folder}/${safeCampaignId}/${Date.now()}-${rand}.jpg`;

    const { error } = await supabase.storage.from('media').upload(path, blob, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
      upsert: false,
    });

    if (error) {
      console.warn('Bucket media indisponível, usando imagem comprimida local:', error.message);
      return dataUrl;
    }

    const { data } = supabase.storage.from('media').getPublicUrl(path);
    return data.publicUrl;
  } catch (err) {
    console.warn('Fallback seguro de imagem ativado:', err);
    return dataUrl;
  }
}

/**
 * Helper dedicado para upload/compressão de imagem de capa de campanha.
 */
export async function uploadCampaignCover(
  file: File,
  campaignId?: string
): Promise<string> {
  return uploadOrCompressImage(file, 'covers', campaignId);
}
