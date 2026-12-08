import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildCalendarFeed,
  buildMonthGrid,
  buildWeekDays,
  formatMonthYearLabel,
  getUpcomingCalendarSummary,
  shiftMonth,
  validateCalendarEventInput,
} from '../lib/calendar.ts';
import {
  loadCalendarEvents,
  saveCalendarEvents,
} from '../lib/storage.ts';
import type {
  AcademicTask,
  AssignmentRecord,
  CalendarEventRecord,
  ExamRecord,
  Subject,
} from '../types/study.ts';

function withMockStorage(fn: () => void): void {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;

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
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
}

test('Dark and Light theme CSS blocks define --foreground, --text-primary, --text-secondary, and select contrast', () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf8',
  );

  for (const theme of ['dark', 'yellow', 'pink', 'blue', 'lavender']) {
    assert.ok(
      css.includes(`data-luminca-theme='${theme}'`),
      `Missing theme block for ${theme}`,
    );
  }

  // Ensure --foreground is explicitly defined at least 5 times (once per theme)
  const fgDefinitions = css.match(/^\s*--foreground:/gm) ?? [];
  assert.ok(
    fgDefinitions.length >= 5,
    `Expected --foreground defined in all 5 themes, found ${fgDefinitions.length}`,
  );

  assert.ok(css.includes('--text-primary: #ffffff'));
  assert.ok(css.includes('--text-secondary: #b8b8b8'));
  assert.ok(css.includes('select option'));
  assert.ok(css.includes('input::placeholder'));
});

test('Monthly grid layout and month navigation handle boundaries accurately', () => {
  const dec2026 = buildMonthGrid(2026, 11); // December 2026 (monthIndex = 11)
  assert.equal(dec2026.length, 42);

  const inMonthDays = dec2026.filter((c) => c.inCurrentMonth);
  assert.equal(inMonthDays.length, 31);
  assert.equal(inMonthDays[0].iso, '2026-12-01');
  assert.equal(inMonthDays[30].iso, '2026-12-31');

  const next = shiftMonth(2026, 11, 1);
  assert.equal(next.year, 2027);
  assert.equal(next.monthIndex, 0);
  assert.equal(formatMonthYearLabel(next.year, next.monthIndex), 'January 2027');

  const week = buildWeekDays('2026-12-06');
  assert.equal(week.length, 7);
  assert.equal(week[0].iso, '2026-12-06'); // Sunday
  assert.equal(week[6].iso, '2026-12-12'); // Saturday
});

test('Calendar event validation rejects blank titles, bad dates, and inverted times', () => {
  assert.equal(
    validateCalendarEventInput({
      title: '   ',
      date: '2026-12-10',
    }).valid,
    false,
  );
  assert.equal(
    validateCalendarEventInput({
      title: 'Review Session',
      date: '2026-99-99',
    }).valid,
    false,
  );
  assert.equal(
    validateCalendarEventInput({
      title: 'Review Session',
      date: '2026-12-10',
      startTime: '15:00',
      endTime: '14:00',
    }).valid,
    false,
  );
  assert.equal(
    validateCalendarEventInput({
      title: 'Review Session',
      date: '2026-12-10',
      startTime: '14:00',
      endTime: '15:30',
    }).valid,
    true,
  );
});

test('Calendar feed integrates assignments, tasks, exams, and custom events chronologically with zero duplicates', () => {
  const subjects: Subject[] = [
    { id: 'sub-1', name: 'Algorithms', topics: [] },
  ];
  const assignments: AssignmentRecord[] = [
    {
      id: 'assign-1',
      subjectId: 'sub-1',
      title: 'Graph Theory Problem Set',
      description: 'Submit PDF',
      deadline: '2026-12-07',
      estimatedMinutes: 60,
      priority: 'High',
      completed: false,
      createdAt: '2026-12-01T10:00:00Z',
    },
  ];
  const tasks: AcademicTask[] = [
    // Mirrors assignment-1 cleanly without duplicating
    {
      id: 'task-dup',
      subjectId: 'sub-1',
      title: 'Graph Theory Problem Set',
      type: 'Assignment',
      dueDate: '2026-12-07',
      estimatedMinutes: 60,
      importance: 'High',
      completed: false,
    },
    {
      id: 'task-2',
      subjectId: 'sub-1',
      title: 'Revise Dynamic Programming',
      type: 'Study Task',
      dueDate: '2026-12-06',
      estimatedMinutes: 45,
      importance: 'Medium',
      completed: true,
    },
  ];
  const exams: ExamRecord[] = [
    {
      id: 'exam-1',
      subjectId: 'sub-1',
      subjectName: 'Algorithms',
      title: 'Algorithms End-Sem Exam',
      description: 'Hall B',
      examDate: '2026-12-12',
      startTime: '09:30',
      completed: false,
      createdAt: '2026-12-01T09:00:00Z',
    },
  ];
  const customEvents: CalendarEventRecord[] = [
    {
      id: 'cal-1',
      title: 'Morning Focus Block',
      description: 'Timed mock test',
      date: '2026-12-06',
      startTime: '08:00',
      endTime: '09:30',
      category: 'Study Session',
      priority: 'High',
      completed: false,
      createdAt: '2026-12-06T06:00:00Z',
      updatedAt: '2026-12-06T06:00:00Z',
    },
  ];

  const feed = buildCalendarFeed({
    calendarEvents: customEvents,
    tasks,
    assignments,
    exams,
    subjects,
  });

  // 1 custom + 1 assignment (task-dup skipped) + 1 completed task + 1 exam = 4 items
  assert.equal(feed.length, 4);
  assert.equal(feed[0].id, 'event:cal-1');
  assert.equal(feed[1].id, 'task:task-2');
  assert.equal(feed[1].completed, true);
  assert.equal(feed[2].id, 'assignment:assign-1');
  assert.equal(feed[3].id, 'exam:exam-1');

  const upcoming = getUpcomingCalendarSummary(feed, '2026-12-06');
  assert.equal(upcoming.todayEvents.length, 2);
  assert.equal(upcoming.tomorrowEvents.length, 1);
  assert.equal(upcoming.tomorrowEvents[0].title, 'Graph Theory Problem Set');
  assert.equal(upcoming.upcomingExams.length, 1);
  assert.equal(upcoming.upcomingExams[0].title, 'Algorithms End-Sem Exam');
});

test('Calendar events persist per user scope across save/load round-trips', () => {
  withMockStorage(() => {
    const ev: CalendarEventRecord = {
      id: 'cal-user-1',
      title: 'Project Demo Prep',
      description: 'Run slides',
      date: '2026-12-14',
      startTime: '16:00',
      endTime: '17:00',
      category: 'Project',
      priority: 'High',
      completed: false,
      createdAt: '2026-12-06T10:00:00Z',
      updatedAt: '2026-12-06T10:00:00Z',
    };

    assert.equal(saveCalendarEvents([ev], 'user-a'), true);
    assert.equal(loadCalendarEvents('user-a').length, 1);
    assert.equal(loadCalendarEvents('user-b').length, 0);
  });
});
