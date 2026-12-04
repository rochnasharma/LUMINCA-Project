import assert from 'node:assert/strict';
import test from 'node:test';
import { generateDailyPlan, validateAvailableMinutes } from '../lib/planner.ts';
import {
  loadDailyPlan,
  loadSubjects,
  loadTasks,
  reconcilePlanWithTasks,
  saveDailyPlan,
  saveSubjects,
  saveTasks,
} from '../lib/storage.ts';
import {
  addSubject,
  addTopicToSubject,
  updateSubjectName,
  updateTopicConfidence,
} from '../lib/subjects.ts';
import { addTask, deleteTask, updateTask } from '../lib/tasks.ts';

function withSimulatedBrowserStorage(fn: () => void) {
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
    fn();
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
}

test('QA Part 1 (Steps 1-17): complete user journey with 120m budget, refresh, and regeneration', () => {
  withSimulatedBrowserStorage(() => {
    const TODAY = '2026-12-04';

    // Step 2: Add two subjects
    const s1 = addSubject([], 'Linear Algebra');
    assert.equal(s1.ok, true);
    if (!s1.ok) return;

    const s2 = addSubject(s1.subjects, 'Computer Networks');
    assert.equal(s2.ok, true);
    if (!s2.ok) return;

    const algebraId = s2.subjects[0].id;
    const networksId = s2.subjects[1].id;

    // Steps 3-4: Add topics under each subject with different confidence levels
    const t1 = addTopicToSubject(s2.subjects, algebraId, 'Eigenvalues', 'Low');
    assert.equal(t1.ok, true);
    if (!t1.ok) return;

    const t2 = addTopicToSubject(t1.subjects, algebraId, 'Matrix Multiplication', 'High');
    assert.equal(t2.ok, true);
    if (!t2.ok) return;

    const t3 = addTopicToSubject(t2.subjects, networksId, 'TCP Congestion Control', 'Medium');
    assert.equal(t3.ok, true);
    if (!t3.ok) return;

    assert.equal(saveSubjects(t3.subjects), true);

    // Steps 5-10: Add Assignment, Quiz, and Study Task with due dates, durations, and importance levels
    const task1Res = addTask([], t3.subjects, {
      title: 'Eigenvalue Problem Set',
      subjectId: algebraId,
      type: 'Assignment',
      dueDate: '2026-12-05', // Tomorrow
      estimatedMinutes: 50,
      importance: 'High',
    });
    assert.equal(task1Res.ok, true);
    if (!task1Res.ok) return;

    const task2Res = addTask(task1Res.tasks, t3.subjects, {
      title: 'TCP Handshake Quiz Prep',
      subjectId: networksId,
      type: 'Quiz',
      dueDate: '2026-12-06', // 2 days out
      estimatedMinutes: 40,
      importance: 'Medium',
    });
    assert.equal(task2Res.ok, true);
    if (!task2Res.ok) return;

    const task3Res = addTask(task2Res.tasks, t3.subjects, {
      title: 'Matrix Proofs Reading',
      subjectId: algebraId,
      type: 'Study Task',
      dueDate: '2026-12-12', // 8 days out
      estimatedMinutes: 45,
      importance: 'Low',
    });
    assert.equal(task3Res.ok, true);
    if (!task3Res.ok) return;

    assert.equal(saveTasks(task3Res.tasks), true);

    // Step 11: Enter 120 available study minutes
    const budgetCheck = validateAvailableMinutes('120');
    assert.equal(budgetCheck.ok, true);
    if (!budgetCheck.ok) return;
    assert.equal(budgetCheck.minutes, 120);

    // Step 12-14: Generate daily plan, verify order, and verify allocated <= 120
    const initialPlan = generateDailyPlan({
      subjects: t3.subjects,
      tasks: task3Res.tasks,
      availableMinutes: budgetCheck.minutes,
      todayIso: TODAY,
    });
    assert.equal(saveDailyPlan(initialPlan), true);

    assert.equal(initialPlan.items.length, 2); // 50 + 40 = 90 min fits; adding 45 would reach 135 > 120
    assert.equal(initialPlan.unscheduledTasks.length, 1);
    assert.equal(initialPlan.totalAllocatedMinutes, 90);
    assert.ok(initialPlan.totalAllocatedMinutes <= initialPlan.availableMinutes);
    assert.equal(initialPlan.items[0].taskId, task3Res.tasks[0].id);
    assert.equal(initialPlan.items[1].taskId, task3Res.tasks[1].id);
    assert.equal(initialPlan.unscheduledTasks[0].taskId, task3Res.tasks[2].id);

    // Steps 15-16: Simulate browser refresh and confirm persistence
    const restoredSubjects = loadSubjects();
    const restoredTasks = loadTasks();
    const restoredPlan = loadDailyPlan();

    assert.equal(restoredSubjects.length, 2);
    assert.equal(restoredSubjects[0].topics.length, 2);
    assert.equal(restoredSubjects[1].topics.length, 1);
    assert.equal(restoredTasks.length, 3);
    assert.deepEqual(restoredPlan, initialPlan);

    // Step 17: Regenerate plan using restored data (and also verify deterministic idempotency)
    const regeneratedPlan = generateDailyPlan({
      subjects: restoredSubjects,
      tasks: restoredTasks,
      availableMinutes: restoredPlan.availableMinutes,
      todayIso: TODAY,
    });

    assert.deepEqual(
      regeneratedPlan.items.map((item) => item.taskId),
      initialPlan.items.map((item) => item.taskId),
    );
    assert.equal(regeneratedPlan.totalAllocatedMinutes, 90);
    assert.ok(regeneratedPlan.totalAllocatedMinutes <= 120);
  });
});

test('QA Part 2: functional edits, deletions, validation boundaries, and plan reconciliation', () => {
  withSimulatedBrowserStorage(() => {
    const added = addSubject([], 'Mathematics');
    assert.equal(added.ok, true);
    if (!added.ok) return;

    const subjectId = added.subjects[0].id;
    const renamed = updateSubjectName(added.subjects, subjectId, 'Discrete Mathematics');
    assert.equal(renamed.ok, true);
    if (!renamed.ok) return;
    assert.equal(renamed.subjects[0].name, 'Discrete Mathematics');

    const withTopic = addTopicToSubject(renamed.subjects, subjectId, 'Graph Theory', 'Low');
    assert.equal(withTopic.ok, true);
    if (!withTopic.ok) return;

    const updatedConf = updateTopicConfidence(
      withTopic.subjects,
      subjectId,
      withTopic.subjects[0].topics[0].id,
      'High',
    );
    assert.equal(updatedConf.ok, true);
    if (!updatedConf.ok) return;
    assert.equal(updatedConf.subjects[0].topics[0].confidence, 'High');

    // Invalid date (Feb 30) & invalid duration (0 / decimal) rejected
    const badDate = addTask([], updatedConf.subjects, {
      title: 'Graph Homework',
      subjectId,
      type: 'Assignment',
      dueDate: '2026-02-30',
      estimatedMinutes: 30,
      importance: 'Medium',
    });
    assert.equal(badDate.ok, false);

    const badDuration = addTask([], updatedConf.subjects, {
      title: 'Graph Homework',
      subjectId,
      type: 'Assignment',
      dueDate: '2026-12-08',
      estimatedMinutes: 0,
      importance: 'Medium',
    });
    assert.equal(badDuration.ok, false);

    const badAvailableZero = validateAvailableMinutes('0');
    const badAvailableDecimal = validateAvailableMinutes('45.5');
    assert.equal(badAvailableZero.ok, false);
    assert.equal(badAvailableDecimal.ok, false);

    // Create, edit, and delete task with plan reconciliation
    const created = addTask([], updatedConf.subjects, {
      title: 'Trees Worksheet',
      subjectId,
      type: 'Assignment',
      dueDate: '2026-12-08',
      estimatedMinutes: 30,
      importance: 'Medium',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const taskId = created.tasks[0].id;
    const edited = updateTask(created.tasks, updatedConf.subjects, taskId, {
      title: 'Trees & Traversal Worksheet',
      subjectId,
      type: 'Study Task',
      dueDate: '2026-12-07',
      estimatedMinutes: 45,
      importance: 'High',
    });
    assert.equal(edited.ok, true);
    if (!edited.ok) return;
    assert.equal(edited.tasks[0].estimatedMinutes, 45);
    assert.equal(edited.tasks[0].type, 'Study Task');

    const plan = generateDailyPlan({
      subjects: updatedConf.subjects,
      tasks: edited.tasks,
      availableMinutes: 60,
      todayIso: '2026-12-04',
    });
    assert.equal(plan.items.length, 1);

    const afterDelete = deleteTask(edited.tasks, taskId);
    assert.equal(afterDelete.ok, true);
    if (!afterDelete.ok) return;

    const reconciled = reconcilePlanWithTasks(plan, afterDelete.tasks);
    assert.equal(reconciled.items.length, 0);
    assert.equal(reconciled.totalAllocatedMinutes, 0);
  });
});
