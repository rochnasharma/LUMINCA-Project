import type {
  AcademicTask,
  AssignmentRecord,
  CalendarEventCategory,
  CalendarEventRecord,
  ExamRecord,
  ImportanceLevel,
  RevisionTaskRecord,
  StudySessionRecord,
  Subject,
} from '../types/study.ts';

export type CalendarViewMode = 'month' | 'week' | 'day';

export type CalendarItemSource =
  | 'event'
  | 'task'
  | 'assignment'
  | 'exam'
  | 'session'
  | 'revision';

export interface CalendarDisplayItem {
  id: string;
  source: CalendarItemSource;
  sourceId: string;
  title: string;
  description: string;
  subjectName?: string;
  date: string; // YYYY-MM-DD
  startTime?: string | null; // HH:mm
  endTime?: string | null; // HH:mm
  category: CalendarEventCategory;
  priority: ImportanceLevel;
  completed: boolean;
  completedAt?: string | null;
  eventRecord?: CalendarEventRecord;
}

export interface MonthCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

export interface WeekDayCell {
  iso: string;
  day: number;
  weekdayShort: string;
  weekdayLong: string;
  monthShort: string;
}

export interface CalendarCategoryMeta {
  id: CalendarEventCategory;
  label: string;
  dotColor: string;
  badgeStyle: {
    bg: string;
    border: string;
    text: string;
  };
}

export const CALENDAR_CATEGORIES: readonly CalendarEventCategory[] = [
  'Assignment',
  'Examination',
  'Study Session',
  'Personal',
  'Project',
  'Other',
];

export const CALENDAR_CATEGORY_META: Record<
  CalendarEventCategory,
  CalendarCategoryMeta
> = {
  Assignment: {
    id: 'Assignment',
    label: 'Assignment',
    dotColor: 'var(--tone-warning-text)',
    badgeStyle: {
      bg: 'var(--tone-warning-bg)',
      border: 'var(--tone-warning-border)',
      text: 'var(--tone-warning-text)',
    },
  },
  Examination: {
    id: 'Examination',
    label: 'Examination',
    dotColor: 'var(--tone-danger-text)',
    badgeStyle: {
      bg: 'var(--tone-danger-bg)',
      border: 'var(--tone-danger-border)',
      text: 'var(--tone-danger-text)',
    },
  },
  'Study Session': {
    id: 'Study Session',
    label: 'Study Session',
    dotColor: 'var(--tone-info-text)',
    badgeStyle: {
      bg: 'var(--tone-info-bg)',
      border: 'var(--tone-info-border)',
      text: 'var(--tone-info-text)',
    },
  },
  Personal: {
    id: 'Personal',
    label: 'Personal',
    dotColor: 'var(--tone-success-text)',
    badgeStyle: {
      bg: 'var(--tone-success-bg)',
      border: 'var(--tone-success-border)',
      text: 'var(--tone-success-text)',
    },
  },
  Project: {
    id: 'Project',
    label: 'Project',
    dotColor: 'var(--tone-violet-text)',
    badgeStyle: {
      bg: 'var(--tone-violet-bg)',
      border: 'var(--tone-violet-border)',
      text: 'var(--tone-violet-text)',
    },
  },
  Other: {
    id: 'Other',
    label: 'Other',
    dotColor: 'var(--tone-gold-text)',
    badgeStyle: {
      bg: 'var(--tone-gold-bg)',
      border: 'var(--tone-gold-border)',
      text: 'var(--tone-gold-text)',
    },
  },
};

export const WEEKDAY_SHORT_NAMES = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

const WEEKDAY_LONG_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_LONG_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const PRIORITY_WEIGHT: Record<ImportanceLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

const CATEGORY_ORDER: Record<CalendarEventCategory, number> = {
  Examination: 0,
  Assignment: 1,
  'Study Session': 2,
  Project: 3,
  Personal: 4,
  Other: 5,
};

export function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
}

export function isValidTimeString(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function parseIsoDateParts(iso: string): {
  year: number;
  monthIndex: number;
  day: number;
} {
  if (!isValidIsoDate(iso)) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      monthIndex: now.getMonth(),
      day: now.getDate(),
    };
  }
  const [year, month, day] = iso.split('-').map(Number);
  return { year, monthIndex: month - 1, day };
}

export function formatIsoDateParts(
  year: number,
  monthIndex: number,
  day: number,
): string {
  const dt = new Date(year, monthIndex, day);
  return `${dt.getFullYear()}-${padTwo(dt.getMonth() + 1)}-${padTwo(dt.getDate())}`;
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const { year, monthIndex, day } = parseIsoDateParts(iso);
  return formatIsoDateParts(year, monthIndex, day + deltaDays);
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  deltaMonths: number,
): { year: number; monthIndex: number } {
  const dt = new Date(year, monthIndex + deltaMonths, 1);
  return { year: dt.getFullYear(), monthIndex: dt.getMonth() };
}

export function formatMonthYearLabel(year: number, monthIndex: number): string {
  const normalized = ((monthIndex % 12) + 12) % 12;
  return `${MONTH_LONG_NAMES[normalized]} ${year}`;
}

export function formatFullDateLabel(iso: string): string {
  const { year, monthIndex, day } = parseIsoDateParts(iso);
  const dt = new Date(year, monthIndex, day);
  const weekday = WEEKDAY_LONG_NAMES[dt.getDay()];
  const month = MONTH_SHORT_NAMES[monthIndex];
  return `${weekday}, ${day} ${month} ${year}`;
}

export function formatShortDateLabel(iso: string): string {
  const { monthIndex, day } = parseIsoDateParts(iso);
  return `${day} ${MONTH_SHORT_NAMES[monthIndex]}`;
}

export function formatTimeDisplay(time?: string | null): string {
  if (!time || !isValidTimeString(time)) return 'All day';
  const [hhRaw, mmRaw] = time.split(':').map(Number);
  const suffix = hhRaw >= 12 ? 'PM' : 'AM';
  const hh = hhRaw % 12 || 12;
  return `${hh}:${padTwo(mmRaw)} ${suffix}`;
}

export function formatTimeRange(
  startTime?: string | null,
  endTime?: string | null,
): string {
  if (!startTime || !isValidTimeString(startTime)) {
    return 'All day';
  }
  if (endTime && isValidTimeString(endTime)) {
    return `${formatTimeDisplay(startTime)} – ${formatTimeDisplay(endTime)}`;
  }
  return formatTimeDisplay(startTime);
}

export function buildMonthGrid(year: number, monthIndex: number): MonthCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 (Sun) .. 6 (Sat)
  const cells: MonthCell[] = [];

  for (let i = 0; i < 42; i++) {
    const dt = new Date(year, monthIndex, 1 - startWeekday + i);
    const iso = formatIsoDateParts(
      dt.getFullYear(),
      dt.getMonth(),
      dt.getDate(),
    );
    cells.push({
      iso,
      day: dt.getDate(),
      inCurrentMonth:
        dt.getFullYear() === year && dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function buildWeekDays(anchorIso: string): WeekDayCell[] {
  const { year, monthIndex, day } = parseIsoDateParts(anchorIso);
  const anchor = new Date(year, monthIndex, day);
  const startOfWeekOffset = -anchor.getDay();
  const days: WeekDayCell[] = [];

  for (let i = 0; i < 7; i++) {
    const dt = new Date(year, monthIndex, day + startOfWeekOffset + i);
    const iso = formatIsoDateParts(
      dt.getFullYear(),
      dt.getMonth(),
      dt.getDate(),
    );
    const weekdayIdx = dt.getDay();
    days.push({
      iso,
      day: dt.getDate(),
      weekdayShort: WEEKDAY_SHORT_NAMES[weekdayIdx],
      weekdayLong: WEEKDAY_LONG_NAMES[weekdayIdx],
      monthShort: MONTH_SHORT_NAMES[dt.getMonth()],
    });
  }

  return days;
}

export interface CalendarEventValidationResult {
  valid: boolean;
  error?: string;
}

export function validateCalendarEventInput(input: {
  title: string;
  date: string;
  startTime?: string | null;
  endTime?: string | null;
}): CalendarEventValidationResult {
  const title = input.title.trim();
  if (!title) {
    return { valid: false, error: 'Event title is required.' };
  }
  if (!isValidIsoDate(input.date)) {
    return { valid: false, error: 'Please select a valid event date.' };
  }
  const start = input.startTime?.trim() ?? '';
  const end = input.endTime?.trim() ?? '';
  if (start && !isValidTimeString(start)) {
    return { valid: false, error: 'Start time must be a valid time (HH:MM).' };
  }
  if (end && !isValidTimeString(end)) {
    return { valid: false, error: 'End time must be a valid time (HH:MM).' };
  }
  if (end && !start) {
    return {
      valid: false,
      error: 'Please enter a start time when setting an end time.',
    };
  }
  if (start && end && end < start) {
    return {
      valid: false,
      error: 'End time must be equal to or after the start time.',
    };
  }
  return { valid: true };
}

export function mapTaskTypeToCalendarCategory(
  type: AcademicTask['type'],
): CalendarEventCategory {
  if (type === 'Assignment') return 'Assignment';
  if (type === 'Quiz') return 'Examination';
  return 'Study Session';
}

export function compareCalendarItems(
  a: CalendarDisplayItem,
  b: CalendarDisplayItem,
): number {
  if (a.date !== b.date) {
    return a.date < b.date ? -1 : 1;
  }

  const aTime = a.startTime && isValidTimeString(a.startTime) ? a.startTime : '99:99';
  const bTime = b.startTime && isValidTimeString(b.startTime) ? b.startTime : '99:99';
  if (aTime !== bTime) {
    return aTime < bTime ? -1 : 1;
  }

  if (a.completed !== b.completed) {
    return a.completed ? 1 : -1;
  }

  const prioDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
  if (prioDiff !== 0) return prioDiff;

  const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (catDiff !== 0) return catDiff;

  return a.title.localeCompare(b.title);
}

/**
 * Merges custom calendar events with existing LUMINCA tasks, assignments, exams,
 * study sessions, and exam revision tasks without creating duplicate entries.
 */
export function buildCalendarFeed(params: {
  calendarEvents: CalendarEventRecord[];
  tasks: AcademicTask[];
  assignments?: AssignmentRecord[];
  exams?: ExamRecord[];
  sessions?: StudySessionRecord[];
  revisionTasks?: RevisionTaskRecord[];
  subjects: Subject[];
}): CalendarDisplayItem[] {
  const subjectNameMap = new Map(params.subjects.map((s) => [s.id, s.name]));
  const examMap = new Map((params.exams ?? []).map((e) => [e.id, e]));
  const items: CalendarDisplayItem[] = [];

  const linkedTaskIds = new Set<string>();
  const linkedAssignmentIds = new Set<string>();
  const linkedExamIds = new Set<string>();

  const taskStatusMap = new Map(
    params.tasks.map((t) => [t.id, Boolean(t.completed)]),
  );
  const assignmentStatusMap = new Map(
    (params.assignments ?? []).map((a) => [a.id, Boolean(a.completed)]),
  );
  const examStatusMap = new Map(
    (params.exams ?? []).map((e) => [e.id, Boolean(e.completed)]),
  );

  // 1. Custom user calendar events
  for (const ev of params.calendarEvents) {
    if (!isValidIsoDate(ev.date)) continue;
    if (ev.linkedTaskId) linkedTaskIds.add(ev.linkedTaskId);
    if (ev.linkedAssignmentId) linkedAssignmentIds.add(ev.linkedAssignmentId);
    if (ev.linkedExamId) linkedExamIds.add(ev.linkedExamId);

    const syncedCompleted = ev.linkedTaskId
      ? (taskStatusMap.get(ev.linkedTaskId) ?? ev.completed)
      : ev.linkedAssignmentId
        ? (assignmentStatusMap.get(ev.linkedAssignmentId) ?? ev.completed)
        : ev.linkedExamId
          ? (examStatusMap.get(ev.linkedExamId) ?? ev.completed)
          : ev.completed;

    items.push({
      id: `event:${ev.id}`,
      source: 'event',
      sourceId: ev.id,
      title: ev.title,
      description: ev.description,
      date: ev.date,
      startTime: ev.startTime ?? null,
      endTime: ev.endTime ?? null,
      category: ev.category,
      priority: ev.priority,
      completed: syncedCompleted,
      completedAt: ev.completedAt ?? null,
      eventRecord: { ...ev, completed: syncedCompleted },
    });
  }

  // Track (normalizedTitle + date + category) signatures from custom events & tasks
  // to avoid duplicates when records mirror across assignments and tasks.
  const assignmentSigs = new Set<string>();

  // 2. Integrated Assignments (dedicated assignments panel)
  for (const assign of params.assignments ?? []) {
    if (!isValidIsoDate(assign.deadline)) continue;
    const sig = `${assign.deadline}:${assign.title.trim().toLowerCase()}`;
    assignmentSigs.add(sig);
    if (linkedAssignmentIds.has(assign.id)) continue;

    const subjectName = subjectNameMap.get(assign.subjectId) || undefined;
    items.push({
      id: `assignment:${assign.id}`,
      source: 'assignment',
      sourceId: assign.id,
      title: assign.title,
      description:
        assign.description ||
        `Assignment deadline · ~${assign.estimatedMinutes} min estimated`,
      subjectName,
      date: assign.deadline,
      startTime: null,
      endTime: null,
      category: 'Assignment',
      priority: assign.priority,
      completed: Boolean(assign.completed),
      completedAt: assign.completedAt ?? null,
    });
  }

  // 3. Integrated Academic Tasks (skip duplicates if already linked to a calendar event or mirrored assignment)
  for (const task of params.tasks) {
    if (!isValidIsoDate(task.dueDate)) continue;
    if (linkedTaskIds.has(task.id)) continue;
    const sig = `${task.dueDate}:${task.title.trim().toLowerCase()}`;
    if (task.type === 'Assignment' && assignmentSigs.has(sig)) continue;

    const subjectName = subjectNameMap.get(task.subjectId) || undefined;
    items.push({
      id: `task:${task.id}`,
      source: 'task',
      sourceId: task.id,
      title: task.title,
      description:
        task.description?.trim() ||
        `${task.type}${task.category ? ` · ${task.category}` : ''} · ${task.estimatedMinutes} min estimated`,
      subjectName,
      date: task.dueDate,
      startTime: task.startTime ?? null,
      endTime: null,
      category: mapTaskTypeToCalendarCategory(task.type),
      priority: task.importance,
      completed: Boolean(task.completed),
      completedAt: task.completedAt ?? null,
    });
  }

  // 4. Integrated Examinations
  for (const exam of params.exams ?? []) {
    if (!isValidIsoDate(exam.examDate)) continue;
    if (linkedExamIds.has(exam.id)) continue;
    const subjectName =
      exam.subjectName || subjectNameMap.get(exam.subjectId) || undefined;

    items.push({
      id: `exam:${exam.id}`,
      source: 'exam',
      sourceId: exam.id,
      title: exam.title,
      description: [
        exam.examType,
        exam.location ? `Room: ${exam.location}` : '',
        exam.description,
      ]
        .filter(Boolean)
        .join(' · '),
      subjectName,
      date: exam.examDate,
      startTime: exam.startTime ?? null,
      endTime: null,
      category: 'Examination',
      priority: exam.priority ?? 'High',
      completed: Boolean(exam.completed),
      completedAt: exam.completedAt ?? null,
    });
  }

  // 5. Integrated Study Sessions
  for (const session of params.sessions ?? []) {
    if (!isValidIsoDate(session.dateIso)) continue;
    const subjectName = subjectNameMap.get(session.subjectId) || undefined;
    items.push({
      id: `session:${session.id}`,
      source: 'session',
      sourceId: session.id,
      title: session.title,
      description: `${session.kind} session · ${session.minutes} min`,
      subjectName,
      date: session.dateIso,
      startTime: session.startTime ?? null,
      endTime: session.endTime ?? null,
      category: 'Study Session',
      priority: 'Medium',
      completed: session.completed ?? true,
      completedAt: session.completedAt,
    });
  }

  // 6. Exam Revision Tasks
  for (const rev of params.revisionTasks ?? []) {
    if (!isValidIsoDate(rev.plannedDate)) continue;
    const parentExam = examMap.get(rev.examId);
    const subjectName = parentExam
      ? parentExam.subjectName ||
        subjectNameMap.get(parentExam.subjectId) ||
        undefined
      : undefined;
    items.push({
      id: `revision:${rev.id}`,
      source: 'revision',
      sourceId: rev.id,
      title: rev.topic,
      description: [
        parentExam ? `Revision for ${parentExam.title}` : 'Exam revision task',
        rev.notes,
      ]
        .filter(Boolean)
        .join(' · '),
      subjectName,
      date: rev.plannedDate,
      startTime: null,
      endTime: null,
      category: 'Study Session',
      priority: parentExam?.priority ?? 'Medium',
      completed: Boolean(rev.completed),
      completedAt: rev.completed ? rev.createdAt : null,
    });
  }

  return items.sort(compareCalendarItems);
}

export interface UpcomingCalendarSummary {
  todayEvents: CalendarDisplayItem[];
  tomorrowEvents: CalendarDisplayItem[];
  upcomingDeadlines: CalendarDisplayItem[];
  upcomingExams: CalendarDisplayItem[];
}

export function getUpcomingCalendarSummary(
  items: CalendarDisplayItem[],
  todayIso: string,
): UpcomingCalendarSummary {
  const tomorrowIso = shiftIsoDate(todayIso, 1);

  const todayEvents = items.filter((item) => item.date === todayIso);
  const tomorrowEvents = items.filter((item) => item.date === tomorrowIso);

  const upcomingDeadlines = items
    .filter(
      (item) =>
        !item.completed &&
        item.date >= todayIso &&
        (item.category === 'Assignment' ||
          item.category === 'Project' ||
          item.source === 'task'),
    )
    .slice(0, 8);

  const upcomingExams = items
    .filter(
      (item) =>
        !item.completed &&
        item.date >= todayIso &&
        (item.category === 'Examination' || item.source === 'exam'),
    )
    .slice(0, 6);

  return {
    todayEvents,
    tomorrowEvents,
    upcomingDeadlines,
    upcomingExams,
  };
}
