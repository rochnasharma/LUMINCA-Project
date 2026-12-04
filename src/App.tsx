import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import type { LiquidGlassOrbState } from '@/components/liquid-glass-orb';
import { DailyPlanView } from '@/components/views/DailyPlanView';
import { DashboardView } from '@/components/views/DashboardView';
import { LandingView } from '@/components/views/LandingView';
import { SignInView } from '@/components/views/SignInView';
import { SubjectsView } from '@/components/views/SubjectsView';
import { TasksView } from '@/components/views/TasksView';
import {
  loadDailyPlan,
  loadSubjects,
  loadTasks,
  reconcilePlanWithTasks,
  saveDailyPlan,
  saveSubjects,
  saveTasks,
} from '@/lib/storage';
import type { AcademicTask, AppView, DailyPlan, Subject } from '@/types/study';

type EntryStage = 'landing' | 'signin' | 'app';

const VIEW_ORDER: readonly AppView[] = [
  'dashboard',
  'subjects',
  'tasks',
  'plan',
];

export function App() {
  const [entryStage, setEntryStage] = useState<EntryStage>('landing');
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
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [orbState, setOrbState] = useState<LiquidGlassOrbState>('idle');
  const orbTimersRef = useRef<number[]>([]);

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

  function handleUpdateSubjects(nextSubjects: Subject[]) {
    setSubjects(nextSubjects);
    recordPersistenceResult(saveSubjects(nextSubjects));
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
      return;
    }
    recordPersistenceResult(savedTasks);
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

  if (entryStage === 'landing') {
    return (
      <LandingView
        counts={{ subjects: subjects.length, tasks: tasks.length }}
        onGetStarted={() => setEntryStage('signin')}
      />
    );
  }

  if (entryStage === 'signin') {
    return (
      <SignInView
        onBack={() => setEntryStage('landing')}
        onSkip={() => {
          setNavState({ view: 'dashboard', shiftX: 0 });
          setEntryStage('app');
        }}
      />
    );
  }

  return (
    <>
      <AppShell
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenLanding={() => setEntryStage('landing')}
        counts={{
          subjects: subjects.length,
          topics: topicCount,
          tasks: tasks.length,
          allocatedMinutes: plan.totalAllocatedMinutes,
        }}
      >
        {storageWarning && (
          <div
            role="alert"
            className="luminca-reveal mb-6 flex items-start justify-between gap-3 rounded-xl border border-[#F6D09B] bg-[#FDE6C4]/80 px-4 py-3 text-xs text-[#965710]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#965710]" />
              <span>{storageWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              aria-label="Dismiss storage warning"
              className="rounded p-1 text-[#965710] transition-colors duration-200 hover:bg-[#F6D09B]/40"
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
              orbState={orbState}
              onNavigate={handleNavigate}
            />
          )}
          {activeView === 'subjects' && (
            <SubjectsView
              subjects={subjects}
              onUpdateSubjects={handleUpdateSubjects}
              onNavigate={handleNavigate}
            />
          )}
          {activeView === 'tasks' && (
            <TasksView
              subjects={subjects}
              tasks={tasks}
              onUpdateTasks={handleUpdateTasks}
              onNavigate={handleNavigate}
            />
          )}
          {activeView === 'plan' && (
            <DailyPlanView
              subjects={subjects}
              tasks={tasks}
              plan={plan}
              onUpdatePlan={handleUpdatePlan}
              onPlanGenerationStart={handlePlanGenerationStart}
              onPlanGenerationError={handlePlanGenerationError}
              onNavigate={handleNavigate}
            />
          )}
        </div>
      </AppShell>
    </>
  );
}

export default App;
