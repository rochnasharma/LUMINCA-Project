import { computeLevelProgress } from './rewards.ts';
import {
  getSupabaseClient,
  getSupabaseConfig,
  isSupabaseConfigured,
  type SupabasePublicConfig,
} from './supabase.ts';
import { upsertUserProfileInDb } from './database.ts';
import type {
  AcademicTask,
  AssignmentRecord,
  AuthSession,
  AuthUser,
  AuthWorkspaceSnapshot,
  ExamRecord,
  RewardsState,
  StudyGoal,
  StudySessionRecord,
  Subject,
  UserProfile,
} from '../types/study.ts';

export const AUTH_STORAGE_KEY = 'luminca.v1.auth';

export { getSupabaseClient, getSupabaseConfig, isSupabaseConfigured };
export type { SupabasePublicConfig };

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
      errorCode?: string;
      error: string;
    };

function extractSupabaseErrorDetails(
  err: unknown,
  fallback: string,
): { message: string; errorCode?: string } {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const rawCode =
      typeof rec.code === 'string'
        ? rec.code
        : typeof rec.error_code === 'string'
          ? rec.error_code
          : '';
    const raw =
      (typeof rec.msg === 'string' && rec.msg) ||
      (typeof rec.error_description === 'string' && rec.error_description) ||
      (typeof rec.message === 'string' && rec.message) ||
      (typeof rec.error === 'string' && rec.error) ||
      '';

    if (raw) {
      const lower = raw.toLowerCase();
      const lowerCode = rawCode.toLowerCase();
      if (lower.includes('invalid path specified in request url')) {
        console.error(
          '[LUMINCA Auth] Request hit an invalid Supabase endpoint path:',
          raw,
        );
        return {
          errorCode: 'invalid_url_path',
          message:
            'Authentication service endpoint is misconfigured. Verify VITE_SUPABASE_URL points cleanly to your https://<project>.supabase.co domain without /rest/v1/.',
        };
      }
      if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
        console.error('[LUMINCA Auth] Network failure reaching Supabase Auth.');
        return {
          errorCode: 'network_error',
          message:
            'Unable to reach the cloud authentication service right now. Check your connection or continue offline in Guest Mode.',
        };
      }
      if (
        lower.includes('email not confirmed') ||
        lowerCode === 'email_not_confirmed'
      ) {
        return {
          errorCode: 'email_not_confirmed',
          message:
            'Please confirm your email address using the link in your inbox before signing in.',
        };
      }
      if (
        lower.includes('invalid login credentials') ||
        lowerCode === 'invalid_credentials'
      ) {
        return {
          errorCode: 'invalid_credentials',
          message:
            'Incorrect email or password. Please check your credentials and try again.',
        };
      }
      if (lower.includes('user already registered')) {
        return {
          errorCode: 'user_already_exists',
          message:
            'An account with this email already exists. Try signing in instead.',
        };
      }
      if (lower.includes('email rate limit') || lower.includes('rate limit')) {
        return {
          errorCode: 'rate_limit',
          message:
            'Too many email requests. Please wait a few minutes before trying again.',
        };
      }
      return {
        errorCode: rawCode || undefined,
        message: raw,
      };
    }
  }
  return { message: fallback };
}

function extractSupabaseError(err: unknown, fallback: string): string {
  return extractSupabaseErrorDetails(err, fallback).message;
}

export async function signInWithSupabase(
  params: { email: string; password: string; rememberMe: boolean },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const validationError = validateSignInInput(params);
  if (validationError) return { ok: false, error: validationError };

  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Supabase authentication is not configured yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). Add them to .env.local / Vercel or choose Continue as Guest.',
    };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: params.email.trim(),
      password: params.password,
    });

    if (error || !data?.session?.access_token) {
      const details = extractSupabaseErrorDetails(
        error,
        'Invalid email or password. Please verify your credentials.',
      );
      return {
        ok: false,
        errorCode: details.errorCode,
        error: details.message,
      };
    }

    const mapped = mapSupabaseUser(
      (data.user ?? data.session.user) as unknown as
        | Record<string, unknown>
        | undefined,
    );
    if (!mapped) {
      return {
        ok: false,
        error: 'Authentication response did not include valid user details.',
      };
    }

    const session: AuthSession = {
      user: mapped.user,
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt:
        typeof data.session.expires_at === 'number'
          ? data.session.expires_at * 1000
          : typeof data.session.expires_in === 'number'
            ? Date.now() + data.session.expires_in * 1000
            : undefined,
      rememberMe: params.rememberMe,
    };

    saveAuthSession(session);
    const tableWorkspace = await fetchWorkspaceFromTable(
      session,
      configOverride,
    );
    return {
      ok: true,
      session,
      accountWorkspace: tableWorkspace ?? mapped.workspace,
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

  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Supabase authentication is not configured yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). Add them to .env.local / Vercel or choose Continue as Guest.',
    };
  }

  try {
    const emailRedirectTo =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : undefined;

    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        data: { full_name: params.fullName.trim() },
        ...(emailRedirectTo ? { emailRedirectTo } : {}),
      },
    });

    if (error) {
      const details = extractSupabaseErrorDetails(
        error,
        'Could not create account. Please try again.',
      );
      return {
        ok: false,
        errorCode: details.errorCode,
        error: details.message,
      };
    }

    // Supabase GoTrue returns an empty identities array when signUp is called
    // on an existing confirmed email while email enumeration protection is enabled.
    const rawUserIdentities = (
      data?.user as { identities?: unknown[] } | null | undefined
    )?.identities;
    if (
      !data?.session &&
      Array.isArray(rawUserIdentities) &&
      rawUserIdentities.length === 0
    ) {
      return {
        ok: false,
        errorCode: 'user_already_exists',
        error:
          'An account with this email is already registered. Try signing in instead, or use Forgot password? to reset your password.',
      };
    }

    if (data?.session?.access_token) {
      const mapped = mapSupabaseUser(
        (data.user ?? data.session.user) as unknown as
          | Record<string, unknown>
          | undefined,
      );
      if (mapped) {
        const session: AuthSession = {
          user: mapped.user,
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresAt:
            typeof data.session.expires_at === 'number'
              ? data.session.expires_at * 1000
              : typeof data.session.expires_in === 'number'
                ? Date.now() + data.session.expires_in * 1000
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

export async function resendConfirmationEmailWithSupabase(
  params: { email: string; redirectTo?: string },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const emailErr = validateEmail(params.email);
  if (emailErr) return { ok: false, error: emailErr };

  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Supabase authentication is not configured yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).',
    };
  }

  try {
    const emailRedirectTo =
      params.redirectTo ??
      (typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : undefined);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: params.email.trim(),
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });
    if (error) {
      const details = extractSupabaseErrorDetails(
        error,
        'Could not resend confirmation email right now.',
      );
      return {
        ok: false,
        errorCode: details.errorCode,
        error: details.message,
      };
    }
    return {
      ok: true,
      message: `Confirmation email resent to ${params.email.trim()}. Check your inbox and spam folder.`,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while resending confirmation email.',
    };
  }
}

export async function requestPasswordRecovery(
  params: { email: string; redirectTo?: string },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const emailErr = validateEmail(params.email);
  if (emailErr) return { ok: false, error: emailErr };

  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Password recovery requires a configured Supabase Auth provider (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).',
    };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      params.email.trim(),
      params.redirectTo ? { redirectTo: params.redirectTo } : undefined,
    );

    if (error) {
      return {
        ok: false,
        error: extractSupabaseError(
          error,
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

export async function updatePasswordWithSupabase(
  params: { newPassword: string; confirmPassword: string },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthActionResult> {
  const passErr = validatePasswordStrength(params.newPassword);
  if (passErr) return { ok: false, error: passErr };
  if (params.newPassword !== params.confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }

  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return {
      ok: false,
      unconfigured: true,
      error: 'Supabase authentication is not configured yet.',
    };
  }

  try {
    const { error } = await supabase.auth.updateUser({
      password: params.newPassword,
    });
    if (error) {
      return {
        ok: false,
        error: extractSupabaseError(
          error,
          'Could not update password. Your recovery link may have expired.',
        ),
      };
    }
    return {
      ok: true,
      message: 'Password updated successfully. Your account is ready.',
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while updating your password.',
    };
  }
}

export async function updateProfileWithSupabase(
  params: {
    userId: string;
    email: string;
    fullName: string;
  },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<{ ok: boolean; profile?: UserProfile; error?: string }> {
  const trimmedName = params.fullName.trim();
  if (trimmedName.length < 2) {
    return {
      ok: false,
      error: 'Full name must be at least 2 characters long.',
    };
  }

  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error: authErr } = await supabase.auth.updateUser({
    data: { full_name: trimmedName },
  });
  if (authErr) {
    return {
      ok: false,
      error: extractSupabaseError(authErr, 'Could not update account profile.'),
    };
  }

  return upsertUserProfileInDb(
    { id: params.userId, email: params.email, fullName: trimmedName },
    configOverride,
  );
}

export async function signOutFromSupabase(
  session: AuthSession | null,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<void> {
  const supabase = getSupabaseClient(configOverride);
  if (session && supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Clear local session regardless of network error
    }
  }
  clearAuthSession();
}

export async function refreshAuthSession(
  session: AuthSession,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthSession | null> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) {
    return session;
  }

  const needsRefresh =
    typeof session.expiresAt === 'number' &&
    session.expiresAt - Date.now() < 60_000;

  if (needsRefresh && session.refreshToken) {
    try {
      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: session.refreshToken,
      });
      if (!error && data?.session?.access_token) {
        const mapped = mapSupabaseUser(
          (data.user ?? data.session.user) as unknown as
            | Record<string, unknown>
            | undefined,
        );
        const refreshed: AuthSession = {
          user: mapped?.user ?? session.user,
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token || session.refreshToken,
          expiresAt:
            typeof data.session.expires_at === 'number'
              ? data.session.expires_at * 1000
              : typeof data.session.expires_in === 'number'
                ? Date.now() + data.session.expires_in * 1000
                : undefined,
          rememberMe: session.rememberMe,
        };
        saveAuthSession(refreshed);
        return refreshed;
      }
      if (error && (error.status === 400 || error.status === 401)) {
        clearAuthSession();
        return null;
      }
    } catch {
      return session;
    }
  }

  // Verify access token still valid
  try {
    const { data, error } = await supabase.auth.getUser(session.accessToken);
    if (error && (error.status === 401 || error.status === 403)) {
      clearAuthSession();
      return null;
    }
    if (data?.user) {
      const mapped = mapSupabaseUser(
        data.user as unknown as Record<string, unknown>,
      );
      if (mapped && mapped.user.fullName !== session.user.fullName) {
        const updated: AuthSession = { ...session, user: mapped.user };
        saveAuthSession(updated);
        return updated;
      }
    }
    return session;
  } catch {
    return session;
  }
}

async function fetchWorkspaceFromTable(
  session: AuthSession,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthWorkspaceSnapshot | null> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return null;
  try {
    const { data: currentAuth } = await supabase.auth
      .getSession()
      .catch(() => ({ data: { session: null } }));
    if (
      currentAuth?.session?.access_token !== session.accessToken &&
      session.refreshToken
    ) {
      await supabase.auth
        .setSession({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        })
        .catch(() => null);
    }
    const { data, error } = await supabase
      .from('luminca_user_workspaces')
      .select('workspace')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (error || !data) return null;
    const ws = (data as { workspace?: AuthWorkspaceSnapshot }).workspace;
    return ws && typeof ws === 'object' ? ws : null;
  } catch {
    return null;
  }
}

export async function fetchAccountWorkspace(
  session: AuthSession,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<AuthWorkspaceSnapshot | null> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return null;
  const fromTable = await fetchWorkspaceFromTable(session, configOverride);
  if (fromTable) return fromTable;

  try {
    const { data, error } = await supabase.auth.getUser(session.accessToken);
    if (error || !data?.user) return null;
    return (
      mapSupabaseUser(data.user as unknown as Record<string, unknown>)
        ?.workspace ?? null
    );
  } catch {
    return null;
  }
}

export async function syncWorkspaceToSupabase(
  session: AuthSession,
  snapshot: AuthWorkspaceSnapshot,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<boolean> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return false;
  let syncedTable = false;

  try {
    const { data: currentAuth } = await supabase.auth
      .getSession()
      .catch(() => ({ data: { session: null } }));
    if (
      currentAuth?.session?.access_token !== session.accessToken &&
      session.refreshToken
    ) {
      await supabase.auth
        .setSession({
          access_token: session.accessToken,
          refresh_token: session.refreshToken,
        })
        .catch(() => null);
    }

    const { error: tableErr } = await supabase
      .from('luminca_user_workspaces')
      .upsert(
        {
          user_id: session.user.id,
          workspace: snapshot,
          updated_at: snapshot.updatedAt,
        },
        { onConflict: 'user_id' },
      );
    syncedTable = !tableErr;
  } catch {
    // Table optional; fallback metadata sync runs cleanly below
  }

  try {
    const { error: metaErr } = await supabase.auth.updateUser({
      data: { luminca_workspace: snapshot },
    });
    return !metaErr || syncedTable;
  } catch {
    return syncedTable;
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

  const mergedPlan =
    acc.plan && acc.plan.generatedAt
      ? acc.plan
      : params.guest.plan;

  const assignmentsOut: AssignmentRecord[] = [];
  const seenAssignIds = new Set<string>();
  const seenAssignSigs = new Set<string>();
  const ingestAssignment = (a: AssignmentRecord) => {
    const sig = `${a.subjectId}:${a.deadline}:${a.title.trim().toLowerCase()}`;
    if (seenAssignIds.has(a.id) || seenAssignSigs.has(sig)) return;
    seenAssignIds.add(a.id);
    seenAssignSigs.add(sig);
    assignmentsOut.push({ ...a });
  };
  for (const a of acc.assignments ?? []) ingestAssignment(a);
  for (const a of params.guest.assignments ?? []) ingestAssignment(a);

  const examsOut: ExamRecord[] = [];
  const seenExamIds = new Set<string>();
  const seenExamSigs = new Set<string>();
  const ingestExam = (e: ExamRecord) => {
    const sig = `${e.subjectId}:${e.examDate}:${e.title.trim().toLowerCase()}`;
    if (seenExamIds.has(e.id) || seenExamSigs.has(sig)) return;
    seenExamIds.add(e.id);
    seenExamSigs.add(sig);
    examsOut.push({ ...e });
  };
  for (const e of acc.exams ?? []) ingestExam(e);
  for (const e of params.guest.exams ?? []) ingestExam(e);

  const calendarEventsOut = [
    ...(acc.calendarEvents ?? []),
    ...(params.guest.calendarEvents ?? []).filter(
      (ge) =>
        !(acc.calendarEvents ?? []).some(
          (ae) =>
            ae.id === ge.id ||
            (`${ae.date}:${ae.title.trim().toLowerCase()}` ===
              `${ge.date}:${ge.title.trim().toLowerCase()}` &&
              ae.category === ge.category),
        ),
    ),
  ];

  return {
    subjects: Array.from(subjectsMap.values()),
    tasks: tasksOut,
    plan: mergedPlan,
    sessions: sessionsOut,
    assignments: assignmentsOut,
    exams: examsOut,
    examTopics: [
      ...(acc.examTopics ?? []),
      ...(params.guest.examTopics ?? []).filter(
        (gt) => !(acc.examTopics ?? []).some((at) => at.id === gt.id),
      ),
    ],
    revisionTasks: [
      ...(acc.revisionTasks ?? []),
      ...(params.guest.revisionTasks ?? []).filter(
        (gr) => !(acc.revisionTasks ?? []).some((ar) => ar.id === gr.id),
      ),
    ],
    calendarEvents: calendarEventsOut,
    academicSemesters: [
      ...(acc.academicSemesters ?? []),
      ...(params.guest.academicSemesters ?? []).filter(
        (gs) => !(acc.academicSemesters ?? []).some((as) => as.id === gs.id),
      ),
    ],
    academicSubjects: [
      ...(acc.academicSubjects ?? []),
      ...(params.guest.academicSubjects ?? []).filter(
        (gsu) => !(acc.academicSubjects ?? []).some((asu) => asu.id === gsu.id),
      ),
    ],
    gradingScales:
      (acc.gradingScales ?? []).length > 0
        ? acc.gradingScales
        : params.guest.gradingScales,
    academicPreferences:
      acc.academicPreferences ?? params.guest.academicPreferences,
    goals: goalsOut,
    theme: acc.theme ?? params.guest.theme,
    brandConfig: acc.brandConfig ?? params.guest.brandConfig,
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
