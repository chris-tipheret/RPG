import { NextRequest, NextResponse } from 'next/server';

const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const audio = formData.get('audio');

    if (!audio || !(audio instanceof Blob)) {
      return NextResponse.json(
        { error: 'Nenhum arquivo de áudio enviado.' },
        { status: 400 }
      );
    }

    if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: 'Tamanho de áudio inválido (máximo 5 MB).' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        transcript: '',
        isSimulated: true,
        message:
          'Transcrição automática em modo manual (configure GEMINI_API_KEY para ativar IA). Digite um resumo abaixo se desejar.',
      });
    }

    const arrayBuffer = await audio.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString('base64');
    const cleanMime = (audio.type || 'audio/webm').split(';')[0].trim();

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcreva fielmente este áudio em português do Brasil. Não invente palavras, não resuma e não adicione comentários extras. Retorne apenas a transcrição literal do que foi dito.',
              },
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: base64Audio,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 600,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => '');
      console.warn('Falha na transcrição Gemini:', geminiRes.status, errText);
      return NextResponse.json({
        transcript: '',
        isSimulated: true,
        message:
          'Não foi possível transcrever via IA agora. Você pode digitar a transcrição manualmente.',
      });
    }

    const data = await geminiRes.json();
    const transcript =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

    return NextResponse.json({
      transcript,
      isSimulated: false,
    });
  } catch (err) {
    console.error('Erro na rota /api/transcribe:', err);
    return NextResponse.json({
      transcript: '',
      isSimulated: true,
      message:
        'Erro ao processar transcrição automática. Você pode digitar manualmente.',
    });
  }
}
