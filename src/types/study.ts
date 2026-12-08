export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export type ImportanceLevel = 'Low' | 'Medium' | 'High';

export type TaskType = 'Assignment' | 'Quiz' | 'Study Task';

export type TaskTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export type AlarmSoundId =
  | 'gentle-bell'
  | 'soft-chime'
  | 'digital-beep'
  | 'classic-alarm'
  | 'glass-bell'
  | 'piano-notes'
  | 'notification-pulse'
  | 'soft-morning-tone'
  | 'futuristic-alert'
  | 'calm-reminder';

export type AppView =
  | 'dashboard'
  | 'subjects'
  | 'tasks'
  | 'timer'
  | 'plan'
  | 'calendar'
  | 'exams'
  | 'grades'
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
  description?: string;
  subjectId: string;
  type: TaskType;
  category?: string;
  dueDate: string;
  startTime?: string | null;
  estimatedMinutes: number;
  importance: ImportanceLevel;
  completed?: boolean;
  completedAt?: string | null;
  postponedCount?: number;
  createdAt?: string;
  timerEnabled?: boolean;
  timerDurationSeconds?: number;
  timerRemainingSeconds?: number;
  timerStatus?: TaskTimerStatus;
  timerStartedAt?: number | null;
  timerCompletedAt?: string | null;
  timerAlarmSound?: AlarmSoundId;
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

export type ExamType =
  | 'Mid-semester'
  | 'End-semester'
  | 'Internal assessment'
  | 'Practical examination'
  | 'Viva'
  | 'Competitive examination'
  | 'Other';

export interface ExamRecord {
  id: string;
  subjectId: string;
  subjectName?: string;
  title: string;
  description: string;
  examDate: string;
  startTime?: string | null;
  location?: string;
  examType?: ExamType;
  semester?: string;
  priority?: ImportanceLevel;
  manualProgress?: number;
  completed: boolean;
  completedAt?: string | null;
  createdAt: string;
}

export interface ExamTopicRecord {
  id: string;
  examId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface RevisionTaskRecord {
  id: string;
  examId: string;
  topic: string;
  plannedDate: string;
  completed: boolean;
  notes: string;
  createdAt: string;
}

export type AcademicSubjectType =
  | 'Theory'
  | 'Practical'
  | 'Lab'
  | 'Project'
  | 'Other';

export type SubjectGradeEntryMode = 'points' | 'scale' | 'marks';

export interface AcademicSemesterRecord {
  id: string;
  name: string;
  termOrder: number;
  isCompleted: boolean;
  includeInCgpa: boolean;
  notes?: string;
  createdAt: string;
}

export interface AcademicSubjectRecord {
  id: string;
  semesterId: string;
  name: string;
  code?: string;
  credits: number;
  marksObtained?: number | null;
  maxMarks?: number | null;
  gradeLabel: string;
  gradePoints: number | null;
  subjectType: AcademicSubjectType;
  isGraded: boolean;
  includeInGpa: boolean;
  createdAt: string;
}

export interface GradingScaleEntry {
  label: string;
  points: number;
  minPercentage: number;
}

export interface GradingScaleRecord {
  id: string;
  name: string;
  maxGpa: number;
  passingMarks: number;
  entries: GradingScaleEntry[];
  percentageDivisor?: number | null;
  percentageOffset?: number | null;
  isDefault: boolean;
  createdAt?: string;
}

export interface AcademicPreferencesRecord {
  targetCgpa: number | null;
  activeScaleId?: string | null;
  examRemindersEnabled: boolean;
  browserNotificationsEnabled: boolean;
  updatedAt?: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export type BuiltInLogoId =
  | 'moon-star'
  | 'l-monogram'
  | 'orbit'
  | 'bloom'
  | 'guiding-star'
  | 'wordmark'
  | 'classic-luxury';

export interface BrandCustomAsset {
  src: string;
  storagePath?: string;
  mimeType: string;
  fileName?: string;
  sizeBytes?: number;
}

export interface BrandLogoConfig {
  mode: 'builtin' | 'custom';
  builtInId: BuiltInLogoId;
  brandText: string;
  showWordmark: boolean;
  sizeScale: number;
  iconSizePx: number;
  wordmarkSizePx: number;
  spacingPx: number;
  arrangement: 'horizontal' | 'vertical';
  alignment: 'default' | 'left' | 'center';
  backgroundStyle: 'glass' | 'solid' | 'minimal' | 'none';
  positionMode: 'default' | 'flush' | 'elevated';
  introAnimationEnabled: boolean;
  customLight?: BrandCustomAsset | null;
  customDark?: BrandCustomAsset | null;
  customTintMode: 'original' | 'theme';
  updatedAt?: string;
}

export interface UserSettingsRecord {
  theme: ThemeId;
  soundEnabled: boolean;
  welcomeDisabled: boolean;
  returningVisitMode: ReturningVisitMode;
  notificationEnabled: boolean;
  weeklyGoalMinutes: number;
  logoConfig?: BrandLogoConfig;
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
  examTopics?: ExamTopicRecord[];
  revisionTasks?: RevisionTaskRecord[];
  calendarEvents?: CalendarEventRecord[];
  academicSemesters?: AcademicSemesterRecord[];
  academicSubjects?: AcademicSubjectRecord[];
  gradingScales?: GradingScaleRecord[];
  academicPreferences?: AcademicPreferencesRecord;
  rewards: RewardsState;
  goals: StudyGoal[];
  theme?: ThemeId;
  soundPrefs?: SoundPreference;
  studyTimer?: StudyTimerRuntimeState;
  brandConfig?: BrandLogoConfig;
  updatedAt: string;
}

export type CalendarEventCategory =
  | 'Assignment'
  | 'Examination'
  | 'Study Session'
  | 'Personal'
  | 'Project'
  | 'Other';

export interface CalendarEventRecord {
  id: string;
  title: string;
  description: string;
  date: string;
  startTime?: string | null;
  endTime?: string | null;
  category: CalendarEventCategory;
  priority: ImportanceLevel;
  completed: boolean;
  completedAt?: string | null;
  linkedTaskId?: string | null;
  linkedAssignmentId?: string | null;
  linkedExamId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReturningVisitMode = 'short' | 'skip';

export interface IntroPreference {
  hasCompletedFirstIntro: boolean;
  returningVisitMode: ReturningVisitMode;
}

export type SoundThemeId =
  | 'minimal'
  | 'soft-calm'
  | 'premium'
  | 'playful'
  | 'digital';

export interface SoundPreference {
  enabled: boolean;
  welcomeDisabled: boolean;
  theme?: SoundThemeId;
  volume?: number;
  alarmEnabled?: boolean;
  alarmSound?: AlarmSoundId;
  alarmVolume?: number;
}

export type StudyTimerMode = 'countdown' | 'pomodoro' | 'break';

export type StudyTimerPhase = 'study' | 'short-break' | 'long-break';

export type StudyTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface PomodoroSettings {
  studyMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
}

export interface StudyTimerRuntimeState {
  mode: StudyTimerMode;
  phase: StudyTimerPhase;
  status: StudyTimerStatus;
  durationSeconds: number;
  remainingSeconds: number;
  startedAt: number | null;
  completedAt: string | null;
  completedDurationSeconds: number;
  linkedTaskId: string | null;
  alarmSound: AlarmSoundId;
  pomodoroCompletedSessions: number;
  pomodoroSettings: PomodoroSettings;
  customHours: number;
  customMinutes: number;
  customBreakMinutes: number;
}
