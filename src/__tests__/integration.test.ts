import assert from 'node:assert/strict';
import test from 'node:test';
import { generateDailyPlan, validateAvailableMinutes } from '../lib/planner.ts';
import {
  EMPTY_PLAN_STATE,
  loadDailyPlan,
  loadSubjects,
  loadTasks,
  reconcilePlanWithTasks,
  saveDailyPlan,
  saveSubjects,
  saveTasks,
  STORAGE_KEYS,
} from '../lib/storage.ts';
import {
  addSubject,
  addTopicToSubject,
  updateTopicConfidence,
} from '../lib/subjects.ts';
import { addTask, deleteTask } from '../lib/tasks.ts';

function withMockStorage(
  fn: (store: Map<string, string>) => void,
  options?: { throwOnSet?: boolean },
) {
  const store = new Map<string, string>();
  const previousWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (options?.throwOnSet) {
          throw new Error('QuotaExceededError');
        }
        store.set(key, value);
      },
    },
  };

  try {
    fn(store);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
}

test('End-to-end journey: subjects -> topics/confidence -> tasks -> plan -> refresh -> regenerate', () => {
  withMockStorage(() => {
    // 1. Add subjects
    const s1 = addSubject([], 'Algorithms');
    assert.equal(s1.ok, true);
    if (!s1.ok) return;
    const s2 = addSubject(s1.subjects, 'Physics');
    assert.equal(s2.ok, true);
    if (!s2.ok) return;

    const algoId = s2.subjects[0].id;
    const physId = s2.subjects[1].id;

    // 2. Add topics & assign confidence
    const t1 = addTopicToSubject(s2.subjects, algoId, 'Dynamic Programming', 'High');
    assert.equal(t1.ok, true);
    if (!t1.ok) return;
    const t2 = addTopicToSubject(t1.subjects, physId, 'Electromagnetism', 'Medium');
    assert.equal(t2.ok, true);
    if (!t2.ok) return;
    assert.equal(saveSubjects(t2.subjects), true);

    // 3. Add academic tasks
    const k1 = addTask([], t2.subjects, {
      title: 'DP Worksheet',
      subjectId: algoId,
      type: 'Assignment',
      dueDate: '2026-12-06',
      estimatedMinutes: 40,
      importance: 'Medium',
    });
    assert.equal(k1.ok, true);
    if (!k1.ok) return;
    const k2 = addTask(k1.tasks, t2.subjects, {
      title: 'Gauss Law Quiz Prep',
      subjectId: physId,
      type: 'Quiz',
      dueDate: '2026-12-06',
      estimatedMinutes: 40,
      importance: 'Medium',
    });
    assert.equal(k2.ok, true);
    if (!k2.ok) return;
    assert.equal(saveTasks(k2.tasks), true);

    // 4. Enter available minutes & generate daily plan
    const mins = validateAvailableMinutes('90');
    assert.equal(mins.ok, true);
    if (!mins.ok) return;

    const plan1 = generateDailyPlan({
      subjects: t2.subjects,
      tasks: k2.tasks,
      availableMinutes: mins.minutes,
      todayIso: '2026-12-03',
    });
    assert.equal(saveDailyPlan(plan1), true);
    assert.equal(plan1.items.length, 2);
    assert.equal(plan1.totalAllocatedMinutes, 80);
    // Physics (Medium confidence) outranks Algorithms (High confidence) when tasks match
    assert.equal(plan1.items[0].taskId, k2.tasks[1].id);

    // 5. Simulate browser refresh: reload everything cleanly from localStorage
    const restoredSubjects = loadSubjects();
    const restoredTasks = loadTasks();
    const restoredPlan = loadDailyPlan();

    assert.equal(restoredSubjects.length, 2);
    assert.equal(restoredTasks.length, 2);
    assert.deepEqual(restoredPlan, plan1);

    // 6. Update Algorithms topic confidence to Low and regenerate plan
    const dpTopicId = restoredSubjects[0].topics[0].id;
    const updatedSubjects = updateTopicConfidence(
      restoredSubjects,
      algoId,
      dpTopicId,
      'Low',
    );
    assert.equal(updatedSubjects.ok, true);
    if (!updatedSubjects.ok) return;
    saveSubjects(updatedSubjects.subjects);

    const plan2 = generateDailyPlan({
      subjects: loadSubjects(),
      tasks: loadTasks(),
      availableMinutes: restoredPlan.availableMinutes,
      todayIso: '2026-12-03',
    });
    saveDailyPlan(plan2);

    // Now Algorithms (Low confidence) should rank #1
    assert.equal(plan2.items[0].taskId, k2.tasks[0].id);
    assert.ok(plan2.totalAllocatedMinutes <= plan2.availableMinutes);
  });
});

test('Malformed localStorage recovery: invalid JSON, null values, and corrupt records fail safely', () => {
  withMockStorage((store) => {
    store.set(STORAGE_KEYS.subjects, '{corrupt json');
    store.set(STORAGE_KEYS.tasks, 'null');
    store.set(STORAGE_KEYS.plan, 'null');

    assert.deepEqual(loadSubjects(), []);
    assert.deepEqual(loadTasks(), []);
    assert.deepEqual(loadDailyPlan(), EMPTY_PLAN_STATE);

    // Mixed valid and corrupt records
    store.set(
      STORAGE_KEYS.subjects,
      JSON.stringify([
        null,
        { id: '', name: 'No ID', topics: [] },
        {
          id: 'sub-valid',
          name: 'Calculus',
          topics: [
            { id: 't-ok', name: 'Integrals', confidence: 'Low' },
            { id: 't-bad', name: 'Broken', confidence: 'InvalidConfidence' },
          ],
        },
      ]),
    );
    store.set(
      STORAGE_KEYS.tasks,
      JSON.stringify([
        { id: 'bad-1', title: 'Missing fields' },
        {
          id: 'bad-2',
          title: 'Zero duration',
          subjectId: 'sub-valid',
          type: 'Assignment',
          dueDate: '2026-12-05',
          estimatedMinutes: 0,
          importance: 'High',
        },
        {
          id: 'good-1',
          title: 'Integration Practice',
          subjectId: 'sub-valid',
          type: 'Study Task',
          dueDate: '2026-12-05',
          estimatedMinutes: 45,
          importance: 'High',
        },
      ]),
    );
    store.set(
      STORAGE_KEYS.plan,
      JSON.stringify({
        availableMinutes: 60,
        generatedAt: '2026-12-03T09:55:00.000Z',
        items: [
          { bad: true },
          {
            taskId: 'good-1',
            rank: 1,
            allocatedMinutes: 45,
            priorityScore: 80,
            breakdown: { urgency: 26, importance: 25, confidence: 25, durationFit: 6 },
            reasons: ['Due in 2 days'],
          },
        ],
        unscheduledTasks: [],
        totalAllocatedMinutes: 999, // Corrupted value should be clamped/recomputed
      }),
    );

    const subjects = loadSubjects();
    assert.equal(subjects.length, 1);
    assert.equal(subjects[0].topics.length, 1);
    assert.equal(subjects[0].topics[0].id, 't-ok');

    const tasks = loadTasks();
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].id, 'good-1');

    const plan = loadDailyPlan();
    assert.equal(plan.items.length, 1);
    assert.equal(plan.totalAllocatedMinutes, 45);
  });
});

test('Error handling: quota write errors, orphaned subjects, and deleted-task plan reconciliation', () => {
  // Quota error returns false gracefully without throwing
  withMockStorage(
    () => {
      assert.equal(saveSubjects([]), false);
      assert.equal(saveTasks([]), false);
      assert.equal(saveDailyPlan(EMPTY_PLAN_STATE), false);
    },
    { throwOnSet: true },
  );

  // Orphaned subject reference on a task still plans cleanly without throwing
  const orphanTask = {
    id: 'orphan-1',
    title: 'Orphaned Coursework',
    subjectId: 'deleted-subject-id',
    type: 'Assignment' as const,
    dueDate: '2026-12-05',
    estimatedMinutes: 30,
    importance: 'High' as const,
  };
  const validTask = {
    id: 'valid-2',
    title: 'Regular Study',
    subjectId: 'sub-1',
    type: 'Study Task' as const,
    dueDate: '2026-12-05',
    estimatedMinutes: 30,
    importance: 'Medium' as const,
  };

  const plan = generateDailyPlan({
    subjects: [{ id: 'sub-1', name: 'Math', topics: [] }],
    tasks: [orphanTask, validTask],
    availableMinutes: 60,
    todayIso: '2026-12-03',
  });
  assert.equal(plan.items.length, 2);
  assert.equal(plan.totalAllocatedMinutes, 60);

  // Deleting a task reconciles existing DailyPlan cleanly
  const afterDelete = deleteTask([orphanTask, validTask], 'orphan-1');
  assert.equal(afterDelete.ok, true);
  if (!afterDelete.ok) return;

  const reconciled = reconcilePlanWithTasks(plan, afterDelete.tasks);
  assert.equal(reconciled.items.length, 1);
  assert.equal(reconciled.items[0].taskId, 'valid-2');
  assert.equal(reconciled.items[0].rank, 1);
  assert.equal(reconciled.totalAllocatedMinutes, 30);
});
