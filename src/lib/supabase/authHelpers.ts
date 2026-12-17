const POST_LOGIN_KEY = 'dossie_post_login_next';

export function sanitizeNextPath(nextPath: string | null | undefined): string {
  if (!nextPath) return '/';
  const trimmed = nextPath.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\')
  ) {
    return trimmed;
  }
  return '/';
}

export function savePostLoginRedirect(nextPath: string): void {
  const safeNext = sanitizeNextPath(nextPath);
  if (typeof document !== 'undefined') {
    document.cookie = `dossie_next=${encodeURIComponent(
      safeNext
    )}; path=/; max-age=1800; SameSite=Lax`;
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(POST_LOGIN_KEY, safeNext);
    } catch {
      // Ignora erro de armazenamento privado
    }
  }
}

export function consumePostLoginRedirect(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(POST_LOGIN_KEY);
    if (val) {
      localStorage.removeItem(POST_LOGIN_KEY);
      const safeVal = sanitizeNextPath(val);
      return safeVal !== '/' ? safeVal : null;
    }
  } catch {
    // Ignora
  }
  return null;
}

export function translateAuthError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Limite de envio de e-mails por hora atingido no Supabase. Use a aba "E-mail e Senha" para entrar na hora sem depender de e-mail.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Confira seus dados ou crie uma nova conta.';
  }
  if (msg.includes('email not confirmed')) {
    return 'E-mail ainda não confirmado. Verifique sua caixa de entrada ou peça ao Mestre para desmarcar "Confirm email" no Supabase.';
  }
  if (msg.includes('user already registered')) {
    return 'Este e-mail já possui conta. Troque para "Já tenho conta — quero entrar" abaixo.';
  }
  if (msg.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (msg.includes('pkce') || msg.includes('code verifier')) {
    return 'O link foi aberto em outro navegador ou aba anônima. Entre com "E-mail e Senha" ou abra o link no mesmo navegador.';
  }
  return rawMessage;
}
