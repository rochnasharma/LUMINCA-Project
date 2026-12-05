import type {
  AcademicTask,
  ImportanceLevel,
  Subject,
  TaskType,
} from '../types/study.ts';
import { normalizeLabel } from './subjects.ts';

export const TASK_TYPES: readonly TaskType[] = ['Assignment', 'Quiz', 'Study Task'];
export const IMPORTANCE_LEVELS: readonly ImportanceLevel[] = ['Low', 'Medium', 'High'];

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
  subjectId: string;
  type: string;
  category?: string;
  dueDate: string;
  estimatedMinutes: number | string;
  importance: string;
}

export type TaskActionResult =
  | { ok: true; tasks: AcademicTask[] }
  | { ok: false; error: string };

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
): DeadlineInfo {
  if (!isValidIsoDate(dueDate)) {
    return { label: 'Invalid date', isPastDue: false, tone: 'upcoming' };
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

function validateTaskInput(
  input: TaskInput,
  subjects: Subject[],
):
  | { ok: true; data: Omit<AcademicTask, 'id'> }
  | { ok: false; error: string } {
  const title = normalizeLabel(input.title);
  if (!title) {
    return { ok: false, error: 'Task title is required.' };
  }

  if (!input.subjectId || !subjects.some((subject) => subject.id === input.subjectId)) {
    return { ok: false, error: 'Select a valid subject.' };
  }

  if (!TASK_TYPES.includes(input.type as TaskType)) {
    return { ok: false, error: 'Select a valid task type.' };
  }

  const dueDate = input.dueDate.trim();
  if (!dueDate || !isValidIsoDate(dueDate)) {
    return { ok: false, error: 'Enter a valid due date.' };
  }

  const rawMinutes =
    typeof input.estimatedMinutes === 'string'
      ? input.estimatedMinutes.trim()
      : String(input.estimatedMinutes);
  const parsedMinutes = rawMinutes === '' ? NaN : Number(rawMinutes);
  if (!Number.isFinite(parsedMinutes) || !Number.isInteger(parsedMinutes) || parsedMinutes <= 0) {
    return {
      ok: false,
      error: 'Estimated duration must be a positive whole number of minutes.',
    };
  }

  if (!IMPORTANCE_LEVELS.includes(input.importance as ImportanceLevel)) {
    return { ok: false, error: 'Select a valid importance level.' };
  }

  const category =
    typeof input.category === 'string' && normalizeLabel(input.category)
      ? normalizeLabel(input.category)
      : undefined;

  return {
    ok: true,
    data: {
      title,
      subjectId: input.subjectId,
      type: input.type as TaskType,
      ...(category ? { category } : {}),
      dueDate,
      estimatedMinutes: parsedMinutes,
      importance: input.importance as ImportanceLevel,
    },
  };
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

  const nextTasks = tasks.map((task) =>
    task.id === taskId ? { ...task, ...validated.data } : task,
  );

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

export function sortTasksByDeadline(tasks: AcademicTask[]): AcademicTask[] {
  return [...tasks].sort((a, b) => {
    const dateCmp = a.dueDate.localeCompare(b.dueDate);
    if (dateCmp !== 0) return dateCmp;

    const impCmp = IMPORTANCE_ORDER[b.importance] - IMPORTANCE_ORDER[a.importance];
    if (impCmp !== 0) return impCmp;

    return a.title.localeCompare(b.title);
  });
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
