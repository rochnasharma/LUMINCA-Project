export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type ImportanceLevel = 'low' | 'medium' | 'high';

export type TaskType = 'assignment' | 'quiz' | 'study';

export type AppView = 'dashboard' | 'subjects' | 'tasks' | 'plan';

export interface Subject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  confidence: ConfidenceLevel;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicTask {
  id: string;
  title: string;
  subjectId: string;
  type: TaskType;
  dueDate: string;
  estimatedMinutes: number;
  importance: ImportanceLevel;
  createdAt: string;
  updatedAt: string;
}

export interface PlannedStudyItem {
  taskId: string;
  rank: number;
  allocatedMinutes: number;
  priorityScore: number;
  reasons: string[];
}

export interface DailyPlanState {
  availableMinutes: number;
  generatedAt: string | null;
  items: PlannedStudyItem[];
  unscheduledTaskIds: string[];
  totalAllocatedMinutes: number;
}
