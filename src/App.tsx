import { useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { DailyPlanView } from '@/components/views/DailyPlanView';
import { DashboardView } from '@/components/views/DashboardView';
import { SubjectsView } from '@/components/views/SubjectsView';
import { TasksView } from '@/components/views/TasksView';
import {
  loadDailyPlan,
  loadSubjects,
  loadTasks,
  saveDailyPlan,
  saveSubjects,
  saveTasks,
} from '@/lib/storage';
import type { AcademicTask, AppView, DailyPlan, Subject } from '@/types/study';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [subjects, setSubjects] = useState<Subject[]>(() => loadSubjects());
  const [tasks, setTasks] = useState<AcademicTask[]>(() => loadTasks());
  const [plan, setPlan] = useState<DailyPlan>(() => loadDailyPlan());

  const topicCount = useMemo(
    () => subjects.reduce((sum, subject) => sum + subject.topics.length, 0),
    [subjects],
  );

  function handleUpdateSubjects(nextSubjects: Subject[]) {
    setSubjects(nextSubjects);
    saveSubjects(nextSubjects);
  }

  function handleUpdateTasks(nextTasks: AcademicTask[]) {
    setTasks(nextTasks);
    saveTasks(nextTasks);
  }

  function handleUpdatePlan(nextPlan: DailyPlan) {
    setPlan(nextPlan);
    saveDailyPlan(nextPlan);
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
