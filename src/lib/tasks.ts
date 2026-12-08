import type {
  AcademicTask,
  AlarmSoundId,
  ImportanceLevel,
  Subject,
  TaskType,
} from '../types/study.ts';
import { ALARM_SOUNDS, DEFAULT_ALARM_SOUND } from './sound.ts';
import { normalizeLabel } from './subjects.ts';

export const TASK_TYPES: readonly TaskType[] = ['Assignment', 'Quiz', 'Study Task'];
export const IMPORTANCE_LEVELS: readonly ImportanceLevel[] = ['Low', 'Medium', 'High'];

export const TASK_TIMER_PRESETS: readonly number[] = [5, 10, 15, 25, 30, 45, 60];

export const TASK_CATEGORIES: readonly string[] = [
  'General',
  'Coursework',
  'Project',
  'Reading',
  'Problem Set',
  'Exam Prep',
];

export interface TaskInput {
  title: string;
  description?: string;
  subjectId: string;
  type: string;
  category?: string;
  dueDate: string;
  startTime?: string;
  estimatedMinutes: number | string;
  importance: string;
  timerEnabled?: boolean;
  timerDurationMinutes?: number | string;
  timerAlarmSound?: AlarmSoundId;
}

export type TaskActionResult =
  | { ok: true; tasks: AcademicTask[] }
  | { ok: false; error: string };

export interface TaskFieldErrors {
  title?: string;
  subjectId?: string;
  dueDate?: string;
  startTime?: string;
  estimatedMinutes?: string;
  timerDurationMinutes?: string;
}

export type TaskSortOption =
  | 'due-date-asc'
  | 'priority-desc'
  | 'newest-first'
  | 'oldest-first';

export const TASK_SORT_OPTIONS: readonly {
  id: TaskSortOption;
  label: string;
}[] = [
  { id: 'due-date-asc', label: 'Soonest Due Date First' },
  { id: 'priority-desc', label: 'Highest Priority First' },
  { id: 'newest-first', label: 'Recently Added' },
  { id: 'oldest-first', label: 'Oldest First' },
];

export interface DeadlineInfo {
  label: string;
  isPastDue: boolean;
  tone: 'overdue' | 'today' | 'soon' | 'upcoming';
}

function createId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

function toUtcTimestamp(isoDate: string): number {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  return Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
}

export function getCalendarDayDiff(
  dueDate: string,
  todayIso = getTodayIsoDate(),
): number {
  const msPerDay = 86_400_000;
  return Math.round((toUtcTimestamp(dueDate) - toUtcTimestamp(todayIso)) / msPerDay);
}

export function getDeadlineInfo(
  dueDate: string,
  todayIso = getTodayIsoDate(),
  completed = false,
): DeadlineInfo {
  if (!isValidIsoDate(dueDate)) {
    return { label: 'Invalid date', isPastDue: false, tone: 'upcoming' };
  }

  if (completed) {
    return { label: 'Completed', isPastDue: false, tone: 'upcoming' };
  }

  const diff = getCalendarDayDiff(dueDate, todayIso);
  if (diff < 0) {
    const overdueDays = Math.abs(diff);
    return {
      label: `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`,
      isPastDue: true,
      tone: 'overdue',
    };
  }
  if (diff === 0) {
    return { label: 'Due today', isPastDue: false, tone: 'today' };
  }
  if (diff === 1) {
    return { label: 'Due tomorrow', isPastDue: false, tone: 'soon' };
  }
  if (diff <= 3) {
    return { label: `Due in ${diff} days`, isPastDue: false, tone: 'soon' };
  }
  return { label: `Due in ${diff} days`, isPastDue: false, tone: 'upcoming' };
}

const MONTH_NAMES_FULL = [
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

/**
 * Formats an ISO YYYY-MM-DD date string deterministically without browser UTC shift.
 * Example: "2026-12-12" -> "12 December 2026"
 */
export function formatDisplayDate(isoDate?: string | null): string {
  if (!isoDate || !isValidIsoDate(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthName = MONTH_NAMES_FULL[m - 1] ?? '';
  return `${d} ${monthName} ${y}`;
}

/**
 * Parses 24h "HH:MM" into 12-hour fields without Date object timezone conversion.
 */
export function parse24hTimeTo12h(
  hhmm?: string | null,
): { hour12: number; minute: number; meridiem: 'AM' | 'PM' } | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm.trim())) return null;
  const [hStr, mStr] = hhmm.trim().split(':');
  const h24 = Number(hStr);
  const minute = Number(mStr);
  if (
    !Number.isInteger(h24) ||
    !Number.isInteger(minute) ||
    h24 < 0 ||
    h24 > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  const meridiem: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, meridiem };
}

/**
 * Converts 12-hour AM/PM fields back into strict 24h "HH:MM" string.
 */
export function format12hTimeTo24h(
  hour12: number,
  minute: number,
  meridiem: 'AM' | 'PM',
): string {
  const safeHour12 = Math.max(1, Math.min(12, Math.floor(hour12)));
  const safeMin = Math.max(0, Math.min(59, Math.floor(minute)));
  let h24 = safeHour12 % 12;
  if (meridiem === 'PM') {
    h24 += 12;
  }
  return `${String(h24).padStart(2, '0')}:${String(safeMin).padStart(2, '0')}`;
}

/**
 * Formats 24h "HH:MM" consistently with AM/PM across all timezones (e.g. "17:00" -> "05:00 PM").
 */
export function formatDisplayTime12h(hhmm?: string | null): string {
  const parsed = parse24hTimeTo12h(hhmm);
  if (!parsed) return '';
  return `${String(parsed.hour12).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')} ${parsed.meridiem}`;
}

export function validateTaskInputDetailed(
  input: TaskInput,
  subjects: Subject[],
):
  | { ok: true; data: Omit<AcademicTask, 'id'> }
  | { ok: false; error: string; fieldErrors: TaskFieldErrors } {
  const fieldErrors: TaskFieldErrors = {};

  const title = normalizeLabel(input.title);
  if (!title) {
    fieldErrors.title = 'Task title is required.';
  }

  if (
    !input.subjectId ||
    !subjects.some((subject) => subject.id === input.subjectId)
  ) {
    fieldErrors.subjectId = 'Select a valid subject.';
  }

  const dueDate = input.dueDate.trim();
  if (!dueDate) {
    fieldErrors.dueDate = 'Please select a due date for this task.';
  } else if (!isValidIsoDate(dueDate)) {
    fieldErrors.dueDate = 'Enter a valid due date.';
  }

  const rawMinutes =
    typeof input.estimatedMinutes === 'string'
      ? input.estimatedMinutes.trim()
      : String(input.estimatedMinutes);
  const parsedMinutes = rawMinutes === '' ? NaN : Number(rawMinutes);
  if (
    !Number.isFinite(parsedMinutes) ||
    !Number.isInteger(parsedMinutes) ||
    parsedMinutes <= 0
  ) {
    fieldErrors.estimatedMinutes =
      'Expected duration must be a positive whole number of minutes.';
  }

  const rawStartTime =
    typeof input.startTime === 'string' ? input.startTime.trim() : '';
  if (rawStartTime && !parse24hTimeTo12h(rawStartTime)) {
    fieldErrors.startTime = 'Enter a valid due time (HH:MM).';
  }

  const timerEnabled = Boolean(input.timerEnabled);
  let timerDurationSeconds: number | undefined;
  let timerAlarmSound: AlarmSoundId | undefined;

  if (timerEnabled) {
    const rawTimerMin =
      input.timerDurationMinutes !== undefined
        ? String(input.timerDurationMinutes).trim()
        : String(parsedMinutes);
    const parsedTimerMin = rawTimerMin === '' ? NaN : Number(rawTimerMin);
    if (
      !Number.isFinite(parsedTimerMin) ||
      !Number.isInteger(parsedTimerMin) ||
      parsedTimerMin < 1 ||
      parsedTimerMin > 600
    ) {
      fieldErrors.timerDurationMinutes =
        'Timer duration must be between 1 and 600 minutes.';
    } else {
      timerDurationSeconds = parsedTimerMin * 60;
      timerAlarmSound = ALARM_SOUNDS.some((a) => a.id === input.timerAlarmSound)
        ? input.timerAlarmSound
        : DEFAULT_ALARM_SOUND;
    }
  }

  const firstError =
    fieldErrors.title ??
    fieldErrors.dueDate ??
    fieldErrors.subjectId ??
    fieldErrors.estimatedMinutes ??
    fieldErrors.startTime ??
    fieldErrors.timerDurationMinutes;

  if (firstError) {
    return { ok: false, error: firstError, fieldErrors };
  }

  if (!TASK_TYPES.includes(input.type as TaskType)) {
    return {
      ok: false,
      error: 'Select a valid task type.',
      fieldErrors: {},
    };
  }

  if (!IMPORTANCE_LEVELS.includes(input.importance as ImportanceLevel)) {
    return {
      ok: false,
      error: 'Select a valid priority level.',
      fieldErrors: {},
    };
  }

  const category =
    typeof input.category === 'string' && normalizeLabel(input.category)
      ? normalizeLabel(input.category)
      : undefined;

  const description =
    typeof input.description === 'string' && input.description.trim()
      ? input.description.trim()
      : undefined;

  const startTime = rawStartTime || null;

  return {
    ok: true,
    data: {
      title,
      ...(description ? { description } : {}),
      subjectId: input.subjectId,
      type: input.type as TaskType,
      ...(category ? { category } : {}),
      dueDate,
      startTime,
      estimatedMinutes: parsedMinutes,
      importance: input.importance as ImportanceLevel,
      timerEnabled,
      ...(timerEnabled && timerDurationSeconds
        ? {
            timerDurationSeconds,
            timerRemainingSeconds: timerDurationSeconds,
            timerStatus: 'idle' as const,
            timerStartedAt: null,
            timerCompletedAt: null,
            timerAlarmSound,
          }
        : {}),
    },
  };
}

function validateTaskInput(
  input: TaskInput,
  subjects: Subject[],
):
  | { ok: true; data: Omit<AcademicTask, 'id'> }
  | { ok: false; error: string } {
  const res = validateTaskInputDetailed(input, subjects);
  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return { ok: true, data: res.data };
}

function isDuplicateTask(
  tasks: AcademicTask[],
  candidate: Omit<AcademicTask, 'id'>,
  excludeTaskId?: string,
): boolean {
  const normalizedTitle = normalizeLabel(candidate.title).toLowerCase();
  return tasks.some(
    (task) =>
      task.id !== excludeTaskId &&
      normalizeLabel(task.title).toLowerCase() === normalizedTitle &&
      task.subjectId === candidate.subjectId &&
      task.type === candidate.type &&
      task.dueDate === candidate.dueDate,
  );
}

export function addTask(
  tasks: AcademicTask[],
  subjects: Subject[],
  input: TaskInput,
): TaskActionResult {
  const validated = validateTaskInput(input, subjects);
  if (!validated.ok) {
    return validated;
  }

  if (isDuplicateTask(tasks, validated.data)) {
    return {
      ok: false,
      error:
        'A task with this title, subject, type, and due date already exists.',
    };
  }

  const nextTask: AcademicTask = {
    id: createId(),
    ...validated.data,
    createdAt: new Date().toISOString(),
  };

  return { ok: true, tasks: [...tasks, nextTask] };
}

export function updateTask(
  tasks: AcademicTask[],
  subjects: Subject[],
  taskId: string,
  input: TaskInput,
): TaskActionResult {
  if (!tasks.some((task) => task.id === taskId)) {
    return { ok: false, error: 'Selected task was not found.' };
  }

  const validated = validateTaskInput(input, subjects);
  if (!validated.ok) {
    return validated;
  }

  if (isDuplicateTask(tasks, validated.data, taskId)) {
    return {
      ok: false,
      error:
        'Another task with this title, subject, type, and due date already exists.',
    };
  }

  const nextTasks = tasks.map((task) => {
    if (task.id !== taskId) return task;
    const baseUpdated: AcademicTask = {
      ...task,
      title: validated.data.title,
      description: validated.data.description,
      subjectId: validated.data.subjectId,
      type: validated.data.type,
      category: validated.data.category,
      dueDate: validated.data.dueDate,
      startTime: validated.data.startTime ?? null,
      estimatedMinutes: validated.data.estimatedMinutes,
      importance: validated.data.importance,
    };

    if (!validated.data.timerEnabled) {
      return {
        ...baseUpdated,
        timerEnabled: false,
        timerDurationSeconds: undefined,
        timerRemainingSeconds: undefined,
        timerStatus: 'idle' as const,
        timerStartedAt: null,
        timerCompletedAt: null,
        timerAlarmSound: validated.data.timerAlarmSound ?? task.timerAlarmSound,
      };
    }

    const durationChanged =
      task.timerDurationSeconds !== validated.data.timerDurationSeconds ||
      !task.timerEnabled;

    if (durationChanged) {
      return {
        ...baseUpdated,
        timerEnabled: true,
        timerDurationSeconds: validated.data.timerDurationSeconds,
        timerRemainingSeconds: validated.data.timerDurationSeconds,
        timerStatus: 'idle' as const,
        timerStartedAt: null,
        timerCompletedAt: null,
        timerAlarmSound: validated.data.timerAlarmSound,
      };
    }

    return {
      ...baseUpdated,
      timerEnabled: true,
      timerAlarmSound: validated.data.timerAlarmSound,
    };
  });

  return { ok: true, tasks: nextTasks };
}

export function deleteTask(tasks: AcademicTask[], taskId: string): TaskActionResult {
  if (!tasks.some((task) => task.id === taskId)) {
    return { ok: false, error: 'Selected task was not found.' };
  }

  return {
    ok: true,
    tasks: tasks.filter((task) => task.id !== taskId),
  };
}

const IMPORTANCE_ORDER: Record<ImportanceLevel, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

function compareDueDateAndTime(a: AcademicTask, b: AcademicTask): number {
  const dateCmp = a.dueDate.localeCompare(b.dueDate);
  if (dateCmp !== 0) return dateCmp;

  const timeA = a.startTime?.trim() || '23:59';
  const timeB = b.startTime?.trim() || '23:59';
  return timeA.localeCompare(timeB);
}

export function sortTasks(
  tasks: AcademicTask[],
  sortBy: TaskSortOption = 'due-date-asc',
): AcademicTask[] {
  return [...tasks].sort((a, b) => {
    if (sortBy === 'priority-desc') {
      const impCmp = IMPORTANCE_ORDER[b.importance] - IMPORTANCE_ORDER[a.importance];
      if (impCmp !== 0) return impCmp;
      const dueCmp = compareDueDateAndTime(a, b);
      if (dueCmp !== 0) return dueCmp;
      return a.title.localeCompare(b.title);
    }

    if (sortBy === 'newest-first') {
      const createdA = a.createdAt ?? '';
      const createdB = b.createdAt ?? '';
      if (createdA !== createdB) {
        return createdB.localeCompare(createdA);
      }
      return compareDueDateAndTime(a, b);
    }

    if (sortBy === 'oldest-first') {
      const createdA = a.createdAt ?? '';
      const createdB = b.createdAt ?? '';
      if (createdA !== createdB) {
        return createdA.localeCompare(createdB);
      }
      return compareDueDateAndTime(a, b);
    }

    // Default: 'due-date-asc' (Soonest Due Date First)
    const dueCmp = compareDueDateAndTime(a, b);
    if (dueCmp !== 0) return dueCmp;

    const impCmp = IMPORTANCE_ORDER[b.importance] - IMPORTANCE_ORDER[a.importance];
    if (impCmp !== 0) return impCmp;

    return a.title.localeCompare(b.title);
  });
}

export function sortTasksByDeadline(tasks: AcademicTask[]): AcademicTask[] {
  return sortTasks(tasks, 'due-date-asc');
}

export type TaskImportanceFilter = 'All' | ImportanceLevel;

export function filterTasks(
  tasks: AcademicTask[],
  filter: TaskImportanceFilter,
  query: string,
  subjectNamesById: ReadonlyMap<string, string>,
): AcademicTask[] {
  const normalizedQuery = query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (filter !== 'All' && task.importance !== filter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const subjectName = (subjectNamesById.get(task.subjectId) ?? '').toLowerCase();
    return (
      task.title.toLowerCase().includes(normalizedQuery) ||
      subjectName.includes(normalizedQuery) ||
      task.type.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function summarizeTasks(
  tasks: AcademicTask[],
  todayIso = getTodayIsoDate(),
): {
  activeCount: number;
  dueThisWeekCount: number;
  highImportanceCount: number;
  totalEstimatedMinutes: number;
} {
  let dueThisWeekCount = 0;
  let highImportanceCount = 0;
  let totalEstimatedMinutes = 0;

  for (const task of tasks) {
    totalEstimatedMinutes += task.estimatedMinutes;
    if (task.importance === 'High') {
      highImportanceCount += 1;
    }
    if (isValidIsoDate(task.dueDate) && getCalendarDayDiff(task.dueDate, todayIso) <= 7) {
      dueThisWeekCount += 1;
    }
  }

  return {
    activeCount: tasks.length,
    dueThisWeekCount,
    highImportanceCount,
    totalEstimatedMinutes,
  };
}

export function toggleTaskCompleted(
  tasks: AcademicTask[],
  taskId: string,
  completedAt = new Date().toISOString(),
): TaskActionResult {
  if (!tasks.some((task) => task.id === taskId)) {
    return { ok: false, error: 'Selected task was not found.' };
  }

  const nextTasks = tasks.map((task) => {
    if (task.id !== taskId) return task;
    const nextCompleted = !task.completed;
    return {
      ...task,
      completed: nextCompleted,
      completedAt: nextCompleted ? completedAt : null,
    };
  });

  return { ok: true, tasks: nextTasks };
}

export function shiftIsoDate(isoDate: string, days: number): string {
  if (!isValidIsoDate(isoDate)) {
    return isoDate;
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function postponeTaskByDays(
  tasks: AcademicTask[],
  taskId: string,
  days = 1,
): TaskActionResult {
  if (!tasks.some((task) => task.id === taskId)) {
    return { ok: false, error: 'Selected task was not found.' };
  }

  const nextTasks = tasks.map((task) =>
    task.id === taskId
      ? {
          ...task,
          dueDate: shiftIsoDate(task.dueDate, days),
          postponedCount: (task.postponedCount ?? 0) + 1,
        }
      : task,
  );

  return { ok: true, tasks: nextTasks };
}

// ---------------------------------------------------------------------------
// Reliable Time-Based Task Timer Utilities
// ---------------------------------------------------------------------------

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getTaskTimerDurationSeconds(task: AcademicTask): number {
  if (
    typeof task.timerDurationSeconds === 'number' &&
    Number.isFinite(task.timerDurationSeconds) &&
    task.timerDurationSeconds > 0
  ) {
    return Math.round(task.timerDurationSeconds);
  }
  return Math.max(60, Math.round(task.estimatedMinutes * 60));
}

/**
 * Computes exact remaining seconds from wall-clock elapsed time since timerStartedAt
 * so page navigation, tab backgrounding, and reloads never lose countdown accuracy.
 */
export function computeTaskTimerRemainingSeconds(
  task: AcademicTask,
  nowMs = Date.now(),
): number {
  const duration = getTaskTimerDurationSeconds(task);
  const status = task.timerStatus ?? 'idle';

  if (status === 'completed') {
    return 0;
  }

  const baseRemaining =
    typeof task.timerRemainingSeconds === 'number' &&
    Number.isFinite(task.timerRemainingSeconds) &&
    task.timerRemainingSeconds >= 0
      ? Math.min(duration, Math.round(task.timerRemainingSeconds))
      : duration;

  if (
    status === 'running' &&
    typeof task.timerStartedAt === 'number' &&
    Number.isFinite(task.timerStartedAt)
  ) {
    const deadlineMs = task.timerStartedAt + baseRemaining * 1000;
    const msLeft = deadlineMs - nowMs;
    if (msLeft <= 0) {
      return 0;
    }
    return Math.min(duration, Math.ceil(msLeft / 1000));
  }

  return baseRemaining;
}

export function getTaskTimerProgress(
  task: AcademicTask,
  nowMs = Date.now(),
): number {
  const duration = getTaskTimerDurationSeconds(task);
  if (duration <= 0) return 0;
  const remaining = computeTaskTimerRemainingSeconds(task, nowMs);
  return Math.max(0, Math.min(1, (duration - remaining) / duration));
}

export function startOrResumeTaskTimer(
  tasks: AcademicTask[],
  taskId: string,
  nowMs = Date.now(),
): AcademicTask[] {
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    const duration = getTaskTimerDurationSeconds(task);
    const currentStatus = task.timerStatus ?? 'idle';
    if (currentStatus === 'running') {
      return task;
    }

    const baseRemaining =
      currentStatus === 'paused'
        ? Math.max(1, computeTaskTimerRemainingSeconds(task, nowMs))
        : currentStatus === 'completed' || (task.timerRemainingSeconds ?? duration) <= 0
          ? duration
          : Math.min(duration, Math.max(1, task.timerRemainingSeconds ?? duration));

    return {
      ...task,
      timerEnabled: true,
      timerDurationSeconds: duration,
      timerRemainingSeconds: baseRemaining,
      timerStatus: 'running',
      timerStartedAt: nowMs,
      timerCompletedAt: null,
    };
  });
}

export function pauseTaskTimer(
  tasks: AcademicTask[],
  taskId: string,
  nowMs = Date.now(),
): AcademicTask[] {
  return tasks.map((task) => {
    if (task.id !== taskId || task.timerStatus !== 'running') {
      return task;
    }
    const remaining = computeTaskTimerRemainingSeconds(task, nowMs);
    if (remaining <= 0) {
      return {
        ...task,
        timerRemainingSeconds: 0,
        timerStatus: 'completed',
        timerStartedAt: null,
        timerCompletedAt: new Date(nowMs).toISOString(),
      };
    }
    return {
      ...task,
      timerRemainingSeconds: remaining,
      timerStatus: 'paused',
      timerStartedAt: null,
    };
  });
}

export function resetTaskTimer(
  tasks: AcademicTask[],
  taskId: string,
): AcademicTask[] {
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    const duration = getTaskTimerDurationSeconds(task);
    return {
      ...task,
      timerEnabled: true,
      timerDurationSeconds: duration,
      timerRemainingSeconds: duration,
      timerStatus: 'idle',
      timerStartedAt: null,
      timerCompletedAt: null,
    };
  });
}

export function restartTaskTimer(
  tasks: AcademicTask[],
  taskId: string,
  nowMs = Date.now(),
): AcademicTask[] {
  return tasks.map((task) => {
    if (task.id !== taskId) return task;
    const duration = getTaskTimerDurationSeconds(task);
    return {
      ...task,
      timerEnabled: true,
      timerDurationSeconds: duration,
      timerRemainingSeconds: duration,
      timerStatus: 'running',
      timerStartedAt: nowMs,
      timerCompletedAt: null,
    };
  });
}

export function updateTaskTimerAlarmSound(
  tasks: AcademicTask[],
  taskId: string,
  alarmSound: AlarmSoundId,
): AcademicTask[] {
  return tasks.map((task) =>
    task.id === taskId ? { ...task, timerAlarmSound: alarmSound } : task,
  );
}

/**
 * Transitions all running tasks whose countdown reached 0 at `nowMs` atomically
 * to `'completed'` and returns their IDs so alarm alerts fire exactly once.
 */
export function reconcileExpiredRunningTimers(
  tasks: AcademicTask[],
  nowMs = Date.now(),
): { tasks: AcademicTask[]; expiredTaskIds: string[] } {
  const expiredTaskIds: string[] = [];
  let changed = false;

  const nextTasks = tasks.map((task) => {
    if (!task.timerEnabled || task.timerStatus !== 'running') {
      return task;
    }
    const remaining = computeTaskTimerRemainingSeconds(task, nowMs);
    if (remaining > 0) {
      return task;
    }
    changed = true;
    expiredTaskIds.push(task.id);
    return {
      ...task,
      timerRemainingSeconds: 0,
      timerStatus: 'completed' as const,
      timerStartedAt: null,
      timerCompletedAt: new Date(nowMs).toISOString(),
    };
  });

  return {
    tasks: changed ? nextTasks : tasks,
    expiredTaskIds,
  };
}
