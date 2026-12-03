import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB antes da compressão
const MAX_DEMO_DIMENSION = 800;

async function compressImageToBlobAndDataUrl(
  file: File
): Promise<{ dataUrl: string; blob: Blob }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_DEMO_DIMENSION || height > MAX_DEMO_DIMENSION) {
          if (width >= height) {
            height = Math.round((height * MAX_DEMO_DIMENSION) / width);
            width = MAX_DEMO_DIMENSION;
          } else {
            width = Math.round((width * MAX_DEMO_DIMENSION) / height);
            height = MAX_DEMO_DIMENSION;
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
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        canvas.toBlob(
          (blob) => resolve({ dataUrl, blob: blob || file }),
          'image/jpeg',
          0.8
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Comprime a imagem no client (máx. 800px) e faz upload para o bucket `media` no Supabase.
 * Se o bucket não estiver configurado ou o app estiver em Modo Demo, retorna o dataUrl leve como fallback seguro.
 */
export async function uploadOrCompressImage(
  file: File,
  folder: 'clues' | 'avatars',
  campaignId = 'general'
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG, WebP).');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Imagem muito grande (máximo 8 MB).');
  }

  const { dataUrl, blob } = await compressImageToBlobAndDataUrl(file);

  if (!isSupabaseConfigured()) {
    return dataUrl;
  }

  try {
    const supabase = getBrowserSupabaseClient();
    const uniqueId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const path = `${folder}/${campaignId}/${uniqueId}.jpg`;

    const { error } = await supabase.storage.from('media').upload(path, blob, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
      upsert: false,
    });

    if (error) {
      console.warn('Bucket media indisponível, usando retrato comprimido local:', error.message);
      return dataUrl;
    }

    const { data } = supabase.storage.from('media').getPublicUrl(path);
    return data.publicUrl;
  } catch (err) {
    console.warn('Fallback seguro de imagem ativado:', err);
    return dataUrl;
  }
}
