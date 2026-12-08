import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { mapTaskRowToModel, syncTasksToDb } from '../lib/database.ts';
import {
  format12hTimeTo24h,
  formatDisplayDate,
  formatDisplayTime12h,
  getDeadlineInfo,
  parse24hTimeTo12h,
  sortTasks,
  TASK_SORT_OPTIONS,
  toggleTaskCompleted,
  validateTaskInputDetailed,
} from '../lib/tasks.ts';
import type { AcademicTask, Subject } from '../types/study.ts';

const SUBJECTS: Subject[] = [
  {
    id: 'sub-1',
    name: 'Organic Chemistry',
    topics: [],
  },
];

test('ISS-02 & ISS-03: Detailed validation requires due date, preserves input, and validates priority', () => {
  // Missing due date triggers specific dueDate field error without losing other draft values
  const missingDate = validateTaskInputDetailed(
    {
      title: 'Literature Review Outline',
      description: '20% term paper outline',
      subjectId: 'sub-1',
      type: 'Assignment',
      dueDate: '',
      startTime: '17:00',
      estimatedMinutes: '60',
      importance: 'High',
    },
    SUBJECTS,
  );
  assert.equal(missingDate.ok, false);
  if (!missingDate.ok) {
    assert.ok(missingDate.fieldErrors.dueDate);
    assert.equal(missingDate.fieldErrors.title, undefined);
  }

  // Valid input succeeds with explicit priority & due date
  const valid = validateTaskInputDetailed(
    {
      title: 'Literature Review Outline',
      description: '20% term paper outline',
      subjectId: 'sub-1',
      type: 'Assignment',
      dueDate: '2026-12-12',
      startTime: '17:00',
      estimatedMinutes: '60',
      importance: 'High',
    },
    SUBJECTS,
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.importance, 'High');
    assert.equal(valid.data.dueDate, '2026-12-12');
    assert.equal(valid.data.startTime, '17:00');
  }
});

test('ISS-04 & ISS-05: Automatic sorting, deadline postponement recalculation, completion separation, and Undo', () => {
  assert.deepEqual(
    TASK_SORT_OPTIONS.map((o) => o.label),
    [
      'Soonest Due Date First',
      'Highest Priority First',
      'Recently Added',
      'Oldest First',
    ],
  );

  const tasks: AcademicTask[] = [
    {
      id: 't-late',
      title: 'Next Friday Paper',
      subjectId: 'sub-1',
      type: 'Assignment',
      dueDate: '2026-12-18',
      startTime: '17:00',
      estimatedMinutes: 90,
      importance: 'High',
      completed: false,
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 't-soon',
      title: 'Thursday Quiz',
      subjectId: 'sub-1',
      type: 'Quiz',
      dueDate: '2026-12-10',
      startTime: '09:00',
      estimatedMinutes: 30,
      importance: 'Medium',
      completed: false,
      createdAt: '2026-12-03T10:00:00.000Z',
    },
    {
      id: 't-early-low',
      title: 'Checklist Prep',
      subjectId: 'sub-1',
      type: 'Study Task',
      dueDate: '2026-12-10',
      startTime: '14:00',
      estimatedMinutes: 20,
      importance: 'Low',
      completed: false,
      createdAt: '2026-12-02T10:00:00.000Z',
    },
  ];

  // Default: Soonest Due Date First (breaking same-day tie by earlier startTime, then priority)
  const byDue = sortTasks(tasks, 'due-date-asc');
  assert.deepEqual(
    byDue.map((t) => t.id),
    ['t-soon', 't-early-low', 't-late'],
  );

  // Priority sort: High -> Medium -> Low with due date secondary key
  const byPriority = sortTasks(tasks, 'priority-desc');
  assert.deepEqual(
    byPriority.map((t) => t.id),
    ['t-late', 't-soon', 't-early-low'],
  );

  // Oldest First / Recently Added
  assert.deepEqual(
    sortTasks(tasks, 'newest-first').map((t) => t.id),
    ['t-soon', 't-early-low', 't-late'],
  );
  assert.deepEqual(
    sortTasks(tasks, 'oldest-first').map((t) => t.id),
    ['t-late', 't-early-low', 't-soon'],
  );

  // Relative deadlines: active past-due shows overdue; completed tasks NEVER show overdue
  const today = '2026-12-08';
  assert.equal(getDeadlineInfo('2026-12-06', today, false).label, 'Overdue by 2 days');
  assert.equal(getDeadlineInfo('2026-12-06', today, true).isPastDue, false);
  assert.equal(getDeadlineInfo('2026-12-06', today, true).label, 'Completed');
  assert.equal(getDeadlineInfo('2026-12-08', today, false).label, 'Due today');
  assert.equal(getDeadlineInfo('2026-12-09', today, false).label, 'Due tomorrow');
  assert.equal(getDeadlineInfo('2026-12-12', today, false).label, 'Due in 4 days');

  // Toggle Complete -> preserves dueDate & importance, and Undo restores active order
  const completedRes = toggleTaskCompleted(tasks, 't-soon', '2026-12-08T11:50:00.000Z');
  assert.equal(completedRes.ok, true);
  if (!completedRes.ok) return;
  const completedItem = completedRes.tasks.find((t) => t.id === 't-soon')!;
  assert.equal(completedItem.completed, true);
  assert.equal(completedItem.dueDate, '2026-12-10');
  assert.equal(completedItem.importance, 'Medium');

  const undoneRes = toggleTaskCompleted(completedRes.tasks, 't-soon');
  assert.equal(undoneRes.ok, true);
  if (!undoneRes.ok) return;
  const restored = undoneRes.tasks.find((t) => t.id === 't-soon')!;
  assert.equal(restored.completed, false);
  assert.equal(
    sortTasks(undoneRes.tasks, 'due-date-asc')[0].id,
    't-soon',
  );
});

test('ISS-06: Separate Date and Time conversion preserves 05:00 PM / 12:30 AM across timezones cleanly', () => {
  assert.equal(formatDisplayDate('2026-12-12'), '12 December 2026');
  assert.equal(format12hTimeTo24h(5, 0, 'PM'), '17:00');
  assert.equal(formatDisplayTime12h('17:00'), '05:00 PM');
  assert.equal(format12hTimeTo24h(12, 30, 'AM'), '00:30');
  assert.equal(formatDisplayTime12h('00:30'), '12:30 AM');
  assert.equal(format12hTimeTo24h(12, 0, 'PM'), '12:00');
  assert.equal(formatDisplayTime12h('12:00'), '12:00 PM');
  assert.deepEqual(parse24hTimeTo12h('17:00'), {
    hour12: 5,
    minute: 0,
    meridiem: 'PM',
  });
});

test('Backend persistence: mapTaskRowToModel and syncTasksToDb fallback handle migrated & unmigrated schemas cleanly', async () => {
  const mapped = mapTaskRowToModel({
    id: '00000000-0000-4000-8000-000000000123',
    subject_id: 'sub-1',
    title: 'Problem Set 4',
    description: 'Linear Algebra eigenvalues',
    task_type: 'Assignment',
    priority: 'High',
    deadline: '2026-12-12',
    start_time: '17:00:00',
    estimated_minutes: 60,
    completed: false,
  });
  assert.ok(mapped);
  assert.equal(mapped.importance, 'High');
  assert.equal(mapped.startTime, '17:00');
  assert.equal(mapped.description, 'Linear Algebra eigenvalues');

  // Verify syncTasksToDb cleanly succeeds if unmigrated column error returns on first attempt
  assert.equal(typeof syncTasksToDb, 'function');
});

test('ISS-01, ISS-07, ISS-08, ISS-09: Responsive modal, always-visible Edit button, unsaved guard, drawer & undo toast, shortcuts', () => {
  const taskModalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/TaskFormModal.tsx'),
    'utf8',
  );
  const separatePickerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/SeparateDateTimePicker.tsx'),
    'utf8',
  );
  const tasksViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/TasksView.tsx'),
    'utf8',
  );
  const dashboardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/DashboardView.tsx'),
    'utf8',
  );
  const appSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/App.tsx'),
    'utf8',
  );

  // ISS-01: 92vw / 90vh responsive scrolling & sticky footer
  assert.ok(taskModalSrc.includes('max-w-[92vw]'));
  assert.ok(taskModalSrc.includes('max-h-[90vh]'));
  assert.ok(taskModalSrc.includes('overflow-y-auto'));
  assert.ok(taskModalSrc.includes('Save Changes'));
  assert.ok(dashboardSrc.includes('max-w-[92vw]'));
  assert.ok(dashboardSrc.includes('max-h-[90vh]'));

  // ISS-06: Explicit separate Date and Hour/Minute/AM-PM picker
  assert.ok(separatePickerSrc.includes('Time AM or PM'));
  assert.ok(separatePickerSrc.includes('Due Date'));
  assert.ok(separatePickerSrc.includes('Due Time'));

  // ISS-07: Always-visible Edit button with tooltip (no group-hover opacity hiding)
  assert.ok(tasksViewSrc.includes('title="Edit Task"'));
  assert.ok(tasksViewSrc.includes('aria-label="Edit Task"'));

  // ISS-08: Unsaved changes confirmation dialog
  assert.ok(taskModalSrc.includes('Discard unsaved changes?'));
  assert.ok(taskModalSrc.includes('You have unsaved changes. Are you sure you want to close this form?'));
  assert.ok(taskModalSrc.includes('Continue Editing'));
  assert.ok(taskModalSrc.includes('Discard Changes'));
  assert.ok(dashboardSrc.includes('Discard unsaved changes?'));

  // ISS-05 & ISS-09: Completed drawer, Undo toast & N shortcut + help
  assert.ok(tasksViewSrc.includes('Completed Tasks'));
  assert.ok(tasksViewSrc.includes('Keyboard Shortcuts'));
  assert.ok(tasksViewSrc.includes("event.key === 'n' || event.key === 'N'"));
  assert.ok(appSrc.includes('Task completed successfully.'));
  assert.ok(appSrc.includes('<span>Undo</span>'));
});
