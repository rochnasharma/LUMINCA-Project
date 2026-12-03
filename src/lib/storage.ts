import type { AcademicTask, DailyPlan, Subject } from '../types/study.ts';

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
    // Ignore storage quota or private-browsing failures gracefully in UI
  }
}

export function loadSubjects(): Subject[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.subjects, []);
  if (!Array.isArray(data)) {
    return [];
  }

  return data.filter(
    (item): item is Subject =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as Subject).id === 'string' &&
      typeof (item as Subject).name === 'string' &&
      Array.isArray((item as Subject).topics),
  );
}

export function saveSubjects(subjects: Subject[]): void {
  safeWriteJson(STORAGE_KEYS.subjects, subjects);
}

export function loadTasks(): AcademicTask[] {
  const data = safeReadJson<unknown>(STORAGE_KEYS.tasks, []);
  if (!Array.isArray(data)) {
    return [];
  }

  return data.filter(
    (item): item is AcademicTask =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as AcademicTask).id === 'string' &&
      typeof (item as AcademicTask).title === 'string' &&
      typeof (item as AcademicTask).subjectId === 'string' &&
      typeof (item as AcademicTask).type === 'string' &&
      typeof (item as AcademicTask).dueDate === 'string' &&
      typeof (item as AcademicTask).estimatedMinutes === 'number' &&
      (item as AcademicTask).estimatedMinutes > 0 &&
      typeof (item as AcademicTask).importance === 'string',
  );
}

export function saveTasks(tasks: AcademicTask[]): void {
  safeWriteJson(STORAGE_KEYS.tasks, tasks);
}

export function loadDailyPlan(): DailyPlan {
  const data = safeReadJson<Partial<DailyPlan>>(STORAGE_KEYS.plan, EMPTY_PLAN_STATE);
  return {
    availableMinutes:
      typeof data.availableMinutes === 'number' && data.availableMinutes >= 0
        ? data.availableMinutes
        : 0,
    generatedAt: typeof data.generatedAt === 'string' ? data.generatedAt : null,
    items: Array.isArray(data.items) ? data.items : [],
    unscheduledTasks: Array.isArray(data.unscheduledTasks) ? data.unscheduledTasks : [],
    totalAllocatedMinutes:
      typeof data.totalAllocatedMinutes === 'number' && data.totalAllocatedMinutes >= 0
        ? data.totalAllocatedMinutes
        : 0,
  };
}

export function saveDailyPlan(plan: DailyPlan): void {
  safeWriteJson(STORAGE_KEYS.plan, plan);
}
