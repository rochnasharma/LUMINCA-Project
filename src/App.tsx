import { useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { DailyPlanView } from '@/components/views/DailyPlanView';
import { DashboardView } from '@/components/views/DashboardView';
import { SubjectsView } from '@/components/views/SubjectsView';
import { TasksView } from '@/components/views/TasksView';
import {
  loadDailyPlan,
  loadSubjects,
  loadTasks,
  loadTopics,
} from '@/lib/storage';
import type { AppView } from '@/types/study';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [subjects] = useState(() => loadSubjects());
  const [topics] = useState(() => loadTopics());
  const [tasks] = useState(() => loadTasks());
  const [plan] = useState(() => loadDailyPlan());

  return (
    <AppShell
      activeView={activeView}
      onNavigate={setActiveView}
      counts={{
        subjects: subjects.length,
        topics: topics.length,
        tasks: tasks.length,
        allocatedMinutes: plan.totalAllocatedMinutes,
      }}
    >
      {activeView === 'dashboard' && (
        <DashboardView
          subjectCount={subjects.length}
          topicCount={topics.length}
          taskCount={tasks.length}
          plan={plan}
          onNavigate={setActiveView}
        />
      )}
      {activeView === 'subjects' && <SubjectsView onNavigate={setActiveView} />}
      {activeView === 'tasks' && <TasksView onNavigate={setActiveView} />}
      {activeView === 'plan' && <DailyPlanView onNavigate={setActiveView} />}
    </AppShell>
  );
}

export default App;
