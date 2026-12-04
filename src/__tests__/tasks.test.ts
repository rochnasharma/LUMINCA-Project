import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTasks, saveTasks, STORAGE_KEYS } from '../lib/storage.ts';
import {
  addTask,
  deleteTask,
  filterTasks,
  getDeadlineInfo,
  sortTasksByDeadline,
  summarizeTasks,
  updateTask,
} from '../lib/tasks.ts';
import type { AcademicTask, Subject } from '../types/study.ts';

const SAMPLE_SUBJECTS: Subject[] = [
  { id: 'sub-dsa', name: 'Data Structures', topics: [] },
  { id: 'sub-math', name: 'Linear Algebra', topics: [] },
];

test('Tasks CRUD: create, edit, delete tasks linked strictly to subjects', () => {
  const created1 = addTask([], SAMPLE_SUBJECTS, {
    title: 'Implement Binary Search Tree',
    subjectId: 'sub-dsa',
    type: 'Assignment',
    dueDate: '2026-12-05',
    estimatedMinutes: '60',
    importance: 'High',
  });
  assert.equal(created1.ok, true);
  if (!created1.ok) return;

  assert.equal(created1.tasks.length, 1);
  assert.equal('topicId' in created1.tasks[0], false);
  assert.equal(created1.tasks[0].subjectId, 'sub-dsa');
  assert.equal(created1.tasks[0].estimatedMinutes, 60);

  const created2 = addTask(created1.tasks, SAMPLE_SUBJECTS, {
    title: 'Matrix Determinants Quiz',
    subjectId: 'sub-math',
    type: 'Quiz',
    dueDate: '2026-12-04',
    estimatedMinutes: 30,
    importance: 'Medium',
  });
  assert.equal(created2.ok, true);
  if (!created2.ok) return;

  // Verify sorting puts earlier due date first
  const sorted = sortTasksByDeadline(created2.tasks);
  assert.deepEqual(
    sorted.map((t) => t.title),
    ['Matrix Determinants Quiz', 'Implement Binary Search Tree'],
  );

  // Edit first task
  const taskId = created2.tasks[0].id;
  const edited = updateTask(created2.tasks, SAMPLE_SUBJECTS, taskId, {
    title: 'Implement AVL & BST',
    subjectId: 'sub-dsa',
    type: 'Study Task',
    dueDate: '2026-12-06',
    estimatedMinutes: 75,
    importance: 'Low',
  });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  const updatedRecord = edited.tasks.find((t) => t.id === taskId);
  assert.ok(updatedRecord);
  assert.equal(updatedRecord.title, 'Implement AVL & BST');
  assert.equal(updatedRecord.type, 'Study Task');
  assert.equal(updatedRecord.estimatedMinutes, 75);
  assert.equal(updatedRecord.importance, 'Low');

  // Delete task
  const removed = deleteTask(edited.tasks, taskId);
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  assert.equal(removed.tasks.length, 1);
  assert.equal(removed.tasks[0].title, 'Matrix Determinants Quiz');
});

test('Task validation: rejects invalid inputs, bad dates, non-positive durations, and accidental duplicates', () => {
  const validBase = {
    title: 'Problem Set 1',
    subjectId: 'sub-math',
    type: 'Assignment',
    dueDate: '2026-12-05',
    estimatedMinutes: 45,
    importance: 'High',
  };

  // Blank title
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, title: '   ' }).ok,
    false,
  );
  // Missing / unknown subject
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, subjectId: '' }).ok,
    false,
  );
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, subjectId: 'unknown' }).ok,
    false,
  );
  // Invalid task type
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, type: 'Exam' }).ok,
    false,
  );
  // Invalid calendar dates
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, dueDate: '' }).ok,
    false,
  );
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, dueDate: '2026-02-30' }).ok,
    false,
  );
  // Invalid durations (zero, negative, decimal, non-numeric)
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, estimatedMinutes: 0 }).ok,
    false,
  );
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, estimatedMinutes: -20 }).ok,
    false,
  );
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, estimatedMinutes: 12.5 }).ok,
    false,
  );
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, estimatedMinutes: 'abc' }).ok,
    false,
  );
  // Invalid importance
  assert.equal(
    addTask([], SAMPLE_SUBJECTS, { ...validBase, importance: 'Urgent' }).ok,
    false,
  );

  // Duplicate accidental submission check
  const added = addTask([], SAMPLE_SUBJECTS, validBase);
  assert.equal(added.ok, true);
  if (!added.ok) return;

  const dup = addTask(added.tasks, SAMPLE_SUBJECTS, {
    ...validBase,
    title: '  problem   set 1 ',
  });
  assert.equal(dup.ok, false);

  // Different due date or type is permitted
  const differentDate = addTask(added.tasks, SAMPLE_SUBJECTS, {
    ...validBase,
    dueDate: '2026-12-06',
  });
  assert.equal(differentDate.ok, true);
});

test('Deadline indicators: handles past due, today, tomorrow, and upcoming clearly', () => {
  const today = '2026-12-03';
  const overdue = getDeadlineInfo('2026-12-01', today);
  assert.equal(overdue.isPastDue, true);
  assert.equal(overdue.tone, 'overdue');
  assert.equal(overdue.label, 'Overdue by 2 days');

  const dueToday = getDeadlineInfo('2026-12-03', today);
  assert.equal(dueToday.isPastDue, false);
  assert.equal(dueToday.tone, 'today');
  assert.equal(dueToday.label, 'Due today');

  const dueTomorrow = getDeadlineInfo('2026-12-04', today);
  assert.equal(dueTomorrow.tone, 'soon');
  assert.equal(dueTomorrow.label, 'Due tomorrow');
});

test('Task persistence: saveTasks and loadTasks round-trip cleanly via localStorage', () => {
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
    const sample: AcademicTask[] = [
      {
        id: 'task-1',
        title: 'Graph Theory Sheet',
        subjectId: 'sub-math',
        type: 'Assignment',
        dueDate: '2026-12-05',
        estimatedMinutes: 50,
        importance: 'High',
      },
    ];

    saveTasks(sample);
    assert.ok(store.has(STORAGE_KEYS.tasks));
    assert.deepEqual(loadTasks(), sample);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
});

test('Task filtering and KPI summary compute accurate subsets and study loads', () => {
  const tasks: AcademicTask[] = [
    {
      id: 't1',
      title: 'Calculus Worksheet',
      subjectId: 'sub-math',
      type: 'Assignment',
      dueDate: '2026-12-06',
      estimatedMinutes: 60,
      importance: 'High',
    },
    {
      id: 't2',
      title: 'Tree Traversal Quiz Prep',
      subjectId: 'sub-dsa',
      type: 'Quiz',
      dueDate: '2026-12-10',
      estimatedMinutes: 30,
      importance: 'Medium',
    },
    {
      id: 't3',
      title: 'Matrix Proofs Reading',
      subjectId: 'sub-math',
      type: 'Study Task',
      dueDate: '2026-12-20',
      estimatedMinutes: 45,
      importance: 'Low',
    },
  ];
  const subjectNames = new Map(SAMPLE_SUBJECTS.map((s) => [s.id, s.name]));

  assert.equal(filterTasks(tasks, 'All', '', subjectNames).length, 3);
  assert.deepEqual(
    filterTasks(tasks, 'High', '', subjectNames).map((t) => t.id),
    ['t1'],
  );
  assert.deepEqual(
    filterTasks(tasks, 'All', 'linear', subjectNames).map((t) => t.id),
    ['t1', 't3'],
  );

  const summary = summarizeTasks(tasks, '2026-12-04');
  assert.equal(summary.activeCount, 3);
  assert.equal(summary.dueThisWeekCount, 2); // Dec 6 (+2d) and Dec 10 (+6d); Dec 20 is +16d
  assert.equal(summary.highImportanceCount, 1);
  assert.equal(summary.totalEstimatedMinutes, 135);
});
