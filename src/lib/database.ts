import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type {
  AcademicPreferencesRecord,
  AcademicSemesterRecord,
  AcademicSubjectRecord,
  AcademicSubjectType,
  AcademicTask,
  AlarmSoundId,
  AssignmentRecord,
  AuthUser,
  AuthWorkspaceSnapshot,
  BrandLogoConfig,
  CalendarEventCategory,
  CalendarEventRecord,
  DailyPlan,
  ExamRecord,
  ExamTopicRecord,
  ExamType,
  GradingScaleEntry,
  GradingScaleRecord,
  ImportanceLevel,
  ReturningVisitMode,
  RevisionTaskRecord,
  RewardsState,
  StudyGoal,
  StudySessionKind,
  StudySessionRecord,
  Subject,
  TaskTimerStatus,
  TaskType,
  ThemeId,
  UserProfile,
  UserSettingsRecord,
} from '../types/study.ts';
import {
  BRAND_ASSETS_BUCKET,
  DEFAULT_BRAND_LOGO_CONFIG,
  normalizeBrandLogoConfig,
} from './branding.ts';
import {
  ensureUuid,
  getSupabaseClient,
  type SupabasePublicConfig,
} from './supabase.ts';
import {
  DEFAULT_THEME_ID,
  isValidThemeId,
  normalizeThemeId,
} from './theme.ts';

export interface CompleteUserDatabaseResult {
  ok: boolean;
  profile: UserProfile | null;
  settings: UserSettingsRecord | null;
  workspace: AuthWorkspaceSnapshot | null;
  tasks: AcademicTask[] | null;
  sessions: StudySessionRecord[] | null;
  assignments: AssignmentRecord[] | null;
  exams: ExamRecord[] | null;
  examTopics: ExamTopicRecord[] | null;
  revisionTasks: RevisionTaskRecord[] | null;
  calendarEvents: CalendarEventRecord[] | null;
  academicSemesters: AcademicSemesterRecord[] | null;
  academicSubjects: AcademicSubjectRecord[] | null;
  gradingScales: GradingScaleRecord[] | null;
  academicPreferences: AcademicPreferencesRecord | null;
  migrationMissing?: boolean;
  error?: string;
}

const VALID_EXAM_TYPES: readonly ExamType[] = [
  'Mid-semester',
  'End-semester',
  'Internal assessment',
  'Practical examination',
  'Viva',
  'Competitive examination',
  'Other',
];
const VALID_SUBJECT_TYPES: readonly AcademicSubjectType[] = [
  'Theory',
  'Practical',
  'Lab',
  'Project',
  'Other',
];

export interface DbActionResult {
  ok: boolean;
  error?: string;
}

const VALID_TASK_TYPES: readonly TaskType[] = ['Assignment', 'Quiz', 'Study Task'];
const VALID_IMPORTANCE: readonly ImportanceLevel[] = ['Low', 'Medium', 'High'];
const VALID_CALENDAR_CATEGORIES: readonly CalendarEventCategory[] = [
  'Assignment',
  'Examination',
  'Study Session',
  'Personal',
  'Project',
  'Other',
];
const VALID_SESSION_KINDS: readonly StudySessionKind[] = [
  'study',
  'revision',
  'assignment',
  'quiz',
];

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    Boolean(err.message && err.message.toLowerCase().includes('does not exist'))
  );
}

function formatDbError(err: { message?: string } | null, fallback: string): string {
  const msg = err?.message?.trim() ?? '';
  if (!msg) return fallback;
  const lower = msg.toLowerCase();
  if (lower.includes('invalid path specified in request url')) {
    console.error('[LUMINCA DB] Invalid Supabase endpoint path:', msg);
    return 'Cloud database URL path is misconfigured. Verify VITE_SUPABASE_URL does not include /rest/v1/ or extra path segments.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    console.error('[LUMINCA DB] Network error reaching Supabase database:', msg);
    return 'Could not connect to the cloud database right now. Your changes are still saved locally.';
  }
  return msg;
}

function getSubjectNameMap(subjects: Subject[]): Map<string, string> {
  return new Map(subjects.map((s) => [s.id, s.name]));
}

export function mapTaskRowToModel(row: Record<string, unknown>): AcademicTask | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const subjectId = typeof row.subject_id === 'string' ? row.subject_id : '';
  const deadline = typeof row.deadline === 'string' ? row.deadline.slice(0, 10) : '';
  if (!id || !title || !deadline) return null;

  const taskType = VALID_TASK_TYPES.includes(row.task_type as TaskType)
    ? (row.task_type as TaskType)
    : 'Study Task';
  const importance = VALID_IMPORTANCE.includes(row.priority as ImportanceLevel)
    ? (row.priority as ImportanceLevel)
    : 'Medium';
  const estimatedMinutes =
    typeof row.estimated_minutes === 'number' && row.estimated_minutes > 0
      ? Math.round(row.estimated_minutes)
      : 30;

  return {
    id,
    title,
    subjectId,
    type: taskType,
    category:
      typeof row.category === 'string' && row.category.trim()
        ? row.category
        : undefined,
    dueDate: deadline,
    estimatedMinutes,
    importance,
    completed: Boolean(row.completed),
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
    postponedCount:
      typeof row.postponed_count === 'number' ? row.postponed_count : 0,
    createdAt: typeof row.created_at === 'string' ? row.created_at : undefined,
    ...(typeof row.description === 'string' && row.description.trim()
      ? { description: row.description.trim() }
      : {}),
    ...(typeof row.start_time === 'string' && row.start_time.trim()
      ? { startTime: row.start_time.trim().slice(0, 5) }
      : {}),
    ...(typeof row.timer_enabled === 'boolean'
      ? { timerEnabled: row.timer_enabled }
      : {}),
    ...(typeof row.timer_duration_seconds === 'number' &&
    row.timer_duration_seconds > 0
      ? { timerDurationSeconds: Math.round(row.timer_duration_seconds) }
      : {}),
    ...(typeof row.timer_remaining_seconds === 'number' &&
    row.timer_remaining_seconds >= 0
      ? { timerRemainingSeconds: Math.round(row.timer_remaining_seconds) }
      : {}),
    ...(row.timer_status === 'idle' ||
    row.timer_status === 'running' ||
    row.timer_status === 'paused' ||
    row.timer_status === 'completed'
      ? { timerStatus: row.timer_status as TaskTimerStatus }
      : {}),
    ...(typeof row.timer_started_at === 'number'
      ? { timerStartedAt: row.timer_started_at }
      : {}),
    ...(typeof row.timer_completed_at === 'string'
      ? { timerCompletedAt: row.timer_completed_at }
      : {}),
    ...(typeof row.timer_alarm_sound === 'string' && row.timer_alarm_sound.trim()
      ? { timerAlarmSound: row.timer_alarm_sound.trim() as AlarmSoundId }
      : {}),
  };
}

export function mapSessionRowToModel(
  row: Record<string, unknown>,
): StudySessionRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const subjectId = typeof row.subject_id === 'string' ? row.subject_id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const dateIso =
    typeof row.study_date === 'string' ? row.study_date.slice(0, 10) : '';
  if (!id || !title || !dateIso) return null;

  const kind = VALID_SESSION_KINDS.includes(row.kind as StudySessionKind)
    ? (row.kind as StudySessionKind)
    : 'study';
  const minutes =
    typeof row.duration_minutes === 'number' && row.duration_minutes > 0
      ? Math.round(row.duration_minutes)
      : 30;

  return {
    id,
    subjectId,
    taskId: typeof row.task_id === 'string' ? row.task_id : null,
    topicId: typeof row.topic_id === 'string' ? row.topic_id : null,
    title,
    minutes,
    kind,
    dateIso,
    startTime:
      typeof row.start_time === 'string' ? row.start_time.slice(0, 5) : null,
    endTime: typeof row.end_time === 'string' ? row.end_time.slice(0, 5) : null,
    completed:
      typeof row.completed === 'boolean' ? row.completed : true,
    completedAt:
      typeof row.completed_at === 'string'
        ? row.completed_at
        : typeof row.created_at === 'string'
          ? row.created_at
          : new Date().toISOString(),
  };
}

export function mapAssignmentRowToModel(
  row: Record<string, unknown>,
): AssignmentRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const deadline =
    typeof row.deadline === 'string' ? row.deadline.slice(0, 10) : '';
  if (!id || !title || !deadline) return null;

  const priority = VALID_IMPORTANCE.includes(row.priority as ImportanceLevel)
    ? (row.priority as ImportanceLevel)
    : 'Medium';

  return {
    id,
    subjectId: typeof row.subject_id === 'string' ? row.subject_id : '',
    title,
    description: typeof row.description === 'string' ? row.description : '',
    deadline,
    estimatedMinutes:
      typeof row.estimated_minutes === 'number' && row.estimated_minutes > 0
        ? Math.round(row.estimated_minutes)
        : 60,
    priority,
    completed: Boolean(row.completed),
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapExamRowToModel(row: Record<string, unknown>): ExamRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const examDate =
    typeof row.exam_date === 'string' ? row.exam_date.slice(0, 10) : '';
  if (!id || !title || !examDate) return null;

  const examType = VALID_EXAM_TYPES.includes(row.exam_type as ExamType)
    ? (row.exam_type as ExamType)
    : 'End-semester';
  const priority = VALID_IMPORTANCE.includes(row.priority as ImportanceLevel)
    ? (row.priority as ImportanceLevel)
    : 'Medium';

  return {
    id,
    subjectId: typeof row.subject_id === 'string' ? row.subject_id : '',
    subjectName:
      typeof row.subject_name === 'string' ? row.subject_name : undefined,
    title,
    description: typeof row.description === 'string' ? row.description : '',
    examDate,
    startTime:
      typeof row.start_time === 'string' ? row.start_time.slice(0, 5) : null,
    location: typeof row.location === 'string' ? row.location : '',
    examType,
    semester: typeof row.semester === 'string' ? row.semester : '',
    priority,
    manualProgress:
      typeof row.manual_progress === 'number'
        ? Math.max(0, Math.min(100, Math.round(row.manual_progress)))
        : 0,
    completed: Boolean(row.completed),
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapExamTopicRowToModel(
  row: Record<string, unknown>,
): ExamTopicRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const examId = typeof row.exam_id === 'string' ? row.exam_id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  if (!id || !examId || !title) return null;
  return {
    id,
    examId,
    title,
    completed: Boolean(row.completed),
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapRevisionTaskRowToModel(
  row: Record<string, unknown>,
): RevisionTaskRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const examId = typeof row.exam_id === 'string' ? row.exam_id : '';
  const topic = typeof row.topic === 'string' ? row.topic : '';
  const plannedDate =
    typeof row.planned_date === 'string' ? row.planned_date.slice(0, 10) : '';
  if (!id || !examId || !topic || !plannedDate) return null;
  return {
    id,
    examId,
    topic,
    plannedDate,
    completed: Boolean(row.completed),
    notes: typeof row.notes === 'string' ? row.notes : '',
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapAcademicSemesterRowToModel(
  row: Record<string, unknown>,
): AcademicSemesterRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const name = typeof row.name === 'string' ? row.name : '';
  if (!id || !name) return null;
  return {
    id,
    name,
    termOrder: typeof row.term_order === 'number' ? row.term_order : 1,
    isCompleted: Boolean(row.is_completed),
    includeInCgpa:
      typeof row.include_in_cgpa === 'boolean' ? row.include_in_cgpa : true,
    notes: typeof row.notes === 'string' ? row.notes : '',
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapAcademicSubjectRowToModel(
  row: Record<string, unknown>,
): AcademicSubjectRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const semesterId =
    typeof row.semester_id === 'string' ? row.semester_id : '';
  const name = typeof row.name === 'string' ? row.name : '';
  if (!id || !semesterId || !name) return null;

  const subjectType = VALID_SUBJECT_TYPES.includes(
    row.subject_type as AcademicSubjectType,
  )
    ? (row.subject_type as AcademicSubjectType)
    : 'Theory';
  const toNumOrNull = (val: unknown): number | null => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  };

  return {
    id,
    semesterId,
    name,
    code: typeof row.code === 'string' ? row.code : '',
    credits: toNumOrNull(row.credits) ?? 0,
    marksObtained: toNumOrNull(row.marks_obtained),
    maxMarks: toNumOrNull(row.max_marks),
    gradeLabel: typeof row.grade_label === 'string' ? row.grade_label : '',
    gradePoints: toNumOrNull(row.grade_points),
    subjectType,
    isGraded: typeof row.is_graded === 'boolean' ? row.is_graded : false,
    includeInGpa:
      typeof row.include_in_gpa === 'boolean' ? row.include_in_gpa : true,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapGradingScaleRowToModel(
  row: Record<string, unknown>,
): GradingScaleRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const name = typeof row.name === 'string' ? row.name : '';
  if (!id || !name) return null;
  const toNum = (val: unknown, fallback: number): number => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const n = Number(val);
      if (Number.isFinite(n)) return n;
    }
    return fallback;
  };
  const entriesRaw = Array.isArray(row.entries) ? row.entries : [];
  const entries: GradingScaleEntry[] = entriesRaw
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
    .map((e) => ({
      label: typeof e.label === 'string' ? e.label : '',
      points: toNum(e.points, 0),
      minPercentage: toNum(e.minPercentage, 0),
    }))
    .filter((e) => e.label.trim().length > 0);

  return {
    id,
    name,
    maxGpa: toNum(row.max_gpa, 10),
    passingMarks: toNum(row.passing_marks, 40),
    entries,
    percentageDivisor:
      row.percentage_divisor !== null && row.percentage_divisor !== undefined
        ? toNum(row.percentage_divisor, 0) || null
        : null,
    percentageOffset:
      row.percentage_offset !== null && row.percentage_offset !== undefined
        ? toNum(row.percentage_offset, 0)
        : null,
    isDefault: Boolean(row.is_default),
    createdAt:
      typeof row.created_at === 'string' ? row.created_at : undefined,
  };
}

export function mapAcademicPreferencesRowToModel(
  row: Record<string, unknown>,
): AcademicPreferencesRecord {
  const rawTarget = row.target_cgpa;
  let targetCgpa: number | null = null;
  if (typeof rawTarget === 'number' && Number.isFinite(rawTarget)) {
    targetCgpa = rawTarget;
  } else if (typeof rawTarget === 'string' && rawTarget.trim() !== '') {
    const parsed = Number(rawTarget);
    if (Number.isFinite(parsed)) targetCgpa = parsed;
  }
  return {
    targetCgpa,
    activeScaleId:
      typeof row.active_scale_id === 'string' ? row.active_scale_id : null,
    examRemindersEnabled:
      typeof row.exam_reminders_enabled === 'boolean'
        ? row.exam_reminders_enabled
        : true,
    browserNotificationsEnabled:
      typeof row.browser_notifications_enabled === 'boolean'
        ? row.browser_notifications_enabled
        : false,
    updatedAt:
      typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

export function mapProfileRowToModel(
  row: Record<string, unknown>,
): UserProfile | null {
  const id = typeof row.id === 'string' ? row.id : '';
  if (!id) return null;
  const email = typeof row.email === 'string' ? row.email : '';
  const fullName =
    typeof row.full_name === 'string' && row.full_name.trim()
      ? row.full_name.trim()
      : email.split('@')[0] || 'Student';
  return {
    id,
    fullName,
    email,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

export function mapUserSettingsRowToModel(
  row: Record<string, unknown>,
): UserSettingsRecord {
  const rawTheme = typeof row.theme === 'string' ? row.theme : DEFAULT_THEME_ID;
  const theme: ThemeId =
    isValidThemeId(rawTheme) || rawTheme === 'lavender'
      ? normalizeThemeId(rawTheme)
      : DEFAULT_THEME_ID;
  const returningVisitMode: ReturningVisitMode =
    row.returning_visit_mode === 'skip' ? 'skip' : 'short';
  const weeklyGoalMinutes =
    typeof row.weekly_goal_minutes === 'number' && row.weekly_goal_minutes > 0
      ? Math.round(row.weekly_goal_minutes)
      : 180;

  return {
    theme,
    soundEnabled:
      typeof row.sound_enabled === 'boolean' ? row.sound_enabled : true,
    welcomeDisabled:
      typeof row.welcome_disabled === 'boolean' ? row.welcome_disabled : false,
    returningVisitMode,
    notificationEnabled:
      typeof row.notification_enabled === 'boolean'
        ? row.notification_enabled
        : true,
    weeklyGoalMinutes,
    logoConfig:
      row.logo_config && typeof row.logo_config === 'object'
        ? normalizeBrandLogoConfig(row.logo_config)
        : undefined,
    updatedAt:
      typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

export function mapCalendarEventRowToModel(
  row: Record<string, unknown>,
): CalendarEventRecord | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const eventDate =
    typeof row.event_date === 'string' ? row.event_date.slice(0, 10) : '';
  if (!id || !title || !eventDate) return null;

  const category = VALID_CALENDAR_CATEGORIES.includes(
    row.category as CalendarEventCategory,
  )
    ? (row.category as CalendarEventCategory)
    : 'Other';
  const priority = VALID_IMPORTANCE.includes(row.priority as ImportanceLevel)
    ? (row.priority as ImportanceLevel)
    : 'Medium';

  return {
    id,
    title,
    description: typeof row.description === 'string' ? row.description : '',
    date: eventDate,
    startTime:
      typeof row.start_time === 'string' && row.start_time.trim()
        ? row.start_time.slice(0, 5)
        : null,
    endTime:
      typeof row.end_time === 'string' && row.end_time.trim()
        ? row.end_time.slice(0, 5)
        : null,
    category,
    priority,
    completed: Boolean(row.completed),
    completedAt:
      typeof row.completed_at === 'string' ? row.completed_at : null,
    linkedTaskId:
      typeof row.linked_task_id === 'string' ? row.linked_task_id : null,
    linkedAssignmentId:
      typeof row.linked_assignment_id === 'string'
        ? row.linked_assignment_id
        : null,
    linkedExamId:
      typeof row.linked_exam_id === 'string' ? row.linked_exam_id : null,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

async function ensureClientWithSession(
  accessToken: string | undefined,
  refreshToken: string | undefined,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<SupabaseClient | null> {
  const client = getSupabaseClient(configOverride);
  if (!client) return null;
  if (accessToken) {
    const current = await client.auth.getSession().catch(() => null);
    if (!current?.data?.session || current.data.session.access_token !== accessToken) {
      await client.auth
        .setSession({
          access_token: accessToken,
          refresh_token: refreshToken ?? '',
        })
        .catch(() => null);
    }
  }
  return client;
}

export async function fetchCompleteUserData(
  user: AuthUser,
  tokens?: { accessToken?: string; refreshToken?: string },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<CompleteUserDatabaseResult> {
  const supabase = await ensureClientWithSession(
    tokens?.accessToken,
    tokens?.refreshToken,
    configOverride,
  );
  if (!supabase) {
    return {
      ok: false,
      profile: null,
      settings: null,
      workspace: null,
      tasks: null,
      sessions: null,
      assignments: null,
      exams: null,
      examTopics: null,
      revisionTasks: null,
      calendarEvents: null,
      academicSemesters: null,
      academicSubjects: null,
      gradingScales: null,
      academicPreferences: null,
      error: 'Supabase client is not configured.',
    };
  }

  const [
    profileRes,
    settingsRes,
    workspaceRes,
    tasksRes,
    sessionsRes,
    assignmentsRes,
    examsRes,
    examTopicsRes,
    revisionTasksRes,
    semestersRes,
    subjectsRes,
    scalesRes,
    acadPrefsRes,
    calendarEventsRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('luminca_user_workspaces')
      .select('workspace, updated_at')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('tasks')
      .select('*')
      .eq('user_id', user.id)
      .order('deadline', { ascending: true }),
    supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('study_date', { ascending: false }),
    supabase
      .from('assignments')
      .select('*')
      .eq('user_id', user.id)
      .order('deadline', { ascending: true }),
    supabase
      .from('exams')
      .select('*')
      .eq('user_id', user.id)
      .order('exam_date', { ascending: true }),
    supabase
      .from('exam_topics')
      .select('*')
      .eq('user_id', user.id)
      .order('sort_order', { ascending: true }),
    supabase
      .from('revision_tasks')
      .select('*')
      .eq('user_id', user.id)
      .order('planned_date', { ascending: true }),
    supabase
      .from('academic_semesters')
      .select('*')
      .eq('user_id', user.id)
      .order('term_order', { ascending: true }),
    supabase
      .from('academic_subjects')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('grading_scales')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('academic_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('calendar_events')
      .select('*')
      .eq('user_id', user.id)
      .order('event_date', { ascending: true }),
  ]);

  const missingSchema = [
    profileRes.error,
    settingsRes.error,
    tasksRes.error,
    sessionsRes.error,
    assignmentsRes.error,
    examsRes.error,
    examTopicsRes.error,
    revisionTasksRes.error,
    semestersRes.error,
    subjectsRes.error,
    scalesRes.error,
    acadPrefsRes.error,
  ].some((err) => isMissingRelationError(err));

  const profile =
    profileRes.data && !profileRes.error
      ? mapProfileRowToModel(profileRes.data as Record<string, unknown>)
      : null;

  const settings =
    settingsRes.data && !settingsRes.error
      ? mapUserSettingsRowToModel(settingsRes.data as Record<string, unknown>)
      : null;

  const workspaceRow = workspaceRes.data as {
    workspace?: AuthWorkspaceSnapshot;
    updated_at?: string;
  } | null;
  const workspace =
    workspaceRow?.workspace && typeof workspaceRow.workspace === 'object'
      ? workspaceRow.workspace
      : null;

  const tasks = Array.isArray(tasksRes.data)
    ? (tasksRes.data as Array<Record<string, unknown>>)
        .map(mapTaskRowToModel)
        .filter((t): t is AcademicTask => Boolean(t))
    : null;

  const sessions = Array.isArray(sessionsRes.data)
    ? (sessionsRes.data as Array<Record<string, unknown>>)
        .map(mapSessionRowToModel)
        .filter((s): s is StudySessionRecord => Boolean(s))
    : null;

  const assignments = Array.isArray(assignmentsRes.data)
    ? (assignmentsRes.data as Array<Record<string, unknown>>)
        .map(mapAssignmentRowToModel)
        .filter((a): a is AssignmentRecord => Boolean(a))
    : null;

  const exams = Array.isArray(examsRes.data)
    ? (examsRes.data as Array<Record<string, unknown>>)
        .map(mapExamRowToModel)
        .filter((e): e is ExamRecord => Boolean(e))
    : null;

  const examTopics = Array.isArray(examTopicsRes.data)
    ? (examTopicsRes.data as Array<Record<string, unknown>>)
        .map(mapExamTopicRowToModel)
        .filter((t): t is ExamTopicRecord => Boolean(t))
    : null;

  const revisionTasks = Array.isArray(revisionTasksRes.data)
    ? (revisionTasksRes.data as Array<Record<string, unknown>>)
        .map(mapRevisionTaskRowToModel)
        .filter((r): r is RevisionTaskRecord => Boolean(r))
    : null;

  const academicSemesters = Array.isArray(semestersRes.data)
    ? (semestersRes.data as Array<Record<string, unknown>>)
        .map(mapAcademicSemesterRowToModel)
        .filter((s): s is AcademicSemesterRecord => Boolean(s))
    : null;

  const academicSubjects = Array.isArray(subjectsRes.data)
    ? (subjectsRes.data as Array<Record<string, unknown>>)
        .map(mapAcademicSubjectRowToModel)
        .filter((s): s is AcademicSubjectRecord => Boolean(s))
    : null;

  const gradingScales = Array.isArray(scalesRes.data)
    ? (scalesRes.data as Array<Record<string, unknown>>)
        .map(mapGradingScaleRowToModel)
        .filter((s): s is GradingScaleRecord => Boolean(s))
    : null;

  const academicPreferences =
    acadPrefsRes.data && !acadPrefsRes.error
      ? mapAcademicPreferencesRowToModel(
          acadPrefsRes.data as Record<string, unknown>,
        )
      : null;

  const calendarEvents = Array.isArray(calendarEventsRes.data)
    ? (calendarEventsRes.data as Array<Record<string, unknown>>)
        .map(mapCalendarEventRowToModel)
        .filter((ev): ev is CalendarEventRecord => Boolean(ev))
    : null;

  const firstFatalError = [
    workspaceRes.error,
    tasksRes.error,
    sessionsRes.error,
    assignmentsRes.error,
    examsRes.error,
    examTopicsRes.error,
    revisionTasksRes.error,
    semestersRes.error,
    subjectsRes.error,
    scalesRes.error,
    calendarEventsRes.error,
  ].find((err) => err && !isMissingRelationError(err));

  return {
    ok: !firstFatalError,
    profile,
    settings,
    workspace,
    tasks,
    sessions,
    assignments,
    exams,
    examTopics,
    revisionTasks,
    calendarEvents,
    academicSemesters,
    academicSubjects,
    gradingScales,
    academicPreferences,
    migrationMissing: missingSchema,
    error: firstFatalError
      ? formatDbError(firstFatalError, 'Could not load synced account records.')
      : undefined,
  };
}

export async function upsertUserProfileInDb(
  profile: { id: string; fullName: string; email: string },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<{ ok: boolean; profile?: UserProfile; error?: string }> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: profile.id,
        full_name: profile.fullName.trim(),
        email: profile.email.trim(),
      },
      { onConflict: 'id' },
    )
    .select('*')
    .single();

  if (error) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save user profile.'),
    };
  }

  return {
    ok: true,
    profile: mapProfileRowToModel(data as Record<string, unknown>) ?? undefined,
  };
}

export async function upsertUserSettingsInDb(
  userId: string,
  settings: UserSettingsRecord,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const basePayload = {
    user_id: userId,
    theme: settings.theme,
    sound_enabled: settings.soundEnabled,
    welcome_disabled: settings.welcomeDisabled,
    returning_visit_mode: settings.returningVisitMode,
    notification_enabled: settings.notificationEnabled,
    weekly_goal_minutes: Math.max(15, Math.round(settings.weeklyGoalMinutes)),
  };

  const fullPayload =
    settings.logoConfig !== undefined
      ? { ...basePayload, logo_config: settings.logoConfig }
      : basePayload;

  let { error } = await supabase
    .from('user_settings')
    .upsert(fullPayload, { onConflict: 'user_id' });

  if (
    error &&
    settings.logoConfig !== undefined &&
    (error.code === '42703' ||
      error.code === 'PGRST204' ||
      Boolean(error.message?.toLowerCase().includes('logo_config')))
  ) {
    const retry = await supabase
      .from('user_settings')
      .upsert(basePayload, { onConflict: 'user_id' });
    error = retry.error;
  }

  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save user settings.'),
    };
  }
  return { ok: true };
}

const SAFE_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/svg+xml': 'svg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
};

export function normalizeBrandStoragePath(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/\/{2,}/g, '/')
    .replace(/^\/+/, '');
}

export function buildSafeBrandStoragePath(
  userId: string,
  variant: 'light' | 'dark',
  file: { name?: string; type?: string },
): string | null {
  const cleanUserId = userId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanUserId) return null;

  const mimeExt = file.type
    ? SAFE_IMAGE_EXTENSIONS[file.type.trim().toLowerCase()]
    : undefined;
  const extMatch = /\.([a-zA-Z0-9]+)$/.exec((file.name || '').trim());
  const rawExt = extMatch ? extMatch[1].toLowerCase() : '';
  const safeExt =
    mimeExt ??
    (['svg', 'png', 'webp', 'jpg', 'jpeg'].includes(rawExt) ? rawExt : 'png');

  return normalizeBrandStoragePath(
    `${cleanUserId}/logo-${variant}-${Date.now()}.${safeExt}`,
  );
}

export async function uploadBrandLogoToStorage(
  userId: string,
  variant: 'light' | 'dark',
  file: File,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<{
  ok: boolean;
  storagePath?: string;
  signedUrl?: string;
  error?: string;
}> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase || !userId) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  const storagePath = buildSafeBrandStoragePath(userId, variant, file);
  if (!storagePath) {
    return { ok: false, error: 'Invalid user identifier for logo storage path.' };
  }

  const { error: uploadErr } = await supabase.storage
    .from(BRAND_ASSETS_BUCKET)
    .upload(storagePath, file, {
      upsert: true,
      contentType: file.type || 'image/png',
      cacheControl: '3600',
    });

  if (uploadErr) {
    return {
      ok: false,
      error: formatDbError(uploadErr, 'Could not upload custom logo to cloud storage.'),
    };
  }

  const { data: signedData } = await supabase.storage
    .from(BRAND_ASSETS_BUCKET)
    .createSignedUrl(storagePath, 60 * 60 * 24 * 30);

  return {
    ok: true,
    storagePath,
    signedUrl: signedData?.signedUrl || undefined,
  };
}

export async function deleteBrandLogoFromStorage(
  storagePath: string,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  const cleanPath = normalizeBrandStoragePath(storagePath);
  if (!supabase || !cleanPath) return { ok: false };
  const { error } = await supabase.storage
    .from(BRAND_ASSETS_BUCKET)
    .remove([cleanPath]);
  if (error) {
    return { ok: false, error: formatDbError(error, 'Could not remove logo file.') };
  }
  return { ok: true };
}

export async function resolveSignedBrandAssetUrls(
  config: BrandLogoConfig,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<BrandLogoConfig> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase || config.mode !== 'custom') return config;

  const normalized = normalizeBrandLogoConfig(config);
  const nextLight = normalized.customLight ? { ...normalized.customLight } : null;
  const nextDark = normalized.customDark ? { ...normalized.customDark } : null;

  await Promise.all(
    [nextLight, nextDark].map(async (asset) => {
      if (!asset?.storagePath) return;
      const cleanPath = normalizeBrandStoragePath(asset.storagePath);
      if (!cleanPath) return;
      asset.storagePath = cleanPath;
      const { data } = await supabase.storage
        .from(BRAND_ASSETS_BUCKET)
        .createSignedUrl(cleanPath, 60 * 60 * 24 * 30);
      if (data?.signedUrl) {
        asset.src = data.signedUrl;
      }
    }),
  );

  return normalizeBrandLogoConfig({
    ...DEFAULT_BRAND_LOGO_CONFIG,
    ...normalized,
    customLight: nextLight,
    customDark: nextDark,
  });
}

export async function syncTasksToDb(
  userId: string,
  tasks: AcademicTask[],
  subjects: Subject[],
  removedTaskIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const subjectNames = getSubjectNameMap(subjects);

  if (removedTaskIds.length > 0) {
    const normalizedRemoved = removedTaskIds.map((id) => ensureUuid(id));
    const { error: deleteErr } = await supabase
      .from('tasks')
      .delete()
      .eq('user_id', userId)
      .in('id', normalizedRemoved);
    if (deleteErr && !isMissingRelationError(deleteErr)) {
      return {
        ok: false,
        error: formatDbError(deleteErr, 'Could not delete task from database.'),
      };
    }
  }

  if (tasks.length === 0) return { ok: true };

  const extendedRows = tasks.map((task) => ({
    id: ensureUuid(task.id),
    user_id: userId,
    subject_id: task.subjectId,
    subject_name: subjectNames.get(task.subjectId) ?? '',
    title: task.title,
    description: task.description ?? null,
    category: task.category || task.type,
    task_type: task.type,
    priority: task.importance,
    deadline: task.dueDate,
    start_time: task.startTime ?? null,
    estimated_minutes: Math.max(1, Math.round(task.estimatedMinutes)),
    completed: Boolean(task.completed),
    completed_at: task.completed ? (task.completedAt ?? new Date().toISOString()) : null,
    postponed_count: task.postponedCount ?? 0,
    timer_enabled: Boolean(task.timerEnabled),
    timer_duration_seconds: task.timerDurationSeconds ?? null,
    timer_remaining_seconds: task.timerRemainingSeconds ?? null,
    timer_status: task.timerStatus ?? 'idle',
    timer_started_at: task.timerStartedAt ?? null,
    timer_completed_at: task.timerCompletedAt ?? null,
    timer_alarm_sound: task.timerAlarmSound ?? null,
    ...(task.createdAt ? { created_at: task.createdAt } : {}),
  }));

  const { error } = await supabase
    .from('tasks')
    .upsert(extendedRows, { onConflict: 'id' });

  if (
    error &&
    (error.code === '42703' ||
      error.code === 'PGRST204' ||
      error.message?.toLowerCase().includes('column'))
  ) {
    const coreRows = tasks.map((task) => ({
      id: ensureUuid(task.id),
      user_id: userId,
      subject_id: task.subjectId,
      subject_name: subjectNames.get(task.subjectId) ?? '',
      title: task.title,
      category: task.category || task.type,
      task_type: task.type,
      priority: task.importance,
      deadline: task.dueDate,
      estimated_minutes: Math.max(1, Math.round(task.estimatedMinutes)),
      completed: Boolean(task.completed),
      completed_at: task.completed ? (task.completedAt ?? new Date().toISOString()) : null,
      postponed_count: task.postponedCount ?? 0,
      ...(task.createdAt ? { created_at: task.createdAt } : {}),
    }));
    const { error: fallbackError } = await supabase
      .from('tasks')
      .upsert(coreRows, { onConflict: 'id' });
    if (fallbackError && !isMissingRelationError(fallbackError)) {
      return {
        ok: false,
        error: formatDbError(fallbackError, 'Could not save tasks.'),
      };
    }
    return { ok: true };
  }

  if (error && !isMissingRelationError(error)) {
    return { ok: false, error: formatDbError(error, 'Could not save tasks.') };
  }
  return { ok: true };
}

export async function syncStudySessionsToDb(
  userId: string,
  sessions: StudySessionRecord[],
  subjects: Subject[],
  removedSessionIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const subjectNames = getSubjectNameMap(subjects);

  if (removedSessionIds.length > 0) {
    const normalizedRemoved = removedSessionIds.map((id) => ensureUuid(id));
    const { error: deleteErr } = await supabase
      .from('study_sessions')
      .delete()
      .eq('user_id', userId)
      .in('id', normalizedRemoved);
    if (deleteErr && !isMissingRelationError(deleteErr)) {
      return {
        ok: false,
        error: formatDbError(deleteErr, 'Could not delete study session.'),
      };
    }
  }

  if (sessions.length === 0) return { ok: true };

  const rows = sessions.map((sess) => ({
    id: ensureUuid(sess.id),
    user_id: userId,
    subject_id: sess.subjectId,
    subject_name: subjectNames.get(sess.subjectId) ?? '',
    task_id: sess.taskId ? ensureUuid(sess.taskId) : null,
    topic_id: sess.topicId ?? null,
    title: sess.title,
    kind: sess.kind,
    study_date: sess.dateIso,
    start_time: sess.startTime || null,
    end_time: sess.endTime || null,
    duration_minutes: Math.max(1, Math.round(sess.minutes)),
    completed: sess.completed ?? true,
    completed_at:
      (sess.completed ?? true) ? sess.completedAt || new Date().toISOString() : null,
  }));

  const { error } = await supabase
    .from('study_sessions')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save study sessions.'),
    };
  }
  return { ok: true };
}

export async function syncAssignmentsToDb(
  userId: string,
  assignments: AssignmentRecord[],
  subjects: Subject[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const subjectNames = getSubjectNameMap(subjects);

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('assignments')
      .delete()
      .eq('user_id', userId)
      .in(
        'id',
        removedIds.map((id) => ensureUuid(id)),
      );
    if (delErr && !isMissingRelationError(delErr)) {
      return {
        ok: false,
        error: formatDbError(delErr, 'Could not delete assignment.'),
      };
    }
  }

  if (assignments.length === 0) return { ok: true };

  const rows = assignments.map((item) => ({
    id: ensureUuid(item.id),
    user_id: userId,
    subject_id: item.subjectId,
    subject_name: subjectNames.get(item.subjectId) ?? '',
    title: item.title,
    description: item.description,
    deadline: item.deadline,
    estimated_minutes: Math.max(1, Math.round(item.estimatedMinutes)),
    priority: item.priority,
    completed: Boolean(item.completed),
    completed_at: item.completed ? (item.completedAt ?? new Date().toISOString()) : null,
    created_at: item.createdAt,
  }));

  const { error } = await supabase
    .from('assignments')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save assignments.'),
    };
  }
  return { ok: true };
}

export async function syncExamsToDb(
  userId: string,
  exams: ExamRecord[],
  subjects: Subject[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const subjectNames = getSubjectNameMap(subjects);

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('exams')
      .delete()
      .eq('user_id', userId)
      .in(
        'id',
        removedIds.map((id) => ensureUuid(id)),
      );
    if (delErr && !isMissingRelationError(delErr)) {
      return {
        ok: false,
        error: formatDbError(delErr, 'Could not delete exam.'),
      };
    }
  }

  if (exams.length === 0) return { ok: true };

  const rows = exams.map((exam) => ({
    id: ensureUuid(exam.id),
    user_id: userId,
    subject_id: exam.subjectId,
    subject_name:
      exam.subjectName?.trim() || subjectNames.get(exam.subjectId) || '',
    title: exam.title,
    description: exam.description,
    exam_date: exam.examDate,
    start_time: exam.startTime || null,
    location: exam.location ?? '',
    exam_type: exam.examType ?? 'End-semester',
    semester: exam.semester ?? '',
    priority: exam.priority ?? 'Medium',
    manual_progress: Math.max(
      0,
      Math.min(100, Math.round(exam.manualProgress ?? 0)),
    ),
    completed: Boolean(exam.completed),
    completed_at: exam.completed ? (exam.completedAt ?? new Date().toISOString()) : null,
    created_at: exam.createdAt,
  }));

  const { error } = await supabase
    .from('exams')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return { ok: false, error: formatDbError(error, 'Could not save exams.') };
  }
  return { ok: true };
}

export async function syncExamTopicsToDb(
  userId: string,
  topics: ExamTopicRecord[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('exam_topics')
      .delete()
      .eq('user_id', userId)
      .in(
        'id',
        removedIds.map((id) => ensureUuid(id)),
      );
    if (delErr && !isMissingRelationError(delErr)) {
      return {
        ok: false,
        error: formatDbError(delErr, 'Could not delete exam syllabus topic.'),
      };
    }
  }

  if (topics.length === 0) return { ok: true };

  const rows = topics.map((t, index) => ({
    id: ensureUuid(t.id),
    exam_id: ensureUuid(t.examId),
    user_id: userId,
    title: t.title,
    completed: Boolean(t.completed),
    sort_order: Number.isFinite(t.sortOrder) ? t.sortOrder : index,
    created_at: t.createdAt,
  }));

  const { error } = await supabase
    .from('exam_topics')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save exam syllabus topics.'),
    };
  }
  return { ok: true };
}

export async function syncRevisionTasksToDb(
  userId: string,
  revisionTasks: RevisionTaskRecord[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('revision_tasks')
      .delete()
      .eq('user_id', userId)
      .in(
        'id',
        removedIds.map((id) => ensureUuid(id)),
      );
    if (delErr && !isMissingRelationError(delErr)) {
      return {
        ok: false,
        error: formatDbError(delErr, 'Could not delete revision task.'),
      };
    }
  }

  if (revisionTasks.length === 0) return { ok: true };

  const rows = revisionTasks.map((r) => ({
    id: ensureUuid(r.id),
    exam_id: ensureUuid(r.examId),
    user_id: userId,
    topic: r.topic,
    planned_date: r.plannedDate,
    completed: Boolean(r.completed),
    notes: r.notes ?? '',
    created_at: r.createdAt,
  }));

  const { error } = await supabase
    .from('revision_tasks')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save revision tasks.'),
    };
  }
  return { ok: true };
}

export async function syncAcademicSemestersToDb(
  userId: string,
  semesters: AcademicSemesterRecord[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('academic_semesters')
      .delete()
      .eq('user_id', userId)
      .in(
        'id',
        removedIds.map((id) => ensureUuid(id)),
      );
    if (delErr && !isMissingRelationError(delErr)) {
      return {
        ok: false,
        error: formatDbError(delErr, 'Could not delete semester.'),
      };
    }
  }

  if (semesters.length === 0) return { ok: true };

  const rows = semesters.map((s) => ({
    id: ensureUuid(s.id),
    user_id: userId,
    name: s.name,
    term_order: Math.max(1, Math.round(s.termOrder)),
    is_completed: Boolean(s.isCompleted),
    include_in_cgpa: s.includeInCgpa !== false,
    notes: s.notes ?? '',
    created_at: s.createdAt,
  }));

  const { error } = await supabase
    .from('academic_semesters')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save academic semesters.'),
    };
  }
  return { ok: true };
}

export async function syncAcademicSubjectsToDb(
  userId: string,
  subjects: AcademicSubjectRecord[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  if (removedIds.length > 0) {
    const { error: delErr } = await supabase
      .from('academic_subjects')
      .delete()
      .eq('user_id', userId)
      .in(
        'id',
        removedIds.map((id) => ensureUuid(id)),
      );
    if (delErr && !isMissingRelationError(delErr)) {
      return {
        ok: false,
        error: formatDbError(delErr, 'Could not delete academic subject.'),
      };
    }
  }

  if (subjects.length === 0) return { ok: true };

  const rows = subjects.map((subj) => ({
    id: ensureUuid(subj.id),
    semester_id: ensureUuid(subj.semesterId),
    user_id: userId,
    name: subj.name,
    code: subj.code ?? '',
    credits: Math.max(0, subj.credits),
    marks_obtained: subj.marksObtained ?? null,
    max_marks: subj.maxMarks ?? null,
    grade_label: subj.gradeLabel ?? '',
    grade_points: subj.gradePoints ?? null,
    subject_type: subj.subjectType ?? 'Theory',
    is_graded: Boolean(subj.isGraded),
    include_in_gpa: subj.includeInGpa !== false,
    created_at: subj.createdAt,
  }));

  const { error } = await supabase
    .from('academic_subjects')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save academic subjects.'),
    };
  }
  return { ok: true };
}

export async function syncGradingScalesToDb(
  userId: string,
  scales: GradingScaleRecord[],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };
  if (scales.length === 0) return { ok: true };

  const rows = scales.map((sc) => ({
    id: ensureUuid(sc.id),
    user_id: userId,
    name: sc.name,
    max_gpa: sc.maxGpa,
    passing_marks: sc.passingMarks,
    entries: sc.entries,
    percentage_divisor: sc.percentageDivisor ?? null,
    percentage_offset: sc.percentageOffset ?? null,
    is_default: Boolean(sc.isDefault),
  }));

  const { error } = await supabase
    .from('grading_scales')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save grading scale.'),
    };
  }
  return { ok: true };
}

export async function upsertAcademicPreferencesInDb(
  userId: string,
  prefs: AcademicPreferencesRecord,
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const { error } = await supabase.from('academic_preferences').upsert(
    {
      user_id: userId,
      target_cgpa: prefs.targetCgpa,
      active_scale_id: prefs.activeScaleId ? ensureUuid(prefs.activeScaleId) : null,
      exam_reminders_enabled: prefs.examRemindersEnabled,
      browser_notifications_enabled: prefs.browserNotificationsEnabled,
    },
    { onConflict: 'user_id' },
  );
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save academic preferences.'),
    };
  }
  return { ok: true };
}

export async function syncCalendarEventsToDb(
  userId: string,
  events: CalendarEventRecord[],
  removedIds: string[] = [],
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  if (removedIds.length > 0) {
    const normalizedRemoved = removedIds.map((id) => ensureUuid(id));
    const { error: deleteErr } = await supabase
      .from('calendar_events')
      .delete()
      .eq('user_id', userId)
      .in('id', normalizedRemoved);
    if (deleteErr && !isMissingRelationError(deleteErr)) {
      return {
        ok: false,
        error: formatDbError(deleteErr, 'Could not delete calendar event.'),
      };
    }
  }

  if (events.length === 0) return { ok: true };

  const rows = events.map((ev) => ({
    id: ensureUuid(ev.id),
    user_id: userId,
    title: ev.title,
    description: ev.description,
    event_date: ev.date,
    start_time: ev.startTime ?? null,
    end_time: ev.endTime ?? null,
    category: ev.category,
    priority: ev.priority,
    completed: Boolean(ev.completed),
    completed_at: ev.completed ? (ev.completedAt ?? new Date().toISOString()) : null,
    linked_task_id: ev.linkedTaskId ?? null,
    linked_assignment_id: ev.linkedAssignmentId ?? null,
    linked_exam_id: ev.linkedExamId ?? null,
    ...(ev.createdAt ? { created_at: ev.createdAt } : {}),
  }));

  const { error } = await supabase
    .from('calendar_events')
    .upsert(rows, { onConflict: 'id' });
  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save calendar events.'),
    };
  }
  return { ok: true };
}

export async function upsertWorkspaceEnvelopeInDb(
  userId: string,
  params: {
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
    updatedAt: string;
  },
  configOverride?: Partial<SupabasePublicConfig>,
): Promise<DbActionResult> {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase) return { ok: false, error: 'Supabase client is not configured.' };

  const { error } = await supabase.from('luminca_user_workspaces').upsert(
    {
      user_id: userId,
      workspace: params,
      updated_at: params.updatedAt,
    },
    { onConflict: 'user_id' },
  );

  if (error) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save study workspace envelope.'),
    };
  }
  return { ok: true };
}

let activeChannel: { userId: string; channel: RealtimeChannel } | null = null;

const USER_ID_SCOPED_REALTIME_TABLES = [
  'user_settings',
  'luminca_user_workspaces',
  'tasks',
  'study_sessions',
  'assignments',
  'exams',
  'exam_topics',
  'revision_tasks',
  'calendar_events',
  'academic_semesters',
  'academic_subjects',
  'grading_scales',
  'academic_preferences',
] as const;

/**
 * Registers one deduplicated Supabase Realtime subscription per user ID
 * listening across all user-owned tables with safe cleanup on unsubscribe.
 */
export function subscribeToUserWorkspaceChanges(
  userId: string,
  onTableEvent: (table: string) => void,
  configOverride?: Partial<SupabasePublicConfig>,
): () => void {
  const supabase = getSupabaseClient(configOverride);
  if (!supabase || !userId) {
    return () => {};
  }

  if (activeChannel) {
    void supabase.removeChannel(activeChannel.channel);
    activeChannel = null;
  }

  const channelName = `luminca-user-${userId}`;
  let channel = supabase.channel(channelName).on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'profiles',
      filter: `id=eq.${userId}`,
    },
    () => onTableEvent('profiles'),
  );

  for (const tbl of USER_ID_SCOPED_REALTIME_TABLES) {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: tbl,
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent(tbl),
    );
  }

  channel.subscribe();
  activeChannel = { userId, channel };

  return () => {
    if (activeChannel?.channel === channel) {
      activeChannel = null;
    }
    void supabase.removeChannel(channel).then(() => {
      if (supabase.getChannels().length === 0) {
        void supabase.realtime.disconnect();
      }
    });
  };
}
