import { getBrowserSupabaseClient, isSupabaseConfigured } from './client';

function getExtensionFromMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

/**
 * Faz upload de um Blob/File de áudio para o bucket `audios` do Supabase Storage
 * e retorna a URL pública para reprodução direta nos cards.
 */
export async function uploadAudioToStorage(
  blob: Blob,
  campaignId = 'general'
): Promise<string> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase Storage indisponível em Modo Demo.');
  }

  const supabase = getBrowserSupabaseClient();
  const mimeType = blob.type || 'audio/webm';
  const ext = getExtensionFromMime(mimeType);
  const uniqueId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `${campaignId}/${uniqueId}.${ext}`;

  const { error } = await supabase.storage.from('audios').upload(path, blob, {
    contentType: mimeType,
    cacheControl: '3600',
    upsert: false,
  });

  if (error) {
    throw new Error(`Falha ao enviar áudio para o Storage: ${error.message}`);
  }

  const { data } = supabase.storage.from('audios').getPublicUrl(path);
  return data.publicUrl;
}
