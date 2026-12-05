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
  category?: string;
  dueDate: string;
  estimatedMinutes: number;
  importance: ImportanceLevel;
  completed?: boolean;
  completedAt?: string | null;
  postponedCount?: number;
  createdAt?: string;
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
  startTime?: string | null;
  endTime?: string | null;
  completed?: boolean;
}

export interface AssignmentRecord {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  deadline: string;
  estimatedMinutes: number;
  priority: ImportanceLevel;
  completed: boolean;
  completedAt?: string | null;
  createdAt: string;
}

export interface ExamRecord {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  examDate: string;
  startTime?: string | null;
  location?: string;
  completed: boolean;
  completedAt?: string | null;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettingsRecord {
  theme: ThemeId;
  soundEnabled: boolean;
  welcomeDisabled: boolean;
  returningVisitMode: ReturningVisitMode;
  notificationEnabled: boolean;
  weeklyGoalMinutes: number;
  updatedAt?: string;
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

export type RewardCategoryId =
  | 'consistency'
  | 'focus'
  | 'excellence'
  | 'revision'
  | 'deadline'
  | 'recovery'
  | 'milestone'
  | 'weekly';

export type AchievementId =
  | 'first-steps'
  | 'the-comeback'
  | 'knowledge-builder'
  | 'knowledge-explorer'
  | 'revision-starter'
  | 'revision-master'
  | 'deadline-guardian'
  | 'deadline-champion'
  | 'focus-achiever'
  | 'deep-focus'
  | 'the-explorer'
  | 'consistency-champion'
  | 'consistency-star'
  | 'the-finisher'
  | 'weekly-warrior'
  | 'perfect-week'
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
  completedDailyPlansCount?: number;
}

export type ThemeId = 'yellow' | 'pink' | 'blue' | 'white' | 'dark';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  rememberMe: boolean;
}

export interface AuthWorkspaceSnapshot {
  subjects: Subject[];
  tasks: AcademicTask[];
  plan?: DailyPlan;
  sessions: StudySessionRecord[];
  assignments?: AssignmentRecord[];
  exams?: ExamRecord[];
  rewards: RewardsState;
  goals: StudyGoal[];
  theme?: ThemeId;
  updatedAt: string;
}

export type ReturningVisitMode = 'short' | 'skip';

export interface IntroPreference {
  hasCompletedFirstIntro: boolean;
  returningVisitMode: ReturningVisitMode;
}

export interface SoundPreference {
  enabled: boolean;
  welcomeDisabled: boolean;
}
