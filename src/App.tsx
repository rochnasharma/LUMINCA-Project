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
  saveSubjects,
  saveTasks,
} from '@/lib/storage';
import type { AcademicTask, AppView, Subject } from '@/types/study';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [subjects, setSubjects] = useState<Subject[]>(() => loadSubjects());
  const [tasks, setTasks] = useState<AcademicTask[]>(() => loadTasks());
  const [plan] = useState(() => loadDailyPlan());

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
          subjectCount={subjects.length}
          topicCount={topicCount}
          taskCount={tasks.length}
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
      {activeView === 'plan' && <DailyPlanView onNavigate={setActiveView} />}
    </AppShell>
  );
}

export default App;
