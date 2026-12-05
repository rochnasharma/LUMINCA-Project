import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  fetchCompleteUserData,
  mapAssignmentRowToModel,
  mapExamRowToModel,
  mapProfileRowToModel,
  mapSessionRowToModel,
  mapTaskRowToModel,
  mapUserSettingsRowToModel,
  subscribeToUserWorkspaceChanges,
  syncAssignmentsToDb,
  syncExamsToDb,
  syncStudySessionsToDb,
  syncTasksToDb,
  upsertUserProfileInDb,
  upsertUserSettingsInDb,
} from '../lib/database.ts';
import {
  loadAssignments,
  loadExams,
  loadNotificationEnabled,
  saveAssignments,
  saveExams,
  saveNotificationEnabled,
} from '../lib/storage.ts';
import {
  ensureUuid,
  getSupabaseClient,
  resetSupabaseClientForTests,
} from '../lib/supabase.ts';

function withMockWebEnv(fn: () => Promise<void> | void) {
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

  return Promise.resolve(fn()).finally(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
}

test('SQL migration defines all 7 normalized tables with strict auth.uid() RLS policies and triggers', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261205_001_luminca_backend.sql',
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  const requiredTables = [
    'public.profiles',
    'public.user_settings',
    'public.luminca_user_workspaces',
    'public.tasks',
    'public.study_sessions',
    'public.assignments',
    'public.exams',
  ];
  for (const tbl of requiredTables) {
    assert.ok(sql.includes(`create table if not exists ${tbl}`), `Missing ${tbl}`);
    assert.ok(
      sql.includes(`alter table ${tbl} enable row level security`),
      `RLS not enabled on ${tbl}`,
    );
  }
  assert.ok(sql.includes('auth.uid() = id'));
  assert.ok(sql.includes('auth.uid() = user_id'));
  assert.ok(sql.includes('handle_luminca_new_user'));
  assert.ok(sql.includes('supabase_realtime'));
});

test('ensureUuid normalizes legacy IDs deterministically and preserves valid UUIDs', () => {
  const valid = '123e4567-e89b-42d3-a456-426614174000';
  assert.equal(ensureUuid(valid), valid);

  const leg1 = ensureUuid('task-legacy-1');
  const leg2 = ensureUuid('task-legacy-1');
  const legDiff = ensureUuid('task-legacy-2');
  assert.equal(leg1, leg2);
  assert.notEqual(leg1, legDiff);
  assert.match(
    leg1,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});

test('Row mappers decode tasks, sessions (with start/end times), assignments, exams, profiles, and settings cleanly', () => {
  const task = mapTaskRowToModel({
    id: '123e4567-e89b-42d3-a456-426614174001',
    subject_id: 'subj-1',
    title: 'Problem Set 2',
    category: 'Coursework',
    task_type: 'Assignment',
    priority: 'High',
    deadline: '2026-12-12',
    estimated_minutes: 90,
    completed: false,
    postponed_count: 1,
    created_at: '2026-12-05T10:00:00.000Z',
  });
  assert.ok(task);
  assert.equal(task.category, 'Coursework');
  assert.equal(task.importance, 'High');

  const sess = mapSessionRowToModel({
    id: '123e4567-e89b-42d3-a456-426614174002',
    subject_id: 'subj-1',
    title: 'Evening Physics Block',
    kind: 'study',
    study_date: '2026-12-05',
    start_time: '18:00:00',
    end_time: '19:00:00',
    duration_minutes: 60,
    completed: true,
    completed_at: '2026-12-05T19:00:00.000Z',
  });
  assert.ok(sess);
  assert.equal(sess.startTime, '18:00');
  assert.equal(sess.endTime, '19:00');
  assert.equal(sess.completed, true);

  const assignment = mapAssignmentRowToModel({
    id: '123e4567-e89b-42d3-a456-426614174003',
    subject_id: 'subj-1',
    title: 'Lab Report',
    description: 'Upload PDF to LMS',
    deadline: '2026-12-15',
    estimated_minutes: 120,
    priority: 'High',
    completed: false,
  });
  assert.ok(assignment);
  assert.equal(assignment.description, 'Upload PDF to LMS');

  const exam = mapExamRowToModel({
    id: '123e4567-e89b-42d3-a456-426614174004',
    subject_id: 'subj-1',
    title: 'Final Exam',
    description: 'Chapters 1-8',
    exam_date: '2026-12-22',
    start_time: '09:30:00',
    location: 'Hall A',
    completed: false,
  });
  assert.ok(exam);
  assert.equal(exam.startTime, '09:30');
  assert.equal(exam.location, 'Hall A');

  const profile = mapProfileRowToModel({
    id: 'user-1',
    full_name: 'Rochna Sharma',
    email: 'rochna@luminca.app',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-05T00:00:00.000Z',
  });
  assert.equal(profile?.fullName, 'Rochna Sharma');

  const settings = mapUserSettingsRowToModel({
    theme: 'pink',
    sound_enabled: false,
    welcome_disabled: true,
    returning_visit_mode: 'skip',
    notification_enabled: false,
    weekly_goal_minutes: 240,
  });
  assert.equal(settings.theme, 'pink');
  assert.equal(settings.notificationEnabled, false);
  assert.equal(settings.weeklyGoalMinutes, 240);
});

test('Assignments, exams, and notification settings are strictly isolated per user scope', async () => {
  await withMockWebEnv(async () => {
    saveAssignments(
      [
        {
          id: 'a-user1',
          subjectId: 's1',
          title: 'User 1 Assignment',
          description: '',
          deadline: '2026-12-10',
          estimatedMinutes: 60,
          priority: 'High',
          completed: false,
          createdAt: '2026-12-05T10:00:00.000Z',
        },
      ],
      'user-1',
    );
    saveExams(
      [
        {
          id: 'e-user1',
          subjectId: 's1',
          title: 'User 1 Midterm',
          description: 'Rooms 101',
          examDate: '2026-12-18',
          startTime: '10:00',
          location: 'Room 101',
          completed: false,
          createdAt: '2026-12-05T10:00:00.000Z',
        },
      ],
      'user-1',
    );
    saveNotificationEnabled(false, 'user-1');

    assert.equal(loadAssignments('user-1').length, 1);
    assert.equal(loadExams('user-1').length, 1);
    assert.equal(loadNotificationEnabled('user-1'), false);

    assert.equal(loadAssignments('user-2').length, 0);
    assert.equal(loadExams('user-2').length, 0);
    assert.equal(loadNotificationEnabled('user-2'), true);
    assert.equal(loadAssignments(null).length, 0);
  });
});

test('Supabase database CRUD layer executes real PostgREST SDK queries & clean realtime unsubscribe', async () => {
  const prevFetch = globalThis.fetch;
  const prevWebSocket = globalThis.WebSocket;
  const mockConfig = {
    url: 'https://proj.supabase.co',
    anonKey: 'sb_publishable_demo_key',
  };

  class MockWebSocket {
    readyState = 1;
    onopen: (() => void) | null = null;
    onclose: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onmessage: (() => void) | null = null;
    close() {
      this.readyState = 3;
    }
    send() {}
    addEventListener() {}
    removeEventListener() {}
  }
  (globalThis as { WebSocket: unknown }).WebSocket = MockWebSocket;

  resetSupabaseClientForTests();
  const client = getSupabaseClient(mockConfig);
  assert.ok(client);

  await withMockWebEnv(async () => {
    const requestedUrls: string[] = [];
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const u = String(input);
        const method = init?.method ?? 'GET';
        requestedUrls.push(`${method} ${u}`);

        if (u.includes('/rest/v1/profiles') && method === 'GET') {
          return new Response(
            JSON.stringify({
              id: 'u-1',
              full_name: 'Rochna Sharma',
              email: 'rochna@luminca.app',
              created_at: '2026-12-01T00:00:00.000Z',
              updated_at: '2026-12-05T00:00:00.000Z',
            }),
            { status: 200 },
          );
        }
        if (u.includes('/rest/v1/profiles') && method === 'POST') {
          return new Response(
            JSON.stringify({
              id: 'u-1',
              full_name: 'Updated Name',
              email: 'rochna@luminca.app',
              created_at: '2026-12-01T00:00:00.000Z',
              updated_at: '2026-12-05T01:00:00.000Z',
            }),
            { status: 200 },
          );
        }
        if (u.includes('/rest/v1/user_settings') && method === 'GET') {
          return new Response(
            JSON.stringify({
              theme: 'blue',
              sound_enabled: true,
              welcome_disabled: false,
              returning_visit_mode: 'short',
              notification_enabled: true,
              weekly_goal_minutes: 210,
            }),
            { status: 200 },
          );
        }
        if (u.includes('/rest/v1/tasks') && method === 'GET') {
          return new Response(
            JSON.stringify([
              {
                id: '123e4567-e89b-42d3-a456-426614174011',
                subject_id: 'subj-1',
                title: 'Synced Task',
                category: 'Coursework',
                task_type: 'Study Task',
                priority: 'High',
                deadline: '2026-12-10',
                estimated_minutes: 45,
                completed: false,
              },
            ]),
            { status: 200 },
          );
        }
        if (u.includes('/rest/v1/study_sessions') && method === 'GET') {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (u.includes('/rest/v1/assignments') && method === 'GET') {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (u.includes('/rest/v1/exams') && method === 'GET') {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (u.includes('/rest/v1/luminca_user_workspaces') && method === 'GET') {
          return new Response(
            JSON.stringify({
              workspace: {
                subjects: [{ id: 'subj-1', name: 'Calculus', topics: [] }],
                tasks: [],
                sessions: [],
                goals: [],
                rewards: {
                  totalXp: 50,
                  level: 1,
                  rewardedEventIds: [],
                  unlockedBadges: [],
                  weeklyGoalMinutes: 210,
                },
                updatedAt: '2026-12-05T10:00:00.000Z',
              },
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }) as typeof fetch;

      const hydrated = await fetchCompleteUserData(
        { id: 'u-1', email: 'rochna@luminca.app', fullName: 'Rochna' },
        undefined,
        mockConfig,
      );
      assert.equal(hydrated.ok, true);
      assert.equal(hydrated.profile?.fullName, 'Rochna Sharma');
      assert.equal(hydrated.settings?.theme, 'blue');
      assert.equal(hydrated.tasks?.[0]?.title, 'Synced Task');

      const taskSave = await syncTasksToDb(
        'u-1',
        [
          {
            id: 'legacy-task-id',
            subjectId: 'subj-1',
            title: 'Homework 3',
            category: 'Problem Set',
            type: 'Assignment',
            dueDate: '2026-12-11',
            estimatedMinutes: 60,
            importance: 'Medium',
          },
        ],
        [{ id: 'subj-1', name: 'Calculus', topics: [] }],
        ['deleted-task-id'],
        mockConfig,
      );
      assert.equal(taskSave.ok, true);
      assert.ok(requestedUrls.some((r) => r.startsWith('DELETE') && r.includes('/rest/v1/tasks')));
      assert.ok(requestedUrls.some((r) => r.startsWith('POST') && r.includes('/rest/v1/tasks')));

      const sessSave = await syncStudySessionsToDb(
        'u-1',
        [
          {
            id: 'sess-1',
            subjectId: 'subj-1',
            title: 'Session 1',
            minutes: 45,
            kind: 'study',
            completedAt: '2026-12-05T15:00:00.000Z',
            dateIso: '2026-12-05',
            startTime: '14:15',
            endTime: '15:00',
            completed: true,
          },
        ],
        [{ id: 'subj-1', name: 'Calculus', topics: [] }],
        [],
        mockConfig,
      );
      assert.equal(sessSave.ok, true);

      const assignSave = await syncAssignmentsToDb(
        'u-1',
        [
          {
            id: 'a-1',
            subjectId: 'subj-1',
            title: 'Essay',
            description: 'Draft 1',
            deadline: '2026-12-14',
            estimatedMinutes: 90,
            priority: 'High',
            completed: false,
            createdAt: '2026-12-05T10:00:00.000Z',
          },
        ],
        [],
        [],
        mockConfig,
      );
      assert.equal(assignSave.ok, true);

      const examSave = await syncExamsToDb(
        'u-1',
        [
          {
            id: 'e-1',
            subjectId: 'subj-1',
            title: 'Finals',
            description: 'Comprehensive',
            examDate: '2026-12-20',
            startTime: '09:00',
            location: 'Auditorium',
            completed: false,
            createdAt: '2026-12-05T10:00:00.000Z',
          },
        ],
        [],
        [],
        mockConfig,
      );
      assert.equal(examSave.ok, true);

      const profSave = await upsertUserProfileInDb(
        { id: 'u-1', email: 'rochna@luminca.app', fullName: 'Updated Name' },
        mockConfig,
      );
      assert.equal(profSave.ok, true);
      assert.equal(profSave.profile?.fullName, 'Updated Name');

      const settingsSave = await upsertUserSettingsInDb(
        'u-1',
        {
          theme: 'pink',
          soundEnabled: true,
          welcomeDisabled: false,
          returningVisitMode: 'short',
          notificationEnabled: true,
          weeklyGoalMinutes: 180,
        },
        mockConfig,
      );
      assert.equal(settingsSave.ok, true);

      // Verify deduplicated realtime subscription & clean teardown
      const unsub1 = subscribeToUserWorkspaceChanges('u-1', () => {}, mockConfig);
      const unsub2 = subscribeToUserWorkspaceChanges('u-1', () => {}, mockConfig);
      unsub1();
      unsub2();
    } finally {
      globalThis.fetch = prevFetch;
      globalThis.WebSocket = prevWebSocket;
      resetSupabaseClientForTests();
    }
  });
});
