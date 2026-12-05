import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, X } from 'lucide-react';
import { LogoIntroOverlay } from '@/components/intro/LogoIntroOverlay';
import { AppShell } from '@/components/layout/AppShell';
import type { LiquidGlassOrbState } from '@/components/liquid-glass-orb';
import { AchievementUnlockBanner } from '@/components/rewards/AchievementUnlockBanner';
import { SettingsModal } from '@/components/theme/SettingsModal';
import { AnalyticsView } from '@/components/views/AnalyticsView';
import { DailyPlanView } from '@/components/views/DailyPlanView';
import { DashboardView } from '@/components/views/DashboardView';
import { ForgotPasswordView } from '@/components/views/ForgotPasswordView';
import { LandingView } from '@/components/views/LandingView';
import { RegisterView } from '@/components/views/RegisterView';
import { RewardsView } from '@/components/views/RewardsView';
import { SignInView } from '@/components/views/SignInView';
import { SubjectsView } from '@/components/views/SubjectsView';
import { TasksView } from '@/components/views/TasksView';
import { useGlobalButtonClickSound } from '@/hooks/useButtonClickSound';
import {
  loadAuthSession,
  mergeGuestWorkspaceIntoAccount,
  signOutFromSupabase,
  syncWorkspaceToSupabase,
} from '@/lib/auth';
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
  playRewardUnlockSound,
  playWelcomeSound,
  shouldPlayWelcomeSound,
} from '@/lib/sound';
import {
  loadDailyPlan,
  loadIntroPreference,
  loadRewardsState,
  loadSoundPreference,
  loadStudyGoals,
  loadStudySessions,
  loadSubjects,
  loadTasks,
  loadThemePreference,
  reconcilePlanWithTasks,
  saveDailyPlan,
  saveIntroPreference,
  saveRewardsState,
  saveSoundPreference,
  saveStudyGoals,
  saveStudySessions,
  saveSubjects,
  saveTasks,
  saveThemePreference,
} from '@/lib/storage';
import { applyThemeToDocument } from '@/lib/theme';
import { recordTopicRevision, toggleTopicCompleted } from '@/lib/subjects';
import {
  getTodayIsoDate,
  postponeTaskByDays,
  toggleTaskCompleted,
} from '@/lib/tasks';
import type {
  AcademicTask,
  AppView,
  AuthSession,
  AuthWorkspaceSnapshot,
  DailyPlan,
  IntroPreference,
  ReturningVisitMode,
  RewardsState,
  SoundPreference,
  StudyGoal,
  StudyGoalStatus,
  StudySessionKind,
  StudySessionRecord,
  Subject,
  ThemeId,
} from '@/types/study';

type EntryStage = 'landing' | 'signin' | 'register' | 'forgot-password' | 'app';

const VIEW_ORDER: readonly AppView[] = [
  'dashboard',
  'subjects',
  'tasks',
  'plan',
  'rewards',
  'analytics',
];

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
  const [entryStage, setEntryStage] = useState<EntryStage>(() =>
    loadAuthSession() ? 'app' : 'landing',
  );
  const [pendingAccountMerge, setPendingAccountMerge] = useState<{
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
  const [subjects, setSubjects] = useState<Subject[]>(() => loadSubjects());
  const [tasks, setTasks] = useState<AcademicTask[]>(() => loadTasks());
  const [plan, setPlan] = useState<DailyPlan>(() =>
    reconcilePlanWithTasks(loadDailyPlan(), loadTasks()),
  );
  const [sessions, setSessions] = useState<StudySessionRecord[]>(() =>
    loadStudySessions(),
  );
  const [rewards, setRewards] = useState<RewardsState>(() =>
    loadRewardsState(),
  );
  const [soundPrefs, setSoundPrefs] = useState<SoundPreference>(() =>
    loadSoundPreference(),
  );
  const [theme, setTheme] = useState<ThemeId>(() => loadThemePreference());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledApp, setIsInstalledApp] = useState(() =>
    isStandaloneDisplayMode(),
  );
  const [goals, setGoals] = useState<StudyGoal[]>(() => loadStudyGoals());
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [badgeToast, setBadgeToast] = useState<{
    badge: AchievementDefinition;
    xpAwarded: number;
  } | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [orbState, setOrbState] = useState<LiquidGlassOrbState>('idle');
  const orbTimersRef = useRef<number[]>([]);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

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

  const clearOrbTimers = useCallback(() => {
    for (const timerId of orbTimersRef.current) {
      window.clearTimeout(timerId);
    }
    orbTimersRef.current = [];
  }, []);

  useEffect(() => clearOrbTimers, [clearOrbTimers]);

  const handleNavigate = useCallback((nextView: AppView) => {
    setNavState((prev) => {
      if (prev.view === nextView) {
        return prev;
      }
      const prevIdx = VIEW_ORDER.indexOf(prev.view);
      const nextIdx = VIEW_ORDER.indexOf(nextView);
      const shiftX = nextIdx > prevIdx ? 8 : -8;
      return { view: nextView, shiftX };
    });
  }, []);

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
    recordPersistenceResult(saveRewardsState(evalResult.nextState));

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

  function handleToggleSoundEnabled() {
    const nextPref: SoundPreference = {
      ...soundPrefs,
      enabled: !soundPrefs.enabled,
    };
    setSoundPrefs(nextPref);
    recordPersistenceResult(saveSoundPreference(nextPref));
    if (nextPref.enabled && shouldPlayWelcomeSound(nextPref)) {
      triggerWelcomeChimeOnce(nextPref);
    }
  }

  function handleToggleWelcomeDisabled() {
    const nextPref: SoundPreference = {
      ...soundPrefs,
      welcomeDisabled: !soundPrefs.welcomeDisabled,
    };
    setSoundPrefs(nextPref);
    recordPersistenceResult(saveSoundPreference(nextPref));
  }

  function handleSelectTheme(nextTheme: ThemeId) {
    applyThemeToDocument(nextTheme);
    setTheme(nextTheme);
    recordPersistenceResult(saveThemePreference(nextTheme));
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
    setNavState({ view: 'dashboard', shiftX: 0 });
    setEntryStage('app');
  }

  function handleAuthSuccess(params: {
    session: AuthSession;
    accountWorkspace: AuthWorkspaceSnapshot | null;
  }) {
    setAuthSession(params.session);
    const hasGuestData =
      subjects.length > 0 ||
      tasks.length > 0 ||
      sessions.length > 0 ||
      goals.length > 0 ||
      rewards.totalXp > 0;

    if (hasGuestData) {
      setPendingAccountMerge({ accountWorkspace: params.accountWorkspace });
    } else if (params.accountWorkspace) {
      const ws = params.accountWorkspace;
      setSubjects(ws.subjects ?? []);
      saveSubjects(ws.subjects ?? []);
      setTasks(ws.tasks ?? []);
      saveTasks(ws.tasks ?? []);
      const reconciled = reconcilePlanWithTasks(plan, ws.tasks ?? []);
      setPlan(reconciled);
      saveDailyPlan(reconciled);
      setSessions(ws.sessions ?? []);
      saveStudySessions(ws.sessions ?? []);
      if (ws.rewards) {
        setRewards(ws.rewards);
        saveRewardsState(ws.rewards);
      }
      setGoals(ws.goals ?? []);
      saveStudyGoals(ws.goals ?? []);
    }

    setNavState({ view: 'dashboard', shiftX: 0 });
    setEntryStage('app');
  }

  async function handleMergeGuestDataToAccount() {
    if (!authSession || !pendingAccountMerge) return;
    const merged = mergeGuestWorkspaceIntoAccount({
      guest: {
        subjects,
        tasks,
        sessions,
        rewards,
        goals,
        updatedAt: new Date().toISOString(),
      },
      account: pendingAccountMerge.accountWorkspace,
    });

    setSubjects(merged.subjects);
    saveSubjects(merged.subjects);
    setTasks(merged.tasks);
    saveTasks(merged.tasks);
    const reconciled = reconcilePlanWithTasks(plan, merged.tasks);
    setPlan(reconciled);
    saveDailyPlan(reconciled);
    setSessions(merged.sessions);
    saveStudySessions(merged.sessions);
    setRewards(merged.rewards);
    saveRewardsState(merged.rewards);
    setGoals(merged.goals);
    saveStudyGoals(merged.goals);

    const synced = await syncWorkspaceToSupabase(authSession, merged);
    setPendingAccountMerge(null);
    setMigrationBannerStatus(
      synced
        ? 'Guest study data safely merged and synced to your account without duplicates.'
        : 'Guest data merged locally (cloud metadata sync failed—retry when online).',
    );
  }

  function handleSignOut() {
    const active = authSession;
    setAuthSession(null);
    setPendingAccountMerge(null);
    setMigrationBannerStatus(null);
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
    recordPersistenceResult(saveSubjects(nextSubjects));
    runRewardsEvaluation(nextSubjects, tasks, sessions);
  }

  function handleToggleTopicCompleted(subjectId: string, topicId: string) {
    const res = toggleTopicCompleted(subjects, subjectId, topicId);
    if (!res.ok) return;
    setSubjects(res.subjects);
    recordPersistenceResult(saveSubjects(res.subjects));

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
    recordPersistenceResult(saveSubjects(res.subjects));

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
    recordPersistenceResult(saveStudySessions(nextSessions));

    runRewardsEvaluation(res.subjects, tasks, nextSessions, [
      {
        eventId: `session:${revisionSession.id}`,
        xp: XP_VALUES.revisionCompleted,
      },
    ]);
  }

  function handleUpdateTasks(nextTasks: AcademicTask[]) {
    setTasks(nextTasks);
    const savedTasks = saveTasks(nextTasks);
    const reconciled = reconcilePlanWithTasks(plan, nextTasks);
    if (
      reconciled.items.length !== plan.items.length ||
      reconciled.unscheduledTasks.length !== plan.unscheduledTasks.length ||
      reconciled.totalAllocatedMinutes !== plan.totalAllocatedMinutes
    ) {
      setPlan(reconciled);
      const savedPlan = saveDailyPlan(reconciled);
      recordPersistenceResult(savedTasks && savedPlan);
    } else {
      recordPersistenceResult(savedTasks);
    }
    runRewardsEvaluation(subjects, nextTasks, sessions);
  }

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
    const savedTasks = saveTasks(res.tasks);
    const reconciled = reconcilePlanWithTasks(plan, res.tasks);
    setPlan(reconciled);
    const savedPlan = saveDailyPlan(reconciled);
    recordPersistenceResult(savedTasks && savedPlan);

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

  function handleLogStudySession(input: {
    subjectId: string;
    taskId?: string | null;
    topicId?: string | null;
    title: string;
    minutes: number;
    kind: StudySessionKind;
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
      dateIso: getTodayIsoDate(),
    };

    const nextSessions = [newSession, ...sessions];
    setSessions(nextSessions);
    recordPersistenceResult(saveStudySessions(nextSessions));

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
          saveTasks(nextTasks);
          const reconciled = reconcilePlanWithTasks(plan, nextTasks);
          activePlan = reconciled;
          setPlan(reconciled);
          saveDailyPlan(reconciled);
          pendingEvents.push(
            buildTaskCompletionEvent(targetTask, newSession.dateIso),
          );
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

  function handleUpdateWeeklyGoal(minutes: number) {
    const updatedRewards: RewardsState = {
      ...rewards,
      weeklyGoalMinutes: minutes,
    };
    runRewardsEvaluation(subjects, tasks, sessions, [], updatedRewards);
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
    recordPersistenceResult(saveStudyGoals(nextGoals));
  }

  function handleUpdateGoalStatus(goalId: string, status: StudyGoalStatus) {
    const nextGoals = goals.map((g) =>
      g.id === goalId ? { ...g, status } : g,
    );
    setGoals(nextGoals);
    recordPersistenceResult(saveStudyGoals(nextGoals));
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
    const saved = recordPersistenceResult(saveDailyPlan(nextPlan));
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
          onOpenSettings={() => setSettingsOpen(true)}
          onSignIn={() => setEntryStage('signin')}
          onCreateAccount={() => setEntryStage('register')}
          onContinueGuest={handleContinueAsGuest}
        />
      )}

      {entryStage === 'signin' && (
        <SignInView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          onBack={() => setEntryStage('landing')}
          onGoRegister={() => setEntryStage('register')}
          onGoForgotPassword={() => setEntryStage('forgot-password')}
          onSkipGuest={handleContinueAsGuest}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {entryStage === 'register' && (
        <RegisterView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          onBack={() => setEntryStage('landing')}
          onGoSignIn={() => setEntryStage('signin')}
          onContinueGuest={handleContinueAsGuest}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {entryStage === 'forgot-password' && (
        <ForgotPasswordView
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          onBackToSignIn={() => setEntryStage('signin')}
          onBackHome={() => setEntryStage('landing')}
        />
      )}

      {entryStage === 'app' && (
        <AppShell
          activeView={activeView}
          onNavigate={handleNavigate}
          authSession={authSession}
          onOpenAuth={handleOpenAuthStage}
          onSignOut={handleSignOut}
          themeId={theme}
          onSelectTheme={handleSelectTheme}
          onOpenSettings={() => setSettingsOpen(true)}
          soundPrefs={soundPrefs}
          soundBlocked={soundBlocked}
          onToggleSoundEnabled={handleToggleSoundEnabled}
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
                className="cursor-pointer rounded p-1 hover:bg-black/5"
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
                className="rounded p-1 text-[var(--tone-warning-text)] transition-colors duration-200 hover:bg-black/5"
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
            className="luminca-view-enter"
          >
            {activeView === 'dashboard' && (
              <DashboardView
                subjects={subjects}
                tasks={tasks}
                topicCount={topicCount}
                plan={plan}
                sessions={sessions}
                rewards={rewards}
                themeId={theme}
                orbState={orbState}
                onNavigate={handleNavigate}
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
                onUpdateTasks={handleUpdateTasks}
                onToggleTaskCompleted={handleToggleTaskCompleted}
                onPostponeTask={handlePostponeTask}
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
                onPlanGenerationStart={handlePlanGenerationStart}
                onPlanGenerationError={handlePlanGenerationError}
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
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onSelectTheme={handleSelectTheme}
        soundPrefs={soundPrefs}
        soundBlocked={soundBlocked}
        onToggleSoundEnabled={handleToggleSoundEnabled}
        onToggleWelcomeDisabled={handleToggleWelcomeDisabled}
        onEnableSoundPrompt={() => triggerWelcomeChimeOnce(soundPrefs, true)}
        introPrefs={introPrefs}
        onChangeReturningVisitMode={handleChangeReturningVisitMode}
        onReplayIntro={handleReplayIntro}
        authSession={authSession}
        onOpenAuth={handleOpenAuthStage}
        onSignOut={handleSignOut}
        canInstallApp={Boolean(installPromptEvent)}
        isInstalledApp={isInstalledApp}
        isIosSafari={isIosSafariBrowser()}
        onInstallApp={handleInstallApp}
      />
    </>
  );
}

export default App;
