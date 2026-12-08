import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SupabaseUrlNormalizationResult {
  url: string;
  wasCorrected: boolean;
  warning?: string;
  invalidReason?: string;
}

const SUPABASE_API_SUBPATH_REGEX =
  /\/(?:rest|auth|storage|realtime|functions|graphql)\/v\d+(?:\/.*)?$/i;

const loggedConfigDiagnostics = new Set<string>();

function logSupabaseConfigOnce(
  level: 'warn' | 'error',
  key: string,
  message: string,
): void {
  if (loggedConfigDiagnostics.has(key)) return;
  loggedConfigDiagnostics.add(key);
  if (level === 'error') {
    console.error(message);
  } else {
    console.warn(message);
  }
}

/**
 * Strips quotes, query strings, hashes, trailing slashes, and accidental
 * Supabase API service paths (such as `/rest/v1/` or `/auth/v1`) from
 * `VITE_SUPABASE_URL` so `@supabase/supabase-js` always builds valid endpoints.
 */
export function normalizeSupabaseProjectUrl(
  rawInput: string | undefined | null,
): SupabaseUrlNormalizationResult {
  const cleaned = (rawInput ?? '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();

  if (!cleaned) {
    return {
      url: '',
      wasCorrected: false,
      invalidReason: 'Missing Supabase URL.',
    };
  }

  const lower = cleaned.toLowerCase();
  if (
    lower === 'undefined' ||
    lower === 'null' ||
    cleaned.includes('your-project-id.supabase.co')
  ) {
    return {
      url: '',
      wasCorrected: false,
      invalidReason:
        lower === 'undefined' || lower === 'null'
          ? `Supabase URL resolved to invalid literal "${cleaned}".`
          : 'Supabase URL still uses the placeholder example domain.',
    };
  }

  if (!/^https?:\/\//i.test(cleaned)) {
    return {
      url: '',
      wasCorrected: false,
      invalidReason:
        'Supabase URL must start with "https://" (or "http://" for local development).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      url: '',
      wasCorrected: false,
      invalidReason: 'Supabase URL could not be parsed as a valid URL.',
    };
  }

  if (!parsed.hostname) {
    return {
      url: '',
      wasCorrected: false,
      invalidReason: 'Supabase URL is missing a hostname.',
    };
  }

  const isHostedSupabase =
    parsed.hostname.endsWith('.supabase.co') ||
    parsed.hostname.endsWith('.supabase.in') ||
    parsed.hostname.endsWith('.supabase.red');

  let normalizedPath = parsed.pathname.replace(/\/+$/, '');
  const hadApiSubpath = SUPABASE_API_SUBPATH_REGEX.test(normalizedPath);
  if (hadApiSubpath) {
    normalizedPath = normalizedPath.replace(SUPABASE_API_SUBPATH_REGEX, '');
  }
  if (isHostedSupabase && normalizedPath && normalizedPath !== '/') {
    normalizedPath = '';
  }

  const normalizedUrl = `${parsed.origin}${normalizedPath}`.replace(/\/+$/, '');
  const hadQueryOrHash = Boolean(parsed.search || parsed.hash);
  const wasCorrected =
    normalizedUrl !== cleaned.replace(/\/+$/, '') || hadApiSubpath || hadQueryOrHash;

  return {
    url: normalizedUrl,
    wasCorrected,
    warning:
      hadApiSubpath || (isHostedSupabase && parsed.pathname !== '/')
        ? `Normalized VITE_SUPABASE_URL (${parsed.origin}) by removing extra path "${parsed.pathname}". Set VITE_SUPABASE_URL to "${parsed.origin}" in .env.local and Vercel.`
        : hadQueryOrHash
          ? `Stripped query/hash parameters from VITE_SUPABASE_URL (${parsed.origin}).`
          : undefined,
  };
}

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
  )
    .trim()
    .replace(/^['"]+|['"]+$/g, '');

  const normalized = normalizeSupabaseProjectUrl(rawUrl);

  if (normalized.warning && !override?.url) {
    logSupabaseConfigOnce(
      'warn',
      `norm:${normalized.url}`,
      `[LUMINCA Supabase] ${normalized.warning}`,
    );
  }
  if (rawUrl && normalized.invalidReason && !override?.url) {
    logSupabaseConfigOnce(
      'error',
      `invalid:${normalized.invalidReason}`,
      `[LUMINCA Supabase] Invalid VITE_SUPABASE_URL configuration: ${normalized.invalidReason}`,
    );
  }

  return {
    url: normalized.url,
    anonKey: rawAnon,
  };
}

export function isSupabaseConfigured(
  override?: Partial<SupabasePublicConfig>,
): boolean {
  const { url, anonKey } = getSupabaseConfig(override);
  if (!url || !anonKey) return false;
  if (
    anonKey.includes('your-public-anon-key') ||
    anonKey.includes('your-publishable-or-anon-key') ||
    anonKey.toLowerCase() === 'undefined' ||
    anonKey.toLowerCase() === 'null'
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
      fetch: async (input, init) => {
        const rawReqUrl =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;

        try {
          const parsedReq = new URL(rawReqUrl);
          if (
            /\/(?:rest|auth|storage)\/v\d+\/(?:rest|auth|storage)\/v\d+/i.test(
              parsedReq.pathname,
            )
          ) {
            console.error(
              `[LUMINCA Supabase] Malformed duplicated API path detected: ${parsedReq.origin}${parsedReq.pathname}`,
            );
          }
        } catch {
          console.error(
            `[LUMINCA Supabase] Blocked invalid non-URL request target: "${String(rawReqUrl).slice(0, 120)}"`,
          );
          return new Response(
            JSON.stringify({
              message: 'Invalid Supabase API URL configuration.',
            }),
            {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            },
          );
        }

        const response = await globalThis.fetch(input, init);
        if (response.status >= 400) {
          try {
            const safeUrl = new URL(rawReqUrl);
            const clone = response.clone();
            const text = await clone.text();
            if (text.toLowerCase().includes('invalid path specified in request url')) {
              console.error(
                `[LUMINCA Supabase] Server returned "Invalid path specified in request URL" for ${safeUrl.origin}${safeUrl.pathname}. Verify VITE_SUPABASE_URL has no trailing path such as /rest/v1/.`,
              );
            }
          } catch {
            // Do not disrupt response handling if body inspection fails
          }
        }
        return response;
      },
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
