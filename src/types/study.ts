export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export type ImportanceLevel = 'Low' | 'Medium' | 'High';

export type TaskType = 'Assignment' | 'Quiz' | 'Study Task';

export type AppView = 'dashboard' | 'subjects' | 'tasks' | 'plan';

export interface Topic {
  id: string;
  name: string;
  confidence: ConfidenceLevel;
}

export interface Subject {
  id: string;
  name: string;
  topics: Topic[];
}

export interface AcademicTask {
  id: string;
  title: string;
  subjectId: string;
  type: TaskType;
  dueDate: string;
  estimatedMinutes: number;
  importance: ImportanceLevel;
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
