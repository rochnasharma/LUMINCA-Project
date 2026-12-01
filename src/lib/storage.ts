import type { AcademicTask, DailyPlanState, Subject, Topic } from '@/types/study';

export const STORAGE_KEYS = {
  subjects: 'luminca.v1.subjects',
  topics: 'luminca.v1.topics',
  tasks: 'luminca.v1.tasks',
  plan: 'luminca.v1.plan',
} as const;

export const EMPTY_PLAN_STATE: DailyPlanState = {
  availableMinutes: 0,
  generatedAt: null,
  items: [],
  unscheduledTaskIds: [],
  totalAllocatedMinutes: 0,
};

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode failures gracefully in UI
  }
}

export function loadSubjects(): Subject[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.subjects, []);
  return Array.isArray(data) ? (data as Subject[]) : [];
}

export function saveSubjects(subjects: Subject[]): void {
  safeWriteJson(STORAGE_KEYS.subjects, subjects);
}

export function loadTopics(): Topic[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.topics, []);
  return Array.isArray(data) ? (data as Topic[]) : [];
}

export function saveTopics(topics: Topic[]): void {
  safeWriteJson(STORAGE_KEYS.topics, topics);
}

export function loadTasks(): AcademicTask[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.tasks, []);
  return Array.isArray(data) ? (data as AcademicTask[]) : [];
}

export function saveTasks(tasks: AcademicTask[]): void {
  safeWriteJson(STORAGE_KEYS.tasks, tasks);
}

export function loadDailyPlan(): DailyPlanState {
  const data = safeReadJson<Partial<DailyPlanState>>(STORAGE_KEYS.plan, EMPTY_PLAN_STATE);
  return {
    availableMinutes:
      typeof data.availableMinutes === 'number' && data.availableMinutes >= 0
        ? data.availableMinutes
        : 0,
    generatedAt: typeof data.generatedAt === 'string' ? data.generatedAt : null,
    items: Array.isArray(data.items) ? data.items : [],
    unscheduledTaskIds: Array.isArray(data.unscheduledTaskIds)
      ? data.unscheduledTaskIds
      : [],
    totalAllocatedMinutes:
      typeof data.totalAllocatedMinutes === 'number' && data.totalAllocatedMinutes >= 0
        ? data.totalAllocatedMinutes
        : 0,
  };
}

export function saveDailyPlan(plan: DailyPlanState): void {
  safeWriteJson(STORAGE_KEYS.plan, plan);
}
