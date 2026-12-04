import { VoiceProfile } from '@/types/game';

export interface TtsVoicePreset {
  voiceName: string;
  label: string;
  style: string;
  tier: 'Chirp3-HD' | 'Neural2' | 'Wavenet';
  supportsPitch: boolean;
}

export const PT_BR_VOICE_PRESETS: TtsVoicePreset[] = [
  {
    voiceName: 'pt-BR-Chirp3-HD-Charon',
    label: 'Narrador Clássico (Grave)',
    style: 'Masculina • Solene e dramática',
    tier: 'Chirp3-HD',
    supportsPitch: false,
  },
  {
    voiceName: 'pt-BR-Chirp3-HD-Aoede',
    label: 'Cronista Expressiva',
    style: 'Feminina • Envolvente e clara',
    tier: 'Chirp3-HD',
    supportsPitch: false,
  },
  {
    voiceName: 'pt-BR-Chirp3-HD-Fenrir',
    label: 'Voz Firme / Militar',
    style: 'Masculina • Intensa e autoritária',
    tier: 'Chirp3-HD',
    supportsPitch: false,
  },
  {
    voiceName: 'pt-BR-Chirp3-HD-Kore',
    label: 'Voz Jovial / Astuta',
    style: 'Feminina • Ágil e investigativa',
    tier: 'Chirp3-HD',
    supportsPitch: false,
  },
  {
    voiceName: 'pt-BR-Neural2-B',
    label: 'Fidalgo / Diplomata (Neural2)',
    style: 'Masculina • Pausada e culta',
    tier: 'Neural2',
    supportsPitch: true,
  },
  {
    voiceName: 'pt-BR-Neural2-A',
    label: 'Dama / Erudita (Neural2)',
    style: 'Feminina • Elegante e suave',
    tier: 'Neural2',
    supportsPitch: true,
  },
  {
    voiceName: 'pt-BR-Wavenet-B',
    label: 'Viajante / Povo (Wavenet)',
    style: 'Masculina • Direta e natural',
    tier: 'Wavenet',
    supportsPitch: true,
  },
  {
    voiceName: 'pt-BR-Wavenet-C',
    label: 'Boticária / Cronista (Wavenet)',
    style: 'Feminina • Natural e articulada',
    tier: 'Wavenet',
    supportsPitch: true,
  },
];

export const DEFAULT_GM_VOICE: VoiceProfile = {
  voiceName: 'pt-BR-Chirp3-HD-Charon',
  speakingRate: 1.0,
};

export const DEFAULT_CHARACTER_VOICE: VoiceProfile = {
  voiceName: 'pt-BR-Neural2-B',
  speakingRate: 1.0,
};

export function cleanTextForNarration(raw: string): string {
  return raw
    .replace(/\(\~|\~\)/g, ' ')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoSentences(text: string, maxLen = 180): string[] {
  const cleaned = cleanTextForNarration(text);
  if (!cleaned) return [];
  const rawParts = cleaned.split(/(?<=[.!?…])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const part of rawParts) {
    if ((buf + ' ' + part).trim().length <= maxLen) {
      buf = (buf + ' ' + part).trim();
    } else {
      if (buf) chunks.push(buf);
      buf = part.slice(0, maxLen * 2);
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

export function stopBrowserTts(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Fallback PT-BR via Web Speech API dividido por sentenças (<180 chars)
 * para evitar o corte automático de 15 segundos no Chrome/Android.
 */
export function speakWithBrowserFallback(
  text: string,
  rate = 1.0,
  onEnd?: () => void
): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return () => {};
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  const sentences = splitIntoSentences(text);
  if (sentences.length === 0) {
    onEnd?.();
    return () => {};
  }

  let cancelled = false;
  const voices = synth.getVoices();
  const ptVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('pt-br')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('pt'));

  let idx = 0;
  const speakNext = () => {
    if (cancelled || idx >= sentences.length) {
      if (!cancelled) onEnd?.();
      return;
    }
    const utt = new SpeechSynthesisUtterance(sentences[idx]);
    utt.lang = 'pt-BR';
    if (ptVoice) utt.voice = ptVoice;
    utt.rate = Math.max(0.75, Math.min(1.6, rate));
    idx += 1;
    utt.onend = speakNext;
    utt.onerror = speakNext;
    synth.speak(utt);
  };

  speakNext();

  return () => {
    cancelled = true;
    synth.cancel();
  };
}
