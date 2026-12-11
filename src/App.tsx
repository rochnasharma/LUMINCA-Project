import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, X } from 'lucide-react';
import { LogoIntroOverlay } from '@/components/intro/LogoIntroOverlay';
import { AppShell } from '@/components/layout/AppShell';
import type { LiquidGlassOrbState } from '@/components/liquid-glass-orb';
import { AchievementUnlockBanner } from '@/components/rewards/AchievementUnlockBanner';
import {
  FloatingTaskTimerPill,
  TimerCompletionModal,
} from '@/components/tasks/TimerCompletionModal';
import { SettingsModal } from '@/components/theme/SettingsModal';
import { AcademicPerformanceView } from '@/components/views/AcademicPerformanceView';
import { AnalyticsView } from '@/components/views/AnalyticsView';
import { CalendarView } from '@/components/views/CalendarView';
import { DailyPlanView } from '@/components/views/DailyPlanView';
import { DashboardView } from '@/components/views/DashboardView';
import { ExamCountdownView } from '@/components/views/ExamCountdownView';
import { ForgotPasswordView } from '@/components/views/ForgotPasswordView';
import { LandingView } from '@/components/views/LandingView';
import { RegisterView } from '@/components/views/RegisterView';
import { ResetPasswordView } from '@/components/views/ResetPasswordView';
import { RewardsView } from '@/components/views/RewardsView';
import { SignInView } from '@/components/views/SignInView';
import { SubjectsView } from '@/components/views/SubjectsView';
import { TasksView } from '@/components/views/TasksView';
import { TimerView } from '@/components/views/TimerView';
import {
  triggerUiSound,
  useGlobalButtonClickSound,
} from '@/hooks/useButtonClickSound';
import {
  loadAuthSession,
  mergeGuestWorkspaceIntoAccount,
  refreshAuthSession,
  saveAuthSession,
  signOutFromSupabase,
  syncWorkspaceToSupabase,
  updateProfileWithSupabase,
} from '@/lib/auth';
import {
  deleteBrandLogoFromStorage,
  fetchCompleteUserData,
  resolveSignedBrandAssetUrls,
  subscribeToUserWorkspaceChanges,
  syncAcademicSemestersToDb,
  syncAcademicSubjectsToDb,
  syncAssignmentsToDb,
  syncCalendarEventsToDb,
  syncExamsToDb,
  syncExamTopicsToDb,
  syncGradingScalesToDb,
  syncRevisionTasksToDb,
  syncStudySessionsToDb,
  syncTasksToDb,
  uploadBrandLogoToStorage,
  upsertAcademicPreferencesInDb,
  upsertUserSettingsInDb,
  upsertWorkspaceEnvelopeInDb,
} from '@/lib/database';
import {
  applyBrandFavicon,
  normalizeBrandLogoConfig,
} from '@/lib/branding';
import { getSupabaseClient } from '@/lib/supabase';
import {
  shouldShowIntroOnLaunch,
  type IntroPlaybackMode,
} from '@/lib/intro';
import {
  type BeforeInstallPromptEvent,
  isIosSafariBrowser,
  isStandaloneDisplayMode,
} from '@/lib/pwa';
import {
  buildSessionRewardEvent,
  buildTaskCompletionEvent,
  buildTopicCompletionEvent,
  evaluateRewardsUpdate,
  type AchievementDefinition,
  XP_VALUES,
} from '@/lib/rewards';
import {
  getAlarmPlaybackState,
  playRewardUnlockSound,
  playTaskAlarm,
  playWelcomeSound,
  resolveAlarmSound,
  shouldPlayWelcomeSound,
  stopTaskAlarm,
  subscribeAlarmPlaybackState,
} from '@/lib/sound';
import {
  loadAcademicPreferences,
  loadAcademicSemesters,
  loadAcademicSubjects,
  loadAssignments,
  loadBrandLogoConfig,
  loadCalendarEvents,
  loadDailyPlan,
  loadExams,
  loadExamTopics,
  loadGradingScales,
  loadIntroPreference,
  loadNotificationEnabled,
  loadRevisionTasks,
  loadRewardsState,
  loadSoundPreference,
  loadStudyGoals,
  loadStudySessions,
  loadStudyTimerState,
  loadSubjects,
  loadTasks,
  loadThemePreference,
  reconcilePlanWithTasks,
  saveAcademicPreferences,
  saveAcademicSemesters,
  saveAcademicSubjects,
  saveAssignments,
  saveBrandLogoConfig,
  saveCalendarEvents,
  saveDailyPlan,
  saveExams,
  saveExamTopics,
  saveGradingScales,
  saveIntroPreference,
  saveNotificationEnabled,
  saveRevisionTasks,
  saveRewardsState,
  saveSoundPreference,
  saveStudyGoals,
  saveStudySessions,
  saveStudyTimerState,
  saveSubjects,
  saveTasks,
  saveThemePreference,
} from '@/lib/storage';
import { computeExamNotifications } from '@/lib/exams';
import { applyThemeToDocument } from '@/lib/theme';
import { recordTopicRevision, toggleTopicCompleted } from '@/lib/subjects';
import {
  computeStudyHistoryStats,
  dispatchTimerBrowserNotification,
  pauseStudyTimer,
  reconcileStudyTimerCompletion,
  resetStudyTimer,
  selectStudyDurationMinutes,
  startBreakSession,
  startNextStudyFromCompletion,
  startOrResumeStudyTimer,
  stopStudyTimer,
  switchStudyTimerMode,
  updatePomodoroConfig,
} from '@/lib/timer';
import {
  getTodayIsoDate,
  pauseTaskTimer,
  postponeTaskByDays,
  reconcileExpiredRunningTimers,
  resetTaskTimer,
  restartTaskTimer,
  startOrResumeTaskTimer,
  toggleTaskCompleted,
} from '@/lib/tasks';
import type {
  AcademicPreferencesRecord,
  AcademicSemesterRecord,
  AcademicSubjectRecord,
  AcademicTask,
  AlarmSoundId,
  AppView,
  AssignmentRecord,
  AuthSession,
  AuthWorkspaceSnapshot,
  BrandCustomAsset,
  BrandLogoConfig,
  CalendarEventCategory,
  CalendarEventRecord,
  DailyPlan,
  ExamRecord,
  ExamTopicRecord,
  GradingScaleRecord,
  ImportanceLevel,
  IntroPreference,
  PomodoroSettings,
  ReturningVisitMode,
  RevisionTaskRecord,
  RewardsState,
  SoundPreference,
  StudyGoal,
  StudyGoalStatus,
  StudySessionKind,
  StudySessionRecord,
  StudyTimerMode,
  StudyTimerRuntimeState,
  Subject,
  ThemeId,
  UserProfile,
} from '@/types/study';

type EntryStage =
  | 'landing'
  | 'signin'
  | 'register'
  | 'forgot-password'
  | 'reset-password'
  | 'app';

const VIEW_ORDER: readonly AppView[] = [
  'dashboard',
  'subjects',
  'tasks',
  'timer',
  'plan',
  'calendar',
  'exams',
  'grades',
  'rewards',
  'analytics',
];

const STUDY_TIMER_ALARM_ID = 'study-timer-main';

function createRecordId(prefix: string): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    loadAuthSession(),
  );
  const activeScopeUserId = authSession?.user.id ?? null;
  const [guestModeActive, setGuestModeActive] = useState(false);
  const [entryStage, setEntryStage] = useState<EntryStage>(() =>
    loadAuthSession() ? 'app' : 'landing',
  );
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [dbLoading, setDbLoading] = useState(false);
  const [dbSyncError, setDbSyncError] = useState<string | null>(null);
  const [pendingAccountMerge, setPendingAccountMerge] = useState<{
    guestWorkspace: AuthWorkspaceSnapshot;
    accountWorkspace: AuthWorkspaceSnapshot | null;
  } | null>(null);
  const [migrationBannerStatus, setMigrationBannerStatus] = useState<string | null>(
    null,
  );
  const [introPrefs, setIntroPrefs] = useState<IntroPreference>(() =>
    loadIntroPreference(),
  );
  const [introOverlay, setIntroOverlay] = useState<{
    mode: Exclude<IntroPlaybackMode, 'none'>;
    forceAudio?: boolean;
  } | null>(() => {
    const mode = shouldShowIntroOnLaunch(loadIntroPreference());
    return mode === 'none' ? null : { mode };
  });
  const [navState, setNavState] = useState<{ view: AppView; shiftX: number }>({
    view: 'dashboard',
    shiftX: 0,
  });
  const activeView = navState.view;
  const viewScrollPositionsRef = useRef<Partial<Record<AppView, number>>>({});
  const [subjects, setSubjects] = useState<Subject[]>(() =>
    loadSubjects(activeScopeUserId),
  );
  const [tasks, setTasks] = useState<AcademicTask[]>(() =>
    loadTasks(activeScopeUserId),
  );
  const [plan, setPlan] = useState<DailyPlan>(() =>
    reconcilePlanWithTasks(
      loadDailyPlan(activeScopeUserId),
      loadTasks(activeScopeUserId),
    ),
  );
  const [sessions, setSessions] = useState<StudySessionRecord[]>(() =>
    loadStudySessions(activeScopeUserId),
  );
  const [assignments, setAssignments] = useState<AssignmentRecord[]>(() =>
    loadAssignments(activeScopeUserId),
  );
  const [exams, setExams] = useState<ExamRecord[]>(() =>
    loadExams(activeScopeUserId),
  );
  const [examTopics, setExamTopics] = useState<ExamTopicRecord[]>(() =>
    loadExamTopics(activeScopeUserId),
  );
  const [revisionTasks, setRevisionTasks] = useState<RevisionTaskRecord[]>(() =>
    loadRevisionTasks(activeScopeUserId),
  );
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventRecord[]>(
    () => loadCalendarEvents(activeScopeUserId),
  );
  const [academicSemesters, setAcademicSemesters] = useState<
    AcademicSemesterRecord[]
  >(() => loadAcademicSemesters(activeScopeUserId));
  const [academicSubjects, setAcademicSubjects] = useState<
    AcademicSubjectRecord[]
  >(() => loadAcademicSubjects(activeScopeUserId));
  const [gradingScales, setGradingScales] = useState<GradingScaleRecord[]>(() =>
    loadGradingScales(activeScopeUserId),
  );
  const [academicPrefs, setAcademicPrefs] = useState<AcademicPreferencesRecord>(
    () => loadAcademicPreferences(activeScopeUserId),
  );
  const [rewards, setRewards] = useState<RewardsState>(() =>
    loadRewardsState(activeScopeUserId),
  );
  const [soundPrefs, setSoundPrefs] = useState<SoundPreference>(() =>
    loadSoundPreference(),
  );
  const [notificationEnabled, setNotificationEnabled] = useState<boolean>(() =>
    loadNotificationEnabled(activeScopeUserId),
  );
  const [theme, setTheme] = useState<ThemeId>(() => loadThemePreference());
  const [brandConfig, setBrandConfig] = useState<BrandLogoConfig>(() =>
    loadBrandLogoConfig(activeScopeUserId),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocusSection, setSettingsFocusSection] = useState<
    'sound' | 'theme' | 'brand' | null
  >(null);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledApp, setIsInstalledApp] = useState(() =>
    isStandaloneDisplayMode(),
  );
  const [goals, setGoals] = useState<StudyGoal[]>(() =>
    loadStudyGoals(activeScopeUserId),
  );
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [badgeToast, setBadgeToast] = useState<{
    badge: AchievementDefinition;
    xpAwarded: number;
  } | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [orbState, setOrbState] = useState<LiquidGlassOrbState>('idle');
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());
  const [completedTimerQueue, setCompletedTimerQueue] = useState<string[]>([]);
  const [ringingTaskId, setRingingTaskId] = useState<string | null>(null);
  const [studyTimer, setStudyTimer] = useState<StudyTimerRuntimeState>(() =>
    loadStudyTimerState(activeScopeUserId, loadSoundPreference().alarmSound),
  );
  const [studyAlarmBlocked, setStudyAlarmBlocked] = useState(false);
  const [syncingTasks, setSyncingTasks] = useState(false);
  const [completedUndoToast, setCompletedUndoToast] = useState<{
    taskId: string;
    taskTitle: string;
  } | null>(null);
  const handledCompletionKeysRef = useRef<Set<string>>(new Set());
  const handledStudyCompletionRef = useRef<string | null>(null);
  const soundPrefsRef = useRef(soundPrefs);
  soundPrefsRef.current = soundPrefs;
  const orbTimersRef = useRef<number[]>([]);
  const lastSyncedSignatureRef = useRef<string | null>(null);
  const skipNextCloudSyncRef = useRef(true);
  const manualAuthInProgressRef = useRef(false);
  const [authCallbackNotice, setAuthCallbackNotice] = useState<string | null>(
    null,
  );
  const handleExternalSignInRef = useRef<
    ((session: AuthSession) => void) | null
  >(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const searchParams = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(rawHash);
    const errDesc =
      hashParams.get('error_description') ||
      searchParams.get('error_description') ||
      hashParams.get('error_code') ||
      searchParams.get('error_code');
    if (errDesc) {
      const normalizedDesc = errDesc.replace(/\+/g, ' ');
      setAuthCallbackNotice(
        normalizedDesc.toLowerCase().includes('expired')
          ? 'Your confirmation or password recovery link has expired. Sign in below or request a new reset link.'
          : normalizedDesc,
      );
      setEntryStage('signin');
      try {
        window.history.replaceState(null, '', window.location.pathname || '/');
      } catch {
        // Ignore history restriction
      }
    }
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    applyBrandFavicon(brandConfig, theme);
  }, [brandConfig, theme]);

  useEffect(() => {
    function handleBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    }
    function handleAppInstalled() {
      setInstallPromptEvent(null);
      setIsInstalledApp(true);
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useGlobalButtonClickSound(soundPrefs);

  useEffect(() => {
    if (
      !academicPrefs.examRemindersEnabled ||
      !academicPrefs.browserNotificationsEnabled ||
      typeof window === 'undefined' ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    ) {
      return;
    }

    const todayIso = getTodayIsoDate();
    const subjMap = new Map(subjects.map((s) => [s.id, s.name]));
    const alerts = computeExamNotifications(
      exams,
      (ex) => ex.subjectName || subjMap.get(ex.subjectId) || 'General',
      todayIso,
    );
    if (alerts.length === 0) return;

    const sentKey = `luminca.v1.examNotified.${todayIso}`;
    let sentIds: string[] = [];
    try {
      const raw = window.localStorage?.getItem(sentKey);
      if (raw) sentIds = JSON.parse(raw) as string[];
    } catch {
      sentIds = [];
    }

    const newlyNotified: string[] = [];
    for (const alert of alerts) {
      const token = `${alert.examId}:${alert.milestone}`;
      if (!sentIds.includes(token)) {
        new Notification('LUMINCA Exam Reminder', { body: alert.message });
        newlyNotified.push(token);
      }
    }
    if (newlyNotified.length > 0) {
      try {
        window.localStorage?.setItem(
          sentKey,
          JSON.stringify([...sentIds, ...newlyNotified]),
        );
      } catch {
        // Ignore storage write error
      }
    }
  }, [
    academicPrefs.examRemindersEnabled,
    academicPrefs.browserNotificationsEnabled,
    exams,
    subjects,
  ]);

  const clearOrbTimers = useCallback(() => {
    for (const timerId of orbTimersRef.current) {
      window.clearTimeout(timerId);
    }
    orbTimersRef.current = [];
  }, []);

  function buildWorkspaceSignature(
    snapshot: Omit<AuthWorkspaceSnapshot, 'updatedAt'>,
  ): string {
    return JSON.stringify({
      subjects: snapshot.subjects,
      tasks: snapshot.tasks,
      plan: snapshot.plan,
      sessions: snapshot.sessions,
      assignments: snapshot.assignments ?? [],
      exams: snapshot.exams ?? [],
      examTopics: snapshot.examTopics ?? [],
      revisionTasks: snapshot.revisionTasks ?? [],
      calendarEvents: snapshot.calendarEvents ?? [],
      academicSemesters: snapshot.academicSemesters ?? [],
      academicSubjects: snapshot.academicSubjects ?? [],
      gradingScales: snapshot.gradingScales ?? [],
      academicPreferences: snapshot.academicPreferences,
      rewards: snapshot.rewards,
      goals: snapshot.goals,
      theme: snapshot.theme,
      brandConfig: snapshot.brandConfig,
    });
  }

  function applyWorkspaceSnapshotToScope(
    ws: AuthWorkspaceSnapshot,
    scopeUserId: string | null,
  ) {
    const nextSubjects = ws.subjects ?? [];
    const nextTasks = ws.tasks ?? [];
    const nextPlan = reconcilePlanWithTasks(
      ws.plan ?? loadDailyPlan(scopeUserId),
      nextTasks,
    );
    const nextSessions = ws.sessions ?? [];
    const nextAssignments = ws.assignments ?? [];
    const nextExams = ws.exams ?? [];
    const nextExamTopics = ws.examTopics ?? [];
    const nextRevisionTasks = ws.revisionTasks ?? [];
    const nextCalendarEvents = ws.calendarEvents ?? [];
    const nextSemesters = ws.academicSemesters ?? [];
    const nextAcademicSubjects = ws.academicSubjects ?? [];
    const nextScales = ws.gradingScales ?? [];
    const nextAcadPrefs =
      ws.academicPreferences ?? loadAcademicPreferences(scopeUserId);
    const nextRewards = ws.rewards ?? loadRewardsState(scopeUserId);
    const nextGoals = ws.goals ?? [];

    lastSyncedSignatureRef.current = buildWorkspaceSignature({
      subjects: nextSubjects,
      tasks: nextTasks,
      plan: nextPlan,
      sessions: nextSessions,
      assignments: nextAssignments,
      exams: nextExams,
      examTopics: nextExamTopics,
      revisionTasks: nextRevisionTasks,
      calendarEvents: nextCalendarEvents,
      academicSemesters: nextSemesters,
      academicSubjects: nextAcademicSubjects,
      gradingScales: nextScales,
      academicPreferences: nextAcadPrefs,
      rewards: nextRewards,
      goals: nextGoals,
      theme: ws.theme,
      brandConfig: ws.brandConfig,
    });
    skipNextCloudSyncRef.current = true;

    setSubjects(nextSubjects);
    saveSubjects(nextSubjects, scopeUserId);
    setTasks(nextTasks);
    saveTasks(nextTasks, scopeUserId);
    setPlan(nextPlan);
    saveDailyPlan(nextPlan, scopeUserId);
    setSessions(nextSessions);
    saveStudySessions(nextSessions, scopeUserId);
    setAssignments(nextAssignments);
    saveAssignments(nextAssignments, scopeUserId);
    setExams(nextExams);
    saveExams(nextExams, scopeUserId);
    setExamTopics(nextExamTopics);
    saveExamTopics(nextExamTopics, scopeUserId);
    setRevisionTasks(nextRevisionTasks);
    saveRevisionTasks(nextRevisionTasks, scopeUserId);
    setCalendarEvents(nextCalendarEvents);
    saveCalendarEvents(nextCalendarEvents, scopeUserId);
    setAcademicSemesters(nextSemesters);
    saveAcademicSemesters(nextSemesters, scopeUserId);
    setAcademicSubjects(nextAcademicSubjects);
    saveAcademicSubjects(nextAcademicSubjects, scopeUserId);
    setGradingScales(nextScales);
    saveGradingScales(nextScales, scopeUserId);
    setAcademicPrefs(nextAcadPrefs);
    saveAcademicPreferences(nextAcadPrefs, scopeUserId);
    setRewards(nextRewards);
    saveRewardsState(nextRewards, scopeUserId);
    setGoals(nextGoals);
    saveStudyGoals(nextGoals, scopeUserId);

    if (ws.studyTimer) {
      setStudyTimer(ws.studyTimer);
      saveStudyTimerState(ws.studyTimer, scopeUserId);
    }

    if (ws.theme) {
      applyThemeToDocument(ws.theme);
      setTheme(ws.theme);
      saveThemePreference(ws.theme);
    }

    if (ws.brandConfig) {
      const normalizedBrand = normalizeBrandLogoConfig(ws.brandConfig);
      setBrandConfig(normalizedBrand);
      saveBrandLogoConfig(normalizedBrand, scopeUserId);
    }
  }

  function reloadStateFromScope(scopeUserId: string | null) {
    const scopedSubjects = loadSubjects(scopeUserId);
    const scopedTasks = loadTasks(scopeUserId);
    const scopedPlan = reconcilePlanWithTasks(
      loadDailyPlan(scopeUserId),
      scopedTasks,
    );
    const scopedSessions = loadStudySessions(scopeUserId);
    const scopedAssignments = loadAssignments(scopeUserId);
    const scopedExams = loadExams(scopeUserId);
    const scopedExamTopics = loadExamTopics(scopeUserId);
    const scopedRevisionTasks = loadRevisionTasks(scopeUserId);
    const scopedCalendarEvents = loadCalendarEvents(scopeUserId);
    const scopedSemesters = loadAcademicSemesters(scopeUserId);
    const scopedAcademicSubjects = loadAcademicSubjects(scopeUserId);
    const scopedScales = loadGradingScales(scopeUserId);
    const scopedAcadPrefs = loadAcademicPreferences(scopeUserId);
    const scopedRewards = loadRewardsState(scopeUserId);
    const scopedGoals = loadStudyGoals(scopeUserId);
    const scopedStudyTimer = loadStudyTimerState(
      scopeUserId,
      loadSoundPreference().alarmSound,
    );
    const scopedNotifications = loadNotificationEnabled(scopeUserId);
    const scopedBrand = loadBrandLogoConfig(scopeUserId);

    skipNextCloudSyncRef.current = true;
    setSubjects(scopedSubjects);
    setTasks(scopedTasks);
    setPlan(scopedPlan);
    setSessions(scopedSessions);
    setAssignments(scopedAssignments);
    setExams(scopedExams);
    setExamTopics(scopedExamTopics);
    setRevisionTasks(scopedRevisionTasks);
    setCalendarEvents(scopedCalendarEvents);
    setAcademicSemesters(scopedSemesters);
    setAcademicSubjects(scopedAcademicSubjects);
    setGradingScales(scopedScales);
    setAcademicPrefs(scopedAcadPrefs);
    setRewards(scopedRewards);
    setGoals(scopedGoals);
    setStudyTimer(scopedStudyTimer);
    setNotificationEnabled(scopedNotifications);
    setBrandConfig(scopedBrand);
  }

  const hydrateFromDatabase = useCallback(async (session: AuthSession) => {
    setDbLoading(true);
    const dbRes = await fetchCompleteUserData(session.user, {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    });
    setDbLoading(false);

    if (!dbRes.ok && dbRes.error) {
      setDbSyncError(dbRes.error);
    } else if (dbRes.ok) {
      setDbSyncError(null);
    }

    if (dbRes.profile) {
      setUserProfile(dbRes.profile);
      if (dbRes.profile.fullName !== session.user.fullName) {
        const syncedSession: AuthSession = {
          ...session,
          user: { ...session.user, fullName: dbRes.profile.fullName },
        };
        saveAuthSession(syncedSession);
        setAuthSession(syncedSession);
      }
    }

    const baseWs = dbRes.workspace;

    if (dbRes.settings) {
      applyThemeToDocument(dbRes.settings.theme);
      setTheme(dbRes.settings.theme);
      saveThemePreference(dbRes.settings.theme);

      const currentSound = baseWs?.soundPrefs ?? loadSoundPreference();
      const nextSound: SoundPreference = {
        ...currentSound,
        enabled: dbRes.settings.soundEnabled,
        welcomeDisabled: dbRes.settings.welcomeDisabled,
      };
      setSoundPrefs(nextSound);
      saveSoundPreference(nextSound);

      setNotificationEnabled(dbRes.settings.notificationEnabled);
      saveNotificationEnabled(dbRes.settings.notificationEnabled, session.user.id);

      setIntroPrefs((prev) => {
        const nextIntro: IntroPreference = {
          ...prev,
          returningVisitMode: dbRes.settings!.returningVisitMode,
        };
        saveIntroPreference(nextIntro);
        return nextIntro;
      });
    } else if (baseWs?.soundPrefs) {
      setSoundPrefs(baseWs.soundPrefs);
      saveSoundPreference(baseWs.soundPrefs);
    }

    const rawRemoteBrand = dbRes.settings?.logoConfig ?? baseWs?.brandConfig;
    let resolvedBrandConfig = rawRemoteBrand
      ? normalizeBrandLogoConfig(rawRemoteBrand)
      : loadBrandLogoConfig(session.user.id);
    if (rawRemoteBrand) {
      resolvedBrandConfig = await resolveSignedBrandAssetUrls(
        resolvedBrandConfig,
      );
      setBrandConfig(resolvedBrandConfig);
      saveBrandLogoConfig(resolvedBrandConfig, session.user.id);
    }

    const richTaskById = new Map<string, AcademicTask>();
    for (const localT of loadTasks(session.user.id)) {
      richTaskById.set(localT.id, localT);
    }
    for (const wsT of baseWs?.tasks ?? []) {
      richTaskById.set(wsT.id, wsT);
    }
    const resolvedTasks =
      dbRes.tasks && dbRes.tasks.length > 0
        ? dbRes.tasks.map((dbTask) => {
            const rich = richTaskById.get(dbTask.id);
            if (!rich) return dbTask;
            return {
              ...dbTask,
              description: dbTask.description ?? rich.description,
              startTime: dbTask.startTime ?? rich.startTime,
              timerEnabled: dbTask.timerEnabled ?? rich.timerEnabled,
              timerDurationSeconds:
                dbTask.timerDurationSeconds ?? rich.timerDurationSeconds,
              timerRemainingSeconds:
                dbTask.timerRemainingSeconds ?? rich.timerRemainingSeconds,
              timerStatus: dbTask.timerStatus ?? rich.timerStatus,
              timerStartedAt: dbTask.timerStartedAt ?? rich.timerStartedAt,
              timerCompletedAt:
                dbTask.timerCompletedAt ?? rich.timerCompletedAt,
              timerAlarmSound: dbTask.timerAlarmSound ?? rich.timerAlarmSound,
            };
          })
        : (baseWs?.tasks ?? loadTasks(session.user.id));
    const resolvedSessions =
      dbRes.sessions && dbRes.sessions.length > 0
        ? dbRes.sessions
        : (baseWs?.sessions ?? loadStudySessions(session.user.id));
    const resolvedAssignments =
      dbRes.assignments && dbRes.assignments.length > 0
        ? dbRes.assignments
        : (baseWs?.assignments ?? loadAssignments(session.user.id));
    const resolvedExams =
      dbRes.exams && dbRes.exams.length > 0
        ? dbRes.exams
        : (baseWs?.exams ?? loadExams(session.user.id));
    const resolvedExamTopics =
      dbRes.examTopics && dbRes.examTopics.length > 0
        ? dbRes.examTopics
        : (baseWs?.examTopics ?? loadExamTopics(session.user.id));
    const resolvedRevisionTasks =
      dbRes.revisionTasks && dbRes.revisionTasks.length > 0
        ? dbRes.revisionTasks
        : (baseWs?.revisionTasks ?? loadRevisionTasks(session.user.id));
    const resolvedCalendarEvents =
      dbRes.calendarEvents && dbRes.calendarEvents.length > 0
        ? dbRes.calendarEvents
        : (baseWs?.calendarEvents ?? loadCalendarEvents(session.user.id));
    const resolvedSemesters =
      dbRes.academicSemesters && dbRes.academicSemesters.length > 0
        ? dbRes.academicSemesters
        : (baseWs?.academicSemesters ?? loadAcademicSemesters(session.user.id));
    const resolvedAcadSubjects =
      dbRes.academicSubjects && dbRes.academicSubjects.length > 0
        ? dbRes.academicSubjects
        : (baseWs?.academicSubjects ?? loadAcademicSubjects(session.user.id));
    const resolvedScales =
      dbRes.gradingScales && dbRes.gradingScales.length > 0
        ? dbRes.gradingScales
        : (baseWs?.gradingScales ?? loadGradingScales(session.user.id));
    const resolvedAcadPrefs =
      dbRes.academicPreferences ??
      baseWs?.academicPreferences ??
      loadAcademicPreferences(session.user.id);

    if (
      baseWs ||
      (dbRes.tasks && dbRes.tasks.length > 0) ||
      (dbRes.sessions && dbRes.sessions.length > 0) ||
      (dbRes.assignments && dbRes.assignments.length > 0) ||
      (dbRes.exams && dbRes.exams.length > 0) ||
      (dbRes.examTopics && dbRes.examTopics.length > 0) ||
      (dbRes.revisionTasks && dbRes.revisionTasks.length > 0) ||
      (dbRes.calendarEvents && dbRes.calendarEvents.length > 0) ||
      (dbRes.academicSemesters && dbRes.academicSemesters.length > 0) ||
      (dbRes.academicSubjects && dbRes.academicSubjects.length > 0) ||
      (dbRes.gradingScales && dbRes.gradingScales.length > 0) ||
      dbRes.academicPreferences
    ) {
      const mergedRemote: AuthWorkspaceSnapshot = {
        subjects: baseWs?.subjects ?? loadSubjects(session.user.id),
        tasks: resolvedTasks,
        plan: baseWs?.plan ?? loadDailyPlan(session.user.id),
        sessions: resolvedSessions,
        assignments: resolvedAssignments,
        exams: resolvedExams,
        examTopics: resolvedExamTopics,
        revisionTasks: resolvedRevisionTasks,
        calendarEvents: resolvedCalendarEvents,
        academicSemesters: resolvedSemesters,
        academicSubjects: resolvedAcadSubjects,
        gradingScales: resolvedScales,
        academicPreferences: resolvedAcadPrefs,
        rewards: dbRes.settings
          ? {
              ...(baseWs?.rewards ?? loadRewardsState(session.user.id)),
              weeklyGoalMinutes: dbRes.settings.weeklyGoalMinutes,
            }
          : (baseWs?.rewards ?? loadRewardsState(session.user.id)),
        goals: baseWs?.goals ?? loadStudyGoals(session.user.id),
        theme: dbRes.settings?.theme ?? baseWs?.theme,
        brandConfig: resolvedBrandConfig,
        soundPrefs: baseWs?.soundPrefs,
        studyTimer:
          baseWs?.studyTimer ??
          loadStudyTimerState(session.user.id, loadSoundPreference().alarmSound),
        updatedAt: baseWs?.updatedAt ?? new Date().toISOString(),
      };
      applyWorkspaceSnapshotToScope(mergedRemote, session.user.id);
    }
  }, []);

  // Listen to Supabase Auth lifecycle (email confirmation redirect, token refresh, PASSWORD_RECOVERY, sign-out)
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data } = supabase.auth.onAuthStateChange((event, supaSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setEntryStage('reset-password');
        return;
      }

      if (event === 'TOKEN_REFRESHED' && supaSession?.user) {
        const meta = supaSession.user.user_metadata as
          | Record<string, unknown>
          | undefined;
        const fullName =
          typeof meta?.full_name === 'string' && meta.full_name.trim()
            ? meta.full_name.trim()
            : supaSession.user.email?.split('@')[0] || 'Student';
        const refreshedSession: AuthSession = {
          user: {
            id: supaSession.user.id,
            email: supaSession.user.email ?? '',
            fullName,
          },
          accessToken: supaSession.access_token,
          refreshToken: supaSession.refresh_token,
          expiresAt:
            typeof supaSession.expires_at === 'number'
              ? supaSession.expires_at * 1000
              : undefined,
          rememberMe: loadAuthSession()?.rememberMe ?? true,
        };
        saveAuthSession(refreshedSession);
        setAuthSession(refreshedSession);
        return;
      }

      if (event === 'SIGNED_IN' && supaSession?.user) {
        if (manualAuthInProgressRef.current) {
          return;
        }

        const meta = supaSession.user.user_metadata as
          | Record<string, unknown>
          | undefined;
        const fullName =
          typeof meta?.full_name === 'string' && meta.full_name.trim()
            ? meta.full_name.trim()
            : supaSession.user.email?.split('@')[0] || 'Student';

        const nextSession: AuthSession = {
          user: {
            id: supaSession.user.id,
            email: supaSession.user.email ?? '',
            fullName,
          },
          accessToken: supaSession.access_token,
          refreshToken: supaSession.refresh_token,
          expiresAt:
            typeof supaSession.expires_at === 'number'
              ? supaSession.expires_at * 1000
              : undefined,
          rememberMe: loadAuthSession()?.rememberMe ?? true,
        };
        saveAuthSession(nextSession);
        if (handleExternalSignInRef.current) {
          handleExternalSignInRef.current(nextSession);
        } else {
          setAuthSession(nextSession);
          setGuestModeActive(false);
          setEntryStage((prev) =>
            prev === 'landing' || prev === 'signin' || prev === 'register'
              ? 'app'
              : prev,
          );
        }
      }

      if (event === 'SIGNED_OUT') {
        setAuthSession(null);
        setUserProfile(null);
        setPendingAccountMerge(null);
        reloadStateFromScope(null);
        setEntryStage((prev) => (prev === 'app' ? 'landing' : prev));
      }
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  // Hydrate full database state & subscribe to deduplicated Supabase Realtime changes per authenticated user
  useEffect(() => {
    const activeUserId = authSession?.user.id;
    if (!activeUserId) return;

    let cancelled = false;
    let realtimeDebounce: number | undefined;

    void (async () => {
      const validSession = await refreshAuthSession(authSession);
      if (cancelled) return;
      if (!validSession) {
        setAuthSession(null);
        setUserProfile(null);
        setPendingAccountMerge(null);
        reloadStateFromScope(null);
        setDbSyncError('Your session expired. Please sign in again.');
        setEntryStage('signin');
        return;
      }

      if (validSession.accessToken !== authSession.accessToken) {
        setAuthSession(validSession);
      }
      await hydrateFromDatabase(validSession);
    })();

    const unsubscribeRealtime = subscribeToUserWorkspaceChanges(
      activeUserId,
      () => {
        if (realtimeDebounce) {
          window.clearTimeout(realtimeDebounce);
        }
        realtimeDebounce = window.setTimeout(() => {
          const latestSession = loadAuthSession();
          if (!cancelled && latestSession?.user.id === activeUserId) {
            void hydrateFromDatabase(latestSession);
          }
        }, 450);
      },
    );

    return () => {
      cancelled = true;
      if (realtimeDebounce) {
        window.clearTimeout(realtimeDebounce);
      }
      unsubscribeRealtime();
    };
  }, [authSession?.user.id, hydrateFromDatabase]);

  useEffect(() => {
    if (!authSession || pendingAccountMerge) return;

    const currentSnapshot: AuthWorkspaceSnapshot = {
      subjects,
      tasks,
      plan,
      sessions,
      assignments,
      exams,
      examTopics,
      revisionTasks,
      calendarEvents,
      academicSemesters,
      academicSubjects,
      gradingScales,
      academicPreferences: academicPrefs,
      rewards,
      goals,
      theme,
      brandConfig,
      soundPrefs,
      studyTimer,
      updatedAt: new Date().toISOString(),
    };
    const nextSignature = buildWorkspaceSignature(currentSnapshot);
    if (skipNextCloudSyncRef.current) {
      skipNextCloudSyncRef.current = false;
      if (!lastSyncedSignatureRef.current) {
        lastSyncedSignatureRef.current = nextSignature;
      }
      return;
    }
    if (nextSignature === lastSyncedSignatureRef.current) return;

    const timerId = window.setTimeout(() => {
      void Promise.all([
        syncWorkspaceToSupabase(authSession, currentSnapshot),
        upsertWorkspaceEnvelopeInDb(authSession.user.id, currentSnapshot),
      ]).then(([authSynced, dbRes]) => {
        if (authSynced || dbRes.ok) {
          lastSyncedSignatureRef.current = nextSignature;
        }
      });
    }, 900);

    return () => window.clearTimeout(timerId);
  }, [
    authSession,
    pendingAccountMerge,
    subjects,
    tasks,
    plan,
    sessions,
    assignments,
    exams,
    examTopics,
    revisionTasks,
    calendarEvents,
    academicSemesters,
    academicSubjects,
    gradingScales,
    academicPrefs,
    rewards,
    goals,
    theme,
    brandConfig,
    soundPrefs,
    studyTimer,
  ]);

  useEffect(() => clearOrbTimers, [clearOrbTimers]);

  const handleNavigate = useCallback((nextView: AppView) => {
    setNavState((prev) => {
      if (prev.view === nextView) {
        return prev;
      }
      if (typeof window !== 'undefined') {
        viewScrollPositionsRef.current[prev.view] = window.scrollY;
      }
      const prevIdx = VIEW_ORDER.indexOf(prev.view);
      const nextIdx = VIEW_ORDER.indexOf(nextView);
      const shiftX = nextIdx > prevIdx ? 10 : -10;
      return { view: nextView, shiftX };
    });
  }, []);

  useLayoutEffect(() => {
    if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') {
      return;
    }
    const savedY = viewScrollPositionsRef.current[activeView] ?? 0;
    window.scrollTo({ top: savedY, behavior: 'auto' });
  }, [activeView]);

  const topicCount = useMemo(
    () => subjects.reduce((sum, subject) => sum + subject.topics.length, 0),
    [subjects],
  );

  function recordPersistenceResult(saved: boolean): boolean {
    if (!saved) {
      setStorageWarning(
        'Browser localStorage could not save changes (storage quota or private-mode restriction). Changes remain active in this tab only.',
      );
      return false;
    } else if (storageWarning) {
      setStorageWarning(null);
    }
    return true;
  }

  function scheduleTemporaryOrbState(
    nextState: 'success' | 'error',
    delayBeforeMs = 0,
    holdMs = 1800,
  ) {
    clearOrbTimers();
    if (delayBeforeMs > 0) {
      const enterTimer = window.setTimeout(() => {
        setOrbState(nextState);
        const resetTimer = window.setTimeout(() => setOrbState('idle'), holdMs);
        orbTimersRef.current.push(resetTimer);
      }, delayBeforeMs);
      orbTimersRef.current.push(enterTimer);
      return;
    }

    setOrbState(nextState);
    const resetTimer = window.setTimeout(() => setOrbState('idle'), holdMs);
    orbTimersRef.current.push(resetTimer);
  }

  function getCompletedPlanKey(
    currentPlan: DailyPlan,
    currentTasks: AcademicTask[],
  ): string | undefined {
    if (!currentPlan.generatedAt || currentPlan.items.length === 0) {
      return undefined;
    }
    const completedTaskIds = new Set(
      currentTasks.filter((task) => task.completed).map((task) => task.id),
    );
    return currentPlan.items.every((item) => completedTaskIds.has(item.taskId))
      ? `daily-plan-finished:${currentPlan.generatedAt}`
      : undefined;
  }

  function runRewardsEvaluation(
    nextSubjects: Subject[],
    nextTasks: AcademicTask[],
    nextSessions: StudySessionRecord[],
    pendingEvents: Array<{ eventId: string; xp: number }> = [],
    baseRewards: RewardsState = rewards,
    activePlan: DailyPlan = plan,
  ) {
    const evalResult = evaluateRewardsUpdate({
      currentState: baseRewards,
      pendingEvents,
      completedPlanKey: getCompletedPlanKey(activePlan, nextTasks),
      subjects: nextSubjects,
      tasks: nextTasks,
      sessions: nextSessions,
    });
    setRewards(evalResult.nextState);
    recordPersistenceResult(
      saveRewardsState(evalResult.nextState, activeScopeUserId),
    );

    if (evalResult.newlyUnlocked.length > 0) {
      const latest =
        evalResult.newlyUnlocked[evalResult.newlyUnlocked.length - 1];
      setBadgeToast({
        badge: latest.badge,
        xpAwarded: latest.unlock.xpAwarded,
      });
      void playRewardUnlockSound(soundPrefs);
    }
  }

  function triggerWelcomeChimeOnce(pref = soundPrefs, forceReplay = false) {
    if (!forceReplay && !shouldPlayWelcomeSound(pref)) {
      return;
    }
    void playWelcomeSound(pref, { forceReplay }).then((result) => {
      if (result.status === 'blocked') {
        setSoundBlocked(true);
      } else if (result.status === 'played') {
        setSoundBlocked(false);
      }
    });
  }

  function persistSettingsToCloud(overrides?: {
    theme?: ThemeId;
    soundEnabled?: boolean;
    welcomeDisabled?: boolean;
    returningVisitMode?: ReturningVisitMode;
    notificationEnabled?: boolean;
    weeklyGoalMinutes?: number;
    logoConfig?: BrandLogoConfig;
  }) {
    if (!authSession) return;
    void upsertUserSettingsInDb(authSession.user.id, {
      theme: overrides?.theme ?? theme,
      soundEnabled: overrides?.soundEnabled ?? soundPrefs.enabled,
      welcomeDisabled:
        overrides?.welcomeDisabled ?? soundPrefs.welcomeDisabled,
      returningVisitMode:
        overrides?.returningVisitMode ?? introPrefs.returningVisitMode,
      notificationEnabled:
        overrides?.notificationEnabled ?? notificationEnabled,
      weeklyGoalMinutes:
        overrides?.weeklyGoalMinutes ?? rewards.weeklyGoalMinutes,
      logoConfig: overrides?.logoConfig ?? brandConfig,
    }).then((res) => {
      if (!res.ok && res.error) setDbSyncError(res.error);
    });
  }

  function handleUpdateBrandConfig(nextConfig: BrandLogoConfig) {
    const normalized = normalizeBrandLogoConfig({
      ...nextConfig,
      updatedAt: new Date().toISOString(),
    });
    setBrandConfig(normalized);
    recordPersistenceResult(saveBrandLogoConfig(normalized, activeScopeUserId));
    persistSettingsToCloud({ logoConfig: normalized });
  }

  async function handleUploadCustomLogo(
    variant: 'light' | 'dark',
    file: File,
    fallbackAsset: BrandCustomAsset,
  ): Promise<BrandCustomAsset> {
    if (!authSession) return fallbackAsset;
    const oldPath =
      variant === 'light'
        ? brandConfig.customLight?.storagePath
        : brandConfig.customDark?.storagePath;
    const uploadRes = await uploadBrandLogoToStorage(
      authSession.user.id,
      variant,
      file,
    );
    if (uploadRes.ok && uploadRes.storagePath) {
      if (oldPath && oldPath !== uploadRes.storagePath) {
        void deleteBrandLogoFromStorage(oldPath);
      }
      return {
        ...fallbackAsset,
        src: uploadRes.signedUrl || fallbackAsset.src,
        storagePath: uploadRes.storagePath,
      };
    }
    return fallbackAsset;
  }

  async function handleRemoveCustomLogo(variant: 'light' | 'dark' | 'all') {
    if (!authSession) return;
    const targets: string[] = [];
    if (
      (variant === 'light' || variant === 'all') &&
      brandConfig.customLight?.storagePath
    ) {
      targets.push(brandConfig.customLight.storagePath);
    }
    if (
      (variant === 'dark' || variant === 'all') &&
      brandConfig.customDark?.storagePath
    ) {
      targets.push(brandConfig.customDark.storagePath);
    }
    await Promise.all(targets.map((path) => deleteBrandLogoFromStorage(path)));
  }

  function handleUpdateSoundPrefs(nextPref: SoundPreference) {
    setSoundPrefs(nextPref);
    recordPersistenceResult(saveSoundPreference(nextPref));
    persistSettingsToCloud({ soundEnabled: nextPref.enabled });
  }

  function handleToggleWelcomeDisabled() {
    const nextPref: SoundPreference = {
      ...soundPrefs,
      welcomeDisabled: !soundPrefs.welcomeDisabled,
    };
    setSoundPrefs(nextPref);
    recordPersistenceResult(saveSoundPreference(nextPref));
    persistSettingsToCloud({ welcomeDisabled: nextPref.welcomeDisabled });
    triggerUiSound('settings-save', { bypassCooldown: true });
  }

  function handleToggleNotifications() {
    const next = !notificationEnabled;
    setNotificationEnabled(next);
    recordPersistenceResult(saveNotificationEnabled(next, activeScopeUserId));
    persistSettingsToCloud({ notificationEnabled: next });
  }

  function handleSelectTheme(nextTheme: ThemeId) {
    applyThemeToDocument(nextTheme);
    setTheme(nextTheme);
    recordPersistenceResult(saveThemePreference(nextTheme));
    persistSettingsToCloud({ theme: nextTheme });
  }

  const handleIntroComplete = useCallback(() => {
    setIntroOverlay(null);
    setIntroPrefs((prev) => {
      if (prev.hasCompletedFirstIntro) return prev;
      const next: IntroPreference = { ...prev, hasCompletedFirstIntro: true };
      saveIntroPreference(next);
      return next;
    });
  }, []);

  function handleChangeReturningVisitMode(returningVisitMode: ReturningVisitMode) {
    const next: IntroPreference = { ...introPrefs, returningVisitMode };
    setIntroPrefs(next);
    recordPersistenceResult(saveIntroPreference(next));
    persistSettingsToCloud({ returningVisitMode });
  }

  function handleReplayIntro() {
    setSettingsOpen(false);
    setIntroOverlay({ mode: 'full', forceAudio: true });
  }

  function handleOpenAuthStage(mode: 'landing' | 'signin' | 'register' = 'signin') {
    setEntryStage(mode);
  }

  function handleContinueAsGuest() {
    triggerWelcomeChimeOnce();
    setGuestModeActive(true);
    setNavState({ view: 'dashboard', shiftX: 0 });
    setEntryStage('app');
  }

  async function handleUpdateProfile(
    fullName: string,
  ): Promise<{ ok: boolean; error?: string }> {
    if (!authSession) {
      return { ok: false, error: 'You must be signed in to update your profile.' };
    }
    const res = await updateProfileWithSupabase({
      userId: authSession.user.id,
      email: authSession.user.email,
      fullName,
    });
    if (res.ok) {
      const updatedSession: AuthSession = {
        ...authSession,
        user: { ...authSession.user, fullName: fullName.trim() },
      };
      saveAuthSession(updatedSession);
      setAuthSession(updatedSession);
      if (res.profile) {
        setUserProfile(res.profile);
      }
    }
    return { ok: res.ok, error: res.error };
  }

  function handleAuthSuccess(params: {
    session: AuthSession;
    accountWorkspace: AuthWorkspaceSnapshot | null;
  }) {
    const guestSubjects = loadSubjects(null);
    const guestTasks = loadTasks(null);
    const guestPlan = loadDailyPlan(null);
    const guestSessions = loadStudySessions(null);
    const guestAssignments = loadAssignments(null);
    const guestExams = loadExams(null);
    const guestRewards = loadRewardsState(null);
    const guestGoals = loadStudyGoals(null);

    const guestExamTopics = loadExamTopics(null);
    const guestRevisionTasks = loadRevisionTasks(null);
    const guestCalendarEvents = loadCalendarEvents(null);
    const guestSemesters = loadAcademicSemesters(null);
    const guestAcadSubjects = loadAcademicSubjects(null);
    const guestScales = loadGradingScales(null);

    const hasGuestData =
      guestSubjects.length > 0 ||
      guestTasks.length > 0 ||
      guestSessions.length > 0 ||
      guestAssignments.length > 0 ||
      guestExams.length > 0 ||
      guestCalendarEvents.length > 0 ||
      guestSemesters.length > 0 ||
      guestAcadSubjects.length > 0 ||
      guestGoals.length > 0 ||
      guestRewards.totalXp > 0;

    setGuestModeActive(false);
    setDbSyncError(null);
    setAuthCallbackNotice(null);
    setAuthSession(params.session);
    lastSyncedSignatureRef.current = null;

    if (params.accountWorkspace) {
      applyWorkspaceSnapshotToScope(
        params.accountWorkspace,
        params.session.user.id,
      );
    } else {
      reloadStateFromScope(params.session.user.id);
    }

    if (hasGuestData) {
      setPendingAccountMerge({
        guestWorkspace: {
          subjects: guestSubjects,
          tasks: guestTasks,
          plan: guestPlan,
          sessions: guestSessions,
          assignments: guestAssignments,
          exams: guestExams,
          examTopics: guestExamTopics,
          revisionTasks: guestRevisionTasks,
          calendarEvents: guestCalendarEvents,
          academicSemesters: guestSemesters,
          academicSubjects: guestAcadSubjects,
          gradingScales: guestScales,
          academicPreferences: loadAcademicPreferences(null),
          rewards: guestRewards,
          goals: guestGoals,
          theme,
          brandConfig: loadBrandLogoConfig(null),
          updatedAt: new Date().toISOString(),
        },
        accountWorkspace: params.accountWorkspace,
      });
    } else {
      setPendingAccountMerge(null);
    }

    setNavState({ view: 'dashboard', shiftX: 0 });
    setEntryStage('app');
  }

  handleExternalSignInRef.current = (externalSession: AuthSession) => {
    handleAuthSuccess({ session: externalSession, accountWorkspace: null });
  };

  async function handleMergeGuestDataToAccount() {
    if (!authSession || !pendingAccountMerge) return;
    const currentAccountSnapshot: AuthWorkspaceSnapshot =
      pendingAccountMerge.accountWorkspace ?? {
        subjects,
        tasks,
        plan,
        sessions,
        assignments,
        exams,
        examTopics,
        revisionTasks,
        calendarEvents,
        academicSemesters,
        academicSubjects,
        gradingScales,
        academicPreferences: academicPrefs,
        rewards,
        goals,
        theme,
        brandConfig,
        soundPrefs,
        updatedAt: new Date().toISOString(),
      };
    const merged = mergeGuestWorkspaceIntoAccount({
      guest: pendingAccountMerge.guestWorkspace,
      account: currentAccountSnapshot,
    });

    applyWorkspaceSnapshotToScope(merged, authSession.user.id);

    const [
      synced,
      ,
      tasksDb,
      sessDb,
      assignDb,
      examsDb,
      topicsDb,
      revDb,
      calDb,
      semDb,
      acadSubDb,
      scalesDb,
    ] = await Promise.all([
      syncWorkspaceToSupabase(authSession, merged),
      upsertWorkspaceEnvelopeInDb(authSession.user.id, merged),
      syncTasksToDb(authSession.user.id, merged.tasks, merged.subjects),
      syncStudySessionsToDb(authSession.user.id, merged.sessions, merged.subjects),
      syncAssignmentsToDb(
        authSession.user.id,
        merged.assignments ?? [],
        merged.subjects,
      ),
      syncExamsToDb(authSession.user.id, merged.exams ?? [], merged.subjects),
      syncExamTopicsToDb(authSession.user.id, merged.examTopics ?? []),
      syncRevisionTasksToDb(authSession.user.id, merged.revisionTasks ?? []),
      syncCalendarEventsToDb(authSession.user.id, merged.calendarEvents ?? []),
      syncAcademicSemestersToDb(
        authSession.user.id,
        merged.academicSemesters ?? [],
      ),
      syncAcademicSubjectsToDb(
        authSession.user.id,
        merged.academicSubjects ?? [],
      ),
      syncGradingScalesToDb(authSession.user.id, merged.gradingScales ?? []),
    ]);
    const allOk =
      synced ||
      (tasksDb.ok &&
        sessDb.ok &&
        assignDb.ok &&
        examsDb.ok &&
        topicsDb.ok &&
        revDb.ok &&
        calDb.ok &&
        semDb.ok &&
        acadSubDb.ok &&
        scalesDb.ok);
    setPendingAccountMerge(null);
    setMigrationBannerStatus(
      allOk
        ? 'Guest study data safely merged and synced to your account without duplicates.'
        : 'Guest data merged locally (cloud sync failed—retry when online).',
    );
  }

  function handleSignOut() {
    const active = authSession;
    setAuthSession(null);
    setUserProfile(null);
    setGuestModeActive(false);
    setPendingAccountMerge(null);
    setMigrationBannerStatus(null);
    setDbSyncError(null);
    lastSyncedSignatureRef.current = null;
    reloadStateFromScope(null);
    void signOutFromSupabase(active);
    setEntryStage('landing');
  }

  async function handleInstallApp() {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') {
      setInstallPromptEvent(null);
      setIsInstalledApp(true);
    }
  }

  function handleUpdateSubjects(nextSubjects: Subject[]) {
    setSubjects(nextSubjects);
    recordPersistenceResult(saveSubjects(nextSubjects, activeScopeUserId));
    runRewardsEvaluation(nextSubjects, tasks, sessions);
  }

  function handleToggleTopicCompleted(subjectId: string, topicId: string) {
    const res = toggleTopicCompleted(subjects, subjectId, topicId);
    if (!res.ok) return;
    setSubjects(res.subjects);
    recordPersistenceResult(saveSubjects(res.subjects, activeScopeUserId));

    const updatedTopic = res.subjects
      .find((s) => s.id === subjectId)
      ?.topics.find((t) => t.id === topicId);
    const pendingEvents = updatedTopic?.completed
      ? [buildTopicCompletionEvent(subjectId, topicId)]
      : [];
    runRewardsEvaluation(res.subjects, tasks, sessions, pendingEvents);
  }

  function handleRecordTopicRevision(
    subjectId: string,
    topicId: string,
    nextRevisionDate?: string | null,
  ) {
    const revisedAt = new Date().toISOString();
    const res = recordTopicRevision(
      subjects,
      subjectId,
      topicId,
      revisedAt,
      nextRevisionDate,
    );
    if (!res.ok) return;
    setSubjects(res.subjects);
    recordPersistenceResult(saveSubjects(res.subjects, activeScopeUserId));

    const topicName =
      res.subjects
        .find((s) => s.id === subjectId)
        ?.topics.find((t) => t.id === topicId)?.name ?? 'Topic revision';
    const revisionSession: StudySessionRecord = {
      id: createRecordId('rev'),
      subjectId,
      topicId,
      title: `Revised: ${topicName}`,
      minutes: 15,
      kind: 'revision',
      completedAt: revisedAt,
      dateIso: revisedAt.slice(0, 10),
    };
    const nextSessions = [revisionSession, ...sessions];
    setSessions(nextSessions);
    recordPersistenceResult(
      saveStudySessions(nextSessions, activeScopeUserId),
    );
    if (authSession) {
      void syncStudySessionsToDb(authSession.user.id, nextSessions, res.subjects).then(
        (syncRes) => {
          if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
        },
      );
    }

    runRewardsEvaluation(res.subjects, tasks, nextSessions, [
      {
        eventId: `session:${revisionSession.id}`,
        xp: XP_VALUES.revisionCompleted,
      },
    ]);
  }

  function handleUpdateTasks(nextTasks: AcademicTask[]) {
    const nextIds = new Set(nextTasks.map((t) => t.id));
    const removedIds = tasks.filter((t) => !nextIds.has(t.id)).map((t) => t.id);
    if (removedIds.length > 0) {
      if (ringingTaskId && removedIds.includes(ringingTaskId)) {
        stopTaskAlarm();
      }
      setCompletedTimerQueue((prev) =>
        prev.filter((id) => !removedIds.includes(id)),
      );
    }

    setTasks(nextTasks);
    const savedTasks = saveTasks(nextTasks, activeScopeUserId);
    const reconciled = reconcilePlanWithTasks(plan, nextTasks);
    if (
      reconciled.items.length !== plan.items.length ||
      reconciled.unscheduledTasks.length !== plan.unscheduledTasks.length ||
      reconciled.totalAllocatedMinutes !== plan.totalAllocatedMinutes
    ) {
      setPlan(reconciled);
      const savedPlan = saveDailyPlan(reconciled, activeScopeUserId);
      recordPersistenceResult(savedTasks && savedPlan);
    } else {
      recordPersistenceResult(savedTasks);
    }
    if (authSession) {
      setSyncingTasks(true);
      void syncTasksToDb(
        authSession.user.id,
        nextTasks,
        subjects,
        removedIds,
      )
        .then((syncRes) => {
          if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
        })
        .finally(() => setSyncingTasks(false));
    }
    if (nextTasks.length > tasks.length) {
      triggerUiSound('task-add', { bypassCooldown: true });
    } else if (removedIds.length > 0) {
      triggerUiSound('delete', { bypassCooldown: true });
    }
    runRewardsEvaluation(subjects, nextTasks, sessions);
  }

  useEffect(() => {
    if (!completedUndoToast) return;
    const t = window.setTimeout(() => setCompletedUndoToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [completedUndoToast]);

  function handleToggleTaskCompleted(taskId: string) {
    const completedAt = new Date().toISOString();
    const res = toggleTaskCompleted(tasks, taskId, completedAt);
    if (!res.ok) return;
    const updatedTask = res.tasks.find((t) => t.id === taskId);
    const pendingEvents =
      updatedTask && updatedTask.completed
        ? [buildTaskCompletionEvent(updatedTask, completedAt.slice(0, 10))]
        : [];

    setTasks(res.tasks);
    const savedTasks = saveTasks(res.tasks, activeScopeUserId);
    const reconciled = reconcilePlanWithTasks(plan, res.tasks);
    setPlan(reconciled);
    const savedPlan = saveDailyPlan(reconciled, activeScopeUserId);
    recordPersistenceResult(savedTasks && savedPlan);
    if (updatedTask) {
      triggerUiSound(updatedTask.completed ? 'task-complete' : 'select', {
        bypassCooldown: true,
      });
      if (updatedTask.completed) {
        setCompletedUndoToast({
          taskId: updatedTask.id,
          taskTitle: updatedTask.title,
        });
      } else {
        setCompletedUndoToast((prev) =>
          prev?.taskId === updatedTask.id ? null : prev,
        );
      }
    }
    if (authSession) {
      setSyncingTasks(true);
      void syncTasksToDb(authSession.user.id, res.tasks, subjects)
        .then((syncRes) => {
          if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
        })
        .finally(() => setSyncingTasks(false));
    }

    runRewardsEvaluation(
      subjects,
      res.tasks,
      sessions,
      pendingEvents,
      rewards,
      reconciled,
    );
  }

  function handlePostponeTask(taskId: string) {
    const res = postponeTaskByDays(tasks, taskId, 1);
    if (!res.ok) return;
    handleUpdateTasks(res.tasks);
  }

  // Subscribe to Web Audio alarm playback state so ringing badges stay synchronized
  useEffect(() => {
    return subscribeAlarmPlaybackState(() => {
      const state = getAlarmPlaybackState();
      setRingingTaskId(state.mode === 'alarm' ? state.taskId : null);
    });
  }, []);

  // Reconcile running timers continuously via wall-clock elapsed time (survives navigation & reloads)
  const hasRunningTaskTimer = useMemo(
    () => tasks.some((t) => Boolean(t.timerEnabled) && t.timerStatus === 'running'),
    [tasks],
  );
  const hasRunningStudyTimer = studyTimer.status === 'running';

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const subjectsRef = useRef(subjects);
  subjectsRef.current = subjects;
  const studyTimerRef = useRef(studyTimer);
  studyTimerRef.current = studyTimer;
  const studyTimeSpentByTaskId = useMemo(
    () => computeStudyHistoryStats(sessions, tasks).timeSpentByTaskId,
    [sessions, tasks],
  );
  const logStudySessionRef = useRef(handleLogStudySession);
  logStudySessionRef.current = handleLogStudySession;

  useEffect(() => {
    function tick() {
      const now = Date.now();
      setTimerNowMs(now);
      setTasks((prevTasks) => {
        const reconciled = reconcileExpiredRunningTimers(prevTasks, now);
        if (reconciled.expiredTaskIds.length === 0) {
          return prevTasks;
        }
        saveTasks(reconciled.tasks, activeScopeUserId);

        const newlyFinishedIds: string[] = [];
        for (const expiredId of reconciled.expiredTaskIds) {
          const finishedTask = reconciled.tasks.find((t) => t.id === expiredId);
          if (!finishedTask) continue;
          const completionKey = `${finishedTask.id}:${finishedTask.timerCompletedAt ?? ''}`;
          if (!handledCompletionKeysRef.current.has(completionKey)) {
            handledCompletionKeysRef.current.add(completionKey);
            newlyFinishedIds.push(finishedTask.id);
          }
        }

        if (newlyFinishedIds.length > 0) {
          const primaryTask = reconciled.tasks.find(
            (t) => t.id === newlyFinishedIds[0],
          );
          if (primaryTask) {
            const prefs = soundPrefsRef.current;
            const alarmId = resolveAlarmSound(
              primaryTask.timerAlarmSound ?? prefs.alarmSound,
            );
            void playTaskAlarm(alarmId, prefs, primaryTask.id);
          }
          setCompletedTimerQueue((prevQ) => [
            ...prevQ.filter((id) => !newlyFinishedIds.includes(id)),
            ...newlyFinishedIds,
          ]);
        }

        return reconciled.tasks;
      });

      const currentStudy = studyTimerRef.current;
      const studyRes = reconcileStudyTimerCompletion(currentStudy, now);
      if (studyRes.completion) {
        const comp = studyRes.completion;
        setStudyTimer(studyRes.nextState);
        saveStudyTimerState(studyRes.nextState, activeScopeUserId);

        if (handledStudyCompletionRef.current !== comp.completedAtIso) {
          handledStudyCompletionRef.current = comp.completedAtIso;
          const prefs = soundPrefsRef.current;
          const alarmId = resolveAlarmSound(
            studyRes.nextState.alarmSound ?? prefs.alarmSound,
          );
          void playTaskAlarm(alarmId, prefs, STUDY_TIMER_ALARM_ID).then(
            (playRes) => {
              setStudyAlarmBlocked(
                playRes.status === 'blocked' ||
                  playRes.status === 'unsupported',
              );
            },
          );

          const linkedTask = comp.linkedTaskId
            ? tasksRef.current.find((t) => t.id === comp.linkedTaskId)
            : null;
          dispatchTimerBrowserNotification(
            comp.phase === 'study'
              ? 'Study session completed!'
              : 'Break completed!',
            linkedTask
              ? `Completed ${comp.completedMinutes} min on "${linkedTask.title}".`
              : `Completed ${comp.completedMinutes} minute session.`,
          );

          if (comp.shouldLogStudySession) {
            const subjectId =
              linkedTask?.subjectId || subjectsRef.current[0]?.id || 'general';
            const sessionTitle = linkedTask
              ? linkedTask.title
              : studyRes.nextState.mode === 'pomodoro'
                ? `Pomodoro Session (${comp.completedMinutes}m)`
                : `Focus Study Session (${comp.completedMinutes}m)`;

            logStudySessionRef.current({
              subjectId,
              taskId: comp.linkedTaskId,
              title: sessionTitle,
              minutes: comp.completedMinutes,
              kind: 'study',
              dateIso: comp.completedAtIso.slice(0, 10),
              completed: true,
              markTaskDone: false,
            });
          }
        }
      }
    }

    tick();
    if (!hasRunningTaskTimer && !hasRunningStudyTimer) {
      return;
    }
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [hasRunningTaskTimer, hasRunningStudyTimer, activeScopeUserId]);

  function commitStudyTimer(next: StudyTimerRuntimeState) {
    setStudyTimer(next);
    recordPersistenceResult(saveStudyTimerState(next, activeScopeUserId));
  }

  function pauseAnyRunningTaskTimers(now = Date.now()) {
    setTasks((prevTasks) => {
      let changed = false;
      let next = prevTasks;
      for (const item of prevTasks) {
        if (item.timerEnabled && item.timerStatus === 'running') {
          next = pauseTaskTimer(next, item.id, now);
          changed = true;
        }
      }
      if (changed) {
        saveTasks(next, activeScopeUserId);
      }
      return next;
    });
  }

  function handleStudyStartOrResume() {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    const now = Date.now();
    setTimerNowMs(now);
    pauseAnyRunningTaskTimers(now);
    commitStudyTimer(startOrResumeStudyTimer(studyTimer, now));
  }

  function handleStudyPause() {
    const now = Date.now();
    setTimerNowMs(now);
    commitStudyTimer(pauseStudyTimer(studyTimer, now));
  }

  function handleStudyReset() {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    commitStudyTimer(resetStudyTimer(studyTimer));
  }

  function handleStudyStop() {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    commitStudyTimer(stopStudyTimer(studyTimer));
  }

  function handleStudySelectPreset(minutes: number) {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    commitStudyTimer(selectStudyDurationMinutes(studyTimer, minutes));
  }

  function handleStudyApplyCustom(nextState: StudyTimerRuntimeState) {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    commitStudyTimer(nextState);
  }

  function handleStudySwitchMode(mode: StudyTimerMode) {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    commitStudyTimer(switchStudyTimerMode(studyTimer, mode));
  }

  function handleStudyUpdatePomodoro(partial: Partial<PomodoroSettings>) {
    commitStudyTimer(updatePomodoroConfig(studyTimer, partial));
  }

  function handleStudySelectTask(taskId: string | null) {
    commitStudyTimer({
      ...studyTimer,
      linkedTaskId: taskId,
    });
  }

  function handleStudySelectAlarmSound(alarmId: AlarmSoundId) {
    commitStudyTimer({
      ...studyTimer,
      alarmSound: alarmId,
    });
  }

  function handleStudyStartBreak(breakMinutes: number) {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    const now = Date.now();
    setTimerNowMs(now);
    pauseAnyRunningTaskTimers(now);
    const preservePomo = studyTimer.mode === 'pomodoro';
    commitStudyTimer(startBreakSession(studyTimer, breakMinutes, now, preservePomo));
  }

  function handleStudyStartAgain() {
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    const now = Date.now();
    setTimerNowMs(now);
    pauseAnyRunningTaskTimers(now);
    commitStudyTimer(startNextStudyFromCompletion(studyTimer, now));
  }

  function handleRetryBlockedStudyAlarm() {
    const prefs = soundPrefsRef.current;
    const alarmId = resolveAlarmSound(studyTimer.alarmSound ?? prefs.alarmSound);
    void playTaskAlarm(alarmId, prefs, STUDY_TIMER_ALARM_ID).then((res) => {
      setStudyAlarmBlocked(res.status === 'blocked' || res.status === 'unsupported');
    });
  }

  function handleFocusTaskInStudyTimer(taskId: string) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    stopTaskAlarm();
    setStudyAlarmBlocked(false);
    const now = Date.now();
    setTimerNowMs(now);
    pauseAnyRunningTaskTimers(now);
    const mins = task.timerDurationSeconds
      ? Math.max(1, Math.round(task.timerDurationSeconds / 60))
      : Math.max(1, Math.min(720, Math.round(task.estimatedMinutes || 25)));
    const prepared = selectStudyDurationMinutes(
      {
        ...studyTimer,
        mode: 'countdown',
        linkedTaskId: task.id,
        alarmSound: resolveAlarmSound(
          task.timerAlarmSound ?? soundPrefs.alarmSound,
        ),
      },
      mins,
    );
    commitStudyTimer(startOrResumeStudyTimer(prepared, now));
    handleNavigate('timer');
  }

  function handleStartOrResumeTimer(taskId: string) {
    if (ringingTaskId === taskId) {
      stopTaskAlarm();
    }
    setCompletedTimerQueue((prev) => prev.filter((id) => id !== taskId));
    const now = Date.now();
    setTimerNowMs(now);
    if (studyTimer.status === 'running') {
      commitStudyTimer(pauseStudyTimer(studyTimer, now));
    }
    const nextTasks = startOrResumeTaskTimer(tasks, taskId, now);
    setTasks(nextTasks);
    recordPersistenceResult(saveTasks(nextTasks, activeScopeUserId));
  }

  function handlePauseTimer(taskId: string) {
    const now = Date.now();
    setTimerNowMs(now);
    const nextTasks = pauseTaskTimer(tasks, taskId, now);
    setTasks(nextTasks);
    recordPersistenceResult(saveTasks(nextTasks, activeScopeUserId));
  }

  function handleResetTimer(taskId: string) {
    if (ringingTaskId === taskId) {
      stopTaskAlarm();
    }
    setCompletedTimerQueue((prev) => prev.filter((id) => id !== taskId));
    const nextTasks = resetTaskTimer(tasks, taskId);
    setTasks(nextTasks);
    recordPersistenceResult(saveTasks(nextTasks, activeScopeUserId));
  }

  function handleRestartTimer(taskId: string) {
    stopTaskAlarm();
    setCompletedTimerQueue((prev) => prev.filter((id) => id !== taskId));
    const now = Date.now();
    setTimerNowMs(now);
    const nextTasks = restartTaskTimer(tasks, taskId, now);
    setTasks(nextTasks);
    recordPersistenceResult(saveTasks(nextTasks, activeScopeUserId));
  }

  function handleStopTimerAlarm() {
    stopTaskAlarm();
  }

  function handleDismissCompletedTimer() {
    stopTaskAlarm();
    setCompletedTimerQueue((prev) => prev.slice(1));
  }

  function handleMarkTaskCompleteFromTimerModal(taskId: string) {
    stopTaskAlarm();
    setCompletedTimerQueue((prev) => prev.filter((id) => id !== taskId));
    const target = tasks.find((t) => t.id === taskId);
    if (target && !target.completed) {
      handleToggleTaskCompleted(taskId);
    }
  }

  function handleLogStudySession(input: {
    subjectId: string;
    taskId?: string | null;
    topicId?: string | null;
    title: string;
    minutes: number;
    kind: StudySessionKind;
    dateIso?: string;
    startTime?: string | null;
    endTime?: string | null;
    completed?: boolean;
    markTaskDone?: boolean;
  }) {
    const completedAt = new Date().toISOString();
    const newSession: StudySessionRecord = {
      id: createRecordId('sess'),
      subjectId: input.subjectId,
      taskId: input.taskId ?? null,
      topicId: input.topicId ?? null,
      title: input.title,
      minutes: Math.max(1, Math.round(input.minutes)),
      kind: input.kind,
      completedAt,
      dateIso: input.dateIso || getTodayIsoDate(),
      startTime: input.startTime ?? null,
      endTime: input.endTime ?? null,
      completed: input.completed ?? true,
    };

    const nextSessions = [newSession, ...sessions];
    setSessions(nextSessions);
    recordPersistenceResult(
      saveStudySessions(nextSessions, activeScopeUserId),
    );
    if (authSession) {
      void syncStudySessionsToDb(authSession.user.id, nextSessions, subjects).then(
        (syncRes) => {
          if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
        },
      );
    }

    let nextTasks = tasks;
    let activePlan = plan;
    const pendingEvents = [buildSessionRewardEvent(newSession)];

    if (input.markTaskDone && input.taskId) {
      const targetTask = tasks.find((t) => t.id === input.taskId);
      if (targetTask && !targetTask.completed) {
        const res = toggleTaskCompleted(tasks, targetTask.id, completedAt);
        if (res.ok) {
          nextTasks = res.tasks;
          setTasks(nextTasks);
          saveTasks(nextTasks, activeScopeUserId);
          const reconciled = reconcilePlanWithTasks(plan, nextTasks);
          activePlan = reconciled;
          setPlan(reconciled);
          saveDailyPlan(reconciled, activeScopeUserId);
          pendingEvents.push(
            buildTaskCompletionEvent(targetTask, newSession.dateIso),
          );
          if (authSession) {
            void syncTasksToDb(authSession.user.id, nextTasks, subjects);
          }
        }
      }
    }

    runRewardsEvaluation(
      subjects,
      nextTasks,
      nextSessions,
      pendingEvents,
      rewards,
      activePlan,
    );
    scheduleTemporaryOrbState('success', 120, 1800);
  }

  function handleUpdateSessions(
    nextSessions: StudySessionRecord[],
    removedId?: string,
  ) {
    setSessions(nextSessions);
    recordPersistenceResult(
      saveStudySessions(nextSessions, activeScopeUserId),
    );
    if (authSession) {
      void syncStudySessionsToDb(
        authSession.user.id,
        nextSessions,
        subjects,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
    runRewardsEvaluation(subjects, tasks, nextSessions);
  }

  function handleUpdateAssignments(
    nextAssignments: AssignmentRecord[],
    removedId?: string,
  ) {
    setAssignments(nextAssignments);
    recordPersistenceResult(
      saveAssignments(nextAssignments, activeScopeUserId),
    );
    if (authSession) {
      void syncAssignmentsToDb(
        authSession.user.id,
        nextAssignments,
        subjects,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
    if (removedId || nextAssignments.length < assignments.length) {
      triggerUiSound('delete', { bypassCooldown: true });
    }
  }

  function handleUpdateExams(nextExams: ExamRecord[], removedId?: string) {
    setExams(nextExams);
    recordPersistenceResult(saveExams(nextExams, activeScopeUserId));
    if (removedId) {
      const nextTopics = examTopics.filter((t) => t.examId !== removedId);
      setExamTopics(nextTopics);
      saveExamTopics(nextTopics, activeScopeUserId);
      const nextRevisions = revisionTasks.filter((r) => r.examId !== removedId);
      setRevisionTasks(nextRevisions);
      saveRevisionTasks(nextRevisions, activeScopeUserId);
    }
    if (authSession) {
      void syncExamsToDb(
        authSession.user.id,
        nextExams,
        subjects,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
    if (removedId || nextExams.length < exams.length) {
      triggerUiSound('delete', { bypassCooldown: true });
    }
  }

  function handleUpdateExamTopics(
    nextTopics: ExamTopicRecord[],
    removedId?: string,
  ) {
    setExamTopics(nextTopics);
    recordPersistenceResult(saveExamTopics(nextTopics, activeScopeUserId));
    if (authSession) {
      void syncExamTopicsToDb(
        authSession.user.id,
        nextTopics,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
  }

  function handleUpdateRevisionTasks(
    nextRevisionTasks: RevisionTaskRecord[],
    removedId?: string,
  ) {
    setRevisionTasks(nextRevisionTasks);
    recordPersistenceResult(
      saveRevisionTasks(nextRevisionTasks, activeScopeUserId),
    );
    if (authSession) {
      void syncRevisionTasksToDb(
        authSession.user.id,
        nextRevisionTasks,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
  }

  function persistCalendarEvents(
    nextEvents: CalendarEventRecord[],
    removedId?: string,
  ) {
    setCalendarEvents(nextEvents);
    recordPersistenceResult(saveCalendarEvents(nextEvents, activeScopeUserId));
    if (authSession) {
      void syncCalendarEventsToDb(
        authSession.user.id,
        nextEvents,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
  }

  function handleCreateCalendarEvent(input: {
    title: string;
    description: string;
    date: string;
    startTime?: string | null;
    endTime?: string | null;
    category: CalendarEventCategory;
    priority: ImportanceLevel;
  }) {
    const now = new Date().toISOString();
    const newEvent: CalendarEventRecord = {
      id: createRecordId('cal'),
      title: input.title,
      description: input.description,
      date: input.date,
      startTime: input.startTime ?? null,
      endTime: input.endTime ?? null,
      category: input.category,
      priority: input.priority,
      completed: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    persistCalendarEvents([newEvent, ...calendarEvents]);
    triggerUiSound('task-add', { bypassCooldown: true });
  }

  function handleUpdateCalendarEvent(updatedEvent: CalendarEventRecord) {
    const prevEvent = calendarEvents.find((ev) => ev.id === updatedEvent.id);
    persistCalendarEvents(
      calendarEvents.map((ev) =>
        ev.id === updatedEvent.id ? updatedEvent : ev,
      ),
    );
    if (prevEvent && !prevEvent.completed && updatedEvent.completed) {
      triggerUiSound('task-complete', { bypassCooldown: true });
    } else {
      triggerUiSound('settings-save', { bypassCooldown: true });
    }
  }

  function handleDeleteCalendarEvent(eventId: string) {
    persistCalendarEvents(
      calendarEvents.filter((ev) => ev.id !== eventId),
      eventId,
    );
    triggerUiSound('delete', { bypassCooldown: true });
  }

  function handleQuickAddTask(input: {
    title: string;
    subjectId: string;
    dueDate: string;
    startTime?: string | null;
    estimatedMinutes: number;
    importance: ImportanceLevel;
  }) {
    let targetSubjectId = input.subjectId;
    let currentSubjects = subjects;
    if (!targetSubjectId || !subjects.some((s) => s.id === targetSubjectId)) {
      const existingGeneral = subjects.find(
        (s) => s.name.trim().toLowerCase() === 'general',
      );
      if (existingGeneral) {
        targetSubjectId = existingGeneral.id;
      } else {
        const newSubject: Subject = {
          id: createRecordId('subj'),
          name: 'General',
          topics: [],
        };
        currentSubjects = [...subjects, newSubject];
        setSubjects(currentSubjects);
        recordPersistenceResult(
          saveSubjects(currentSubjects, activeScopeUserId),
        );
        targetSubjectId = newSubject.id;
      }
    }

    const createdTask: AcademicTask = {
      id: createRecordId('task'),
      title: input.title,
      subjectId: targetSubjectId,
      type: 'Study Task',
      category: 'General',
      dueDate: input.dueDate,
      startTime: input.startTime ?? null,
      estimatedMinutes: input.estimatedMinutes,
      importance: input.importance,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    const nextTasks = [createdTask, ...tasks];
    setTasks(nextTasks);
    recordPersistenceResult(saveTasks(nextTasks, activeScopeUserId));
    if (authSession) {
      void syncTasksToDb(authSession.user.id, nextTasks, currentSubjects);
    }
    triggerUiSound('task-add', { bypassCooldown: true });
    runRewardsEvaluation(currentSubjects, nextTasks, sessions);
  }

  function handleUpdateAcademicSemesters(
    nextSemesters: AcademicSemesterRecord[],
    removedId?: string,
  ) {
    setAcademicSemesters(nextSemesters);
    recordPersistenceResult(
      saveAcademicSemesters(nextSemesters, activeScopeUserId),
    );
    if (authSession) {
      void syncAcademicSemestersToDb(
        authSession.user.id,
        nextSemesters,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
  }

  function handleUpdateAcademicSubjects(
    nextAcademicSubjects: AcademicSubjectRecord[],
    removedId?: string,
  ) {
    setAcademicSubjects(nextAcademicSubjects);
    recordPersistenceResult(
      saveAcademicSubjects(nextAcademicSubjects, activeScopeUserId),
    );
    if (authSession) {
      void syncAcademicSubjectsToDb(
        authSession.user.id,
        nextAcademicSubjects,
        removedId ? [removedId] : [],
      ).then((syncRes) => {
        if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
      });
    }
  }

  function handleUpdateGradingScales(nextScales: GradingScaleRecord[]) {
    setGradingScales(nextScales);
    recordPersistenceResult(
      saveGradingScales(nextScales, activeScopeUserId),
    );
    if (authSession) {
      void syncGradingScalesToDb(authSession.user.id, nextScales).then(
        (syncRes) => {
          if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
        },
      );
    }
  }

  function handleUpdateAcademicPrefs(nextPrefs: AcademicPreferencesRecord) {
    setAcademicPrefs(nextPrefs);
    recordPersistenceResult(
      saveAcademicPreferences(nextPrefs, activeScopeUserId),
    );
    if (authSession) {
      void upsertAcademicPreferencesInDb(authSession.user.id, nextPrefs).then(
        (syncRes) => {
          if (!syncRes.ok && syncRes.error) setDbSyncError(syncRes.error);
        },
      );
    }
  }

  function handleUpdateWeeklyGoal(minutes: number) {
    const updatedRewards: RewardsState = {
      ...rewards,
      weeklyGoalMinutes: minutes,
    };
    runRewardsEvaluation(subjects, tasks, sessions, [], updatedRewards);
    persistSettingsToCloud({ weeklyGoalMinutes: minutes });
  }

  function handleAddGoal(input: {
    title: string;
    targetDate: string;
    subjectId?: string | null;
  }) {
    const newGoal: StudyGoal = {
      id: createRecordId('goal'),
      title: input.title,
      subjectId: input.subjectId ?? null,
      targetDate: input.targetDate,
      status: 'planned',
      createdAt: new Date().toISOString(),
    };
    const nextGoals = [newGoal, ...goals];
    setGoals(nextGoals);
    recordPersistenceResult(saveStudyGoals(nextGoals, activeScopeUserId));
    triggerUiSound('task-add', { bypassCooldown: true });
  }

  function handleUpdateGoalStatus(goalId: string, status: StudyGoalStatus) {
    const nextGoals = goals.map((g) =>
      g.id === goalId ? { ...g, status } : g,
    );
    setGoals(nextGoals);
    recordPersistenceResult(saveStudyGoals(nextGoals, activeScopeUserId));
    if (status === 'completed') {
      triggerUiSound('achievement', { bypassCooldown: true });
    } else {
      triggerUiSound('select', { bypassCooldown: true });
    }
  }

  function handlePlanGenerationStart() {
    clearOrbTimers();
    setOrbState('thinking');
  }

  function handlePlanGenerationError() {
    scheduleTemporaryOrbState('error', 0, 2000);
  }

  function handleUpdatePlan(nextPlan: DailyPlan) {
    setPlan(nextPlan);
    const saved = recordPersistenceResult(
      saveDailyPlan(nextPlan, activeScopeUserId),
    );
    if (!saved) {
      scheduleTemporaryOrbState('error', 0, 2000);
      return;
    }
    scheduleTemporaryOrbState('success', 320, 1800);
  }

  return (
    <>
      {introOverlay && (
        <LogoIntroOverlay
          themeId={theme}
          soundPrefs={soundPrefs}
          brandConfig={brandConfig}
          mode={introOverlay.mode}
          forceWelcomeAudio={introOverlay.forceAudio}
          onComplete={handleIntroComplete}
          onSoundBlocked={() => setSoundBlocked(true)}
        />
      )}

      {entryStage === 'landing' && (
        <LandingView
          counts={{ subjects: subjects.length, tasks: tasks.length }}
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onOpenSettings={() => {
            setSettingsFocusSection(null);
            setSettingsOpen(true);
          }}
          onOpenSoundSettings={() => {
            setSettingsFocusSection('sound');
            setSettingsOpen(true);
          }}
          soundPrefs={soundPrefs}
          onUpdateSoundPrefs={handleUpdateSoundPrefs}
          onSignIn={() => setEntryStage('signin')}
          onCreateAccount={() => setEntryStage('register')}
          onContinueGuest={handleContinueAsGuest}
        />
      )}

      {entryStage === 'signin' && (
        <SignInView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onBack={() => setEntryStage('landing')}
          onGoRegister={() => setEntryStage('register')}
          onGoForgotPassword={() => setEntryStage('forgot-password')}
          onSkipGuest={handleContinueAsGuest}
          onAuthSuccess={handleAuthSuccess}
          onSubmittingChange={(active) => {
            manualAuthInProgressRef.current = active;
          }}
          externalNotice={authCallbackNotice}
        />
      )}

      {entryStage === 'register' && (
        <RegisterView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onBack={() => setEntryStage('landing')}
          onGoSignIn={() => setEntryStage('signin')}
          onContinueGuest={handleContinueAsGuest}
          onAuthSuccess={handleAuthSuccess}
          onSubmittingChange={(active) => {
            manualAuthInProgressRef.current = active;
          }}
        />
      )}

      {entryStage === 'forgot-password' && (
        <ForgotPasswordView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onBackToSignIn={() => setEntryStage('signin')}
          onBackHome={() => setEntryStage('landing')}
        />
      )}

      {entryStage === 'reset-password' && (
        <ResetPasswordView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onSuccessContinue={() => setEntryStage(authSession ? 'app' : 'signin')}
          onBackToSignIn={() => setEntryStage('signin')}
        />
      )}

      {entryStage === 'app' && !authSession && !guestModeActive && (
        <SignInView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onBack={() => setEntryStage('landing')}
          onGoRegister={() => setEntryStage('register')}
          onGoForgotPassword={() => setEntryStage('forgot-password')}
          onSkipGuest={handleContinueAsGuest}
          onAuthSuccess={handleAuthSuccess}
          onSubmittingChange={(active) => {
            manualAuthInProgressRef.current = active;
          }}
          externalNotice={authCallbackNotice}
        />
      )}

      {entryStage === 'app' && (Boolean(authSession) || guestModeActive) && (
        <AppShell
          activeView={activeView}
          onNavigate={handleNavigate}
          authSession={authSession}
          onOpenAuth={handleOpenAuthStage}
          onSignOut={handleSignOut}
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          brandConfig={brandConfig}
          onOpenSettings={() => {
            setSettingsFocusSection(null);
            setSettingsOpen(true);
          }}
          onOpenSoundSettings={() => {
            setSettingsFocusSection('sound');
            setSettingsOpen(true);
          }}
          soundPrefs={soundPrefs}
          soundBlocked={soundBlocked}
          onUpdateSoundPrefs={handleUpdateSoundPrefs}
          onEnableSoundPrompt={() => triggerWelcomeChimeOnce(soundPrefs, true)}
          counts={{
            subjects: subjects.length,
            topics: topicCount,
            tasks: tasks.length,
            allocatedMinutes: plan.totalAllocatedMinutes,
            level: rewards.level,
            totalXp: rewards.totalXp,
          }}
        >
          {dbLoading && authSession && (
            <div
              role="status"
              className="luminca-reveal mb-4 flex items-center gap-2 rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-4 py-2 text-xs text-[var(--tone-info-text)]"
            >
              <Loader2 className="size-3.5 animate-spin" />
              <span>Loading your synced workspace from Supabase...</span>
            </div>
          )}

          {dbSyncError && (
            <div
              role="alert"
              className="luminca-reveal mb-5 flex items-start justify-between gap-3 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-4 py-3 text-xs text-[var(--tone-danger-text)]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{dbSyncError}</span>
              </div>
              <button
                type="button"
                onClick={() => setDbSyncError(null)}
                aria-label="Dismiss sync error"
                className="cursor-pointer rounded p-1 hover:bg-foreground/10"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
          {pendingAccountMerge && authSession && (
            <div
              role="status"
              className="luminca-reveal mb-5 flex flex-col gap-3 rounded-2xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] p-4 text-xs text-[var(--tone-info-text)] sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-foreground">
                  Welcome, {authSession.user.fullName} — Local Guest Data Found
                </p>
                <p className="mt-0.5">
                  Safely merge your local subjects, tasks, sessions, and rewards
                  into your account without creating duplicates.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleMergeGuestDataToAccount()}
                  className="cursor-pointer rounded-lg bg-[var(--cta-bg)] px-3 py-1.5 font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  Merge &amp; Sync Data
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAccountMerge(null)}
                  className="cursor-pointer rounded-lg border border-border bg-card px-2.5 py-1.5 text-muted-foreground hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {migrationBannerStatus && (
            <div
              role="status"
              className="luminca-reveal mb-5 flex items-center justify-between gap-3 rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-4 py-2.5 text-xs text-[var(--tone-success-text)]"
            >
              <span>{migrationBannerStatus}</span>
              <button
                type="button"
                onClick={() => setMigrationBannerStatus(null)}
                aria-label="Dismiss status"
                className="cursor-pointer rounded p-1 hover:bg-foreground/10"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
          {badgeToast && (
            <AchievementUnlockBanner
              badge={badgeToast.badge}
              xpAwarded={badgeToast.xpAwarded}
              onViewRewards={() => {
                setBadgeToast(null);
                handleNavigate('rewards');
              }}
              onDismiss={() => setBadgeToast(null)}
            />
          )}

          {storageWarning && (
            <div
              role="alert"
              className="luminca-reveal mb-6 flex items-start justify-between gap-3 rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-4 py-3 text-xs text-[var(--tone-warning-text)]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--tone-warning-text)]" />
                <span>{storageWarning}</span>
              </div>
              <button
                type="button"
                onClick={() => setStorageWarning(null)}
                aria-label="Dismiss storage warning"
                className="rounded p-1 text-[var(--tone-warning-text)] transition-colors duration-200 hover:bg-foreground/10"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          <div
            key={activeView}
            style={
              { '--view-shift-x': `${navState.shiftX}px` } as CSSProperties
            }
            className="luminca-view-enter w-full max-w-full min-w-0"
          >
            {activeView === 'dashboard' && (
              <DashboardView
                userName={userProfile?.fullName ?? authSession?.user.fullName}
                subjects={subjects}
                tasks={tasks}
                assignments={assignments}
                exams={exams}
                calendarEvents={calendarEvents}
                topicCount={topicCount}
                plan={plan}
                sessions={sessions}
                rewards={rewards}
                themeId={theme}
                orbState={orbState}
                onNavigate={handleNavigate}
                onToggleTaskCompleted={handleToggleTaskCompleted}
                onQuickAddTask={handleQuickAddTask}
              />
            )}
            {activeView === 'subjects' && (
              <SubjectsView
                subjects={subjects}
                onUpdateSubjects={handleUpdateSubjects}
                onToggleTopicCompleted={handleToggleTopicCompleted}
                onRecordTopicRevision={handleRecordTopicRevision}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'tasks' && (
              <TasksView
                subjects={subjects}
                tasks={tasks}
                assignments={assignments}
                exams={exams}
                onUpdateTasks={handleUpdateTasks}
                onUpdateAssignments={handleUpdateAssignments}
                onUpdateExams={handleUpdateExams}
                onToggleTaskCompleted={handleToggleTaskCompleted}
                onPostponeTask={handlePostponeTask}
                onNavigate={handleNavigate}
                nowMs={timerNowMs}
                soundPrefs={soundPrefs}
                ringingTaskId={ringingTaskId}
                onStartOrResumeTimer={handleStartOrResumeTimer}
                onPauseTimer={handlePauseTimer}
                onResetTimer={handleResetTimer}
                onRestartTimer={handleRestartTimer}
                onStopAlarm={handleStopTimerAlarm}
                onFocusInStudyTimer={handleFocusTaskInStudyTimer}
                timeSpentByTaskId={studyTimeSpentByTaskId}
                syncingTasks={syncingTasks}
              />
            )}
            {activeView === 'timer' && (
              <TimerView
                timerState={studyTimer}
                nowMs={timerNowMs}
                tasks={tasks}
                subjects={subjects}
                sessions={sessions}
                soundPrefs={soundPrefs}
                alarmRinging={ringingTaskId === STUDY_TIMER_ALARM_ID}
                alarmBlocked={studyAlarmBlocked}
                onUpdateSoundPrefs={handleUpdateSoundPrefs}
                onStartOrResume={handleStudyStartOrResume}
                onPause={handleStudyPause}
                onReset={handleStudyReset}
                onStop={handleStudyStop}
                onSelectPresetMinutes={handleStudySelectPreset}
                onApplyCustomDuration={handleStudyApplyCustom}
                onSwitchMode={handleStudySwitchMode}
                onUpdatePomodoro={handleStudyUpdatePomodoro}
                onSelectTask={handleStudySelectTask}
                onSelectAlarmSound={handleStudySelectAlarmSound}
                onStartBreak={handleStudyStartBreak}
                onStartAgain={handleStudyStartAgain}
                onStopAlarm={handleStopTimerAlarm}
                onRetryBlockedAlarm={handleRetryBlockedStudyAlarm}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'plan' && (
              <DailyPlanView
                subjects={subjects}
                tasks={tasks}
                plan={plan}
                sessions={sessions}
                themeId={theme}
                onUpdatePlan={handleUpdatePlan}
                onLogSession={handleLogStudySession}
                onUpdateSessions={handleUpdateSessions}
                onPlanGenerationStart={handlePlanGenerationStart}
                onPlanGenerationError={handlePlanGenerationError}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'calendar' && (
              <CalendarView
                calendarEvents={calendarEvents}
                tasks={tasks}
                assignments={assignments}
                exams={exams}
                sessions={sessions}
                revisionTasks={revisionTasks}
                subjects={subjects}
                onCreateEvent={handleCreateCalendarEvent}
                onUpdateEvent={handleUpdateCalendarEvent}
                onDeleteEvent={handleDeleteCalendarEvent}
                onToggleTaskCompleted={handleToggleTaskCompleted}
                onUpdateTasks={handleUpdateTasks}
                onUpdateAssignments={handleUpdateAssignments}
                onUpdateExams={handleUpdateExams}
                onUpdateRevisionTasks={handleUpdateRevisionTasks}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'exams' && (
              <ExamCountdownView
                subjects={subjects}
                exams={exams}
                examTopics={examTopics}
                revisionTasks={revisionTasks}
                academicPrefs={academicPrefs}
                onUpdateExams={handleUpdateExams}
                onUpdateExamTopics={handleUpdateExamTopics}
                onUpdateRevisionTasks={handleUpdateRevisionTasks}
                onUpdateAcademicPrefs={handleUpdateAcademicPrefs}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'grades' && (
              <AcademicPerformanceView
                semesters={academicSemesters}
                academicSubjects={academicSubjects}
                gradingScales={gradingScales}
                academicPrefs={academicPrefs}
                onUpdateSemesters={handleUpdateAcademicSemesters}
                onUpdateAcademicSubjects={handleUpdateAcademicSubjects}
                onUpdateGradingScales={handleUpdateGradingScales}
                onUpdateAcademicPrefs={handleUpdateAcademicPrefs}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'rewards' && (
              <RewardsView
                rewards={rewards}
                subjects={subjects}
                tasks={tasks}
                sessions={sessions}
                onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
                onNavigate={handleNavigate}
              />
            )}
            {activeView === 'analytics' && (
              <AnalyticsView
                subjects={subjects}
                tasks={tasks}
                plan={plan}
                sessions={sessions}
                goals={goals}
                rewards={rewards}
                themeId={theme}
                onAddGoal={handleAddGoal}
                onUpdateGoalStatus={handleUpdateGoalStatus}
                onNavigate={handleNavigate}
              />
            )}
          </div>
        </AppShell>
      )}

      <SettingsModal
        open={settingsOpen}
        focusSection={settingsFocusSection}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsFocusSection(null);
          triggerUiSound('modal-close');
        }}
        theme={theme}
        onSelectTheme={handleSelectTheme}
        brandConfig={brandConfig}
        onUpdateBrandConfig={handleUpdateBrandConfig}
        onUploadCustomAsset={handleUploadCustomLogo}
        onRemoveCustomAsset={handleRemoveCustomLogo}
        soundPrefs={soundPrefs}
        soundBlocked={soundBlocked}
        onUpdateSoundPrefs={handleUpdateSoundPrefs}
        onToggleWelcomeDisabled={handleToggleWelcomeDisabled}
        onEnableSoundPrompt={() => triggerWelcomeChimeOnce(soundPrefs, true)}
        notificationEnabled={notificationEnabled}
        onToggleNotifications={handleToggleNotifications}
        introPrefs={introPrefs}
        onChangeReturningVisitMode={handleChangeReturningVisitMode}
        onReplayIntro={handleReplayIntro}
        authSession={authSession}
        userProfile={userProfile}
        onUpdateProfile={handleUpdateProfile}
        onOpenAuth={handleOpenAuthStage}
        onSignOut={handleSignOut}
        canInstallApp={Boolean(installPromptEvent)}
        isInstalledApp={isInstalledApp}
        isIosSafari={isIosSafariBrowser()}
        onInstallApp={handleInstallApp}
      />

      {entryStage === 'app' && completedUndoToast && (
        <div
          role="status"
          aria-live="polite"
          className="luminca-glass-card luminca-reveal fixed bottom-20 left-4 z-50 flex max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-xs text-popover-foreground shadow-2xl lg:bottom-6 lg:left-64"
        >
          <CheckCircle2 className="size-4 shrink-0 text-[var(--tone-success-text)]" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">
              Task completed successfully.
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {completedUndoToast.taskTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleTaskCompleted(completedUndoToast.taskId)}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2.5 text-xs font-semibold text-[var(--tone-info-text)] transition-colors hover:opacity-90"
          >
            <RotateCcw className="size-3" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            aria-label="Dismiss completed notification"
            onClick={() => setCompletedUndoToast(null)}
            className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {entryStage === 'app' && activeView !== 'timer' && studyTimer.status === 'completed' && (
        <div
          role="status"
          className="luminca-glass-card luminca-reveal fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 rounded-2xl border border-[var(--tone-success-border)] p-3.5 text-xs shadow-2xl lg:bottom-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              {studyTimer.phase === 'study'
                ? 'Study session completed!'
                : 'Break completed!'}
            </span>
            <button
              type="button"
              onClick={handleStudyReset}
              aria-label="Dismiss timer notification"
              className="rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {ringingTaskId === STUDY_TIMER_ALARM_ID && (
              <button
                type="button"
                data-sound-effect="false"
                onClick={handleStopTimerAlarm}
                className="h-7 cursor-pointer rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-2.5 text-[11px] font-semibold text-[var(--tone-danger-text)]"
              >
                Stop Alarm
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNavigate('timer')}
              className="h-7 cursor-pointer rounded-lg bg-[var(--cta-bg)] px-2.5 text-[11px] font-semibold text-[var(--cta-fg)]"
            >
              Open Timer
            </button>
          </div>
        </div>
      )}

      {entryStage === 'app' &&
        activeView !== 'timer' &&
        (studyTimer.status === 'running' || studyTimer.status === 'paused') && (
          <FloatingTaskTimerPill
            task={{
              id: STUDY_TIMER_ALARM_ID,
              title: studyTimer.linkedTaskId
                ? (tasks.find((t) => t.id === studyTimer.linkedTaskId)?.title ??
                  'Study Timer')
                : studyTimer.phase === 'study'
                  ? 'Study Timer'
                  : 'Break Timer',
              subjectId: subjects[0]?.id ?? 'general',
              type: 'Study Task',
              dueDate: getTodayIsoDate(),
              estimatedMinutes: Math.max(
                1,
                Math.round(studyTimer.durationSeconds / 60),
              ),
              importance: 'Medium',
              timerEnabled: true,
              timerDurationSeconds: studyTimer.durationSeconds,
              timerRemainingSeconds: studyTimer.remainingSeconds,
              timerStatus: studyTimer.status,
              timerStartedAt: studyTimer.startedAt,
            }}
            nowMs={timerNowMs}
            onPause={handleStudyPause}
            onResume={handleStudyStartOrResume}
            onOpenTasks={() => handleNavigate('timer')}
          />
        )}

      {entryStage === 'app' &&
        activeView !== 'tasks' &&
        studyTimer.status !== 'running' &&
        studyTimer.status !== 'paused' && (
          <FloatingTaskTimerPill
          task={
            tasks.find(
              (t) => Boolean(t.timerEnabled) && t.timerStatus === 'running',
            ) ??
            tasks.find(
              (t) => Boolean(t.timerEnabled) && t.timerStatus === 'paused',
            ) ??
            null
          }
          nowMs={timerNowMs}
          onPause={handlePauseTimer}
          onResume={handleStartOrResumeTimer}
          onOpenTasks={() => handleNavigate('tasks')}
        />
      )}

      {(() => {
        const completedTask =
          completedTimerQueue.length > 0
            ? (tasks.find((t) => t.id === completedTimerQueue[0]) ?? null)
            : null;
        if (!completedTask) return null;
        const completedSubject = subjects.find(
          (s) => s.id === completedTask.subjectId,
        )?.name;
        return (
          <TimerCompletionModal
            task={completedTask}
            subjectName={completedSubject}
            alarmRinging={ringingTaskId === completedTask.id}
            defaultAlarmSound={soundPrefs.alarmSound}
            onStopAlarm={handleStopTimerAlarm}
            onRestartTimer={handleRestartTimer}
            onMarkTaskComplete={handleMarkTaskCompleteFromTimerModal}
            onDismiss={handleDismissCompletedTimer}
          />
        );
      })()}
    </>
  );
}

export default App;
