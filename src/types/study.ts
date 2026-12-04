export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export type ImportanceLevel = 'Low' | 'Medium' | 'High';

export type TaskType = 'Assignment' | 'Quiz' | 'Study Task';

export type AppView =
  | 'dashboard'
  | 'subjects'
  | 'tasks'
  | 'plan'
  | 'rewards'
  | 'analytics';

export interface Topic {
  id: string;
  name: string;
  confidence: ConfidenceLevel;
  completed?: boolean;
  completedAt?: string | null;
  lastRevisedAt?: string | null;
  nextRevisionDate?: string | null;
  revisionCount?: number;
}

export interface Subject {
  id: string;
  name: string;
  topics: Topic[];
}

export interface AcademicTask {
  id: string;
  title: string;
  subjectId: string;
  type: TaskType;
  dueDate: string;
  estimatedMinutes: number;
  importance: ImportanceLevel;
  completed?: boolean;
  completedAt?: string | null;
  postponedCount?: number;
}

export interface PlannedStudyItem {
  taskId: string;
  rank: number;
  allocatedMinutes: number;
  priorityScore: number;
  breakdown: {
    urgency: number;
    importance: number;
    confidence: number;
    durationFit: number;
  };
  reasons: string[];
}

export interface UnscheduledTask {
  taskId: string;
  reason: string;
}

export interface DailyPlan {
  availableMinutes: number;
  generatedAt: string | null;
  items: PlannedStudyItem[];
  unscheduledTasks: UnscheduledTask[];
  totalAllocatedMinutes: number;
}

export type StudySessionKind = 'study' | 'revision' | 'assignment' | 'quiz';

export interface StudySessionRecord {
  id: string;
  subjectId: string;
  taskId?: string | null;
  topicId?: string | null;
  title: string;
  minutes: number;
  kind: StudySessionKind;
  completedAt: string;
  dateIso: string;
}

export type StudyGoalStatus = 'planned' | 'partial' | 'completed' | 'missed';

export interface StudyGoal {
  id: string;
  title: string;
  subjectId?: string | null;
  targetDate: string;
  status: StudyGoalStatus;
  createdAt: string;
}

export type AchievementId =
  | 'first-steps'
  | 'consistency-star'
  | 'deadline-champion'
  | 'knowledge-explorer'
  | 'revision-master'
  | 'focus-achiever'
  | 'weekly-warrior'
  | 'subject-finisher';

export interface AchievementUnlock {
  badgeId: AchievementId;
  unlockedAt: string;
  xpAwarded: number;
}

export interface RewardsState {
  totalXp: number;
  level: number;
  rewardedEventIds: string[];
  unlockedBadges: AchievementUnlock[];
  weeklyGoalMinutes: number;
}

export interface SoundPreference {
  enabled: boolean;
  welcomeDisabled: boolean;
}
