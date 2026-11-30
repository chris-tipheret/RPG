import { IChronicleRepository } from './types';
import { LocalStorageRepository } from './localStorageRepository';
import { SupabaseRepository } from './supabaseRepository';
import { ApiRepository } from './apiRepository';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export type { IChronicleRepository, ChronicleSnapshot } from './types';
export { ApiRepository } from './apiRepository';
export { LocalStorageRepository } from './localStorageRepository';
export { SupabaseRepository } from './supabaseRepository';
export { isSupabaseConfigured } from '@/lib/supabase/client';

let repositoryInstance: IChronicleRepository | null = null;

/**
 * Seletor automático de repositório:
 * - Se NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY estiverem configuradas,
 *   usa SupabaseRepository (Postgres + Realtime + Storage).
 * - Caso contrário, usa LocalStorageRepository (Modo Demo offline/fallback) automaticamente.
 */
export function getRepository(): IChronicleRepository {
  const createRepository = (): IChronicleRepository => {
    if (isSupabaseConfigured()) {
      return new SupabaseRepository();
    }
    return new LocalStorageRepository();
  };

  if (typeof window === 'undefined') {
    return createRepository();
  }

  if (!repositoryInstance) {
    repositoryInstance = createRepository();
  }
  return repositoryInstance;
}

export function getChronicleRepository(): IChronicleRepository {
  return getRepository();
}
