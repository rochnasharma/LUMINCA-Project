import type {
  AcademicTask,
  ConfidenceLevel,
  DailyPlan,
  ImportanceLevel,
  PlannedStudyItem,
  Subject,
  TaskType,
  Topic,
  UnscheduledTask,
} from '../types/study.ts';

export const STORAGE_KEYS = {
  subjects: 'luminca.v1.subjects',
  tasks: 'luminca.v1.tasks',
  plan: 'luminca.v1.plan',
} as const;

export const EMPTY_PLAN_STATE: DailyPlan = {
  availableMinutes: 0,
  generatedAt: null,
  items: [],
  unscheduledTasks: [],
  totalAllocatedMinutes: 0,
};

const VALID_CONFIDENCE: readonly ConfidenceLevel[] = ['Low', 'Medium', 'High'];
const VALID_IMPORTANCE: readonly ImportanceLevel[] = ['Low', 'Medium', 'High'];
const VALID_TASK_TYPES: readonly TaskType[] = ['Assignment', 'Quiz', 'Study Task'];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    const parsed: unknown = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') {
    return true;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isValidTopic(item: unknown): item is Topic {
  if (!isPlainRecord(item)) return false;
  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    VALID_CONFIDENCE.includes(item.confidence as ConfidenceLevel)
  );
}

export function loadSubjects(): Subject[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.subjects, []);
  if (!Array.isArray(data)) {
    return [];
  }

  const subjects: Subject[] = [];
  for (const item of data) {
    if (!isPlainRecord(item)) continue;
    if (
      typeof item.id !== 'string' ||
      item.id.trim().length === 0 ||
      typeof item.name !== 'string' ||
      item.name.trim().length === 0 ||
      !Array.isArray(item.topics)
    ) {
      continue;
    }

    subjects.push({
      id: item.id,
      name: item.name,
      topics: item.topics.filter(isValidTopic),
    });
  }

  return subjects;
}

export function saveSubjects(subjects: Subject[]): boolean {
  return safeWriteJson(STORAGE_KEYS.subjects, subjects);
}

export function loadTasks(): AcademicTask[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.tasks, []);
  if (!Array.isArray(data)) {
    return [];
  }

  return data.filter((item): item is AcademicTask => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      typeof item.subjectId === 'string' &&
      item.subjectId.trim().length > 0 &&
      VALID_TASK_TYPES.includes(item.type as TaskType) &&
      typeof item.dueDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) &&
      typeof item.estimatedMinutes === 'number' &&
      Number.isFinite(item.estimatedMinutes) &&
      Number.isInteger(item.estimatedMinutes) &&
      item.estimatedMinutes > 0 &&
      VALID_IMPORTANCE.includes(item.importance as ImportanceLevel)
    );
  });
}

export function saveTasks(tasks: AcademicTask[]): boolean {
  return safeWriteJson(STORAGE_KEYS.tasks, tasks);
}

function isValidPlannedItem(item: unknown): item is PlannedStudyItem {
  if (!isPlainRecord(item)) return false;
  return (
    typeof item.taskId === 'string' &&
    item.taskId.trim().length > 0 &&
    typeof item.rank === 'number' &&
    Number.isFinite(item.rank) &&
    typeof item.allocatedMinutes === 'number' &&
    Number.isFinite(item.allocatedMinutes) &&
    item.allocatedMinutes > 0 &&
    typeof item.priorityScore === 'number' &&
    Number.isFinite(item.priorityScore) &&
    isPlainRecord(item.breakdown) &&
    Array.isArray(item.reasons)
  );
}

function isValidUnscheduledTask(item: unknown): item is UnscheduledTask {
  if (!isPlainRecord(item)) return false;
  return (
    typeof item.taskId === 'string' &&
    item.taskId.trim().length > 0 &&
    typeof item.reason === 'string'
  );
}

export function loadDailyPlan(): DailyPlan {
  const data = safeReadJson<unknown>(STORAGE_KEYS.plan, EMPTY_PLAN_STATE);
  if (!isPlainRecord(data)) {
    return EMPTY_PLAN_STATE;
  }

  const availableMinutes =
    typeof data.availableMinutes === 'number' &&
    Number.isFinite(data.availableMinutes) &&
    data.availableMinutes >= 0
      ? Math.floor(data.availableMinutes)
      : 0;

  const items = Array.isArray(data.items)
    ? data.items.filter(isValidPlannedItem)
    : [];
  const unscheduledTasks = Array.isArray(data.unscheduledTasks)
    ? data.unscheduledTasks.filter(isValidUnscheduledTask)
    : [];

  const computedAllocated = items.reduce(
    (sum, item) => sum + item.allocatedMinutes,
    0,
  );

  return {
    availableMinutes,
    generatedAt: typeof data.generatedAt === 'string' ? data.generatedAt : null,
    items,
    unscheduledTasks,
    totalAllocatedMinutes: Math.min(availableMinutes, computedAllocated),
  };
}

export function saveDailyPlan(plan: DailyPlan): boolean {
  return safeWriteJson(STORAGE_KEYS.plan, plan);
}

export function reconcilePlanWithTasks(
  plan: DailyPlan,
  tasks: AcademicTask[],
): DailyPlan {
  if (!plan.generatedAt) {
    return plan;
  }

  const validTaskIds = new Set(tasks.map((task) => task.id));
  const nextItems = plan.items
    .filter((item) => validTaskIds.has(item.taskId))
    .map((item, index) => ({ ...item, rank: index + 1 }));
  const nextUnscheduled = plan.unscheduledTasks.filter((entry) =>
    validTaskIds.has(entry.taskId),
  );
  const totalAllocatedMinutes = Math.min(
    plan.availableMinutes,
    nextItems.reduce((sum, item) => sum + item.allocatedMinutes, 0),
  );

  return {
    ...plan,
    items: nextItems,
    unscheduledTasks: nextUnscheduled,
    totalAllocatedMinutes,
  };
}
