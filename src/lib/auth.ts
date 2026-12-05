import { computeLevelProgress } from './rewards.ts';
import type {
  AcademicTask,
  AuthSession,
  AuthUser,
  AuthWorkspaceSnapshot,
  RewardsState,
  StudyGoal,
  StudySessionRecord,
  Subject,
} from '../types/study.ts';

export const AUTH_STORAGE_KEY = 'luminca.v1.auth';

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(
  override?: Partial<SupabasePublicConfig>,
): SupabasePublicConfig {
  const metaEnv =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env
      ? (import.meta as { env: Record<string, string | undefined> }).env
      : {};

  const rawUrl = (override?.url ?? metaEnv.VITE_SUPABASE_URL ?? '').trim();
  const rawAnon = (override?.anonKey ?? metaEnv.VITE_SUPABASE_ANON_KEY ?? '').trim();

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
  return /^https?:\/\/.+/.test(url);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address.';
  return null;
}

export function validatePasswordStrength(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export function validateSignInInput(input: {
  email: string;
  password: string;
}): string | null {
  const emailErr = validateEmail(input.email);
  if (emailErr) return emailErr;
  if (!input.password) return 'Password is required.';
  return null;
}

export function validateRegisterInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}): string | null {
  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    return 'Enter your full name (at least 2 characters).';
  }
  const emailErr = validateEmail(input.email);
  if (emailErr) return emailErr;
  const passErr = validatePasswordStrength(input.password);
  if (passErr) return passErr;
  if (input.password !== input.confirmPassword) {
    return 'Passwords do not match.';
  }
  if (!input.acceptedTerms) {
    return 'Please acknowledge the terms and privacy notice to continue.';
  }
  return null;
}

export function saveAuthSession(session: AuthSession): boolean {
  if (typeof window === 'undefined') return false;
  const payload = JSON.stringify({
    user: {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
    },
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
    rememberMe: session.rememberMe,
  });

  try {
    if (session.rememberMe) {
      window.localStorage?.setItem(AUTH_STORAGE_KEY, payload);
      window.sessionStorage?.removeItem(AUTH_STORAGE_KEY);
    } else {
      window.sessionStorage?.setItem(AUTH_STORAGE_KEY, payload);
      window.localStorage?.removeItem(AUTH_STORAGE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function loadAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;

  const sources = [window.sessionStorage, window.localStorage];
  for (const store of sources) {
    try {
      const raw = store?.getItem(AUTH_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as unknown;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed)
      ) {
        continue;
      }
      const rec = parsed as Record<string, unknown>;
      const user = rec.user as Record<string, unknown> | undefined;
      if (
        !user ||
        typeof user.id !== 'string' ||
        !user.id ||
        typeof user.email !== 'string' ||
        !user.email ||
        typeof rec.accessToken !== 'string' ||
        !rec.accessToken
      ) {
        continue;
      }
      return {
        user: {
          id: user.id,
          email: user.email,
          fullName:
            typeof user.fullName === 'string' && user.fullName.trim()
              ? user.fullName.trim()
              : user.email.split('@')[0] || 'LUMINCA User',
        },
        accessToken: rec.accessToken,
        refreshToken:
          typeof rec.refreshToken === 'string' ? rec.refreshToken : undefined,
        expiresAt:
          typeof rec.expiresAt === 'number' ? rec.expiresAt : undefined,
        rememberMe: Boolean(rec.rememberMe),
      };
    } catch {
      continue;
    }
  }
  return null;
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup restrictions
  }
  try {
    window.sessionStorage?.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup restrictions
  }
}

function mapSupabaseUser(rawUser: Record<string, unknown> | undefined): {
  user: AuthUser;
  workspace: AuthWorkspaceSnapshot | null;
} | null {
  if (!rawUser || typeof rawUser.id !== 'string' || typeof rawUser.email !== 'string') {
    return null;
  }
  const meta =
    rawUser.user_metadata && typeof rawUser.user_metadata === 'object'
      ? (rawUser.user_metadata as Record<string, unknown>)
      : {};
  const fullName =
    typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : rawUser.email.split('@')[0] || 'Student';

  const rawWorkspace = meta.luminca_workspace;
  const workspace =
    rawWorkspace && typeof rawWorkspace === 'object' && !Array.isArray(rawWorkspace)
      ? (rawWorkspace as AuthWorkspaceSnapshot)
      : null;

  return {
    user: {
      id: rawUser.id,
      email: rawUser.email,
      fullName,
    },
    workspace,
  };
}

export type AuthActionResult =
  | {
      ok: true;
      session?: AuthSession;
      accountWorkspace?: AuthWorkspaceSnapshot | null;
      requiresEmailConfirmation?: boolean;
      message: string;
    }
  | {
      ok: false;
      unconfigured?: boolean;
      error: string;
    };

function extractSupabaseError(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    if (typeof rec.msg === 'string' && rec.msg) return rec.msg;
    if (typeof rec.error_description === 'string' && rec.error_description) {
      return rec.error_description;
    }
    if (typeof rec.message === 'string' && rec.message) return rec.message;
  }
  return fallback;
}

export async function signInWithSupabase(
  params: { email: string; password: string; rememberMe: boolean },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const validationError = validateSignInInput(params);
  if (validationError) return { ok: false, error: validationError };

  if (!isSupabaseConfigured(configOverride)) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Supabase authentication is not configured yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). Add them to .env / Vercel or choose Continue as Guest.',
    };
  }

  const { url, anonKey } = getSupabaseConfig(configOverride);
  try {
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({
        email: params.email.trim(),
        password: params.password,
      }),
    });

    const data = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!response.ok || !data || typeof data.access_token !== 'string') {
      return {
        ok: false,
        error: extractSupabaseError(
          data,
          'Invalid email or password. Please verify your credentials.',
        ),
      };
    }

    const mapped = mapSupabaseUser(
      data.user as Record<string, unknown> | undefined,
    );
    if (!mapped) {
      return {
        ok: false,
        error: 'Authentication response did not include valid user details.',
      };
    }

    const session: AuthSession = {
      user: mapped.user,
      accessToken: data.access_token,
      refreshToken:
        typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
      expiresAt:
        typeof data.expires_in === 'number'
          ? Date.now() + data.expires_in * 1000
          : undefined,
      rememberMe: params.rememberMe,
    };

    saveAuthSession(session);
    return {
      ok: true,
      session,
      accountWorkspace: mapped.workspace,
      message: `Signed in as ${mapped.user.fullName}.`,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while signing in. Check your connection and try again.',
    };
  }
}

export async function registerWithSupabase(
  params: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    acceptedTerms: boolean;
    rememberMe?: boolean;
  },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const validationError = validateRegisterInput(params);
  if (validationError) return { ok: false, error: validationError };

  if (!isSupabaseConfigured(configOverride)) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Supabase authentication is not configured yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). Add them to enable real registration, or choose Continue as Guest.',
    };
  }

  const { url, anonKey } = getSupabaseConfig(configOverride);
  try {
    const response = await fetch(`${url}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({
        email: params.email.trim(),
        password: params.password,
        data: { full_name: params.fullName.trim() },
      }),
    });

    const data = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!response.ok || !data) {
      return {
        ok: false,
        error: extractSupabaseError(
          data,
          'Could not create account. Please try again.',
        ),
      };
    }

    if (typeof data.access_token === 'string') {
      const mapped = mapSupabaseUser(
        data.user as Record<string, unknown> | undefined,
      );
      if (mapped) {
        const session: AuthSession = {
          user: mapped.user,
          accessToken: data.access_token,
          refreshToken:
            typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
          expiresAt:
            typeof data.expires_in === 'number'
              ? Date.now() + data.expires_in * 1000
              : undefined,
          rememberMe: params.rememberMe ?? true,
        };
        saveAuthSession(session);
        return {
          ok: true,
          session,
          accountWorkspace: mapped.workspace,
          message: `Welcome to LUMINCA, ${mapped.user.fullName}!`,
        };
      }
    }

    return {
      ok: true,
      requiresEmailConfirmation: true,
      message:
        'Account created! Check your email inbox for a confirmation link before signing in.',
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while creating your account. Please try again.',
    };
  }
}

export async function requestPasswordRecovery(
  params: { email: string; redirectTo?: string },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const emailErr = validateEmail(params.email);
  if (emailErr) return { ok: false, error: emailErr };

  if (!isSupabaseConfigured(configOverride)) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Password recovery requires a configured Supabase Auth provider (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).',
    };
  }

  const { url, anonKey } = getSupabaseConfig(configOverride);
  try {
    const response = await fetch(`${url}/auth/v1/recover`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({
        email: params.email.trim(),
        ...(params.redirectTo ? { redirect_to: params.redirectTo } : {}),
      }),
    });

    const data = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!response.ok) {
      return {
        ok: false,
        error: extractSupabaseError(
          data,
          'Password reset request was rejected by the authentication provider.',
        ),
      };
    }

    return {
      ok: true,
      message: `Password recovery link sent to ${params.email.trim()}. Check your inbox and spam folder.`,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while requesting password recovery.',
    };
  }
}

export async function signOutFromSupabase(
  session: AuthSession | null,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<void> {
  if (session && isSupabaseConfigured(configOverride)) {
    const { url, anonKey } = getSupabaseConfig(configOverride);
    try {
      await fetch(`${url}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${session.accessToken}`,
        },
      });
    } catch {
      // Clear local session regardless of network error
    }
  }
  clearAuthSession();
}

export async function syncWorkspaceToSupabase(
  session: AuthSession,
  snapshot: AuthWorkspaceSnapshot,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<boolean> {
  if (!isSupabaseConfigured(configOverride)) return false;
  const { url, anonKey } = getSupabaseConfig(configOverride);
  try {
    const response = await fetch(`${url}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({
        data: { luminca_workspace: snapshot },
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Deterministically merges local guest study records with synced account records
 * without duplicating subjects, topics, tasks, sessions, goals, or rewards.
 */
export function mergeGuestWorkspaceIntoAccount(params: {
  guest: AuthWorkspaceSnapshot;
  account: AuthWorkspaceSnapshot | null | undefined;
}): AuthWorkspaceSnapshot {
  const acc = params.account;
  if (!acc) {
    return { ...params.guest, updatedAt: new Date().toISOString() };
  }

  // Merge subjects by ID or normalized name
  const subjectsMap = new Map<string, Subject>();
  const subjectNameKey = new Map<string, string>();

  const ingestSubject = (sub: Subject) => {
    const norm = sub.name.trim().toLowerCase();
    const existingId = subjectsMap.has(sub.id)
      ? sub.id
      : subjectNameKey.get(norm);

    if (!existingId) {
      subjectsMap.set(sub.id, {
        ...sub,
        topics: sub.topics.map((t) => ({ ...t })),
      });
      subjectNameKey.set(norm, sub.id);
      return;
    }

    const existing = subjectsMap.get(existingId)!;
    const topicIds = new Set(existing.topics.map((t) => t.id));
    const topicNames = new Set(existing.topics.map((t) => t.name.trim().toLowerCase()));
    const mergedTopics = [...existing.topics];

    for (const topic of sub.topics) {
      const tNorm = topic.name.trim().toLowerCase();
      if (!topicIds.has(topic.id) && !topicNames.has(tNorm)) {
        mergedTopics.push({ ...topic });
        topicIds.add(topic.id);
        topicNames.add(tNorm);
      }
    }
    subjectsMap.set(existingId, { ...existing, topics: mergedTopics });
  };

  for (const s of acc.subjects ?? []) ingestSubject(s);
  for (const s of params.guest.subjects ?? []) ingestSubject(s);

  // Merge tasks by ID or (normalized title + subjectId + dueDate)
  const tasksOut: AcademicTask[] = [];
  const seenTaskIds = new Set<string>();
  const seenTaskSigs = new Set<string>();
  const ingestTask = (t: AcademicTask) => {
    const sig = `${t.subjectId}:${t.dueDate}:${t.title.trim().toLowerCase()}`;
    if (seenTaskIds.has(t.id) || seenTaskSigs.has(sig)) return;
    seenTaskIds.add(t.id);
    seenTaskSigs.add(sig);
    tasksOut.push({ ...t });
  };
  for (const t of acc.tasks ?? []) ingestTask(t);
  for (const t of params.guest.tasks ?? []) ingestTask(t);

  // Merge sessions by ID or composite signature
  const sessionsOut: StudySessionRecord[] = [];
  const seenSessIds = new Set<string>();
  const seenSessSigs = new Set<string>();
  const ingestSession = (s: StudySessionRecord) => {
    const sig = `${s.subjectId}:${s.dateIso}:${s.completedAt}:${s.title.trim().toLowerCase()}`;
    if (seenSessIds.has(s.id) || seenSessSigs.has(sig)) return;
    seenSessIds.add(s.id);
    seenSessSigs.add(sig);
    sessionsOut.push({ ...s });
  };
  for (const s of acc.sessions ?? []) ingestSession(s);
  for (const s of params.guest.sessions ?? []) ingestSession(s);

  // Merge goals by ID or normalized (title + targetDate)
  const goalsOut: StudyGoal[] = [];
  const seenGoalIds = new Set<string>();
  const seenGoalSigs = new Set<string>();
  const ingestGoal = (g: StudyGoal) => {
    const sig = `${g.targetDate}:${g.title.trim().toLowerCase()}`;
    if (seenGoalIds.has(g.id) || seenGoalSigs.has(sig)) return;
    seenGoalIds.add(g.id);
    seenGoalSigs.add(sig);
    goalsOut.push({ ...g });
  };
  for (const g of acc.goals ?? []) ingestGoal(g);
  for (const g of params.guest.goals ?? []) ingestGoal(g);

  // Merge rewards without duplicate XP or badges
  const badgeMap = new Map<string, RewardsState['unlockedBadges'][number]>();
  for (const b of [...(acc.rewards?.unlockedBadges ?? []), ...(params.guest.rewards?.unlockedBadges ?? [])]) {
    const prev = badgeMap.get(b.badgeId);
    if (!prev || b.unlockedAt < prev.unlockedAt) {
      badgeMap.set(b.badgeId, { ...b });
    }
  }
  const rewardedEventIds = Array.from(
    new Set([
      ...(acc.rewards?.rewardedEventIds ?? []),
      ...(params.guest.rewards?.rewardedEventIds ?? []),
    ]),
  );
  const totalXp = Math.max(acc.rewards?.totalXp ?? 0, params.guest.rewards?.totalXp ?? 0);
  const levelInfo = computeLevelProgress(totalXp);

  return {
    subjects: Array.from(subjectsMap.values()),
    tasks: tasksOut,
    sessions: sessionsOut,
    goals: goalsOut,
    rewards: {
      totalXp,
      level: levelInfo.level,
      rewardedEventIds,
      unlockedBadges: Array.from(badgeMap.values()),
      weeklyGoalMinutes: Math.max(
        acc.rewards?.weeklyGoalMinutes ?? 180,
        params.guest.rewards?.weeklyGoalMinutes ?? 180,
      ),
      completedDailyPlansCount: Math.max(
        acc.rewards?.completedDailyPlansCount ?? 0,
        params.guest.rewards?.completedDailyPlansCount ?? 0,
      ),
    },
    updatedAt: new Date().toISOString(),
  };
}
