'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Trash2, Check, AlertCircle, Upload, Loader2, Sparkles } from 'lucide-react';
import { AudioPlayer } from './AudioPlayer';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { uploadAudioToStorage } from '@/lib/supabase/storage';

interface AudioRecorderProps {
  onAudioReady: (audioUrlOrDataUrl: string, durationSec: number, transcript?: string) => void;
  onCancel: () => void;
  maxSeconds?: number;
  confirmLabel?: string;
  campaignId?: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function isAppleSafariOrIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Android/.test(ua);
  return isIOS || isSafari;
}

function getSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }

  // Safari/iOS prefere audio/mp4 ou audio/aac; Chrome/Android prefere webm/opus
  const candidates = isAppleSafariOrIOS()
    ? [
        'audio/mp4;codecs=mp4a.40.2',
        'audio/mp4',
        'audio/aac',
        'audio/webm;codecs=opus',
        'audio/webm',
      ]
    : [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
        'audio/aac',
        'audio/ogg',
      ];

  return candidates.find((type) => {
    try {
      return MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({
  onAudioReady,
  onCancel,
  maxSeconds = 60,
  confirmLabel = 'Anexar Áudio',
  campaignId,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [autoTranscript, setAutoTranscript] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeNotice, setTranscribeNotice] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Erro ao ler áudio gravado.'));
      reader.readAsDataURL(blob);
    });

  const startRecording = async () => {
    setPermissionError(null);
    audioChunksRef.current = [];
    setRecordingSeconds(0);
    setAudioBlob(null);
    setPreviewUrl(null);

    try {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        throw new Error('INSECURE_CONTEXT');
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('NO_MEDIA_DEVICES');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = getSupportedMimeType();
      let mediaRecorder: MediaRecorder;
      try {
        const options: MediaRecorderOptions = {
          audioBitsPerSecond: 32000,
          ...(mimeType ? { mimeType } : {}),
        };
        mediaRecorder = new MediaRecorder(stream, options);
      } catch {
        // Fallback para Safari iOS antigo caso rejeite audioBitsPerSecond
        mediaRecorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      }

      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const finalType =
          mediaRecorder.mimeType ||
          mimeType ||
          (isAppleSafariOrIOS() ? 'audio/mp4' : 'audio/webm');
        const recordedBlob = new Blob(audioChunksRef.current, { type: finalType });
        if (recordedBlob.size === 0) {
          setPermissionError('Nenhum som captado. Verifique o microfone e tente novamente.');
        } else {
          setAudioBlob(recordedBlob);
          const dataUrl = await blobToDataUrl(recordedBlob);
          setPreviewUrl(dataUrl);
        }
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      mediaRecorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= maxSeconds - 1) {
            stopRecording();
            return maxSeconds;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: unknown) {
      console.warn('Microfone bloqueado ou indisponível:', err);
      const errName = err instanceof Error ? err.name : '';
      const errMsg = err instanceof Error ? err.message : '';
      if (errMsg === 'INSECURE_CONTEXT') {
        setPermissionError(
          'O microfone exige conexão HTTPS segura. Acesse pelo link HTTPS (Vercel) ou envie um arquivo de áudio abaixo.'
        );
      } else if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setPermissionError(
          'Permissão do microfone negada. Libere o acesso ao microfone nas configurações do navegador/celular ou envie um arquivo de áudio.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setPermissionError(
          'Nenhum microfone detectado neste aparelho. Você pode enviar um arquivo de áudio gravado.'
        );
      } else {
        setPermissionError(
          'Não foi possível iniciar a gravação neste dispositivo. Você pode enviar um arquivo de áudio abaixo.'
        );
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPermissionError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setPermissionError('Arquivo muito grande (máximo 5 MB). Envie um áudio mais curto.');
      return;
    }

    setAudioBlob(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const probe = new Audio(dataUrl);
      probe.onloadedmetadata = () => {
        const secs = Number.isFinite(probe.duration)
          ? Math.min(maxSeconds, Math.max(1, Math.round(probe.duration)))
          : 1;
        setRecordingSeconds(secs);
        setPreviewUrl(dataUrl);
      };
      probe.onerror = () => {
        setRecordingSeconds(1);
        setPreviewUrl(dataUrl);
      };
    };
    reader.readAsDataURL(file);
  };

  const handleTranscribe = async () => {
    if (!audioBlob || isTranscribing) return;
    setIsTranscribing(true);
    setTranscribeNotice(null);
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'turno-audio');
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.transcript) {
        setAutoTranscript(data.transcript);
      }
      if (data.message) {
        setTranscribeNotice(data.message);
      }
    } catch {
      setTranscribeNotice('Não foi possível transcrever agora. Você pode digitar manualmente.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleConfirmAudio = async () => {
    if (!previewUrl) return;
    const duration = Math.max(1, recordingSeconds);
    const cleanedTranscript = autoTranscript.trim() || undefined;

    if (isSupabaseConfigured() && audioBlob) {
      setIsUploading(true);
      setPermissionError(null);
      try {
        const publicUrl = await uploadAudioToStorage(audioBlob, campaignId);
        onAudioReady(publicUrl, duration, cleanedTranscript);
      } catch (err) {
        console.error('Erro ao enviar áudio para Storage:', err);
        setPermissionError(
          err instanceof Error
            ? err.message
            : 'Falha ao enviar áudio para o servidor. Tente novamente.'
        );
      } finally {
        setIsUploading(false);
      }
      return;
    }

    // Modo Demo (LocalStorage): mantém data URL base64
    onAudioReady(previewUrl, duration, cleanedTranscript);
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-obsidian-850 border border-gold-600/50 p-3.5 sm:p-4 rounded-xl space-y-3 animate-in fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              isRecording ? 'bg-crimson-500 animate-ping' : 'bg-gold-500'
            }`}
          />
          <span className="font-serif text-xs font-semibold text-parchment-100">
            {isRecording
              ? 'Gravando Áudio...'
              : previewUrl
              ? 'Áudio Pronto para Envio'
              : `Gravar ou Enviar Áudio (máx. ${maxSeconds}s)`}
          </span>
        </div>
        <span className="font-mono text-xs text-parchment-300">
          {formatSec(recordingSeconds)} / {formatSec(maxSeconds)}
        </span>
      </div>

      {permissionError && (
        <div className="bg-crimson-950/80 border border-crimson-700 p-2.5 rounded-lg flex items-start gap-2 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-crimson-400 mt-0.5" />
          <span>{permissionError}</span>
        </div>
      )}

      {/* Área de Controles */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 py-1.5">
        {!isRecording && !previewUrl && (
          <>
            <button
              type="button"
              onClick={startRecording}
              className="px-4 py-2 bg-crimson-700 hover:bg-crimson-600 text-parchment-100 rounded-full font-serif text-xs font-bold flex items-center gap-2 shadow-lg transition-all"
            >
              <Mic className="w-4 h-4" />
              <span>Gravar Agora</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 bg-obsidian-800 hover:bg-obsidian-750 border border-obsidian-600 text-parchment-200 rounded-full font-serif text-xs flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-gold-400" />
              <span>Enviar Arquivo</span>
            </button>
          </>
        )}

        {isRecording && (
          <button
            type="button"
            onClick={stopRecording}
            className="px-5 py-2 bg-obsidian-750 hover:bg-obsidian-700 text-crimson-400 border border-crimson-600 rounded-full font-serif text-xs font-bold flex items-center gap-2 transition-all animate-pulse"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>Concluir Gravação</span>
          </button>
        )}

        {previewUrl && (
          <div className="w-full space-y-2.5">
            <AudioPlayer src={previewUrl} durationSec={recordingSeconds} compact />

            {/* Transcrição Automática via IA + Edição Manual */}
            <div className="bg-obsidian-900/80 border border-obsidian-700 rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-serif text-parchment-300">
                  Transcrição (opcional)
                </span>
                <button
                  type="button"
                  disabled={isTranscribing || isUploading}
                  onClick={handleTranscribe}
                  className="px-2.5 py-1 bg-obsidian-800 hover:bg-obsidian-750 border border-gold-500/50 text-gold-300 text-[11px] font-serif font-semibold rounded-md flex items-center gap-1 transition-colors disabled:opacity-50"
                >
                  {isTranscribing ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Transcrevendo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-gold-400" />
                      <span>Transcrever automaticamente</span>
                    </>
                  )}
                </button>
              </div>

              {transcribeNotice && (
                <p className="text-[10px] text-gold-300/90 italic">
                  {transcribeNotice}
                </p>
              )}

              <textarea
                rows={2}
                value={autoTranscript}
                onChange={(e) => setAutoTranscript(e.target.value)}
                placeholder="Clique em 'Transcrever automaticamente' ou digite um resumo para quem lê sem fone..."
                className="w-full bg-obsidian-850 border border-obsidian-700 rounded-md px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-300/40 focus:outline-none focus:border-gold-500 resize-none"
              />
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  setPreviewUrl(null);
                  setAudioBlob(null);
                  setAutoTranscript('');
                  setTranscribeNotice(null);
                  setRecordingSeconds(0);
                }}
                className="px-3 py-1.5 bg-obsidian-800 text-parchment-300 hover:text-crimson-400 text-xs rounded-lg flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Descartar</span>
              </button>
              <button
                type="button"
                disabled={isUploading}
                onClick={handleConfirmAudio}
                className="px-4 py-1.5 bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-serif font-bold text-xs rounded-lg flex items-center gap-1 transition-colors disabled:opacity-60"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{confirmLabel}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center border-t border-obsidian-700 pt-2 text-[11px] text-parchment-300/60">
        <span>Ideal para cartas faladas e entonação de época (Android e iOS).</span>
        <button
          type="button"
          onClick={onCancel}
          disabled={isUploading}
          className="hover:text-parchment-200 transition-colors"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
};
