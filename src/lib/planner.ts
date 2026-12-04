import type {
  AcademicTask,
  ConfidenceLevel,
  DailyPlan,
  ImportanceLevel,
  PlannedStudyItem,
  Subject,
  UnscheduledTask,
} from '../types/study.ts';
import { getCalendarDayDiff, getTodayIsoDate, isValidIsoDate } from './tasks.ts';

export const PRIORITY_WEIGHTS = {
  urgency: 0.4,
  importance: 0.25,
  confidence: 0.25,
  durationFit: 0.1,
} as const;

const IMPORTANCE_SCORE_100: Record<ImportanceLevel, number> = {
  High: 100,
  Medium: 60,
  Low: 25,
};

const CONFIDENCE_NEED_100: Record<ConfidenceLevel, number> = {
  Low: 100,
  Medium: 50,
  High: 15,
};

const IMPORTANCE_TIE_ORDER: Record<ImportanceLevel, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function validateAvailableMinutes(
  raw: number | string,
): { ok: true; minutes: number } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : String(raw);
  if (!trimmed) {
    return { ok: false, error: 'Enter your available study minutes.' };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
    return {
      ok: false,
      error: 'Available study time must be a positive whole number of minutes.',
    };
  }

  return { ok: true, minutes: parsed };
}

function scoreUrgency(
  dueDate: string,
  todayIso: string,
): { score100: number; reason: string } {
  if (!isValidIsoDate(dueDate)) {
    return { score100: 10, reason: 'Unverified due date' };
  }

  const diff = getCalendarDayDiff(dueDate, todayIso);
  if (diff < 0) {
    const overdueDays = Math.abs(diff);
    return {
      score100: 100,
      reason: `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`,
    };
  }
  if (diff === 0) {
    return { score100: 88, reason: 'Due today' };
  }
  if (diff === 1) {
    return { score100: 78, reason: 'Due tomorrow' };
  }
  if (diff <= 3) {
    return { score100: 65, reason: `Due in ${diff} days` };
  }
  if (diff <= 7) {
    return { score100: 45, reason: `Due in ${diff} days` };
  }
  if (diff <= 14) {
    return { score100: 25, reason: `Due in ${diff} days` };
  }
  return { score100: 10, reason: `Due in ${diff} days` };
}

/**
 * Aggregates topic confidence from the task's associated Subject without
 * requiring a topicId link on AcademicTask: 60% peak topic need + 40% average
 * topic need across all topics in that subject (neutral 50 if 0 topics).
 */
function scoreSubjectConfidence(
  subject: Subject | undefined,
): { score100: number; reason: string } {
  if (!subject || subject.topics.length === 0) {
    return {
      score100: 50,
      reason: 'Neutral subject confidence (no topics logged)',
    };
  }

  const needs = subject.topics.map((topic) => CONFIDENCE_NEED_100[topic.confidence]);
  const maxNeed = Math.max(...needs);
  const meanNeed = needs.reduce((sum, n) => sum + n, 0) / needs.length;
  const score100 = roundOneDecimal(0.6 * maxNeed + 0.4 * meanNeed);

  const lowCount = subject.topics.filter((topic) => topic.confidence === 'Low').length;
  const mediumCount = subject.topics.filter(
    (topic) => topic.confidence === 'Medium',
  ).length;

  if (lowCount > 0) {
    return {
      score100,
      reason: `${lowCount} Low-confidence ${lowCount === 1 ? 'topic' : 'topics'} in ${subject.name}`,
    };
  }
  if (mediumCount > 0) {
    return {
      score100,
      reason: `${mediumCount} Medium-confidence ${mediumCount === 1 ? 'topic' : 'topics'} in ${subject.name}`,
    };
  }
  return {
    score100,
    reason: `High confidence across ${subject.name} topics`,
  };
}

function scoreDurationFit(
  estimatedMinutes: number,
  availableMinutes: number,
): { score100: number; reason: string } {
  if (availableMinutes <= 0 || estimatedMinutes > availableMinutes) {
    return { score100: 0, reason: `Requires ${estimatedMinutes} min` };
  }
  if (estimatedMinutes <= availableMinutes * 0.5) {
    return {
      score100: 100,
      reason: `Fits comfortably (${estimatedMinutes} min)`,
    };
  }
  return {
    score100: 60,
    reason: `Fits daily budget (${estimatedMinutes} min)`,
  };
}

export interface TaskScoreDetails {
  task: AcademicTask;
  priorityScore: number;
  breakdown: PlannedStudyItem['breakdown'];
  reasons: string[];
}

export function scoreTask(
  task: AcademicTask,
  subjects: Subject[],
  availableMinutes: number,
  todayIso = getTodayIsoDate(),
): TaskScoreDetails {
  const subject = subjects.find((s) => s.id === task.subjectId);
  const urgency = scoreUrgency(task.dueDate, todayIso);
  const importanceScore100 = IMPORTANCE_SCORE_100[task.importance];
  const confidence = scoreSubjectConfidence(subject);
  const duration = scoreDurationFit(task.estimatedMinutes, availableMinutes);

  const weightedUrgency = roundOneDecimal(
    PRIORITY_WEIGHTS.urgency * urgency.score100,
  );
  const weightedImportance = roundOneDecimal(
    PRIORITY_WEIGHTS.importance * importanceScore100,
  );
  const weightedConfidence = roundOneDecimal(
    PRIORITY_WEIGHTS.confidence * confidence.score100,
  );
  const weightedDuration = roundOneDecimal(
    PRIORITY_WEIGHTS.durationFit * duration.score100,
  );

  const priorityScore = roundOneDecimal(
    weightedUrgency + weightedImportance + weightedConfidence + weightedDuration,
  );

  return {
    task,
    priorityScore,
    breakdown: {
      urgency: weightedUrgency,
      importance: weightedImportance,
      confidence: weightedConfidence,
      durationFit: weightedDuration,
    },
    reasons: [
      urgency.reason,
      `${task.importance} importance`,
      confidence.reason,
      duration.reason,
    ],
  };
}

function compareScoredTasks(a: TaskScoreDetails, b: TaskScoreDetails): number {
  if (b.priorityScore !== a.priorityScore) {
    return b.priorityScore - a.priorityScore;
  }

  const dateCmp = a.task.dueDate.localeCompare(b.task.dueDate);
  if (dateCmp !== 0) {
    return dateCmp;
  }

  const impCmp =
    IMPORTANCE_TIE_ORDER[b.task.importance] -
    IMPORTANCE_TIE_ORDER[a.task.importance];
  if (impCmp !== 0) {
    return impCmp;
  }

  if (a.task.estimatedMinutes !== b.task.estimatedMinutes) {
    return a.task.estimatedMinutes - b.task.estimatedMinutes;
  }

  const titleCmp = a.task.title.localeCompare(b.task.title);
  if (titleCmp !== 0) {
    return titleCmp;
  }

  return a.task.id.localeCompare(b.task.id);
}

export interface GeneratePlanInput {
  subjects: Subject[];
  tasks: AcademicTask[];
  availableMinutes: number;
  todayIso?: string;
}

export function generateDailyPlan({
  subjects,
  tasks,
  availableMinutes,
  todayIso = getTodayIsoDate(),
}: GeneratePlanInput): DailyPlan {
  const safeBudget =
    Number.isFinite(availableMinutes) && availableMinutes > 0
      ? Math.floor(availableMinutes)
      : 0;
  const generatedAt = new Date().toISOString();

  const pendingTasks = tasks.filter(
    (task) =>
      !task.completed &&
      Number.isFinite(task.estimatedMinutes) &&
      task.estimatedMinutes > 0,
  );

  if (pendingTasks.length === 0) {
    return {
      availableMinutes: safeBudget,
      generatedAt,
      items: [],
      unscheduledTasks: [],
      totalAllocatedMinutes: 0,
    };
  }

  const scored = pendingTasks
    .map((task) => scoreTask(task, subjects, safeBudget, todayIso))
    .sort(compareScoredTasks);

  if (safeBudget === 0) {
    return {
      availableMinutes: 0,
      generatedAt,
      items: [],
      unscheduledTasks: scored.map((entry) => ({
        taskId: entry.task.id,
        reason: 'No available study minutes entered.',
      })),
      totalAllocatedMinutes: 0,
    };
  }

  let remainingMinutes = safeBudget;
  let totalAllocatedMinutes = 0;
  const items: PlannedStudyItem[] = [];
  const unscheduledTasks: UnscheduledTask[] = [];

  for (const entry of scored) {
    const needed = entry.task.estimatedMinutes;
    if (needed <= remainingMinutes) {
      items.push({
        taskId: entry.task.id,
        rank: items.length + 1,
        allocatedMinutes: needed,
        priorityScore: entry.priorityScore,
        breakdown: entry.breakdown,
        reasons: entry.reasons,
      });
      remainingMinutes -= needed;
      totalAllocatedMinutes += needed;
    } else {
      unscheduledTasks.push({
        taskId: entry.task.id,
        reason:
          needed > safeBudget
            ? `Needs ${needed} min; exceeds your ${safeBudget} min total budget.`
            : `Needs ${needed} min; only ${remainingMinutes} min remaining after higher-priority work.`,
      });
    }
  }

  return {
    availableMinutes: safeBudget,
    generatedAt,
    items,
    unscheduledTasks,
    totalAllocatedMinutes,
  };
}
