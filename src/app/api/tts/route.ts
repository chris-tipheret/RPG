import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { cleanTextForNarration } from '@/lib/audio/ttsCatalog';

interface TtsRequestBody {
  text?: string;
  voiceName?: string;
  speakingRate?: number;
  pitch?: number;
  entryId?: string;
  campaignId?: string;
}

function chunkTextForGoogleTts(text: string, maxChars = 3600): string[] {
  const cleaned = cleanTextForNarration(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining);
      break;
    }
    let splitIdx = remaining.lastIndexOf('.', maxChars);
    if (splitIdx < maxChars * 0.4) {
      splitIdx = remaining.lastIndexOf(' ', maxChars);
    }
    if (splitIdx <= 0) splitIdx = maxChars;
    chunks.push(remaining.slice(0, splitIdx + 1).trim());
    remaining = remaining.slice(splitIdx + 1).trim();
  }
  return chunks;
}

export async function POST(req: NextRequest) {
  try {
    const body: TtsRequestBody = await req.json();
    const rawText = body.text?.trim() || '';
    if (!rawText) {
      return NextResponse.json({ error: 'Texto vazio para narração.' }, { status: 400 });
    }

    const apiKey = process.env.GOOGLE_TTS_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        fallback: 'browser',
        reason: 'missing_key',
      });
    }

    const voiceName = body.voiceName || 'pt-BR-Chirp3-HD-Charon';
    const speakingRate = Math.max(0.75, Math.min(1.5, body.speakingRate ?? 1.0));
    const isChirp3 = voiceName.includes('Chirp3-HD');

    const chunks = chunkTextForGoogleTts(rawText);
    const buffers: Buffer[] = [];

    for (const chunk of chunks) {
      const audioConfig: Record<string, unknown> = {
        audioEncoding: 'MP3',
        speakingRate,
      };
      // Chirp3-HD rejeita o parâmetro `pitch` com 400 InvalidArgument
      if (!isChirp3 && typeof body.pitch === 'number') {
        audioConfig.pitch = Math.max(-6, Math.min(6, body.pitch));
      }

      const res = await fetch(
        `https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: { text: chunk },
            voice: {
              languageCode: 'pt-BR',
              name: voiceName,
            },
            audioConfig,
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.warn('Google TTS error:', res.status, errText);
        return NextResponse.json({
          fallback: 'browser',
          reason: `google_tts_${res.status}`,
        });
      }

      const data = await res.json();
      if (!data.audioContent) {
        return NextResponse.json({
          fallback: 'browser',
          reason: 'empty_audio_content',
        });
      }
      buffers.push(Buffer.from(data.audioContent, 'base64'));
    }

    const finalBuffer = Buffer.concat(buffers);

    // Tenta cache em bucket público `tts-audio` do Supabase se configurado
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseKey && body.entryId) {
      try {
        const sb = createClient(supabaseUrl, supabaseKey);
        const campFolder = body.campaignId || 'general';
        const filePath = `${campFolder}/${body.entryId}-${Date.now()}.mp3`;

        const { error: uploadErr } = await sb.storage
          .from('tts-audio')
          .upload(filePath, finalBuffer, {
            contentType: 'audio/mpeg',
            upsert: true,
          });

        if (!uploadErr) {
          const { data: pub } = sb.storage.from('tts-audio').getPublicUrl(filePath);
          if (pub?.publicUrl) {
            await sb
              .from('scene_entries')
              .update({ tts_audio_url: pub.publicUrl })
              .eq('id', body.entryId);
            return NextResponse.json({
              audioUrl: pub.publicUrl,
              cached: true,
            });
          }
        }
      } catch {
        // Retorna base64 MP3 se upload ao storage não estiver disponível
      }
    }

    return NextResponse.json({
      audioUrl: `data:audio/mpeg;base64,${finalBuffer.toString('base64')}`,
      cached: false,
    });
  } catch (err) {
    console.error('TTS route error:', err);
    return NextResponse.json({
      fallback: 'browser',
      reason: 'server_error',
    });
  }
}
