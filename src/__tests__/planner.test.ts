import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateDailyPlan,
  scoreTask,
  validateAvailableMinutes,
} from '../lib/planner.ts';
import { loadDailyPlan, saveDailyPlan, STORAGE_KEYS } from '../lib/storage.ts';
import type { AcademicTask, DailyPlan, Subject } from '../types/study.ts';

const TODAY = '2026-12-03';

const SUBJECT_WEAK: Subject = {
  id: 'sub-dsa',
  name: 'Data Structures',
  topics: [
    { id: 't1', name: 'Graphs', confidence: 'Low' },
    { id: 't2', name: 'Trees', confidence: 'Low' },
  ],
};

const SUBJECT_STRONG: Subject = {
  id: 'sub-chem',
  name: 'Chemistry',
  topics: [
    { id: 't3', name: 'Bonding', confidence: 'High' },
    { id: 't4', name: 'Thermodynamics', confidence: 'High' },
  ],
};

const SUBJECT_EMPTY_TOPICS: Subject = {
  id: 'sub-eng',
  name: 'Technical Writing',
  topics: [],
};

test('Scoring factors: deadline urgency, importance, subject confidence, and duration fit', () => {
  const overdueHighWeak: AcademicTask = {
    id: 'task-1',
    title: 'Graph Traversal Lab',
    subjectId: SUBJECT_WEAK.id,
    type: 'Assignment',
    dueDate: '2026-12-01',
    estimatedMinutes: 30,
    importance: 'High',
  };

  const futureLowStrong: AcademicTask = {
    id: 'task-2',
    title: 'Bonding Notes Review',
    subjectId: SUBJECT_STRONG.id,
    type: 'Study Task',
    dueDate: '2026-12-20',
    estimatedMinutes: 30,
    importance: 'Low',
  };

  const s1 = scoreTask(overdueHighWeak, [SUBJECT_WEAK, SUBJECT_STRONG], 60, TODAY);
  const s2 = scoreTask(futureLowStrong, [SUBJECT_WEAK, SUBJECT_STRONG], 60, TODAY);

  assert.ok(s1.priorityScore > s2.priorityScore);
  assert.equal(s1.breakdown.urgency, 40);
  assert.equal(s1.breakdown.importance, 25);
  assert.equal(s1.breakdown.confidence, 25);
  assert.equal(s1.breakdown.durationFit, 10);
  assert.equal(s1.priorityScore, 100);
});

test('Subject topic confidence boosts priority even without topicId on tasks', () => {
  const weakSubjectTask: AcademicTask = {
    id: 't-weak',
    title: 'DSA Practice',
    subjectId: SUBJECT_WEAK.id,
    type: 'Study Task',
    dueDate: '2026-12-06',
    estimatedMinutes: 30,
    importance: 'Medium',
  };

  const strongSubjectTask: AcademicTask = {
    id: 't-strong',
    title: 'Chem Practice',
    subjectId: SUBJECT_STRONG.id,
    type: 'Study Task',
    dueDate: '2026-12-06',
    estimatedMinutes: 30,
    importance: 'Medium',
  };

  const plan = generateDailyPlan({
    subjects: [SUBJECT_WEAK, SUBJECT_STRONG],
    tasks: [strongSubjectTask, weakSubjectTask],
    availableMinutes: 60,
    todayIso: TODAY,
  });

  assert.equal(plan.items.length, 2);
  assert.equal(plan.items[0].taskId, 't-weak');
  assert.equal(plan.items[1].taskId, 't-strong');
});

test('Time budgets (30, 60, 120 min): strict non-exceeding rule and skipping oversized tasks', () => {
  const tasks: AcademicTask[] = [
    {
      id: 'long-urgent',
      title: 'Long Overdue Project',
      subjectId: SUBJECT_WEAK.id,
      type: 'Assignment',
      dueDate: '2026-12-02',
      estimatedMinutes: 90,
      importance: 'High',
    },
    {
      id: 'medium-45',
      title: 'Quiz Prep',
      subjectId: SUBJECT_WEAK.id,
      type: 'Quiz',
      dueDate: '2026-12-03',
      estimatedMinutes: 45,
      importance: 'High',
    },
    {
      id: 'short-15',
      title: 'Flashcard Review',
      subjectId: SUBJECT_STRONG.id,
      type: 'Study Task',
      dueDate: '2026-12-05',
      estimatedMinutes: 15,
      importance: 'Low',
    },
  ];

  // 30 minutes: 90m and 45m do not fit; 15m fits cleanly
  const plan30 = generateDailyPlan({
    subjects: [SUBJECT_WEAK, SUBJECT_STRONG],
    tasks,
    availableMinutes: 30,
    todayIso: TODAY,
  });
  assert.equal(plan30.totalAllocatedMinutes, 15);
  assert.ok(plan30.totalAllocatedMinutes <= 30);
  assert.deepEqual(
    plan30.items.map((item) => item.taskId),
    ['short-15'],
  );
  assert.equal(plan30.unscheduledTasks.length, 2);

  // 60 minutes: 90m skipped (not split!), 45m + 15m fit exactly = 60m
  const plan60 = generateDailyPlan({
    subjects: [SUBJECT_WEAK, SUBJECT_STRONG],
    tasks,
    availableMinutes: 60,
    todayIso: TODAY,
  });
  assert.equal(plan60.totalAllocatedMinutes, 60);
  assert.ok(plan60.totalAllocatedMinutes <= 60);
  assert.deepEqual(
    plan60.items.map((item) => item.taskId),
    ['medium-45', 'short-15'],
  );
  assert.deepEqual(
    plan60.unscheduledTasks.map((u) => u.taskId),
    ['long-urgent'],
  );

  // 120 minutes: 90m + 15m = 105m (45m skipped since 30m remaining < 45m)
  const plan120 = generateDailyPlan({
    subjects: [SUBJECT_WEAK, SUBJECT_STRONG],
    tasks,
    availableMinutes: 120,
    todayIso: TODAY,
  });
  assert.ok(plan120.totalAllocatedMinutes <= 120);
  assert.equal(plan120.totalAllocatedMinutes, 105);
  assert.deepEqual(
    plan120.items.map((item) => item.taskId),
    ['long-urgent', 'short-15'],
  );
  assert.deepEqual(
    plan120.unscheduledTasks.map((u) => u.taskId),
    ['medium-45'],
  );
});

test('Tie-breaking: deterministic order when priority scores are equal', () => {
  const tB: AcademicTask = {
    id: 'b',
    title: 'Beta Revision',
    subjectId: SUBJECT_EMPTY_TOPICS.id,
    type: 'Study Task',
    dueDate: '2026-12-05',
    estimatedMinutes: 25,
    importance: 'Medium',
  };
  const tA: AcademicTask = {
    id: 'a',
    title: 'Alpha Revision',
    subjectId: SUBJECT_EMPTY_TOPICS.id,
    type: 'Study Task',
    dueDate: '2026-12-05',
    estimatedMinutes: 25,
    importance: 'Medium',
  };

  const plan = generateDailyPlan({
    subjects: [SUBJECT_EMPTY_TOPICS],
    tasks: [tB, tA],
    availableMinutes: 60,
    todayIso: TODAY,
  });

  assert.deepEqual(
    plan.items.map((i) => i.taskId),
    ['a', 'b'],
  );
});

test('Edge cases: empty subjects/topics/tasks, zero available minutes, and invalid input validation', () => {
  // No tasks / no subjects
  const emptyPlan = generateDailyPlan({
    subjects: [],
    tasks: [],
    availableMinutes: 60,
    todayIso: TODAY,
  });
  assert.equal(emptyPlan.items.length, 0);
  assert.equal(emptyPlan.totalAllocatedMinutes, 0);

  // No topics under subject (neutral confidence fallback) + 0 available minutes
  const taskNoTopics: AcademicTask = {
    id: 'eng-1',
    title: 'Essay Draft',
    subjectId: SUBJECT_EMPTY_TOPICS.id,
    type: 'Assignment',
    dueDate: '2026-12-04',
    estimatedMinutes: 30,
    importance: 'Medium',
  };

  const zeroPlan = generateDailyPlan({
    subjects: [SUBJECT_EMPTY_TOPICS],
    tasks: [taskNoTopics],
    availableMinutes: 0,
    todayIso: TODAY,
  });
  assert.equal(zeroPlan.items.length, 0);
  assert.equal(zeroPlan.totalAllocatedMinutes, 0);
  assert.equal(zeroPlan.unscheduledTasks.length, 1);

  assert.equal(validateAvailableMinutes('').ok, false);
  assert.equal(validateAvailableMinutes('-10').ok, false);
  assert.equal(validateAvailableMinutes('0').ok, false);
  assert.equal(validateAvailableMinutes('45.5').ok, false);
  const okMinutes = validateAvailableMinutes('90');
  assert.equal(okMinutes.ok, true);
  if (okMinutes.ok) {
    assert.equal(okMinutes.minutes, 90);
  }
});

test('Persistence: saveDailyPlan and loadDailyPlan round-trip cleanly via localStorage', () => {
  const store = new Map<string, string>();
  const previousWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    },
  };

  try {
    const plan: DailyPlan = {
      availableMinutes: 60,
      generatedAt: '2026-12-03T09:50:00.000Z',
      items: [
        {
          taskId: 'task-1',
          rank: 1,
          allocatedMinutes: 45,
          priorityScore: 84.5,
          breakdown: {
            urgency: 38,
            importance: 25,
            confidence: 15.5,
            durationFit: 6,
          },
          reasons: ['Due today', 'High importance'],
        },
      ],
      unscheduledTasks: [],
      totalAllocatedMinutes: 45,
    };

    saveDailyPlan(plan);
    assert.ok(store.has(STORAGE_KEYS.plan));
    assert.deepEqual(loadDailyPlan(), plan);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
});
