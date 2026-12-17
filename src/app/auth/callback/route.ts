import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { sanitizeNextPath } from '@/lib/supabase/authHelpers';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const cookieStore = cookies();

  const rawNext =
    searchParams.get('next') || cookieStore.get('dossie_next')?.value || '/';
  let decodedNext = '/';
  try {
    decodedNext = decodeURIComponent(rawNext);
  } catch {
    decodedNext = '/';
  }
  const safeNext = sanitizeNextPath(decodedNext);

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}${safeNext}`);
  }

  const response = NextResponse.redirect(`${origin}${safeNext}`);
  // Limpa cookie temporário de redirecionamento pós-login
  response.cookies.set({ name: 'dossie_next', value: '', path: '/', maxAge: 0 });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: '', ...options });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    }
  );

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return response;
    }
    return NextResponse.redirect(
      `${origin}/login?error=auth_callback_failed&error_description=${encodeURIComponent(
        error.message
      )}&next=${encodeURIComponent(safeNext)}`
    );
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return response;
    }
    return NextResponse.redirect(
      `${origin}/login?error=auth_callback_failed&error_description=${encodeURIComponent(
        error.message
      )}&next=${encodeURIComponent(safeNext)}`
    );
  }

  return NextResponse.redirect(
    `${origin}/login?error=auth_callback_failed&error_description=${encodeURIComponent(
      'Link de autenticação inválido ou expirado. Tente entrar com E-mail e Senha ou solicite um novo link.'
    )}&next=${encodeURIComponent(safeNext)}`
  );
}
