import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTH_STORAGE_KEY,
  clearAuthSession,
  isSupabaseConfigured,
  loadAuthSession,
  mergeGuestWorkspaceIntoAccount,
  registerWithSupabase,
  requestPasswordRecovery,
  saveAuthSession,
  signInWithSupabase,
  signOutFromSupabase,
  validateRegisterInput,
  validateSignInInput,
} from '../lib/auth.ts';
import {
  loadSubjects,
  loadTasks,
  saveSubjects,
  saveTasks,
} from '../lib/storage.ts';

function withMockWebEnv(
  fn: (env: {
    local: Map<string, string>;
    session: Map<string, string>;
  }) => Promise<void> | void,
) {
  const local = new Map<string, string>();
  const session = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => local.set(k, v),
      removeItem: (k: string) => local.delete(k),
    },
    sessionStorage: {
      getItem: (k: string) => session.get(k) ?? null,
      setItem: (k: string, v: string) => session.set(k, v),
      removeItem: (k: string) => session.delete(k),
    },
  };

  return Promise.resolve(fn({ local, session })).finally(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
}

test('Auth validation rejects invalid email, weak passwords, mismatch, and unchecked terms', () => {
  assert.ok(validateSignInInput({ email: 'bad-email', password: 'abc' }));
  assert.ok(validateSignInInput({ email: 'user@luminca.app', password: '' }));
  assert.equal(
    validateSignInInput({ email: 'user@luminca.app', password: 'Password1' }),
    null,
  );

  // Register rules
  assert.ok(
    validateRegisterInput({
      fullName: 'A',
      email: 'user@luminca.app',
      password: 'Password1',
      confirmPassword: 'Password1',
      acceptedTerms: true,
    }),
  );
  assert.ok(
    validateRegisterInput({
      fullName: 'Rochna Sharma',
      email: 'user@luminca.app',
      password: 'short',
      confirmPassword: 'short',
      acceptedTerms: true,
    }),
  );
  assert.ok(
    validateRegisterInput({
      fullName: 'Rochna Sharma',
      email: 'user@luminca.app',
      password: 'Password1',
      confirmPassword: 'Password2',
      acceptedTerms: true,
    }),
  );
  assert.ok(
    validateRegisterInput({
      fullName: 'Rochna Sharma',
      email: 'user@luminca.app',
      password: 'Password1',
      confirmPassword: 'Password1',
      acceptedTerms: false,
    }),
  );
  assert.equal(
    validateRegisterInput({
      fullName: 'Rochna Sharma',
      email: 'user@luminca.app',
      password: 'Password1',
      confirmPassword: 'Password1',
      acceptedTerms: true,
    }),
    null,
  );
});

test('Unconfigured Supabase provider never fakes login, registration, or password reset', async () => {
  assert.equal(isSupabaseConfigured({ url: '', anonKey: '' }), false);

  const loginRes = await signInWithSupabase(
    { email: 'rochna@luminca.app', password: 'Password1', rememberMe: true },
    { url: '', anonKey: '' },
  );
  assert.equal(loginRes.ok, false);
  if (!loginRes.ok) {
    assert.equal(loginRes.unconfigured, true);
  }

  const regRes = await registerWithSupabase(
    {
      fullName: 'Rochna Sharma',
      email: 'rochna@luminca.app',
      password: 'Password1',
      confirmPassword: 'Password1',
      acceptedTerms: true,
    },
    { url: '', anonKey: '' },
  );
  assert.equal(regRes.ok, false);
  if (!regRes.ok) {
    assert.equal(regRes.unconfigured, true);
  }

  const recoverRes = await requestPasswordRecovery(
    { email: 'rochna@luminca.app' },
    { url: '', anonKey: '' },
  );
  assert.equal(recoverRes.ok, false);
  if (!recoverRes.ok) {
    assert.equal(recoverRes.unconfigured, true);
  }
});

test('Session persistence respects rememberMe, never stores passwords, and signOut preserves guest data', async () => {
  await withMockWebEnv(async ({ local, session }) => {
    saveSubjects([{ id: 's-guest', name: 'Organic Chemistry', topics: [] }]);
    saveTasks([
      {
        id: 't-guest',
        title: 'Lab report',
        subjectId: 's-guest',
        type: 'Assignment',
        dueDate: '2026-12-10',
        estimatedMinutes: 45,
        importance: 'High',
      },
    ]);

    saveAuthSession({
      user: { id: 'u1', email: 'rochna@luminca.app', fullName: 'Rochna' },
      accessToken: 'jwt-token-123',
      rememberMe: true,
    });

    const rawStored = local.get(AUTH_STORAGE_KEY) ?? '';
    assert.ok(rawStored.includes('jwt-token-123'));
    assert.equal(rawStored.includes('Password1'), false);
    assert.equal(loadAuthSession()?.user.email, 'rochna@luminca.app');

    // Non-remembered session stores only in sessionStorage
    saveAuthSession({
      user: { id: 'u2', email: 'session@luminca.app', fullName: 'Temp' },
      accessToken: 'session-jwt-456',
      rememberMe: false,
    });
    assert.equal(local.get(AUTH_STORAGE_KEY), undefined);
    assert.ok(session.get(AUTH_STORAGE_KEY)?.includes('session-jwt-456'));

    await signOutFromSupabase(loadAuthSession(), { url: '', anonKey: '' });
    assert.equal(loadAuthSession(), null);
    clearAuthSession();

    // Guest study data remains intact after sign out
    assert.equal(loadSubjects().length, 1);
    assert.equal(loadTasks().length, 1);
  });
});

test('Mocked Supabase Auth handles sign-in, email-confirmation signup, and failed vs successful recovery', async () => {
  const prevFetch = globalThis.fetch;
  const mockConfig = { url: 'https://demo.supabase.co', anonKey: 'public-anon-key' };

  await withMockWebEnv(async () => {
    try {
      // Sign in success
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const u = String(input);
        if (u.includes('/token?grant_type=password')) {
          return new Response(
            JSON.stringify({
              access_token: 'supabase-jwt',
              refresh_token: 'refresh-jwt',
              expires_in: 3600,
              user: {
                id: 'supa-user-1',
                email: 'rochna@luminca.app',
                user_metadata: { full_name: 'Rochna Sharma' },
              },
            }),
            { status: 200 },
          );
        }
        if (u.includes('/signup')) {
          return new Response(
            JSON.stringify({ id: 'supa-new-1', email: 'new@luminca.app' }),
            { status: 200 },
          );
        }
        if (u.includes('/recover')) {
          return new Response(
            JSON.stringify({ msg: 'Rate limit exceeded' }),
            { status: 429 },
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }) as typeof fetch;

      const signIn = await signInWithSupabase(
        { email: 'rochna@luminca.app', password: 'Password1', rememberMe: true },
        mockConfig,
      );
      assert.equal(signIn.ok, true);
      if (signIn.ok) {
        assert.equal(signIn.session?.user.fullName, 'Rochna Sharma');
      }

      const reg = await registerWithSupabase(
        {
          fullName: 'Rochna Sharma',
          email: 'new@luminca.app',
          password: 'Password1',
          confirmPassword: 'Password1',
          acceptedTerms: true,
        },
        mockConfig,
      );
      assert.equal(reg.ok, true);
      if (reg.ok) {
        assert.equal(reg.requiresEmailConfirmation, true);
      }

      // Failed reset never returns fake success
      const failedRecover = await requestPasswordRecovery(
        { email: 'rochna@luminca.app' },
        mockConfig,
      );
      assert.equal(failedRecover.ok, false);
      if (!failedRecover.ok) {
        assert.equal(failedRecover.error, 'Rate limit exceeded');
      }
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});

test('mergeGuestWorkspaceIntoAccount merges guest data safely with zero duplicate records', () => {
  const merged = mergeGuestWorkspaceIntoAccount({
    guest: {
      subjects: [
        {
          id: 'g-math',
          name: 'Mathematics',
          topics: [
            { id: 't1', name: 'Limits', confidence: 'Medium' },
            { id: 't-new', name: 'Integrals', confidence: 'Low' },
          ],
        },
      ],
      tasks: [
        {
          id: 'task-dup',
          title: 'Problem Set 1',
          subjectId: 'a-math',
          type: 'Assignment',
          dueDate: '2026-12-10',
          estimatedMinutes: 30,
          importance: 'High',
        },
        {
          id: 'task-unique',
          title: 'Quiz Review',
          subjectId: 'g-math',
          type: 'Quiz',
          dueDate: '2026-12-12',
          estimatedMinutes: 25,
          importance: 'Medium',
        },
      ],
      sessions: [],
      goals: [],
      rewards: {
        totalXp: 120,
        level: 2,
        rewardedEventIds: ['ev1', 'ev2'],
        unlockedBadges: [
          { badgeId: 'first-steps', unlockedAt: '2026-12-03T10:00:00.000Z', xpAwarded: 25 },
        ],
        weeklyGoalMinutes: 180,
        completedDailyPlansCount: 1,
      },
      updatedAt: '2026-12-05T10:00:00.000Z',
    },
    account: {
      subjects: [
        {
          id: 'a-math',
          name: 'Mathematics',
          topics: [{ id: 'a-t1', name: 'Limits', confidence: 'High' }],
        },
      ],
      tasks: [
        {
          id: 'a-task-1',
          title: 'Problem Set 1',
          subjectId: 'a-math',
          type: 'Assignment',
          dueDate: '2026-12-10',
          estimatedMinutes: 30,
          importance: 'High',
        },
      ],
      sessions: [],
      goals: [],
      rewards: {
        totalXp: 90,
        level: 1,
        rewardedEventIds: ['ev1'],
        unlockedBadges: [
          { badgeId: 'first-steps', unlockedAt: '2026-12-01T10:00:00.000Z', xpAwarded: 25 },
        ],
        weeklyGoalMinutes: 240,
        completedDailyPlansCount: 0,
      },
      updatedAt: '2026-12-04T10:00:00.000Z',
    },
  });

  // Duplicate Mathematics subject & Limits topic collapsed; Integrals merged cleanly
  assert.equal(merged.subjects.length, 1);
  assert.equal(merged.subjects[0].topics.length, 2);
  // Duplicate task Problem Set 1 collapsed cleanly; Quiz Review added
  assert.equal(merged.tasks.length, 2);
  // Rewards preserve unique badges & events without inflating
  assert.equal(merged.rewards.unlockedBadges.length, 1);
  assert.equal(merged.rewards.rewardedEventIds.length, 2);
  assert.equal(merged.rewards.weeklyGoalMinutes, 240);
  assert.equal(merged.rewards.completedDailyPlansCount, 1);
});
