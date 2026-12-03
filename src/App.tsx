import { useMemo, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { DailyPlanView } from '@/components/views/DailyPlanView';
import { DashboardView } from '@/components/views/DashboardView';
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

export function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [subjects, setSubjects] = useState<Subject[]>(() => loadSubjects());
  const [tasks, setTasks] = useState<AcademicTask[]>(() => loadTasks());
  const [plan, setPlan] = useState<DailyPlan>(() =>
    reconcilePlanWithTasks(loadDailyPlan(), loadTasks()),
  );
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const topicCount = useMemo(
    () => subjects.reduce((sum, subject) => sum + subject.topics.length, 0),
    [subjects],
  );

  function recordPersistenceResult(saved: boolean) {
    if (!saved) {
      setStorageWarning(
        'Browser localStorage could not save changes (storage quota or private-mode restriction). Changes remain active in this tab only.',
      );
    } else if (storageWarning) {
      setStorageWarning(null);
    }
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

  function handleUpdatePlan(nextPlan: DailyPlan) {
    setPlan(nextPlan);
    recordPersistenceResult(saveDailyPlan(nextPlan));
  }

  return (
    <AppShell
      activeView={activeView}
      onNavigate={setActiveView}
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
          className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-300" />
            <span>{storageWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setStorageWarning(null)}
            aria-label="Dismiss storage warning"
            className="rounded p-1 text-amber-200 hover:bg-amber-400/15"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {activeView === 'dashboard' && (
        <DashboardView
          subjects={subjects}
          tasks={tasks}
          topicCount={topicCount}
          plan={plan}
          onNavigate={setActiveView}
        />
      )}
      {activeView === 'subjects' && (
        <SubjectsView
          subjects={subjects}
          onUpdateSubjects={handleUpdateSubjects}
          onNavigate={setActiveView}
        />
      )}
      {activeView === 'tasks' && (
        <TasksView
          subjects={subjects}
          tasks={tasks}
          onUpdateTasks={handleUpdateTasks}
          onNavigate={setActiveView}
        />
      )}
      {activeView === 'plan' && (
        <DailyPlanView
          subjects={subjects}
          tasks={tasks}
          plan={plan}
          onUpdatePlan={handleUpdatePlan}
          onNavigate={setActiveView}
        />
      )}
    </AppShell>
  );
}

export default App;
