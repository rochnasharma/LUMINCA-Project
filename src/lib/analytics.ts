import type {
  AcademicTask,
  AchievementUnlock,
  DailyPlan,
  StudyGoal,
  StudySessionRecord,
  Subject,
  Topic,
} from '../types/study.ts';
import {
  computeStudyStreaks,
  getIsoWeekKey,
  getShortWeekdayLabel,
  getWeekStartIso,
} from './rewards.ts';
import { getTodayIsoDate, isValidIsoDate, shiftIsoDate } from './tasks.ts';

export type StudyTimeRange = 'daily' | 'weekly' | 'monthly';

export interface TimeSeriesPoint {
  key: string;
  label: string;
  minutes: number;
  sessionsCount: number;
}

export interface StudyTimeAnalytics {
  totalMinutes: number;
  dailyMinutes: number;
  weeklyMinutes: number;
  monthlyMinutes: number;
  averageDailyMinutes: number;
  totalSessions: number;
  dailySeries: TimeSeriesPoint[];
  weeklySeries: TimeSeriesPoint[];
  monthlySeries: TimeSeriesPoint[];
}

export function computeStudyTimeAnalytics(
  sessions: StudySessionRecord[],
  todayIso = getTodayIsoDate(),
): StudyTimeAnalytics {
  const totalMinutes = sessions.reduce((sum, s) => sum + s.minutes, 0);
  const dailyMinutes = sessions
    .filter((s) => s.dateIso === todayIso)
    .reduce((sum, s) => sum + s.minutes, 0);

  const currentWeekKey = getIsoWeekKey(todayIso);
  const weeklyMinutes = sessions
    .filter((s) => getIsoWeekKey(s.dateIso) === currentWeekKey)
    .reduce((sum, s) => sum + s.minutes, 0);

  const currentMonthKey = todayIso.slice(0, 7);
  const monthlyMinutes = sessions
    .filter((s) => s.dateIso.slice(0, 7) === currentMonthKey)
    .reduce((sum, s) => sum + s.minutes, 0);

  const activeDays = new Set(sessions.map((s) => s.dateIso));
  const averageDailyMinutes =
    activeDays.size > 0 ? Math.round(totalMinutes / activeDays.size) : 0;

  // Daily series: last 7 days
  const dailySeries: TimeSeriesPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dateIso = shiftIsoDate(todayIso, -offset);
    const matching = sessions.filter((s) => s.dateIso === dateIso);
    dailySeries.push({
      key: dateIso,
      label: getShortWeekdayLabel(dateIso),
      minutes: matching.reduce((sum, s) => sum + s.minutes, 0),
      sessionsCount: matching.length,
    });
  }

  // Weekly series: last 6 ISO weeks
  const currentWeekMonday = getWeekStartIso(todayIso);
  const weeklySeries: TimeSeriesPoint[] = [];
  for (let w = 5; w >= 0; w -= 1) {
    const monday = shiftIsoDate(currentWeekMonday, -(w * 7));
    const weekKey = getIsoWeekKey(monday);
    const matching = sessions.filter((s) => getIsoWeekKey(s.dateIso) === weekKey);
    weeklySeries.push({
      key: weekKey,
      label: w === 0 ? 'This wk' : monday.slice(5),
      minutes: matching.reduce((sum, s) => sum + s.minutes, 0),
      sessionsCount: matching.length,
    });
  }

  // Monthly series: last 6 calendar months
  const [yr, mo] = todayIso.split('-').map(Number);
  const monthlySeries: TimeSeriesPoint[] = [];
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(yr, mo - 1 - offset, 1));
    const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const matching = sessions.filter((s) => s.dateIso.slice(0, 7) === monthKey);
    monthlySeries.push({
      key: monthKey,
      label: MONTH_NAMES[dt.getUTCMonth()] ?? monthKey,
      minutes: matching.reduce((sum, s) => sum + s.minutes, 0),
      sessionsCount: matching.length,
    });
  }

  return {
    totalMinutes,
    dailyMinutes,
    weeklyMinutes,
    monthlyMinutes,
    averageDailyMinutes,
    totalSessions: sessions.length,
    dailySeries,
    weeklySeries,
    monthlySeries,
  };
}

export interface SubjectAnalyticsRow {
  subjectId: string;
  subjectName: string;
  minutesSpent: number;
  completedTopics: number;
  totalTopics: number;
  completionPercent: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  pendingTasksCount: number;
}

export function computeSubjectAnalytics(
  subjects: Subject[],
  tasks: AcademicTask[],
  sessions: StudySessionRecord[],
): SubjectAnalyticsRow[] {
  return subjects.map((subject) => {
    const minutesSpent = sessions
      .filter((s) => s.subjectId === subject.id)
      .reduce((sum, s) => sum + s.minutes, 0);
    const totalTopics = subject.topics.length;
    const completedTopics = subject.topics.filter((t) => Boolean(t.completed)).length;
    const completionPercent =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    return {
      subjectId: subject.id,
      subjectName: subject.name,
      minutesSpent,
      completedTopics,
      totalTopics,
      completionPercent,
      highCount: subject.topics.filter((t) => t.confidence === 'High').length,
      mediumCount: subject.topics.filter((t) => t.confidence === 'Medium').length,
      lowCount: subject.topics.filter((t) => t.confidence === 'Low').length,
      pendingTasksCount: tasks.filter(
        (task) => task.subjectId === subject.id && !task.completed,
      ).length,
    };
  });
}

export interface AssignmentProductivityAnalytics {
  totalAssignments: number;
  completedAssignments: number;
  pendingAssignments: number;
  overdueAssignments: number;
  completionRate: number;
  onTimeCompletionRate: number;
  plannedMinutes: number;
  actualCompletedMinutes: number;
  tasksCompleted: number;
  tasksPostponed: number;
  dailyConsistencyDaysLast7: number;
  previousWeekMinutes: number;
  currentWeekMinutes: number;
}

export function computeAssignmentAndProductivityAnalytics(
  tasks: AcademicTask[],
  plan: DailyPlan,
  sessions: StudySessionRecord[],
  todayIso = getTodayIsoDate(),
): AssignmentProductivityAnalytics {
  const assignments = tasks.filter((t) => t.type === 'Assignment');
  const completedAssignmentsList = assignments.filter((t) => Boolean(t.completed));
  const completedOnTime = completedAssignmentsList.filter(
    (t) => t.completedAt && t.completedAt.slice(0, 10) <= t.dueDate,
  );
  const pendingAssignments = assignments.filter((t) => !t.completed);
  const overdueAssignments = pendingAssignments.filter(
    (t) => isValidIsoDate(t.dueDate) && t.dueDate < todayIso,
  );

  const completionRate =
    assignments.length > 0
      ? Math.round((completedAssignmentsList.length / assignments.length) * 100)
      : 0;
  const onTimeCompletionRate =
    completedAssignmentsList.length > 0
      ? Math.round((completedOnTime.length / completedAssignmentsList.length) * 100)
      : 0;

  const currentWeekKey = getIsoWeekKey(todayIso);
  const prevWeekKey = getIsoWeekKey(shiftIsoDate(todayIso, -7));

  const currentWeekMinutes = sessions
    .filter((s) => getIsoWeekKey(s.dateIso) === currentWeekKey)
    .reduce((sum, s) => sum + s.minutes, 0);
  const previousWeekMinutes = sessions
    .filter((s) => getIsoWeekKey(s.dateIso) === prevWeekKey)
    .reduce((sum, s) => sum + s.minutes, 0);

  const streaks = computeStudyStreaks(sessions, todayIso);

  return {
    totalAssignments: assignments.length,
    completedAssignments: completedAssignmentsList.length,
    pendingAssignments: pendingAssignments.length,
    overdueAssignments: overdueAssignments.length,
    completionRate,
    onTimeCompletionRate,
    plannedMinutes: plan.totalAllocatedMinutes,
    actualCompletedMinutes: sessions.reduce((sum, s) => sum + s.minutes, 0),
    tasksCompleted: tasks.filter((t) => Boolean(t.completed)).length,
    tasksPostponed: tasks.reduce((sum, t) => sum + (t.postponedCount ?? 0), 0),
    dailyConsistencyDaysLast7: streaks.weeklyActiveDays,
    previousWeekMinutes,
    currentWeekMinutes,
  };
}

export interface TopicReference {
  subjectId: string;
  subjectName: string;
  topic: Topic;
}

export interface TopicMasteryAnalytics {
  highConfidence: TopicReference[];
  mediumConfidence: TopicReference[];
  lowConfidence: TopicReference[];
  needingRevision: TopicReference[];
  recentlyCompleted: TopicReference[];
  totalTopics: number;
}

export function computeTopicMasteryAnalytics(
  subjects: Subject[],
  todayIso = getTodayIsoDate(),
): TopicMasteryAnalytics {
  const highConfidence: TopicReference[] = [];
  const mediumConfidence: TopicReference[] = [];
  const lowConfidence: TopicReference[] = [];
  const needingRevision: TopicReference[] = [];
  const recentlyCompleted: TopicReference[] = [];

  for (const subject of subjects) {
    for (const topic of subject.topics) {
      const ref: TopicReference = {
        subjectId: subject.id,
        subjectName: subject.name,
        topic,
      };
      if (topic.confidence === 'High') highConfidence.push(ref);
      else if (topic.confidence === 'Medium') mediumConfidence.push(ref);
      else lowConfidence.push(ref);

      const overdueRevision =
        topic.nextRevisionDate && topic.nextRevisionDate <= todayIso;
      if (topic.confidence === 'Low' || overdueRevision) {
        needingRevision.push(ref);
      }

      if (topic.completed) {
        recentlyCompleted.push(ref);
      }
    }
  }

  recentlyCompleted.sort((a, b) =>
    (b.topic.completedAt ?? '').localeCompare(a.topic.completedAt ?? ''),
  );

  return {
    highConfidence,
    mediumConfidence,
    lowConfidence,
    needingRevision,
    recentlyCompleted,
    totalTopics:
      highConfidence.length + mediumConfidence.length + lowConfidence.length,
  };
}

export interface RevisionAnalytics {
  topicsRevisedCount: number;
  upcomingRevisions: TopicReference[];
  overdueRevisions: TopicReference[];
  revisionCompletionRate: number;
}

export function computeRevisionAnalytics(
  subjects: Subject[],
  sessions: StudySessionRecord[],
  todayIso = getTodayIsoDate(),
): RevisionAnalytics {
  const upcomingRevisions: TopicReference[] = [];
  const overdueRevisions: TopicReference[] = [];
  let revisedTopics = 0;
  let scheduledOrRevisedTotal = 0;

  for (const subject of subjects) {
    for (const topic of subject.topics) {
      const revised = (topic.revisionCount ?? 0) > 0 || Boolean(topic.lastRevisedAt);
      if (revised) revisedTopics += 1;

      if (topic.nextRevisionDate) {
        scheduledOrRevisedTotal += 1;
        const ref: TopicReference = {
          subjectId: subject.id,
          subjectName: subject.name,
          topic,
        };
        if (topic.nextRevisionDate < todayIso) {
          overdueRevisions.push(ref);
        } else {
          upcomingRevisions.push(ref);
        }
      } else if (revised) {
        scheduledOrRevisedTotal += 1;
      }
    }
  }

  const revisionSessionsCount = sessions.filter((s) => s.kind === 'revision').length;
  const effectiveRevised = Math.max(revisedTopics, revisionSessionsCount);
  const denominator = Math.max(scheduledOrRevisedTotal, revisionSessionsCount);
  const revisionCompletionRate =
    denominator > 0
      ? Math.min(100, Math.round((revisedTopics / denominator) * 100))
      : 0;

  return {
    topicsRevisedCount: effectiveRevised,
    upcomingRevisions,
    overdueRevisions,
    revisionCompletionRate,
  };
}

export interface GoalAnalyticsSummary {
  planned: number;
  completed: number;
  partial: number;
  missed: number;
}

export function computeGoalAnalytics(goals: StudyGoal[]): GoalAnalyticsSummary {
  return {
    planned: goals.length,
    completed: goals.filter((g) => g.status === 'completed').length,
    partial: goals.filter((g) => g.status === 'partial').length,
    missed: goals.filter((g) => g.status === 'missed').length,
  };
}

export interface WeeklyReportData {
  weekKey: string;
  weekStartIso: string;
  weekEndIso: string;
  hasSufficientData: boolean;
  totalStudyMinutes: number;
  mostStudiedSubject: { name: string; minutes: number } | null;
  leastStudiedSubject: { name: string; minutes: number } | null;
  assignmentsCompleted: number;
  assignmentsPending: number;
  topicsCompleted: number;
  topicsNeedingRevision: number;
  studyConsistencyDays: number;
  weeklyGoalTargetMinutes: number;
  weeklyGoalPercent: number;
  goalSummary: GoalAnalyticsSummary;
  dailyBreakdown: TimeSeriesPoint[];
  achievementsUnlockedThisWeek: AchievementUnlock[];
  suggestedImprovements: string[];
  upcomingPriorities: Array<{ title: string; dueDate: string; subjectName: string }>;
}

export function listReportWeekKeys(
  sessions: StudySessionRecord[],
  tasks: AcademicTask[],
  todayIso = getTodayIsoDate(),
): string[] {
  const keys = new Set<string>([getIsoWeekKey(todayIso)]);
  for (const session of sessions) {
    keys.add(getIsoWeekKey(session.dateIso));
  }
  for (const task of tasks) {
    if (task.completedAt) {
      keys.add(getIsoWeekKey(task.completedAt.slice(0, 10)));
    }
  }
  return Array.from(keys).sort().reverse();
}

export function generateWeeklyReport(params: {
  weekKey?: string;
  subjects: Subject[];
  tasks: AcademicTask[];
  sessions: StudySessionRecord[];
  goals: StudyGoal[];
  unlockedBadges: AchievementUnlock[];
  weeklyGoalMinutes: number;
  todayIso?: string;
}): WeeklyReportData {
  const todayIso = params.todayIso ?? getTodayIsoDate();
  const targetWeekKey = params.weekKey ?? getIsoWeekKey(todayIso);

  // Derive the Monday..Sunday span for targetWeekKey
  let probeMonday = getWeekStartIso(todayIso);
  for (let i = -24; i <= 12; i += 1) {
    const candidate = shiftIsoDate(getWeekStartIso(todayIso), i * 7);
    if (getIsoWeekKey(candidate) === targetWeekKey) {
      probeMonday = candidate;
      break;
    }
  }
  const weekStartIso = probeMonday;
  const weekEndIso = shiftIsoDate(weekStartIso, 6);

  const weekSessions = params.sessions.filter(
    (s) => getIsoWeekKey(s.dateIso) === targetWeekKey,
  );
  const totalStudyMinutes = weekSessions.reduce((sum, s) => sum + s.minutes, 0);

  // Per-subject study minutes in week (compare across saved subjects)
  const minutesBySubject = new Map<string, number>();
  for (const subject of params.subjects) {
    minutesBySubject.set(subject.id, 0);
  }
  for (const session of weekSessions) {
    minutesBySubject.set(
      session.subjectId,
      (minutesBySubject.get(session.subjectId) ?? 0) + session.minutes,
    );
  }

  const subjectRows = params.subjects.map((subject) => ({
    name: subject.name,
    minutes: minutesBySubject.get(subject.id) ?? 0,
  }));
  const studiedSubjects = subjectRows
    .filter((r) => r.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
  const mostStudiedSubject = studiedSubjects[0] ?? null;
  const leastStudiedSubject =
    subjectRows.length > 1
      ? [...subjectRows].sort((a, b) => a.minutes - b.minutes)[0]
      : null;

  const assignmentsCompleted = params.tasks.filter(
    (t) =>
      t.type === 'Assignment' &&
      t.completed &&
      t.completedAt &&
      getIsoWeekKey(t.completedAt.slice(0, 10)) === targetWeekKey,
  ).length;
  const assignmentsPending = params.tasks.filter(
    (t) => t.type === 'Assignment' && !t.completed,
  ).length;

  const topicsCompleted = params.subjects.reduce(
    (sum, s) =>
      sum +
      s.topics.filter(
        (t) =>
          t.completed &&
          t.completedAt &&
          getIsoWeekKey(t.completedAt.slice(0, 10)) === targetWeekKey,
      ).length,
    0,
  );

  const mastery = computeTopicMasteryAnalytics(params.subjects, todayIso);
  const topicsNeedingRevision = mastery.needingRevision.length;

  const studyConsistencyDays = new Set(weekSessions.map((s) => s.dateIso)).size;
  const weeklyGoalTargetMinutes = Math.max(1, params.weeklyGoalMinutes);
  const weeklyGoalPercent = Math.min(
    100,
    Math.round((totalStudyMinutes / weeklyGoalTargetMinutes) * 100),
  );

  const weekGoals = params.goals.filter(
    (g) => getIsoWeekKey(g.targetDate) === targetWeekKey,
  );
  const goalSummary = computeGoalAnalytics(weekGoals);

  const dailyBreakdown: TimeSeriesPoint[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dateIso = shiftIsoDate(weekStartIso, i);
    const daySessions = weekSessions.filter((s) => s.dateIso === dateIso);
    dailyBreakdown.push({
      key: dateIso,
      label: getShortWeekdayLabel(dateIso),
      minutes: daySessions.reduce((sum, s) => sum + s.minutes, 0),
      sessionsCount: daySessions.length,
    });
  }

  const achievementsUnlockedThisWeek = params.unlockedBadges.filter(
    (b) => getIsoWeekKey(b.unlockedAt.slice(0, 10)) === targetWeekKey,
  );

  const subjectNameById = new Map(params.subjects.map((s) => [s.id, s.name]));
  const upcomingPriorities = params.tasks
    .filter((t) => !t.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3)
    .map((t) => ({
      title: t.title,
      dueDate: t.dueDate,
      subjectName: subjectNameById.get(t.subjectId) ?? 'Subject',
    }));

  const suggestedImprovements: string[] = [];
  if (topicsNeedingRevision > 0) {
    suggestedImprovements.push(
      `Review ${topicsNeedingRevision} Low-confidence or due revision ${topicsNeedingRevision === 1 ? 'topic' : 'topics'} next week.`,
    );
  }
  if (assignmentsPending > 0) {
    suggestedImprovements.push(
      `Prioritise ${assignmentsPending} pending ${assignmentsPending === 1 ? 'assignment' : 'assignments'} early using your Daily Plan budget.`,
    );
  }
  if (totalStudyMinutes < weeklyGoalTargetMinutes && weekSessions.length > 0) {
    suggestedImprovements.push(
      `You logged ${totalStudyMinutes} of ${weeklyGoalTargetMinutes} target minutes—one extra 30-minute block will close the gap.`,
    );
  }
  if (leastStudiedSubject && leastStudiedSubject.minutes === 0 && mostStudiedSubject) {
    suggestedImprovements.push(
      `${leastStudiedSubject.name} had 0 logged minutes this week; schedule a brief starter session to keep subjects balanced.`,
    );
  }

  const hasSufficientData =
    weekSessions.length > 0 || assignmentsCompleted > 0 || topicsCompleted > 0;

  return {
    weekKey: targetWeekKey,
    weekStartIso,
    weekEndIso,
    hasSufficientData,
    totalStudyMinutes,
    mostStudiedSubject,
    leastStudiedSubject,
    assignmentsCompleted,
    assignmentsPending,
    topicsCompleted,
    topicsNeedingRevision,
    studyConsistencyDays,
    weeklyGoalTargetMinutes,
    weeklyGoalPercent,
    goalSummary,
    dailyBreakdown,
    achievementsUnlockedThisWeek,
    suggestedImprovements,
    upcomingPriorities,
  };
}
