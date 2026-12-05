import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  computeCumulativeCgpa,
  computePercentage,
  computeSemesterGpa,
  computeTargetCgpaAnalysis,
  convertPercentageWithConfiguredRule,
  DEFAULT_10_POINT_SCALE,
  PRESET_4_POINT_ENTRIES,
  resolveGradeFromPercentage,
  resolvePointsFromGradeLabel,
} from '../lib/cgpa.ts';
import {
  fetchCompleteUserData,
  syncAcademicSemestersToDb,
  syncAcademicSubjectsToDb,
  syncExamTopicsToDb,
  syncGradingScalesToDb,
  syncRevisionTasksToDb,
  upsertAcademicPreferencesInDb,
} from '../lib/database.ts';
import {
  classifyRevisionTasks,
  computeExamCountdown,
  computeExamNotifications,
  computeExamSyllabusProgress,
  filterAndSortExams,
  findNearestUpcomingExam,
} from '../lib/exams.ts';
import {
  loadAcademicPreferences,
  loadAcademicSemesters,
  loadAcademicSubjects,
  loadExamTopics,
  loadGradingScales,
  loadRevisionTasks,
  saveAcademicPreferences,
  saveAcademicSemesters,
  saveAcademicSubjects,
  saveExamTopics,
  saveGradingScales,
  saveRevisionTasks,
} from '../lib/storage.ts';
import { getSupabaseClient, resetSupabaseClientForTests } from '../lib/supabase.ts';
import type {
  AcademicSemesterRecord,
  AcademicSubjectRecord,
  ExamRecord,
  ExamTopicRecord,
  GradingScaleRecord,
  RevisionTaskRecord,
} from '../types/study.ts';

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

// ============================================================================
// MODULE 1: EXAM COUNTDOWN TESTS
// ============================================================================

test('Exam Countdown handles 30d, 7d, Tomorrow, Today, Overdue, and Completed states accurately', () => {
  const today = '2026-12-06';

  assert.equal(
    computeExamCountdown({ examDate: '2027-01-05', completed: false }, today).label,
    '30 days remaining',
  );
  assert.equal(
    computeExamCountdown({ examDate: '2026-12-13', completed: false }, today).label,
    '7 days remaining',
  );
  assert.equal(
    computeExamCountdown({ examDate: '2026-12-07', completed: false }, today).label,
    'Tomorrow',
  );

  const todayInfo = computeExamCountdown(
    { examDate: '2026-12-06', completed: false },
    today,
  );
  assert.equal(todayInfo.label, 'Today');
  assert.equal(todayInfo.isToday, true);
  assert.equal(todayInfo.statusLabel, 'Exam Today');

  const overdueInfo = computeExamCountdown(
    { examDate: '2026-12-04', completed: false },
    today,
  );
  assert.equal(overdueInfo.label, 'Overdue by 2 days');
  assert.equal(overdueInfo.isOverdue, true);
  assert.equal(overdueInfo.statusLabel, 'Overdue');

  const completedInfo = computeExamCountdown(
    { examDate: '2026-12-04', completed: true },
    today,
  );
  assert.equal(completedInfo.label, 'Completed');
  assert.equal(completedInfo.statusLabel, 'Completed');
});

test('Exam timeline filters (All, Upcoming, Week, Month, Completed), chronological sorting & nearest exam', () => {
  const today = '2026-12-06';
  const exams: ExamRecord[] = [
    {
      id: 'ex-45d',
      subjectId: 's1',
      title: 'Competitive Test',
      description: '',
      examDate: '2027-01-20',
      completed: false,
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'ex-done',
      subjectId: 's1',
      title: 'Internal Viva',
      description: '',
      examDate: '2026-12-08',
      completed: true,
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'ex-3d',
      subjectId: 's2',
      title: 'Physics Midterm',
      description: '',
      examDate: '2026-12-09',
      completed: false,
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'ex-20d',
      subjectId: 's3',
      title: 'Chemistry End-Sem',
      description: '',
      examDate: '2026-12-26',
      completed: false,
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const all = filterAndSortExams(exams, 'all', today);
  assert.deepEqual(
    all.map((e) => e.id),
    ['ex-3d', 'ex-20d', 'ex-45d', 'ex-done'],
  );
  assert.equal(findNearestUpcomingExam(exams, today)?.id, 'ex-3d');
  assert.equal(filterAndSortExams(exams, 'upcoming', today).length, 3);
  assert.deepEqual(
    filterAndSortExams(exams, 'week', today).map((e) => e.id),
    ['ex-3d'],
  );
  assert.deepEqual(
    filterAndSortExams(exams, 'month', today).map((e) => e.id),
    ['ex-3d', 'ex-20d'],
  );
  assert.deepEqual(
    filterAndSortExams(exams, 'completed', today).map((e) => e.id),
    ['ex-done'],
  );
});

test('Exam syllabus checklist auto-calculates % from topics and falls back to manual % when empty', () => {
  const topics: ExamTopicRecord[] = [
    { id: 't1', examId: 'ex1', title: 'Ch 1', completed: true, sortOrder: 0, createdAt: '' },
    { id: 't2', examId: 'ex1', title: 'Ch 2', completed: true, sortOrder: 1, createdAt: '' },
    { id: 't3', examId: 'ex1', title: 'Ch 3', completed: false, sortOrder: 2, createdAt: '' },
    { id: 't4', examId: 'ex1', title: 'Ch 4', completed: false, sortOrder: 3, createdAt: '' },
  ];

  const auto = computeExamSyllabusProgress(
    { manualProgress: 10, completed: false },
    topics,
  );
  assert.equal(auto.isManual, false);
  assert.equal(auto.percent, 50);
  assert.equal(auto.completedCount, 2);
  assert.equal(auto.remainingCount, 2);

  const manual = computeExamSyllabusProgress(
    { manualProgress: 65, completed: false },
    [],
  );
  assert.equal(manual.isManual, true);
  assert.equal(manual.percent, 65);
});

test('Revision task classification & 7d / 3d / 1d / 0d exam reminder milestones', () => {
  const today = '2026-12-06';
  const revisions: RevisionTaskRecord[] = [
    { id: 'r1', examId: 'ex1', topic: 'Past Paper 1', plannedDate: '2026-12-04', completed: false, notes: '', createdAt: '' },
    { id: 'r2', examId: 'ex1', topic: 'Derivatives', plannedDate: '2026-12-07', completed: false, notes: '', createdAt: '' },
    { id: 'r3', examId: 'ex1', topic: 'Matrices', plannedDate: '2026-12-03', completed: true, notes: '', createdAt: '' },
  ];

  const classified = classifyRevisionTasks(revisions, today);
  assert.equal(classified.overdue.length, 1);
  assert.equal(classified.upcoming.length, 1);
  assert.equal(classified.completed.length, 1);

  const exams: ExamRecord[] = [
    { id: 'e0', subjectId: '', subjectName: 'Math', title: 'Math Exam', description: '', examDate: '2026-12-06', completed: false, createdAt: '' },
    { id: 'e1', subjectId: '', subjectName: 'CS', title: 'CS Quiz', description: '', examDate: '2026-12-07', completed: false, createdAt: '' },
    { id: 'e3', subjectId: '', subjectName: 'Chem', title: 'Chem Viva', description: '', examDate: '2026-12-09', completed: false, createdAt: '' },
    { id: 'e7', subjectId: '', subjectName: 'Bio', title: 'Bio Practical', description: '', examDate: '2026-12-13', completed: false, createdAt: '' },
    { id: 'e5', subjectId: '', subjectName: 'Art', title: 'Art', description: '', examDate: '2026-12-11', completed: false, createdAt: '' },
  ];

  const alerts = computeExamNotifications(exams, (e) => e.subjectName ?? '', today);
  assert.deepEqual(
    alerts.map((a) => a.milestone),
    [0, 1, 3, 7],
  );
});

// ============================================================================
// MODULE 2: CGPA & GRADE TRACKER TESTS
// ============================================================================

test('Weighted Semester GPA matches exact example (118 / 13 = 9.08) and handles empty/zero-credit/ungraded subjects', () => {
  const sem1: AcademicSemesterRecord = {
    id: 'sem-1',
    name: 'Semester 1',
    termOrder: 1,
    isCompleted: true,
    includeInCgpa: true,
    createdAt: '',
  };

  const subjects: AcademicSubjectRecord[] = [
    { id: 's1', semesterId: 'sem-1', name: 'Mathematics', credits: 4, gradeLabel: 'A+', gradePoints: 9, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
    { id: 's2', semesterId: 'sem-1', name: 'Programming', credits: 4, gradeLabel: 'O', gradePoints: 10, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
    { id: 's3', semesterId: 'sem-1', name: 'Chemistry', credits: 3, gradeLabel: 'A', gradePoints: 8, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
    { id: 's4', semesterId: 'sem-1', name: 'English', credits: 2, gradeLabel: 'A+', gradePoints: 9, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
    // Incomplete/ungraded subject must be excluded
    { id: 's5', semesterId: 'sem-1', name: 'Pending Lab', credits: 2, gradeLabel: '', gradePoints: null, subjectType: 'Lab', isGraded: false, includeInGpa: true, createdAt: '' },
  ];

  const res = computeSemesterGpa(sem1, subjects);
  assert.equal(res.totalCredits, 13);
  assert.equal(res.weightedPoints, 118);
  assert.equal(res.gpa, 9.08);
  assert.equal(res.gradedCount, 4);
  assert.equal(res.ungradedCount, 1);

  // Empty semester & zero-credit safety (no NaN / division by zero)
  const emptySem: AcademicSemesterRecord = {
    id: 'sem-empty',
    name: 'Semester Empty',
    termOrder: 2,
    isCompleted: false,
    includeInCgpa: true,
    createdAt: '',
  };
  const zeroCreditSubj: AcademicSubjectRecord[] = [
    { id: 'z1', semesterId: 'sem-empty', name: 'Audit Seminar', credits: 0, gradeLabel: 'O', gradePoints: 10, subjectType: 'Other', isGraded: true, includeInGpa: true, createdAt: '' },
  ];
  assert.equal(computeSemesterGpa(emptySem, []).gpa, null);
  assert.equal(computeSemesterGpa(emptySem, zeroCreditSubj).gpa, null);
});

test('Cumulative CGPA weights by total subject credits across semesters (not naive average of GPAs)', () => {
  const semesters: AcademicSemesterRecord[] = [
    { id: 's1', name: 'Sem 1', termOrder: 1, isCompleted: true, includeInCgpa: true, createdAt: '' },
    { id: 's2', name: 'Sem 2', termOrder: 2, isCompleted: true, includeInCgpa: true, createdAt: '' },
    { id: 's3', name: 'Sem 3 (Excluded)', termOrder: 3, isCompleted: false, includeInCgpa: false, createdAt: '' },
  ];
  // Sem 1: 20 credits * 8.0 = 160 pts
  // Sem 2: 10 credits * 9.5 = 95 pts -> Weighted CGPA = 255 / 30 = 8.50 (NOT naive avg 8.75!)
  const subjects: AcademicSubjectRecord[] = [
    { id: 'a', semesterId: 's1', name: 'Core 1', credits: 20, gradeLabel: 'A', gradePoints: 8, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
    { id: 'b', semesterId: 's2', name: 'Core 2', credits: 10, gradeLabel: 'O', gradePoints: 9.5, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
    { id: 'c', semesterId: 's3', name: 'In Progress', credits: 15, gradeLabel: 'O', gradePoints: 10, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' },
  ];

  const cgpa = computeCumulativeCgpa(semesters, subjects);
  assert.equal(cgpa.totalCompletedCredits, 30);
  assert.equal(cgpa.completedSemestersCount, 2);
  assert.equal(cgpa.highestSemesterGpa, 9.5);
  assert.equal(cgpa.latestSemesterGpa, 9.5);
  assert.equal(cgpa.cgpa, 8.5);

  const target = computeTargetCgpaAnalysis({
    summary: cgpa,
    targetCgpa: 9.0,
    plannedNextCredits: 20,
    maxGpa: 10,
  });
  assert.equal(target.difference, 0.5);
  assert.equal(target.isEstimate, true);
  // 9.0 * (30 + 20) - 255 = 450 - 255 = 195 / 20 = 9.75
  assert.equal(target.estimatedRequiredNextGpa, 9.75);
  assert.equal(target.isWithinScale, true);
});

test('Custom grading scales, marks-to-grade mapping, percentage calculation & optional conversion rule', () => {
  assert.equal(computePercentage(435, 500), 87);
  assert.equal(computePercentage(10, 0), null);

  // Without a configured rule divisor, conversion stays null (never arbitrary)
  assert.equal(
    convertPercentageWithConfiguredRule(87, DEFAULT_10_POINT_SCALE),
    null,
  );

  const custom4Scale: GradingScaleRecord = {
    id: 'scale-4',
    name: 'US 4.0 Scale',
    maxGpa: 4.0,
    passingMarks: 60,
    entries: PRESET_4_POINT_ENTRIES,
    percentageDivisor: 25,
    percentageOffset: 0,
    isDefault: false,
  };
  assert.equal(resolveGradeFromPercentage(88, custom4Scale)?.label, 'B+');
  assert.equal(resolvePointsFromGradeLabel('a-', custom4Scale)?.points, 3.7);
  assert.equal(convertPercentageWithConfiguredRule(90, custom4Scale), 3.6);
});

// ============================================================================
// MODULE 3: DATABASE MIGRATION, STORAGE ISOLATION & SUPABASE CRUD TESTS
// ============================================================================

test('Migration 002 defines all 7 exam & CGPA tables, FKs, indexes, and RLS policies', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261206_002_exams_and_cgpa.sql',
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  for (const tbl of [
    'public.exam_topics',
    'public.revision_tasks',
    'public.academic_semesters',
    'public.academic_subjects',
    'public.grading_scales',
    'public.academic_preferences',
  ]) {
    assert.ok(sql.includes(`create table if not exists ${tbl}`), `Missing ${tbl}`);
    assert.ok(
      sql.includes(`alter table ${tbl} enable row level security`),
      `RLS not enabled on ${tbl}`,
    );
  }
  assert.ok(sql.includes('alter table public.exams'));
  assert.ok(sql.includes('references public.exams(id) on delete cascade'));
  assert.ok(sql.includes('references public.academic_semesters(id) on delete cascade'));
  assert.ok(sql.includes('auth.uid() = user_id'));
});

test('Exam topics, revision tasks, semesters, subjects, scales & preferences are isolated per user scope', async () => {
  await withMockWebEnv(async () => {
    saveAcademicSemesters(
      [{ id: 'sem-u1', name: 'Sem 1', termOrder: 1, isCompleted: true, includeInCgpa: true, createdAt: '' }],
      'user-1',
    );
    saveAcademicSubjects(
      [{ id: 'sub-u1', semesterId: 'sem-u1', name: 'Math', credits: 4, gradeLabel: 'O', gradePoints: 10, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' }],
      'user-1',
    );
    saveExamTopics(
      [{ id: 'top-u1', examId: 'ex-1', title: 'Unit 1', completed: false, sortOrder: 0, createdAt: '' }],
      'user-1',
    );
    saveRevisionTasks(
      [{ id: 'rev-u1', examId: 'ex-1', topic: 'Revise Unit 1', plannedDate: '2026-12-08', completed: false, notes: '', createdAt: '' }],
      'user-1',
    );
    saveGradingScales([DEFAULT_10_POINT_SCALE], 'user-1');
    saveAcademicPreferences(
      { targetCgpa: 9.2, activeScaleId: 'default-10-point', examRemindersEnabled: true, browserNotificationsEnabled: true },
      'user-1',
    );

    assert.equal(loadAcademicSemesters('user-1').length, 1);
    assert.equal(loadAcademicSubjects('user-1').length, 1);
    assert.equal(loadExamTopics('user-1').length, 1);
    assert.equal(loadRevisionTasks('user-1').length, 1);
    assert.equal(loadGradingScales('user-1').length, 1);
    assert.equal(loadAcademicPreferences('user-1').targetCgpa, 9.2);

    // Separate user cannot see user-1 data
    assert.equal(loadAcademicSemesters('user-2').length, 0);
    assert.equal(loadAcademicSubjects('user-2').length, 0);
    assert.equal(loadExamTopics('user-2').length, 0);
    assert.equal(loadRevisionTasks('user-2').length, 0);
    assert.equal(loadGradingScales('user-2').length, 0);
    assert.equal(loadAcademicPreferences('user-2').targetCgpa, null);
  });
});

test('Supabase SDK syncs and hydrates exam topics, revision tasks, semesters, subjects, scales & preferences cleanly', async () => {
  const prevFetch = globalThis.fetch;
  const mockConfig = {
    url: 'https://proj.supabase.co',
    anonKey: 'sb_publishable_demo_key',
  };

  resetSupabaseClientForTests();
  assert.ok(getSupabaseClient(mockConfig));

  await withMockWebEnv(async () => {
    const calls: string[] = [];
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const u = String(input);
        const method = init?.method ?? 'GET';
        calls.push(`${method} ${u}`);

        if (u.includes('/rest/v1/academic_semesters') && method === 'GET') {
          return new Response(
            JSON.stringify([
              { id: 'sem-db-1', name: 'Semester 1', term_order: 1, is_completed: true, include_in_cgpa: true },
            ]),
            { status: 200 },
          );
        }
        if (u.includes('/rest/v1/academic_preferences') && method === 'GET') {
          return new Response(
            JSON.stringify({
              target_cgpa: 9.0,
              active_scale_id: null,
              exam_reminders_enabled: true,
              browser_notifications_enabled: false,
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
      assert.equal(hydrated.academicSemesters?.[0]?.name, 'Semester 1');
      assert.equal(hydrated.academicPreferences?.targetCgpa, 9.0);

      assert.equal(
        (
          await syncExamTopicsToDb(
            'u-1',
            [{ id: 't1', examId: 'ex1', title: 'Ch 1', completed: true, sortOrder: 0, createdAt: '' }],
            [],
            mockConfig,
          )
        ).ok,
        true,
      );
      assert.equal(
        (
          await syncRevisionTasksToDb(
            'u-1',
            [{ id: 'r1', examId: 'ex1', topic: 'Ch 1 Quiz', plannedDate: '2026-12-08', completed: false, notes: '', createdAt: '' }],
            [],
            mockConfig,
          )
        ).ok,
        true,
      );
      assert.equal(
        (
          await syncAcademicSemestersToDb(
            'u-1',
            [{ id: 'sem1', name: 'Sem 1', termOrder: 1, isCompleted: true, includeInCgpa: true, createdAt: '' }],
            [],
            mockConfig,
          )
        ).ok,
        true,
      );
      assert.equal(
        (
          await syncAcademicSubjectsToDb(
            'u-1',
            [{ id: 'sub1', semesterId: 'sem1', name: 'Calculus', credits: 4, gradeLabel: 'A+', gradePoints: 9, subjectType: 'Theory', isGraded: true, includeInGpa: true, createdAt: '' }],
            [],
            mockConfig,
          )
        ).ok,
        true,
      );
      assert.equal(
        (
          await syncGradingScalesToDb('u-1', [DEFAULT_10_POINT_SCALE], mockConfig)
        ).ok,
        true,
      );
      assert.equal(
        (
          await upsertAcademicPreferencesInDb(
            'u-1',
            { targetCgpa: 9.0, activeScaleId: null, examRemindersEnabled: true, browserNotificationsEnabled: false },
            mockConfig,
          )
        ).ok,
        true,
      );

      assert.ok(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/exam_topics')));
      assert.ok(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/revision_tasks')));
      assert.ok(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/academic_semesters')));
      assert.ok(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/academic_subjects')));
      assert.ok(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/grading_scales')));
      assert.ok(calls.some((c) => c.startsWith('POST') && c.includes('/rest/v1/academic_preferences')));
    } finally {
      globalThis.fetch = prevFetch;
      resetSupabaseClientForTests();
    }
  });
});
