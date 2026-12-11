import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AUTH_STORAGE_KEY,
  clearAuthSession,
  fetchAccountWorkspace,
  isSupabaseConfigured,
  loadAuthSession,
  mergeGuestWorkspaceIntoAccount,
  refreshAuthSession,
  registerWithSupabase,
  requestPasswordRecovery,
  resendConfirmationEmailWithSupabase,
  saveAuthSession,
  signInWithSupabase,
  signOutFromSupabase,
  syncWorkspaceToSupabase,
  validateRegisterInput,
  validateSignInInput,
} from '../lib/auth.ts';
import {
  loadDailyPlan,
  loadRewardsState,
  loadStudyGoals,
  loadStudySessions,
  loadSubjects,
  loadTasks,
  saveDailyPlan,
  saveRewardsState,
  saveStudyGoals,
  saveStudySessions,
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
        assert.match(failedRecover.error, /Too many email requests/i);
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

test('isSupabaseConfigured rejects placeholder template credentials', () => {
  assert.equal(
    isSupabaseConfigured({
      url: 'https://your-project-id.supabase.co',
      anonKey: 'your-public-anon-key',
    }),
    false,
  );
  assert.equal(
    isSupabaseConfigured({
      url: 'https://realproj.supabase.co',
      anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.valid',
    }),
    true,
  );
});

test('Per-user localStorage scoping isolates subjects, tasks, schedules, sessions, rewards, and goals', async () => {
  await withMockWebEnv(async () => {
    saveSubjects([{ id: 's-guest', name: 'Guest Subject', topics: [] }], null);
    saveSubjects([{ id: 's-a', name: 'User A Physics', topics: [] }], 'user-a');
    saveSubjects([{ id: 's-b', name: 'User B History', topics: [] }], 'user-b');

    saveTasks(
      [
        {
          id: 't-a',
          title: 'Lab A',
          subjectId: 's-a',
          type: 'Assignment',
          dueDate: '2026-12-10',
          estimatedMinutes: 60,
          importance: 'High',
        },
      ],
      'user-a',
    );
    saveDailyPlan(
      {
        availableMinutes: 180,
        generatedAt: '2026-12-05T08:00:00.000Z',
        items: [
          {
            taskId: 't-a',
            rank: 1,
            allocatedMinutes: 60,
            priorityScore: 95,
            breakdown: {
              urgency: 38,
              importance: 25,
              confidence: 22,
              durationFit: 10,
            },
            reasons: ['Due soon'],
          },
        ],
        unscheduledTasks: [],
        totalAllocatedMinutes: 60,
      },
      'user-a',
    );
    saveStudySessions(
      [
        {
          id: 'sess-a',
          subjectId: 's-a',
          title: 'Focus A',
          minutes: 30,
          kind: 'study',
          completedAt: '2026-12-05T09:00:00.000Z',
          dateIso: '2026-12-05',
        },
      ],
      'user-a',
    );
    saveRewardsState(
      {
        totalXp: 150,
        level: 2,
        rewardedEventIds: ['ev-a'],
        unlockedBadges: [],
        weeklyGoalMinutes: 300,
        completedDailyPlansCount: 1,
      },
      'user-a',
    );
    saveStudyGoals(
      [
        {
          id: 'goal-a',
          title: 'Finish Physics Ch 1',
          targetDate: '2026-12-20',
          status: 'planned',
          createdAt: '2026-12-05T08:00:00.000Z',
        },
      ],
      'user-a',
    );

    // User A sees only User A data
    assert.equal(loadSubjects('user-a')[0]?.name, 'User A Physics');
    assert.equal(loadTasks('user-a').length, 1);
    assert.equal(loadDailyPlan('user-a').totalAllocatedMinutes, 60);
    assert.equal(loadStudySessions('user-a').length, 1);
    assert.equal(loadRewardsState('user-a').totalXp, 150);
    assert.equal(loadStudyGoals('user-a').length, 1);

    // User B and Guest are completely isolated from User A
    assert.equal(loadSubjects('user-b')[0]?.name, 'User B History');
    assert.equal(loadTasks('user-b').length, 0);
    assert.equal(loadDailyPlan('user-b').totalAllocatedMinutes, 0);
    assert.equal(loadStudySessions('user-b').length, 0);
    assert.equal(loadRewardsState('user-b').totalXp, 0);
    assert.equal(loadStudyGoals('user-b').length, 0);
    assert.equal(loadSubjects(null)[0]?.name, 'Guest Subject');
    assert.equal(loadTasks(null).length, 0);
  });
});

test('refreshAuthSession, fetchAccountWorkspace, syncWorkspaceToSupabase, and friendly auth errors work end-to-end', async () => {
  const prevFetch = globalThis.fetch;
  const mockConfig = { url: 'https://demo.supabase.co', anonKey: 'public-anon-key' };

  await withMockWebEnv(async () => {
    try {
      const syncedCalls: string[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const u = String(input);
        const method = init?.method ?? 'GET';
        if (u.includes('/token?grant_type=password')) {
          return new Response(
            JSON.stringify({
              error: 'invalid_grant',
              error_description: 'Invalid login credentials',
            }),
            { status: 400 },
          );
        }
        if (u.includes('/token?grant_type=refresh_token')) {
          return new Response(
            JSON.stringify({
              access_token: 'refreshed-jwt',
              refresh_token: 'refreshed-rt',
              expires_in: 3600,
              user: {
                id: 'supa-user-99',
                email: 'student@luminca.app',
                user_metadata: { full_name: 'Student Nine' },
              },
            }),
            { status: 200 },
          );
        }
        if (u.includes('/rest/v1/luminca_user_workspaces') && method === 'POST') {
          syncedCalls.push('table');
          return new Response(JSON.stringify([{ user_id: 'supa-user-99' }]), {
            status: 201,
          });
        }
        if (u.includes('/rest/v1/luminca_user_workspaces') && method === 'GET') {
          return new Response(
            JSON.stringify([
              {
                workspace: {
                  subjects: [{ id: 's-cloud', name: 'Cloud Math', topics: [] }],
                  tasks: [],
                  sessions: [],
                  goals: [],
                  updatedAt: '2026-12-05T12:00:00.000Z',
                },
              },
            ]),
            { status: 200 },
          );
        }
        if (u.includes('/auth/v1/user') && method === 'PUT') {
          syncedCalls.push('metadata');
          return new Response(JSON.stringify({ id: 'supa-user-99' }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }) as typeof fetch;

      const badLogin = await signInWithSupabase(
        { email: 'student@luminca.app', password: 'WrongPassword1', rememberMe: true },
        mockConfig,
      );
      assert.equal(badLogin.ok, false);
      if (!badLogin.ok) {
        assert.match(badLogin.error, /Incorrect email or password/i);
      }

      const refreshed = await refreshAuthSession(
        {
          user: {
            id: 'supa-user-99',
            email: 'student@luminca.app',
            fullName: 'Student Nine',
          },
          accessToken: 'old-jwt',
          refreshToken: 'old-rt',
          expiresAt: Date.now() - 10_000,
          rememberMe: true,
        },
        mockConfig,
      );
      assert.ok(refreshed);
      assert.equal(refreshed.accessToken, 'refreshed-jwt');
      assert.equal(loadAuthSession()?.accessToken, 'refreshed-jwt');

      const remoteWs = await fetchAccountWorkspace(refreshed, mockConfig);
      assert.equal(remoteWs?.subjects?.[0]?.name, 'Cloud Math');

      const syncedOk = await syncWorkspaceToSupabase(
        refreshed,
        {
          subjects: [{ id: 's-cloud', name: 'Cloud Math', topics: [] }],
          tasks: [],
          sessions: [],
          goals: [],
          rewards: {
            totalXp: 0,
            level: 1,
            rewardedEventIds: [],
            unlockedBadges: [],
            weeklyGoalMinutes: 180,
            completedDailyPlansCount: 0,
          },
          updatedAt: '2026-12-05T12:05:00.000Z',
        },
        mockConfig,
      );
      assert.equal(syncedOk, true);
      assert.ok(syncedCalls.includes('table'));
      assert.ok(syncedCalls.includes('metadata'));
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});

test('Auth handles existing-user obfuscated signup, unconfirmed email error codes, resend confirmation, and autofill DOM refs', async () => {
  const mockConfig = { url: 'https://demo.supabase.co', anonKey: 'public-anon-key' };

  await withMockWebEnv(async () => {
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const u =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (u.includes('/auth/v1/signup')) {
        // Supabase GoTrue enumeration-protected response for existing confirmed user
        return new Response(
          JSON.stringify({
            id: 'existing-u',
            email: 'existing@luminca.app',
            identities: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (u.includes('/auth/v1/token')) {
        return new Response(
          JSON.stringify({
            code: 400,
            error_code: 'email_not_confirmed',
            msg: 'Email not confirmed',
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (u.includes('/auth/v1/resend')) {
        const parsed = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
        assert.equal(parsed.email, 'unconfirmed@luminca.app');
        assert.equal(parsed.type, 'signup');
        return new Response(JSON.stringify({ message_id: 'msg-1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    try {
      const dupReg = await registerWithSupabase(
        {
          fullName: 'Student Name',
          email: 'existing@luminca.app',
          password: 'Password123',
          confirmPassword: 'Password123',
          acceptedTerms: true,
        },
        mockConfig,
      );
      assert.equal(dupReg.ok, false);
      if (!dupReg.ok) {
        assert.equal(dupReg.errorCode, 'user_already_exists');
        assert.ok(dupReg.error.toLowerCase().includes('already registered'));
      }

      const unconfirmedSignIn = await signInWithSupabase(
        {
          email: 'unconfirmed@luminca.app',
          password: 'Password123',
          rememberMe: true,
        },
        mockConfig,
      );
      assert.equal(unconfirmedSignIn.ok, false);
      if (!unconfirmedSignIn.ok) {
        assert.equal(unconfirmedSignIn.errorCode, 'email_not_confirmed');
      }

      const resendRes = await resendConfirmationEmailWithSupabase(
        { email: 'unconfirmed@luminca.app' },
        mockConfig,
      );
      assert.equal(resendRes.ok, true);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  const signInSrc = fs.readFileSync(
    path.resolve('src/components/views/SignInView.tsx'),
    'utf8',
  );
  const registerSrc = fs.readFileSync(
    path.resolve('src/components/views/RegisterView.tsx'),
    'utf8',
  );
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

  assert.ok(signInSrc.includes('emailInputRef.current?.value'));
  assert.ok(signInSrc.includes('passwordInputRef.current?.value'));
  assert.ok(signInSrc.includes('Resend confirmation email'));
  assert.ok(signInSrc.includes("formErrorCode === 'invalid_credentials'"));
  assert.ok(registerSrc.includes('emailRef.current?.value'));
  assert.ok(registerSrc.includes('passwordRef.current?.value'));
  assert.ok(appSrc.includes('manualAuthInProgressRef.current'));
  assert.ok(appSrc.includes('authCallbackNotice'));
});
