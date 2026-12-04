import type {
  AcademicTask,
  AchievementId,
  AchievementUnlock,
  RewardsState,
  StudySessionRecord,
  Subject,
} from '../types/study.ts';
import { getTodayIsoDate, shiftIsoDate } from './tasks.ts';

export const XP_VALUES = {
  studySessionBase: 30,
  studySessionDeepFocusBonus: 10, // >= 45 min
  taskCompletedBase: 25,
  taskOnTimeBonus: 15,
  topicCompleted: 15,
  revisionCompleted: 20,
  weeklyGoalReached: 50,
  weeklyChallengeCompleted: 35,
} as const;

export interface LevelProgress {
  level: number;
  title: string;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpRequiredForNext: number;
  xpRemainingForNext: number;
  progressPercent: number;
  nextMilestoneTitle: string;
}

const LEVEL_THRESHOLDS: ReadonlyArray<{ level: number; xp: number; title: string }> = [
  { level: 1, xp: 0, title: 'Beginner' },
  { level: 2, xp: 100, title: 'Learner' },
  { level: 3, xp: 250, title: 'Consistent Scholar' },
  { level: 4, xp: 450, title: 'Knowledge Builder' },
  { level: 5, xp: 700, title: 'Academic Explorer' },
  { level: 6, xp: 1000, title: 'Focused Scholar' },
  { level: 7, xp: 1350, title: 'Master Planner' },
];

export function thresholdForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  const preset = LEVEL_THRESHOLDS.find((entry) => entry.level === safeLevel);
  if (preset) return preset.xp;
  // Progressive expandable curve beyond preset thresholds (+400 XP per level)
  const lastPreset = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  return lastPreset.xp + (safeLevel - lastPreset.level) * 400;
}

export function titleForLevel(level: number): string {
  const preset = LEVEL_THRESHOLDS.find((entry) => entry.level === level);
  if (preset) return preset.title;
  return `Academic Explorer Tier ${level}`;
}

export function computeLevelProgress(totalXp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));

  let level = 1;
  while (safeXp >= thresholdForLevel(level + 1)) {
    level += 1;
  }

  const currentFloor = thresholdForLevel(level);
  const nextXp = thresholdForLevel(level + 1);
  const span = Math.max(1, nextXp - currentFloor);
  const into = safeXp - currentFloor;

  return {
    level,
    title: titleForLevel(level),
    totalXp: safeXp,
    currentLevelFloorXp: currentFloor,
    nextLevelXp: nextXp,
    xpIntoLevel: into,
    xpRequiredForNext: span,
    xpRemainingForNext: Math.max(0, nextXp - safeXp),
    progressPercent: Math.min(100, Math.round((into / span) * 100)),
    nextMilestoneTitle: `Level ${level + 1}: ${titleForLevel(level + 1)}`,
  };
}

export interface AchievementDefinition {
  id: AchievementId;
  name: string;
  description: string;
  unlockCondition: string;
  xpBonus: number;
}

export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
  {
    id: 'first-steps',
    name: 'First Steps',
    description: 'Record your very first real study session in LUMINCA.',
    unlockCondition: 'Complete 1 study session',
    xpBonus: 25,
  },
  {
    id: 'consistency-star',
    name: 'Consistency Star',
    description: 'Build an active study habit across seven consecutive days.',
    unlockCondition: 'Study on 7 consecutive days',
    xpBonus: 75,
  },
  {
    id: 'deadline-champion',
    name: 'Deadline Champion',
    description: 'Submit or finish assignments ahead of their due dates.',
    unlockCondition: 'Complete 5 assignments on or before due date',
    xpBonus: 60,
  },
  {
    id: 'knowledge-explorer',
    name: 'Knowledge Explorer',
    description: 'Master all topics saved inside a single subject.',
    unlockCondition: 'Complete every topic inside a subject (1+ topics)',
    xpBonus: 45,
  },
  {
    id: 'revision-master',
    name: 'Revision Master',
    description: 'Stay ahead of forgetting curves through regular revisions.',
    unlockCondition: 'Complete 5 topic or scheduled revisions',
    xpBonus: 55,
  },
  {
    id: 'focus-achiever',
    name: 'Focus Achiever',
    description: 'Stay engaged in a focused, meaningful study session.',
    unlockCondition: 'Complete a study session of at least 25 minutes',
    xpBonus: 30,
  },
  {
    id: 'weekly-warrior',
    name: 'Weekly Warrior',
    description: 'Meet your weekly study budget with logged study time.',
    unlockCondition: 'Reach your weekly study-minutes goal',
    xpBonus: 50,
  },
  {
    id: 'subject-finisher',
    name: 'Subject Finisher',
    description: 'Complete a comprehensive collection of topics in one subject.',
    unlockCondition: 'Complete all topics in a subject with 3+ topics',
    xpBonus: 65,
  },
];

export interface BadgeStatus extends AchievementDefinition {
  unlocked: boolean;
  unlockedAt: string | null;
}

export function getIsoWeekKey(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getWeekStartIso(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7; // 1 = Monday .. 7 = Sunday
  return shiftIsoDate(isoDate, -(dayNum - 1));
}

export interface DayActivityPoint {
  dateIso: string;
  dayLabel: string;
  minutes: number;
  sessionsCount: number;
  active: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  daysStudiedTotal: number;
  weeklyActiveDays: number;
  weeklyActivity: DayActivityPoint[];
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function getShortWeekdayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAY_LABELS[dt.getUTCDay()] ?? '';
}

export function computeStudyStreaks(
  sessions: StudySessionRecord[],
  todayIso = getTodayIsoDate(),
): StreakSummary {
  const minutesByDate = new Map<string, { minutes: number; count: number }>();
  for (const session of sessions) {
    const existing = minutesByDate.get(session.dateIso) ?? { minutes: 0, count: 0 };
    minutesByDate.set(session.dateIso, {
      minutes: existing.minutes + session.minutes,
      count: existing.count + 1,
    });
  }

  const activeDates = Array.from(minutesByDate.keys()).sort();
  const daysStudiedTotal = activeDates.length;

  // Longest streak across all recorded dates
  let longestStreak = 0;
  let running = 0;
  let previousDate: string | null = null;

  for (const dateIso of activeDates) {
    if (previousDate && shiftIsoDate(previousDate, 1) === dateIso) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    previousDate = dateIso;
  }

  // Current streak: counts back from today OR yesterday if today hasn't been logged yet
  let currentStreak = 0;
  let cursor = minutesByDate.has(todayIso)
    ? todayIso
    : shiftIsoDate(todayIso, -1);

  if (minutesByDate.has(cursor)) {
    while (minutesByDate.has(cursor)) {
      currentStreak += 1;
      cursor = shiftIsoDate(cursor, -1);
    }
  }

  // Last 7 days ending today
  const weeklyActivity: DayActivityPoint[] = [];
  let weeklyActiveDays = 0;
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dateIso = shiftIsoDate(todayIso, -offset);
    const entry = minutesByDate.get(dateIso);
    const active = Boolean(entry && entry.minutes > 0);
    if (active) weeklyActiveDays += 1;
    weeklyActivity.push({
      dateIso,
      dayLabel: getShortWeekdayLabel(dateIso),
      minutes: entry?.minutes ?? 0,
      sessionsCount: entry?.count ?? 0,
      active,
    });
  }

  return {
    currentStreak,
    longestStreak,
    daysStudiedTotal,
    weeklyActiveDays,
    weeklyActivity,
  };
}

export interface WeeklyChallengeProgress {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  completed: boolean;
  xpReward: number;
}

export function evaluateWeeklyChallenges(
  subjects: Subject[],
  tasks: AcademicTask[],
  sessions: StudySessionRecord[],
  todayIso = getTodayIsoDate(),
): WeeklyChallengeProgress[] {
  const activeWeekKey = getIsoWeekKey(todayIso);
  const weekSessions = sessions.filter(
    (session) => getIsoWeekKey(session.dateIso) === activeWeekKey,
  );

  // Max sessions in any single subject this week
  const sessionsPerSubject = new Map<string, number>();
  for (const session of weekSessions) {
    sessionsPerSubject.set(
      session.subjectId,
      (sessionsPerSubject.get(session.subjectId) ?? 0) + 1,
    );
  }
  const topSubjectEntry = Array.from(sessionsPerSubject.entries()).sort(
    (a, b) => b[1] - a[1],
  )[0];
  const topSubjectName = topSubjectEntry
    ? (subjects.find((s) => s.id === topSubjectEntry[0])?.name ?? 'a subject')
    : (subjects[0]?.name ?? 'a subject');

  const revisionCountThisWeek =
    weekSessions.filter((s) => s.kind === 'revision').length +
    subjects.reduce(
      (sum, subject) =>
        sum +
        subject.topics.filter(
          (t) => t.lastRevisedAt && getIsoWeekKey(t.lastRevisedAt.slice(0, 10)) === activeWeekKey,
        ).length,
      0,
    );

  const completedAssignmentsThisWeek = tasks.filter(
    (t) =>
      t.completed &&
      t.type === 'Assignment' &&
      t.completedAt &&
      getIsoWeekKey(t.completedAt.slice(0, 10)) === activeWeekKey,
  ).length;

  return [
    {
      id: 'weekly-subject-focus',
      title: `Complete 3 sessions in ${topSubjectName}`,
      description: 'Focus deeply on one course across multiple study blocks.',
      current: Math.min(3, topSubjectEntry?.[1] ?? 0),
      target: 3,
      completed: (topSubjectEntry?.[1] ?? 0) >= 3,
      xpReward: XP_VALUES.weeklyChallengeCompleted,
    },
    {
      id: 'weekly-revise-five',
      title: 'Revise 5 topics',
      description: 'Review topics to boost confidence and retention.',
      current: Math.min(5, revisionCountThisWeek),
      target: 5,
      completed: revisionCountThisWeek >= 5,
      xpReward: XP_VALUES.weeklyChallengeCompleted,
    },
    {
      id: 'weekly-assignments-two',
      title: 'Finish 2 assignments',
      description: 'Complete saved assignments within this week.',
      current: Math.min(2, completedAssignmentsThisWeek),
      target: 2,
      completed: completedAssignmentsThisWeek >= 2,
      xpReward: XP_VALUES.weeklyChallengeCompleted,
    },
    {
      id: 'weekly-sessions-four',
      title: 'Complete 4 study sessions',
      description: 'Build steady momentum with four logged study blocks.',
      current: Math.min(4, weekSessions.length),
      target: 4,
      completed: weekSessions.length >= 4,
      xpReward: XP_VALUES.weeklyChallengeCompleted,
    },
  ];
}

export function getBadgeGallery(
  rewards: RewardsState,
): BadgeStatus[] {
  const unlockedMap = new Map(
    rewards.unlockedBadges.map((entry) => [entry.badgeId, entry.unlockedAt]),
  );

  return ACHIEVEMENT_DEFINITIONS.map((def) => {
    const unlockedAt = unlockedMap.get(def.id) ?? null;
    return {
      ...def,
      unlocked: unlockedAt !== null,
      unlockedAt,
    };
  });
}

export function buildTaskCompletionEvent(task: AcademicTask, todayIso: string): {
  eventId: string;
  xp: number;
} {
  const onTime = task.dueDate >= todayIso;
  return {
    eventId: `task-complete:${task.id}`,
    xp:
      XP_VALUES.taskCompletedBase +
      (onTime ? XP_VALUES.taskOnTimeBonus : 0),
  };
}

export function buildTopicCompletionEvent(subjectId: string, topicId: string): {
  eventId: string;
  xp: number;
} {
  return {
    eventId: `topic-complete:${subjectId}:${topicId}`,
    xp: XP_VALUES.topicCompleted,
  };
}

export function buildSessionRewardEvent(session: StudySessionRecord): {
  eventId: string;
  xp: number;
} {
  if (session.kind === 'revision') {
    return {
      eventId: `session:${session.id}`,
      xp: XP_VALUES.revisionCompleted,
    };
  }
  const bonus =
    session.minutes >= 45 ? XP_VALUES.studySessionDeepFocusBonus : 0;
  return {
    eventId: `session:${session.id}`,
    xp: XP_VALUES.studySessionBase + bonus,
  };
}

export interface RewardEvaluationResult {
  nextState: RewardsState;
  xpGained: number;
  newlyUnlocked: Array<{
    badge: AchievementDefinition;
    unlock: AchievementUnlock;
  }>;
}

export function evaluateRewardsUpdate(params: {
  currentState: RewardsState;
  pendingEvents?: Array<{ eventId: string; xp: number }>;
  subjects: Subject[];
  tasks: AcademicTask[];
  sessions: StudySessionRecord[];
  todayIso?: string;
  nowIso?: string;
}): RewardEvaluationResult {
  const todayIso = params.todayIso ?? getTodayIsoDate();
  const nowIso = params.nowIso ?? new Date().toISOString();
  const rewardedIds = new Set(params.currentState.rewardedEventIds);
  let totalXp = params.currentState.totalXp;
  let xpGained = 0;

  const grantOnce = (eventId: string, xp: number) => {
    if (!eventId || xp <= 0 || rewardedIds.has(eventId)) {
      return;
    }
    rewardedIds.add(eventId);
    totalXp += xp;
    xpGained += xp;
  };

  for (const event of params.pendingEvents ?? []) {
    grantOnce(event.eventId, event.xp);
  }

  // Evaluate weekly goal & weekly challenge bonuses once per ISO week
  const weekKey = getIsoWeekKey(todayIso);
  const weekSessions = params.sessions.filter(
    (session) => getIsoWeekKey(session.dateIso) === weekKey,
  );
  const weekMinutes = weekSessions.reduce((sum, s) => sum + s.minutes, 0);
  if (
    params.currentState.weeklyGoalMinutes > 0 &&
    weekMinutes >= params.currentState.weeklyGoalMinutes
  ) {
    grantOnce(`weekly-goal:${weekKey}`, XP_VALUES.weeklyGoalReached);
  }

  const challenges = evaluateWeeklyChallenges(
    params.subjects,
    params.tasks,
    params.sessions,
    todayIso,
  );
  for (const challenge of challenges) {
    if (challenge.completed) {
      grantOnce(`challenge:${weekKey}:${challenge.id}`, challenge.xpReward);
    }
  }

  // Evaluate all 8 achievements deterministically from real user records
  const streaks = computeStudyStreaks(params.sessions, todayIso);
  const onTimeAssignmentsCount = params.tasks.filter(
    (task) =>
      task.type === 'Assignment' &&
      task.completed &&
      task.completedAt &&
      task.completedAt.slice(0, 10) <= task.dueDate,
  ).length;
  const totalRevisionEvents =
    params.sessions.filter((s) => s.kind === 'revision').length +
    params.subjects.reduce(
      (sum, subject) =>
        sum +
        subject.topics.reduce((acc, t) => acc + (t.revisionCount ?? 0), 0),
      0,
    );
  const hasCompletedAllTopicsInAnySubject = params.subjects.some(
    (subject) =>
      subject.topics.length >= 1 &&
      subject.topics.every((topic) => Boolean(topic.completed)),
  );
  const hasFinishedCollectionSubject = params.subjects.some(
    (subject) =>
      subject.topics.length >= 3 &&
      subject.topics.every((topic) => Boolean(topic.completed)),
  );
  const hasMeaningfulFocusSession = params.sessions.some(
    (session) => session.minutes >= 25,
  );

  const badgeConditions: Record<AchievementId, boolean> = {
    'first-steps': params.sessions.length >= 1,
    'consistency-star': streaks.longestStreak >= 7,
    'deadline-champion': onTimeAssignmentsCount >= 5,
    'knowledge-explorer': hasCompletedAllTopicsInAnySubject,
    'revision-master': totalRevisionEvents >= 5,
    'focus-achiever': hasMeaningfulFocusSession,
    'weekly-warrior':
      params.currentState.weeklyGoalMinutes > 0 &&
      weekMinutes >= params.currentState.weeklyGoalMinutes,
    'subject-finisher': hasFinishedCollectionSubject,
  };

  const existingBadges = [...params.currentState.unlockedBadges];
  const unlockedSet = new Set(existingBadges.map((b) => b.badgeId));
  const newlyUnlocked: RewardEvaluationResult['newlyUnlocked'] = [];

  for (const badge of ACHIEVEMENT_DEFINITIONS) {
    if (badgeConditions[badge.id] && !unlockedSet.has(badge.id)) {
      const unlock: AchievementUnlock = {
        badgeId: badge.id,
        unlockedAt: nowIso,
        xpAwarded: badge.xpBonus,
      };
      existingBadges.push(unlock);
      unlockedSet.add(badge.id);
      grantOnce(`badge:${badge.id}`, badge.xpBonus);
      newlyUnlocked.push({ badge, unlock });
    }
  }

  const levelInfo = computeLevelProgress(totalXp);

  return {
    nextState: {
      totalXp,
      level: levelInfo.level,
      rewardedEventIds: Array.from(rewardedIds),
      unlockedBadges: existingBadges,
      weeklyGoalMinutes: params.currentState.weeklyGoalMinutes,
    },
    xpGained,
    newlyUnlocked,
  };
}
