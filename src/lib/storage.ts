import type {
  AcademicPreferencesRecord,
  AcademicSemesterRecord,
  AcademicSubjectRecord,
  AcademicTask,
  AchievementId,
  AchievementUnlock,
  AlarmSoundId,
  AssignmentRecord,
  BrandLogoConfig,
  CalendarEventCategory,
  CalendarEventRecord,
  ConfidenceLevel,
  DailyPlan,
  ExamRecord,
  ExamTopicRecord,
  GradingScaleRecord,
  ImportanceLevel,
  IntroPreference,
  PlannedStudyItem,
  ReturningVisitMode,
  RevisionTaskRecord,
  RewardsState,
  SoundPreference,
  SoundThemeId,
  StudyGoal,
  StudyGoalStatus,
  StudySessionKind,
  StudySessionRecord,
  StudyTimerMode,
  StudyTimerPhase,
  StudyTimerRuntimeState,
  StudyTimerStatus,
  Subject,
  TaskTimerStatus,
  TaskType,
  ThemeId,
  Topic,
  UnscheduledTask,
} from '../types/study.ts';
import {
  DEFAULT_BRAND_LOGO_CONFIG,
  normalizeBrandLogoConfig,
} from './branding.ts';
import {
  DEFAULT_THEME_ID,
  isValidThemeId,
  normalizeThemeId,
} from './theme.ts';
import {
  createInitialStudyTimerState,
  normalizePomodoroSettings,
} from './timer.ts';

export const STORAGE_KEYS = {
  subjects: 'luminca.v1.subjects',
  tasks: 'luminca.v1.tasks',
  studyTimer: 'luminca.v1.studyTimer',
  plan: 'luminca.v1.plan',
  sessions: 'luminca.v1.sessions',
  assignments: 'luminca.v1.assignments',
  exams: 'luminca.v1.exams',
  examTopics: 'luminca.v1.examTopics',
  revisionTasks: 'luminca.v1.revisionTasks',
  calendarEvents: 'luminca.v1.calendarEvents',
  academicSemesters: 'luminca.v1.academicSemesters',
  academicSubjects: 'luminca.v1.academicSubjects',
  gradingScales: 'luminca.v1.gradingScales',
  academicPreferences: 'luminca.v1.academicPreferences',
  rewards: 'luminca.v1.rewards',
  sound: 'luminca.v1.sound',
  notifications: 'luminca.v1.notifications',
  goals: 'luminca.v1.goals',
  theme: 'luminca.v1.theme',
  brandLogo: 'luminca.v1.brandLogo',
  intro: 'luminca.v1.intro',
  auth: 'luminca.v1.auth',
} as const;

export const EMPTY_PLAN_STATE: DailyPlan = {
  availableMinutes: 0,
  generatedAt: null,
  items: [],
  unscheduledTasks: [],
  totalAllocatedMinutes: 0,
};

export const INITIAL_REWARDS_STATE: RewardsState = {
  totalXp: 0,
  level: 1,
  rewardedEventIds: [],
  unlockedBadges: [],
  weeklyGoalMinutes: 180,
  completedDailyPlansCount: 0,
};

export const INITIAL_SOUND_PREFERENCE: SoundPreference = {
  enabled: false,
  welcomeDisabled: false,
  theme: 'minimal',
  volume: 65,
};

export const INITIAL_INTRO_PREFERENCE: IntroPreference = {
  hasCompletedFirstIntro: false,
  returningVisitMode: 'short',
};

const VALID_CONFIDENCE: readonly ConfidenceLevel[] = ['Low', 'Medium', 'High'];
const VALID_IMPORTANCE: readonly ImportanceLevel[] = ['Low', 'Medium', 'High'];
const VALID_TASK_TYPES: readonly TaskType[] = ['Assignment', 'Quiz', 'Study Task'];
const VALID_SESSION_KINDS: readonly StudySessionKind[] = [
  'study',
  'revision',
  'assignment',
  'quiz',
];
const VALID_GOAL_STATUSES: readonly StudyGoalStatus[] = [
  'planned',
  'partial',
  'completed',
  'missed',
];
const VALID_ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'first-steps',
  'the-comeback',
  'knowledge-builder',
  'knowledge-explorer',
  'revision-starter',
  'revision-master',
  'deadline-guardian',
  'deadline-champion',
  'focus-achiever',
  'deep-focus',
  'the-explorer',
  'consistency-champion',
  'consistency-star',
  'the-finisher',
  'weekly-warrior',
  'perfect-week',
  'subject-finisher',
];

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

function normalizeTopic(item: unknown): Topic | null {
  if (!isPlainRecord(item)) return null;
  if (
    typeof item.id !== 'string' ||
    item.id.trim().length === 0 ||
    typeof item.name !== 'string' ||
    item.name.trim().length === 0 ||
    !VALID_CONFIDENCE.includes(item.confidence as ConfidenceLevel)
  ) {
    return null;
  }

  const topic: Topic = {
    id: item.id,
    name: item.name,
    confidence: item.confidence as ConfidenceLevel,
  };
  if (typeof item.completed === 'boolean') topic.completed = item.completed;
  if (typeof item.completedAt === 'string' || item.completedAt === null) {
    topic.completedAt = item.completedAt;
  }
  if (typeof item.lastRevisedAt === 'string' || item.lastRevisedAt === null) {
    topic.lastRevisedAt = item.lastRevisedAt;
  }
  if (
    typeof item.nextRevisionDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.nextRevisionDate)
  ) {
    topic.nextRevisionDate = item.nextRevisionDate;
  } else if (item.nextRevisionDate === null) {
    topic.nextRevisionDate = null;
  }
  if (
    typeof item.revisionCount === 'number' &&
    Number.isFinite(item.revisionCount) &&
    item.revisionCount >= 0
  ) {
    topic.revisionCount = Math.floor(item.revisionCount);
  }
  return topic;
}

export function getScopedStorageKey(
  baseKey: string,
  scopeUserId?: string | null,
): string {
  const cleanUser = scopeUserId?.trim();
  if (!cleanUser) return baseKey;
  return baseKey.replace('luminca.v1.', `luminca.v1.user.${cleanUser}.`);
}

export function loadSubjects(scopeUserId?: string | null): Subject[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.subjects, scopeUserId),
    [],
  );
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

    const topics: Topic[] = [];
    for (const rawTopic of item.topics) {
      const parsedTopic = normalizeTopic(rawTopic);
      if (parsedTopic) {
        topics.push(parsedTopic);
      }
    }

    subjects.push({
      id: item.id,
      name: item.name,
      topics,
    });
  }

  return subjects;
}

export function saveSubjects(
  subjects: Subject[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.subjects, scopeUserId),
    subjects,
  );
}

export function loadTasks(scopeUserId?: string | null): AcademicTask[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.tasks, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) {
    return [];
  }

  const tasks: AcademicTask[] = [];
  for (const item of data) {
    if (!isPlainRecord(item)) continue;
    if (
      typeof item.id !== 'string' ||
      item.id.trim().length === 0 ||
      typeof item.title !== 'string' ||
      item.title.trim().length === 0 ||
      typeof item.subjectId !== 'string' ||
      item.subjectId.trim().length === 0 ||
      !VALID_TASK_TYPES.includes(item.type as TaskType) ||
      typeof item.dueDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ||
      typeof item.estimatedMinutes !== 'number' ||
      !Number.isFinite(item.estimatedMinutes) ||
      !Number.isInteger(item.estimatedMinutes) ||
      item.estimatedMinutes <= 0 ||
      !VALID_IMPORTANCE.includes(item.importance as ImportanceLevel)
    ) {
      continue;
    }

    const task: AcademicTask = {
      id: item.id,
      title: item.title,
      subjectId: item.subjectId,
      type: item.type as TaskType,
      dueDate: item.dueDate,
      estimatedMinutes: item.estimatedMinutes,
      importance: item.importance as ImportanceLevel,
    };
    if (typeof item.category === 'string' && item.category.trim().length > 0) {
      task.category = item.category;
    }
    if (typeof item.description === 'string' && item.description.trim().length > 0) {
      task.description = item.description.trim();
    }
    if (
      typeof item.startTime === 'string' &&
      /^\d{2}:\d{2}$/.test(item.startTime.trim())
    ) {
      task.startTime = item.startTime.trim();
    } else if (item.startTime === null) {
      task.startTime = null;
    }
    if (typeof item.createdAt === 'string' && item.createdAt.trim().length > 0) {
      task.createdAt = item.createdAt;
    }
    if (typeof item.completed === 'boolean') task.completed = item.completed;
    if (typeof item.completedAt === 'string' || item.completedAt === null) {
      task.completedAt = item.completedAt;
    }
    if (
      typeof item.postponedCount === 'number' &&
      Number.isFinite(item.postponedCount) &&
      item.postponedCount >= 0
    ) {
      task.postponedCount = Math.floor(item.postponedCount);
    }
    if (typeof item.timerEnabled === 'boolean') {
      task.timerEnabled = item.timerEnabled;
    }
    if (
      typeof item.timerDurationSeconds === 'number' &&
      Number.isFinite(item.timerDurationSeconds) &&
      item.timerDurationSeconds > 0
    ) {
      task.timerDurationSeconds = Math.round(item.timerDurationSeconds);
    }
    if (
      typeof item.timerRemainingSeconds === 'number' &&
      Number.isFinite(item.timerRemainingSeconds) &&
      item.timerRemainingSeconds >= 0
    ) {
      task.timerRemainingSeconds = Math.round(item.timerRemainingSeconds);
    }
    if (
      item.timerStatus === 'idle' ||
      item.timerStatus === 'running' ||
      item.timerStatus === 'paused' ||
      item.timerStatus === 'completed'
    ) {
      task.timerStatus = item.timerStatus as TaskTimerStatus;
    }
    if (
      typeof item.timerStartedAt === 'number' &&
      Number.isFinite(item.timerStartedAt)
    ) {
      task.timerStartedAt = item.timerStartedAt;
    } else if (item.timerStartedAt === null) {
      task.timerStartedAt = null;
    }
    if (
      typeof item.timerCompletedAt === 'string' ||
      item.timerCompletedAt === null
    ) {
      task.timerCompletedAt = item.timerCompletedAt;
    }
    if (VALID_ALARM_SOUNDS.includes(item.timerAlarmSound as AlarmSoundId)) {
      task.timerAlarmSound = item.timerAlarmSound as AlarmSoundId;
    }
    tasks.push(task);
  }

  return tasks;
}

export function saveTasks(
  tasks: AcademicTask[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.tasks, scopeUserId),
    tasks,
  );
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

export function loadDailyPlan(scopeUserId?: string | null): DailyPlan {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.plan, scopeUserId),
    EMPTY_PLAN_STATE,
  );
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

export function saveDailyPlan(
  plan: DailyPlan,
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.plan, scopeUserId),
    plan,
  );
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

export function loadStudySessions(
  scopeUserId?: string | null,
): StudySessionRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.sessions, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) {
    return [];
  }

  return data.filter((item): item is StudySessionRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.subjectId === 'string' &&
      item.subjectId.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      typeof item.minutes === 'number' &&
      Number.isFinite(item.minutes) &&
      item.minutes > 0 &&
      VALID_SESSION_KINDS.includes(item.kind as StudySessionKind) &&
      typeof item.completedAt === 'string' &&
      typeof item.dateIso === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.dateIso)
    );
  });
}

export function saveStudySessions(
  sessions: StudySessionRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.sessions, scopeUserId),
    sessions,
  );
}

export function loadRewardsState(scopeUserId?: string | null): RewardsState {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.rewards, scopeUserId),
    INITIAL_REWARDS_STATE,
  );
  if (!isPlainRecord(data)) {
    return INITIAL_REWARDS_STATE;
  }

  const totalXp =
    typeof data.totalXp === 'number' && Number.isFinite(data.totalXp) && data.totalXp >= 0
      ? Math.floor(data.totalXp)
      : 0;
  const level =
    typeof data.level === 'number' && Number.isFinite(data.level) && data.level >= 1
      ? Math.floor(data.level)
      : 1;
  const rewardedEventIds = Array.isArray(data.rewardedEventIds)
    ? data.rewardedEventIds.filter(
        (id): id is string => typeof id === 'string' && id.trim().length > 0,
      )
    : [];
  const unlockedBadges: AchievementUnlock[] = Array.isArray(data.unlockedBadges)
    ? data.unlockedBadges.filter((entry): entry is AchievementUnlock => {
        if (!isPlainRecord(entry)) return false;
        return (
          VALID_ACHIEVEMENT_IDS.includes(entry.badgeId as AchievementId) &&
          typeof entry.unlockedAt === 'string' &&
          typeof entry.xpAwarded === 'number' &&
          Number.isFinite(entry.xpAwarded)
        );
      })
    : [];
  const weeklyGoalMinutes =
    typeof data.weeklyGoalMinutes === 'number' &&
    Number.isFinite(data.weeklyGoalMinutes) &&
    data.weeklyGoalMinutes > 0
      ? Math.floor(data.weeklyGoalMinutes)
      : INITIAL_REWARDS_STATE.weeklyGoalMinutes;

  const completedDailyPlansCount =
    typeof data.completedDailyPlansCount === 'number' &&
    Number.isFinite(data.completedDailyPlansCount) &&
    data.completedDailyPlansCount >= 0
      ? Math.floor(data.completedDailyPlansCount)
      : 0;

  return {
    totalXp,
    level,
    rewardedEventIds: Array.from(new Set(rewardedEventIds)),
    unlockedBadges,
    weeklyGoalMinutes,
    completedDailyPlansCount,
  };
}

export function saveRewardsState(
  state: RewardsState,
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.rewards, scopeUserId),
    state,
  );
}

const VALID_SOUND_THEMES: readonly SoundThemeId[] = [
  'minimal',
  'soft-calm',
  'premium',
  'playful',
  'digital',
];

const VALID_ALARM_SOUNDS: readonly AlarmSoundId[] = [
  'gentle-bell',
  'soft-chime',
  'digital-beep',
  'classic-alarm',
  'glass-bell',
  'piano-notes',
  'notification-pulse',
  'soft-morning-tone',
  'futuristic-alert',
  'calm-reminder',
];

export function loadSoundPreference(): SoundPreference {
  const data = safeReadJson<unknown>(
    STORAGE_KEYS.sound,
    INITIAL_SOUND_PREFERENCE,
  );
  if (!isPlainRecord(data)) {
    return INITIAL_SOUND_PREFERENCE;
  }

  const theme = VALID_SOUND_THEMES.includes(data.theme as SoundThemeId)
    ? (data.theme as SoundThemeId)
    : INITIAL_SOUND_PREFERENCE.theme;

  const rawVol = data.volume;
  const volume =
    typeof rawVol === 'number' && Number.isFinite(rawVol)
      ? Math.max(0, Math.min(100, Math.round(rawVol)))
      : INITIAL_SOUND_PREFERENCE.volume;

  const next: SoundPreference = {
    enabled:
      typeof data.enabled === 'boolean'
        ? data.enabled
        : INITIAL_SOUND_PREFERENCE.enabled,
    welcomeDisabled:
      typeof data.welcomeDisabled === 'boolean'
        ? data.welcomeDisabled
        : INITIAL_SOUND_PREFERENCE.welcomeDisabled,
    theme,
    volume,
  };

  if (typeof data.alarmEnabled === 'boolean') {
    next.alarmEnabled = data.alarmEnabled;
  }
  if (VALID_ALARM_SOUNDS.includes(data.alarmSound as AlarmSoundId)) {
    next.alarmSound = data.alarmSound as AlarmSoundId;
  }
  if (typeof data.alarmVolume === 'number' && Number.isFinite(data.alarmVolume)) {
    next.alarmVolume = Math.max(0, Math.min(100, Math.round(data.alarmVolume)));
  }

  return next;
}

export function saveSoundPreference(pref: SoundPreference): boolean {
  return safeWriteJson(STORAGE_KEYS.sound, pref);
}

export function loadStudyGoals(scopeUserId?: string | null): StudyGoal[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.goals, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) {
    return [];
  }

  return data.filter((item): item is StudyGoal => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      typeof item.targetDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.targetDate) &&
      VALID_GOAL_STATUSES.includes(item.status as StudyGoalStatus) &&
      typeof item.createdAt === 'string'
    );
  });
}

export function saveStudyGoals(
  goals: StudyGoal[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.goals, scopeUserId),
    goals,
  );
}

export function loadThemePreference(): ThemeId {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_THEME_ID;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (!raw) return DEFAULT_THEME_ID;
    const cleaned = raw.trim().replace(/^"|"$/g, '');
    return isValidThemeId(cleaned) || cleaned === 'lavender'
      ? normalizeThemeId(cleaned)
      : DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function saveThemePreference(theme: ThemeId): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    return true;
  } catch {
    return false;
  }
}

export function loadBrandLogoConfig(
  scopeUserId?: string | null,
): BrandLogoConfig {
  const raw = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.brandLogo, scopeUserId),
    DEFAULT_BRAND_LOGO_CONFIG,
  );
  return normalizeBrandLogoConfig(raw);
}

export function saveBrandLogoConfig(
  config: BrandLogoConfig,
  scopeUserId?: string | null,
): boolean {
  const normalized = normalizeBrandLogoConfig({
    ...config,
    updatedAt: config.updatedAt || new Date().toISOString(),
  });
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.brandLogo, scopeUserId),
    normalized,
  );
}

export function loadIntroPreference(): IntroPreference {
  const data = safeReadJson<unknown>(
    STORAGE_KEYS.intro,
    INITIAL_INTRO_PREFERENCE,
  );
  if (!isPlainRecord(data)) {
    return INITIAL_INTRO_PREFERENCE;
  }

  const returningVisitMode: ReturningVisitMode =
    data.returningVisitMode === 'skip' ? 'skip' : 'short';

  return {
    hasCompletedFirstIntro:
      typeof data.hasCompletedFirstIntro === 'boolean'
        ? data.hasCompletedFirstIntro
        : INITIAL_INTRO_PREFERENCE.hasCompletedFirstIntro,
    returningVisitMode,
  };
}

export function saveIntroPreference(preference: IntroPreference): boolean {
  return safeWriteJson(STORAGE_KEYS.intro, preference);
}

export function loadAssignments(
  scopeUserId?: string | null,
): AssignmentRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.assignments, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is AssignmentRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      typeof item.deadline === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.deadline)
    );
  });
}

export function saveAssignments(
  assignments: AssignmentRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.assignments, scopeUserId),
    assignments,
  );
}

export function loadExams(scopeUserId?: string | null): ExamRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.exams, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is ExamRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      typeof item.examDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.examDate)
    );
  });
}

export function saveExams(
  exams: ExamRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.exams, scopeUserId),
    exams,
  );
}

export function loadNotificationEnabled(scopeUserId?: string | null): boolean {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.notifications, scopeUserId),
    true,
  );
  return typeof data === 'boolean' ? data : true;
}

export function saveNotificationEnabled(
  enabled: boolean,
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.notifications, scopeUserId),
    enabled,
  );
}

export function loadExamTopics(scopeUserId?: string | null): ExamTopicRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.examTopics, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is ExamTopicRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      typeof item.examId === 'string' &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0
    );
  });
}

export function saveExamTopics(
  topics: ExamTopicRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.examTopics, scopeUserId),
    topics,
  );
}

export function loadRevisionTasks(
  scopeUserId?: string | null,
): RevisionTaskRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.revisionTasks, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is RevisionTaskRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      typeof item.examId === 'string' &&
      typeof item.topic === 'string' &&
      item.topic.trim().length > 0 &&
      typeof item.plannedDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.plannedDate)
    );
  });
}

export function saveRevisionTasks(
  tasks: RevisionTaskRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.revisionTasks, scopeUserId),
    tasks,
  );
}

export function loadAcademicSemesters(
  scopeUserId?: string | null,
): AcademicSemesterRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.academicSemesters, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is AcademicSemesterRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      typeof item.name === 'string' &&
      item.name.trim().length > 0
    );
  });
}

export function saveAcademicSemesters(
  semesters: AcademicSemesterRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.academicSemesters, scopeUserId),
    semesters,
  );
}

export function loadAcademicSubjects(
  scopeUserId?: string | null,
): AcademicSubjectRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.academicSubjects, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is AcademicSubjectRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      typeof item.semesterId === 'string' &&
      typeof item.name === 'string' &&
      item.name.trim().length > 0
    );
  });
}

export function saveAcademicSubjects(
  subjects: AcademicSubjectRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.academicSubjects, scopeUserId),
    subjects,
  );
}

export function loadGradingScales(
  scopeUserId?: string | null,
): GradingScaleRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.gradingScales, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is GradingScaleRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      typeof item.name === 'string' &&
      Array.isArray(item.entries)
    );
  });
}

export function saveGradingScales(
  scales: GradingScaleRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.gradingScales, scopeUserId),
    scales,
  );
}

export const INITIAL_ACADEMIC_PREFERENCES: AcademicPreferencesRecord = {
  targetCgpa: null,
  activeScaleId: null,
  examRemindersEnabled: true,
  browserNotificationsEnabled: false,
};

export function loadAcademicPreferences(
  scopeUserId?: string | null,
): AcademicPreferencesRecord {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.academicPreferences, scopeUserId),
    INITIAL_ACADEMIC_PREFERENCES,
  );
  if (!isPlainRecord(data)) return INITIAL_ACADEMIC_PREFERENCES;
  return {
    targetCgpa:
      typeof data.targetCgpa === 'number' && Number.isFinite(data.targetCgpa)
        ? data.targetCgpa
        : null,
    activeScaleId:
      typeof data.activeScaleId === 'string' ? data.activeScaleId : null,
    examRemindersEnabled:
      typeof data.examRemindersEnabled === 'boolean'
        ? data.examRemindersEnabled
        : true,
    browserNotificationsEnabled:
      typeof data.browserNotificationsEnabled === 'boolean'
        ? data.browserNotificationsEnabled
        : false,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

export function saveAcademicPreferences(
  prefs: AcademicPreferencesRecord,
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.academicPreferences, scopeUserId),
    prefs,
  );
}

const VALID_CALENDAR_CATEGORIES: readonly CalendarEventCategory[] = [
  'Assignment',
  'Examination',
  'Study Session',
  'Personal',
  'Project',
  'Other',
];

export function loadCalendarEvents(
  scopeUserId?: string | null,
): CalendarEventRecord[] {
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.calendarEvents, scopeUserId),
    [],
  );
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is CalendarEventRecord => {
    if (!isPlainRecord(item)) return false;
    return (
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      typeof item.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      VALID_CALENDAR_CATEGORIES.includes(
        item.category as CalendarEventCategory,
      ) &&
      VALID_IMPORTANCE.includes(item.priority as ImportanceLevel)
    );
  });
}

export function saveCalendarEvents(
  events: CalendarEventRecord[],
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.calendarEvents, scopeUserId),
    events,
  );
}

const VALID_TIMER_MODES: readonly StudyTimerMode[] = [
  'countdown',
  'pomodoro',
  'break',
];
const VALID_TIMER_PHASES: readonly StudyTimerPhase[] = [
  'study',
  'short-break',
  'long-break',
];
const VALID_TIMER_STATUSES: readonly StudyTimerStatus[] = [
  'idle',
  'running',
  'paused',
  'completed',
];

export function loadStudyTimerState(
  scopeUserId?: string | null,
  defaultAlarmSound?: AlarmSoundId,
): StudyTimerRuntimeState {
  const fallback = createInitialStudyTimerState(defaultAlarmSound);
  const data = safeReadJson<unknown>(
    getScopedStorageKey(STORAGE_KEYS.studyTimer, scopeUserId),
    fallback,
  );
  if (!isPlainRecord(data)) {
    return fallback;
  }

  const mode = VALID_TIMER_MODES.includes(data.mode as StudyTimerMode)
    ? (data.mode as StudyTimerMode)
    : fallback.mode;
  const phase = VALID_TIMER_PHASES.includes(data.phase as StudyTimerPhase)
    ? (data.phase as StudyTimerPhase)
    : fallback.phase;
  const status = VALID_TIMER_STATUSES.includes(data.status as StudyTimerStatus)
    ? (data.status as StudyTimerStatus)
    : fallback.status;

  const durationSeconds =
    typeof data.durationSeconds === 'number' &&
    Number.isFinite(data.durationSeconds) &&
    data.durationSeconds > 0
      ? Math.round(data.durationSeconds)
      : fallback.durationSeconds;

  const remainingSeconds =
    typeof data.remainingSeconds === 'number' &&
    Number.isFinite(data.remainingSeconds) &&
    data.remainingSeconds >= 0
      ? Math.min(durationSeconds, Math.round(data.remainingSeconds))
      : durationSeconds;

  const alarmSound = VALID_ALARM_SOUNDS.includes(
    data.alarmSound as AlarmSoundId,
  )
    ? (data.alarmSound as AlarmSoundId)
    : fallback.alarmSound;

  const pomodoroSettings = isPlainRecord(data.pomodoroSettings)
    ? normalizePomodoroSettings(data.pomodoroSettings)
    : fallback.pomodoroSettings;

  return {
    mode,
    phase,
    status,
    durationSeconds,
    remainingSeconds,
    startedAt:
      typeof data.startedAt === 'number' && Number.isFinite(data.startedAt)
        ? data.startedAt
        : null,
    completedAt:
      typeof data.completedAt === 'string' ? data.completedAt : null,
    completedDurationSeconds:
      typeof data.completedDurationSeconds === 'number' &&
      Number.isFinite(data.completedDurationSeconds) &&
      data.completedDurationSeconds >= 0
        ? Math.round(data.completedDurationSeconds)
        : 0,
    linkedTaskId:
      typeof data.linkedTaskId === 'string' && data.linkedTaskId.trim()
        ? data.linkedTaskId
        : null,
    alarmSound,
    pomodoroCompletedSessions:
      typeof data.pomodoroCompletedSessions === 'number' &&
      Number.isFinite(data.pomodoroCompletedSessions) &&
      data.pomodoroCompletedSessions >= 0
        ? Math.floor(data.pomodoroCompletedSessions)
        : 0,
    pomodoroSettings,
    customHours:
      typeof data.customHours === 'number' &&
      Number.isFinite(data.customHours) &&
      data.customHours >= 0
        ? Math.min(12, Math.floor(data.customHours))
        : 0,
    customMinutes:
      typeof data.customMinutes === 'number' &&
      Number.isFinite(data.customMinutes) &&
      data.customMinutes >= 0
        ? Math.min(59, Math.floor(data.customMinutes))
        : 25,
    customBreakMinutes:
      typeof data.customBreakMinutes === 'number' &&
      Number.isFinite(data.customBreakMinutes) &&
      data.customBreakMinutes >= 1
        ? Math.min(90, Math.floor(data.customBreakMinutes))
        : 5,
  };
}

export function saveStudyTimerState(
  state: StudyTimerRuntimeState,
  scopeUserId?: string | null,
): boolean {
  return safeWriteJson(
    getScopedStorageKey(STORAGE_KEYS.studyTimer, scopeUserId),
    state,
  );
}
