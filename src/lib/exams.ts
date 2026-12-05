import type {
  ExamRecord,
  ExamTopicRecord,
  ExamType,
  RevisionTaskRecord,
} from '../types/study.ts';
import { getCalendarDayDiff, getTodayIsoDate, isValidIsoDate } from './tasks.ts';

export const EXAM_TYPES: readonly ExamType[] = [
  'Mid-semester',
  'End-semester',
  'Internal assessment',
  'Practical examination',
  'Viva',
  'Competitive examination',
  'Other',
];

export type ExamTimelineFilter =
  | 'all'
  | 'upcoming'
  | 'week'
  | 'month'
  | 'completed';

export type ExamCountdownTone =
  | 'completed'
  | 'today'
  | 'soon'
  | 'upcoming'
  | 'overdue';

export interface ExamCountdownInfo {
  daysRemaining: number | null;
  label: string;
  statusLabel: 'Completed' | 'Exam Today' | 'Overdue' | 'Upcoming';
  tone: ExamCountdownTone;
  isOverdue: boolean;
  isToday: boolean;
}

export interface ExamSyllabusProgress {
  percent: number;
  completedCount: number;
  totalCount: number;
  remainingCount: number;
  isManual: boolean;
}

export interface ExamReminderAlert {
  examId: string;
  examTitle: string;
  subjectName: string;
  examDate: string;
  daysRemaining: number;
  milestone: 7 | 3 | 1 | 0;
  message: string;
}

export function getLocalTodayIso(now = new Date()): string {
  return getTodayIsoDate(now);
}

export function computeExamCountdown(
  exam: Pick<ExamRecord, 'examDate' | 'completed'>,
  todayIso = getLocalTodayIso(),
): ExamCountdownInfo {
  if (exam.completed) {
    return {
      daysRemaining: null,
      label: 'Completed',
      statusLabel: 'Completed',
      tone: 'completed',
      isOverdue: false,
      isToday: false,
    };
  }

  if (!isValidIsoDate(exam.examDate)) {
    return {
      daysRemaining: null,
      label: 'Invalid date',
      statusLabel: 'Upcoming',
      tone: 'upcoming',
      isOverdue: false,
      isToday: false,
    };
  }

  const diff = getCalendarDayDiff(exam.examDate, todayIso);
  if (diff < 0) {
    const overdue = Math.abs(diff);
    return {
      daysRemaining: diff,
      label: `Overdue by ${overdue} ${overdue === 1 ? 'day' : 'days'}`,
      statusLabel: 'Overdue',
      tone: 'overdue',
      isOverdue: true,
      isToday: false,
    };
  }

  if (diff === 0) {
    return {
      daysRemaining: 0,
      label: 'Today',
      statusLabel: 'Exam Today',
      tone: 'today',
      isOverdue: false,
      isToday: true,
    };
  }

  if (diff === 1) {
    return {
      daysRemaining: 1,
      label: 'Tomorrow',
      statusLabel: 'Upcoming',
      tone: 'soon',
      isOverdue: false,
      isToday: false,
    };
  }

  return {
    daysRemaining: diff,
    label: `${diff} days remaining`,
    statusLabel: 'Upcoming',
    tone: diff <= 7 ? 'soon' : 'upcoming',
    isOverdue: false,
    isToday: false,
  };
}

export function computeExamSyllabusProgress(
  exam: Pick<ExamRecord, 'manualProgress' | 'completed'>,
  topics: ExamTopicRecord[],
): ExamSyllabusProgress {
  if (topics.length > 0) {
    const completedCount = topics.filter((t) => t.completed).length;
    const totalCount = topics.length;
    const percent = Math.round((completedCount / totalCount) * 100);
    return {
      percent,
      completedCount,
      totalCount,
      remainingCount: totalCount - completedCount,
      isManual: false,
    };
  }

  const manual = exam.completed
    ? 100
    : Math.max(0, Math.min(100, Math.round(exam.manualProgress ?? 0)));

  return {
    percent: manual,
    completedCount: 0,
    totalCount: 0,
    remainingCount: 0,
    isManual: true,
  };
}

export function sortExamsChronologically(exams: ExamRecord[]): ExamRecord[] {
  return [...exams].sort((a, b) => {
    if (a.completed !== b.completed) {
      return Number(a.completed) - Number(b.completed);
    }
    const dateCmp = a.examDate.localeCompare(b.examDate);
    if (dateCmp !== 0) return dateCmp;
    return (a.startTime ?? '').localeCompare(b.startTime ?? '');
  });
}

export function filterAndSortExams(
  exams: ExamRecord[],
  filter: ExamTimelineFilter,
  todayIso = getLocalTodayIso(),
): ExamRecord[] {
  const sorted = sortExamsChronologically(exams);

  return sorted.filter((exam) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return Boolean(exam.completed);
    if (exam.completed) return false;

    const diff = isValidIsoDate(exam.examDate)
      ? getCalendarDayDiff(exam.examDate, todayIso)
      : -1;

    if (filter === 'upcoming') return diff >= 0;
    if (filter === 'week') return diff >= 0 && diff <= 7;
    if (filter === 'month') return diff >= 0 && diff <= 30;
    return true;
  });
}

export function findNearestUpcomingExam(
  exams: ExamRecord[],
  todayIso = getLocalTodayIso(),
): ExamRecord | null {
  const upcoming = sortExamsChronologically(exams).filter((exam) => {
    if (exam.completed || !isValidIsoDate(exam.examDate)) return false;
    return getCalendarDayDiff(exam.examDate, todayIso) >= 0;
  });
  return upcoming[0] ?? null;
}

const REMINDER_MILESTONES: readonly (7 | 3 | 1 | 0)[] = [7, 3, 1, 0];

export function computeExamNotifications(
  exams: ExamRecord[],
  subjectNameLookup: (exam: ExamRecord) => string,
  todayIso = getLocalTodayIso(),
): ExamReminderAlert[] {
  const alerts: ExamReminderAlert[] = [];

  for (const exam of sortExamsChronologically(exams)) {
    if (exam.completed || !isValidIsoDate(exam.examDate)) continue;
    const diff = getCalendarDayDiff(exam.examDate, todayIso);
    if (
      diff === 7 ||
      diff === 3 ||
      diff === 1 ||
      diff === 0
    ) {
      const subjectName = subjectNameLookup(exam) || 'Subject';
      const milestone = REMINDER_MILESTONES.find((m) => m === diff)!;
      const message =
        milestone === 0
          ? `Exam Day: ${exam.title} (${subjectName}) is today.`
          : milestone === 1
            ? `Tomorrow: ${exam.title} (${subjectName}) is 1 day away.`
            : `${milestone} days left until ${exam.title} (${subjectName}).`;

      alerts.push({
        examId: exam.id,
        examTitle: exam.title,
        subjectName,
        examDate: exam.examDate,
        daysRemaining: diff,
        milestone,
        message,
      });
    }
  }

  return alerts;
}

export function classifyRevisionTasks(
  tasks: RevisionTaskRecord[],
  todayIso = getLocalTodayIso(),
): {
  overdue: RevisionTaskRecord[];
  upcoming: RevisionTaskRecord[];
  completed: RevisionTaskRecord[];
} {
  const overdue: RevisionTaskRecord[] = [];
  const upcoming: RevisionTaskRecord[] = [];
  const completed: RevisionTaskRecord[] = [];

  const sorted = [...tasks].sort((a, b) =>
    a.plannedDate.localeCompare(b.plannedDate),
  );

  for (const item of sorted) {
    if (item.completed) {
      completed.push(item);
      continue;
    }
    const diff = isValidIsoDate(item.plannedDate)
      ? getCalendarDayDiff(item.plannedDate, todayIso)
      : 0;
    if (diff < 0) {
      overdue.push(item);
    } else {
      upcoming.push(item);
    }
  }

  return { overdue, upcoming, completed };
}
