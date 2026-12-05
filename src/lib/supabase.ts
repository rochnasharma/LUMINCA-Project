import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getSupabaseConfig(
  override?: Partial<SupabasePublicConfig>,
): SupabasePublicConfig {
  const metaEnv =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env
      ? (import.meta as { env: Record<string, string | undefined> }).env
      : {};

  const rawUrl = (
    override?.url ??
    metaEnv.VITE_SUPABASE_URL ??
    metaEnv.NEXT_PUBLIC_SUPABASE_URL ??
    ''
  ).trim();

  const rawAnon = (
    override?.anonKey ??
    metaEnv.VITE_SUPABASE_ANON_KEY ??
    metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY ??
    metaEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    metaEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    ''
  ).trim();

  return {
    url: rawUrl.replace(/\/+$/, ''),
    anonKey: rawAnon,
  };
}

export function isSupabaseConfigured(
  override?: Partial<SupabasePublicConfig>,
): boolean {
  const { url, anonKey } = getSupabaseConfig(override);
  if (!url || !anonKey) return false;
  if (
    url.includes('your-project-id.supabase.co') ||
    anonKey.includes('your-public-anon-key') ||
    anonKey.includes('your-publishable-or-anon-key')
  ) {
    return false;
  }
  return /^https?:\/\/.+/.test(url);
}

/**
 * Generates or normalizes a canonical UUID v4-shaped string so legacy IDs
 * map deterministically without violating Postgres UUID primary key constraints.
 */
export function ensureUuid(rawId?: string | null): string {
  const candidate = (rawId ?? '').trim();
  if (UUID_REGEX.test(candidate)) {
    return candidate.toLowerCase();
  }
  if (!candidate) {
    if (
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.randomUUID === 'function'
    ) {
      return globalThis.crypto.randomUUID();
    }
  }

  const fnvPart = (seed: number, input: string): string => {
    let h = seed >>> 0;
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };

  const p1 = fnvPart(0x811c9dc5, candidate);
  const p2 = fnvPart(0x9e3779b1, candidate);
  const p3 = fnvPart(0x85ebca6b, candidate);
  const p4 = fnvPart(0xc2b2ae35, candidate);
  const rawHex = (p1 + p2 + p3 + p4).slice(0, 32);

  return `${rawHex.slice(0, 8)}-${rawHex.slice(8, 12)}-4${rawHex.slice(13, 16)}-8${rawHex.slice(17, 20)}-${rawHex.slice(20, 32)}`;
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(
  override?: Partial<SupabasePublicConfig>,
): SupabaseClient | null {
  if (!isSupabaseConfigured(override)) return null;

  const { url, anonKey } = getSupabaseConfig(override);
  const cacheKey = `${url}::${anonKey}`;

  if (cachedClient && cachedClientKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: typeof window !== 'undefined',
      autoRefreshToken: typeof window !== 'undefined',
      detectSessionInUrl: typeof window !== 'undefined',
    },
    global: {
      fetch: (...args) => globalThis.fetch(...args),
    },
  });
  cachedClientKey = cacheKey;
  return cachedClient;
}

export function resetSupabaseClientForTests(): void {
  if (cachedClient) {
    try {
      cachedClient.auth.stopAutoRefresh();
    } catch {
      // Ignore cleanup if not started
    }
    try {
      void cachedClient.realtime.disconnect();
    } catch {
      // Ignore cleanup if not connected
    }
  }
  cachedClient = null;
  cachedClientKey = '';
}
