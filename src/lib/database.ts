import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type {
  AcademicTask,
  AssignmentRecord,
  AuthUser,
  AuthWorkspaceSnapshot,
  DailyPlan,
  ExamRecord,
  ImportanceLevel,
  ReturningVisitMode,
  RewardsState,
  StudyGoal,
  StudySessionKind,
  StudySessionRecord,
  Subject,
  TaskType,
  ThemeId,
  UserProfile,
  UserSettingsRecord,
} from '../types/study.ts';
import {
  ensureUuid,
  getSupabaseClient,
  type SupabasePublicConfig,
} from './supabase.ts';
import { DEFAULT_THEME_ID, isValidThemeId } from './theme.ts';

export interface CompleteUserDatabaseResult {
  ok: boolean;
  profile: UserProfile | null;
  settings: UserSettingsRecord | null;
  workspace: AuthWorkspaceSnapshot | null;
  tasks: AcademicTask[] | null;
  sessions: StudySessionRecord[] | null;
  assignments: AssignmentRecord[] | null;
  exams: ExamRecord[] | null;
  migrationMissing?: boolean;
  error?: string;
}

export interface DbActionResult {
  ok: boolean;
  error?: string;
}

const VALID_TASK_TYPES: readonly TaskType[] = ['Assignment', 'Quiz', 'Study Task'];
const VALID_IMPORTANCE: readonly ImportanceLevel[] = ['Low', 'Medium', 'High'];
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
  return err?.message?.trim() || fallback;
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

  return {
    id,
    subjectId: typeof row.subject_id === 'string' ? row.subject_id : '',
    title,
    description: typeof row.description === 'string' ? row.description : '',
    examDate,
    startTime:
      typeof row.start_time === 'string' ? row.start_time.slice(0, 5) : null,
    location: typeof row.location === 'string' ? row.location : '',
    completed: Boolean(row.completed),
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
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
  const theme: ThemeId = isValidThemeId(rawTheme) ? rawTheme : DEFAULT_THEME_ID;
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
    updatedAt:
      typeof row.updated_at === 'string' ? row.updated_at : undefined,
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
  ]);

  const missingSchema = [
    profileRes.error,
    settingsRes.error,
    tasksRes.error,
    sessionsRes.error,
    assignmentsRes.error,
    examsRes.error,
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

  const firstFatalError = [
    workspaceRes.error,
    tasksRes.error,
    sessionsRes.error,
    assignmentsRes.error,
    examsRes.error,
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

  const { error } = await supabase.from('user_settings').upsert(
    {
      user_id: userId,
      theme: settings.theme,
      sound_enabled: settings.soundEnabled,
      welcome_disabled: settings.welcomeDisabled,
      returning_visit_mode: settings.returningVisitMode,
      notification_enabled: settings.notificationEnabled,
      weekly_goal_minutes: Math.max(15, Math.round(settings.weeklyGoalMinutes)),
    },
    { onConflict: 'user_id' },
  );

  if (error && !isMissingRelationError(error)) {
    return {
      ok: false,
      error: formatDbError(error, 'Could not save user settings.'),
    };
  }
  return { ok: true };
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

  const rows = tasks.map((task) => ({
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

  const { error } = await supabase
    .from('tasks')
    .upsert(rows, { onConflict: 'id' });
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
    subject_name: subjectNames.get(exam.subjectId) ?? '',
    title: exam.title,
    description: exam.description,
    exam_date: exam.examDate,
    start_time: exam.startTime || null,
    location: exam.location ?? '',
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

export async function upsertWorkspaceEnvelopeInDb(
  userId: string,
  params: {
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

/**
 * Registers one deduplicated Supabase Realtime subscription per user ID
 * listening across profiles, user_settings, tasks, study_sessions, assignments,
 * exams, and luminca_user_workspaces, with safe cleanup on unsubscribe.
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
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'profiles',
        filter: `id=eq.${userId}`,
      },
      () => onTableEvent('profiles'),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'user_settings',
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent('user_settings'),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'luminca_user_workspaces',
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent('luminca_user_workspaces'),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent('tasks'),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'study_sessions',
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent('study_sessions'),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'assignments',
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent('assignments'),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'exams',
        filter: `user_id=eq.${userId}`,
      },
      () => onTableEvent('exams'),
    )
    .subscribe();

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
