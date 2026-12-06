import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Search,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { AlarmSoundSelector } from '@/components/tasks/AlarmSoundSelector';
import { TaskTimerControls } from '@/components/tasks/TaskTimerControls';
import { AssignmentsExamsPanel } from '@/components/views/AssignmentsExamsPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DEFAULT_ALARM_VOLUME,
  resolveAlarmSound,
  resolveAlarmVolume,
} from '@/lib/sound';
import {
  addTask,
  deleteTask,
  filterTasks,
  getDeadlineInfo,
  getTodayIsoDate,
  IMPORTANCE_LEVELS,
  isValidIsoDate,
  sortTasksByDeadline,
  summarizeTasks,
  TASK_CATEGORIES,
  TASK_TIMER_PRESETS,
  TASK_TYPES,
  type TaskImportanceFilter,
  type TaskInput,
  updateTask,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AlarmSoundId,
  AppView,
  AssignmentRecord,
  ExamRecord,
  ImportanceLevel,
  SoundPreference,
  Subject,
  TaskType,
} from '@/types/study';

interface TasksViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  assignments?: AssignmentRecord[];
  exams?: ExamRecord[];
  onUpdateTasks: (nextTasks: AcademicTask[]) => void;
  onUpdateAssignments?: (next: AssignmentRecord[], removedId?: string) => void;
  onUpdateExams?: (next: ExamRecord[], removedId?: string) => void;
  onToggleTaskCompleted?: (taskId: string) => void;
  onPostponeTask?: (taskId: string) => void;
  onNavigate: (view: AppView) => void;
  nowMs?: number;
  soundPrefs?: SoundPreference;
  ringingTaskId?: string | null;
  onStartOrResumeTimer?: (taskId: string) => void;
  onPauseTimer?: (taskId: string) => void;
  onResetTimer?: (taskId: string) => void;
  onRestartTimer?: (taskId: string) => void;
  onStopAlarm?: () => void;
}

const IMPORTANCE_FILTERS: readonly TaskImportanceFilter[] = [
  'All',
  'High',
  'Medium',
  'Low',
];

const IMPORTANCE_BADGE_STYLES: Record<ImportanceLevel, string> = {
  Low: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
  Medium: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  High: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
};

const IMPORTANCE_ACTIVE_STYLES: Record<ImportanceLevel, string> = {
  Low: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
  Medium: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  High: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
};

const IMPORTANCE_ACCENT_BAR: Record<ImportanceLevel, string> = {
  High: 'bg-[var(--destructive)]',
  Medium: 'bg-[var(--chart-4)]',
  Low: 'bg-[var(--chart-2)]',
};

const DEADLINE_TONE_STYLES = {
  overdue: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  today: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  soon: 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
  upcoming: 'border-border bg-muted text-muted-foreground',
} as const;

const TASK_TYPE_STYLES: Record<TaskType, string> = {
  Assignment: 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
  Quiz: 'border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]',
  'Study Task': 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
};

function formatStudyLoad(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0 min';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

function createEmptyDraft(
  defaultSubjectId: string,
  defaultAlarmSound?: AlarmSoundId,
): TaskInput {
  return {
    title: '',
    description: '',
    subjectId: defaultSubjectId,
    type: 'Assignment',
    category: 'General',
    dueDate: getTodayIsoDate(),
    startTime: '',
    estimatedMinutes: '45',
    importance: 'Medium',
    timerEnabled: false,
    timerDurationMinutes: '25',
    timerAlarmSound: resolveAlarmSound(defaultAlarmSound),
  };
}

interface TaskFormFieldsProps {
  idPrefix: string;
  draft: TaskInput;
  subjects: Subject[];
  error: string | null;
  todayIso: string;
  alarmVolume?: number;
  onChange: (nextDraft: TaskInput) => void;
}

function TaskFormFields({
  idPrefix,
  draft,
  subjects,
  error,
  todayIso,
  alarmVolume = DEFAULT_ALARM_VOLUME,
  onChange,
}: TaskFormFieldsProps) {
  const pastDueNotice =
    isValidIsoDate(draft.dueDate) &&
    getDeadlineInfo(draft.dueDate, todayIso).isPastDue;

  const timerEnabled = Boolean(draft.timerEnabled);
  const currentTimerStr = String(draft.timerDurationMinutes ?? '25').trim();
  const isCustomDuration =
    currentTimerStr === '' ||
    !TASK_TIMER_PRESETS.some((p) => String(p) === currentTimerStr);
  const [customExpanded, setCustomExpanded] = useState(isCustomDuration);
  const [showAllAlarms, setShowAllAlarms] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-title`}
            className="block text-xs font-medium text-foreground"
          >
            Task title
          </label>
          <input
            id={`${idPrefix}-title`}
            type="text"
            value={draft.title}
            onChange={(event) =>
              onChange({ ...draft, title: event.target.value })
            }
            placeholder="e.g. Complete Linear Algebra Problem Set 4"
            aria-invalid={Boolean(error)}
            className="luminca-input h-10 w-full rounded-lg px-3 text-sm placeholder:text-muted-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-subject`}
            className="block text-xs font-medium text-foreground"
          >
            Associated subject
          </label>
          <select
            id={`${idPrefix}-subject`}
            value={draft.subjectId}
            onChange={(event) =>
              onChange({ ...draft, subjectId: event.target.value })
            }
            className="luminca-input h-10 w-full rounded-lg px-3 text-sm"
          >
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-description`}
          className="block text-xs font-medium text-foreground"
        >
          Task description <span className="text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id={`${idPrefix}-description`}
          rows={2}
          value={draft.description ?? ''}
          onChange={(event) =>
            onChange({ ...draft, description: event.target.value })
          }
          placeholder="Key chapters, formulas, deliverables, or study notes..."
          className="luminca-input w-full resize-y rounded-lg px-3 py-2 text-sm placeholder:text-muted-foreground"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <span className="block text-xs font-medium text-foreground">
            Task type
          </span>
          <div
            role="group"
            aria-label="Task type"
            className="inline-flex w-full rounded-lg border border-border bg-muted p-1"
          >
            {TASK_TYPES.map((taskType) => {
              const isSelected = draft.type === taskType;
              return (
                <button
                  key={taskType}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChange({ ...draft, type: taskType })}
                  className={cn(
                    'min-h-[34px] flex-1 cursor-pointer rounded-md border px-2 py-1.5 text-xs font-medium transition-all duration-200',
                    isSelected
                      ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)] shadow-xs'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {taskType}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-due-date`}
            className="block text-xs font-medium text-foreground"
          >
            Task date
          </label>
          <input
            id={`${idPrefix}-due-date`}
            type="date"
            value={draft.dueDate}
            onChange={(event) =>
              onChange({ ...draft, dueDate: event.target.value })
            }
            aria-invalid={Boolean(error)}
            className="luminca-input h-10 w-full rounded-lg px-3 font-mono text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-start-time`}
            className="block text-xs font-medium text-foreground"
          >
            Task start time <span className="text-muted-foreground">(optional)</span>
          </label>
          <input
            id={`${idPrefix}-start-time`}
            type="time"
            value={draft.startTime ?? ''}
            onChange={(event) =>
              onChange({ ...draft, startTime: event.target.value })
            }
            className="luminca-input h-10 w-full rounded-lg px-3 font-mono text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-minutes`}
            className="block text-xs font-medium text-foreground"
          >
            Expected duration (min)
          </label>
          <input
            id={`${idPrefix}-minutes`}
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={draft.estimatedMinutes}
            onChange={(event) =>
              onChange({ ...draft, estimatedMinutes: event.target.value })
            }
            placeholder="45"
            aria-invalid={Boolean(error)}
            className="luminca-input h-10 w-full rounded-lg px-3 font-mono text-sm tabular-nums placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-foreground">
            Task priority
          </span>
          <div
            role="group"
            aria-label="Task priority"
            className="inline-flex rounded-lg border border-border bg-muted p-1"
          >
            {IMPORTANCE_LEVELS.map((level) => {
              const isSelected = draft.importance === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChange({ ...draft, importance: level })}
                  className={cn(
                    'min-h-[34px] cursor-pointer rounded-md border px-3.5 py-1.5 text-xs font-medium transition-all duration-200',
                    isSelected
                      ? IMPORTANCE_ACTIVE_STYLES[level]
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-category`}
            className="block text-xs font-medium text-foreground"
          >
            Category
          </label>
          <select
            id={`${idPrefix}-category`}
            value={draft.category || 'General'}
            onChange={(event) =>
              onChange({ ...draft, category: event.target.value })
            }
            className="luminca-input h-10 w-full rounded-lg px-3 text-sm"
          >
            {TASK_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Enable Task Timer Toggle & Configuration */}
      <div className="space-y-3 rounded-2xl border border-border bg-muted/45 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]">
              <Timer className="size-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-foreground">
                Task Timer &amp; Completion Alarm
              </p>
              <p className="text-[11px] text-muted-foreground">
                Add a dedicated countdown timer and custom alarm directly to this task card.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={timerEnabled}
            onClick={() =>
              onChange({
                ...draft,
                timerEnabled: !timerEnabled,
                timerDurationMinutes: draft.timerDurationMinutes || '25',
                timerAlarmSound: resolveAlarmSound(draft.timerAlarmSound),
              })
            }
            className={cn(
              'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors',
              timerEnabled
                ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            <Timer className="size-3.5" />
            <span>{timerEnabled ? 'Timer Enabled' : 'Enable Task Timer'}</span>
          </button>
        </div>

        {timerEnabled && (
          <div className="luminca-reveal space-y-3 border-t border-border pt-3">
            {/* Timer Duration Presets + Custom */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-foreground">
                Timer duration
              </span>
              <div
                role="group"
                aria-label="Timer duration presets"
                className="flex flex-wrap items-center gap-1.5"
              >
                {TASK_TIMER_PRESETS.map((presetMin) => {
                  const isSelected =
                    !customExpanded && currentTimerStr === String(presetMin);
                  return (
                    <button
                      key={presetMin}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setCustomExpanded(false);
                        onChange({
                          ...draft,
                          timerDurationMinutes: String(presetMin),
                        });
                      }}
                      className={cn(
                        'h-8 cursor-pointer rounded-lg border px-2.5 font-mono text-xs font-medium transition-colors tabular-nums',
                        isSelected
                          ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {presetMin}m
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={customExpanded || isCustomDuration}
                  onClick={() => setCustomExpanded(true)}
                  className={cn(
                    'h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition-colors',
                    customExpanded || isCustomDuration
                      ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  Custom
                </button>
              </div>

              {(customExpanded || isCustomDuration) && (
                <div className="flex items-center gap-2 pt-1">
                  <label
                    htmlFor={`${idPrefix}-custom-timer-minutes`}
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    Custom minutes:
                  </label>
                  <input
                    id={`${idPrefix}-custom-timer-minutes`}
                    type="number"
                    min={1}
                    max={600}
                    step={1}
                    inputMode="numeric"
                    value={draft.timerDurationMinutes ?? ''}
                    onChange={(event) =>
                      onChange({
                        ...draft,
                        timerDurationMinutes: event.target.value,
                      })
                    }
                    placeholder="e.g. 20"
                    className="luminca-input h-8 w-28 rounded-lg px-2.5 font-mono text-xs tabular-nums"
                  />
                  <span className="text-[11px] text-muted-foreground">
                    min (1–600)
                  </span>
                </div>
              )}
            </div>

            {/* Per-Task Alarm Sound Selector with Play/Stop Preview */}
            <div className="space-y-2 border-t border-border/70 pt-3">
              <AlarmSoundSelector
                id={`${idPrefix}-alarm-sound`}
                label="Task Alarm Sound"
                value={resolveAlarmSound(draft.timerAlarmSound)}
                onChange={(nextAlarm) =>
                  onChange({ ...draft, timerAlarmSound: nextAlarm })
                }
                volume={alarmVolume}
                compact={!showAllAlarms}
              />
              <button
                type="button"
                data-sound-effect="false"
                onClick={() => setShowAllAlarms((prev) => !prev)}
                className="cursor-pointer text-[11px] font-medium text-[var(--tone-info-text)] underline-offset-2 hover:underline"
              >
                {showAllAlarms
                  ? 'Show compact alarm dropdown'
                  : 'Compare & preview all 10 alarm cards'}
              </button>
            </div>
          </div>
        )}
      </div>

      {pastDueNotice && (
        <p className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/70 px-3 py-2 text-xs text-[var(--tone-warning-text)]">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span>
            Selected due date is in the past — this task will be flagged as
            Overdue.
          </span>
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/70 px-3 py-2 text-xs text-[var(--tone-danger-text)]"
        >
          <AlertCircle className="size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function TasksView({
  subjects,
  tasks,
  assignments = [],
  exams = [],
  onUpdateTasks,
  onUpdateAssignments,
  onUpdateExams,
  onToggleTaskCompleted,
  onPostponeTask,
  onNavigate,
  nowMs = Date.now(),
  soundPrefs,
  ringingTaskId = null,
  onStartOrResumeTimer,
  onPauseTimer,
  onResetTimer,
  onRestartTimer,
  onStopAlarm,
}: TasksViewProps) {
  const todayIso = getTodayIsoDate();
  const defaultAlarmSound = resolveAlarmSound(soundPrefs?.alarmSound);
  const alarmVolume = resolveAlarmVolume(soundPrefs?.alarmVolume);
  const [activeSection, setActiveSection] = useState<'tasks' | 'assignments-exams'>(
    'tasks',
  );
  const [newTaskDraft, setNewTaskDraft] = useState<TaskInput>(() =>
    createEmptyDraft(subjects[0]?.id ?? '', defaultAlarmSound),
  );
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<TaskInput | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importanceFilter, setImportanceFilter] =
    useState<TaskImportanceFilter>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Completed'>(
    'All',
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (subjects.length === 0) {
      if (newTaskDraft.subjectId !== '') {
        setNewTaskDraft((prev) => ({ ...prev, subjectId: '' }));
      }
      return;
    }

    if (!subjects.some((subject) => subject.id === newTaskDraft.subjectId)) {
      setNewTaskDraft((prev) => ({ ...prev, subjectId: subjects[0].id }));
    }
  }, [subjects, newTaskDraft.subjectId]);

  const subjectMap = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects],
  );

  const sortedTasks = useMemo(() => sortTasksByDeadline(tasks), [tasks]);
  const taskSummary = useMemo(
    () => summarizeTasks(tasks, todayIso),
    [tasks, todayIso],
  );
  const visibleTasks = useMemo(() => {
    const byImportanceAndQuery = filterTasks(
      sortedTasks,
      importanceFilter,
      searchQuery,
      subjectMap,
    );
    if (statusFilter === 'Pending') {
      return byImportanceAndQuery.filter((t) => !t.completed);
    }
    if (statusFilter === 'Completed') {
      return byImportanceAndQuery.filter((t) => Boolean(t.completed));
    }
    return byImportanceAndQuery;
  }, [sortedTasks, importanceFilter, statusFilter, searchQuery, subjectMap]);

  function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addTask(tasks, subjects, newTaskDraft);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }

    onUpdateTasks(result.tasks);
    setCreateError(null);
    setNewTaskDraft((prev) => ({
      ...createEmptyDraft(prev.subjectId || subjects[0]?.id || '', defaultAlarmSound),
      subjectId: prev.subjectId || subjects[0]?.id || '',
    }));
  }

  function startEditingTask(task: AcademicTask) {
    setConfirmDeleteId(null);
    setEditingTaskId(task.id);
    const validSubjectId = subjectMap.has(task.subjectId)
      ? task.subjectId
      : (subjects[0]?.id ?? '');
    setEditDraft({
      title: task.title,
      description: task.description ?? '',
      subjectId: validSubjectId,
      type: task.type,
      category: task.category || 'General',
      dueDate: task.dueDate,
      startTime: task.startTime ?? '',
      estimatedMinutes: String(task.estimatedMinutes),
      importance: task.importance,
      timerEnabled: Boolean(task.timerEnabled),
      timerDurationMinutes: String(
        task.timerDurationSeconds
          ? Math.max(1, Math.round(task.timerDurationSeconds / 60))
          : Math.min(600, Math.max(1, task.estimatedMinutes || 25)),
      ),
      timerAlarmSound: resolveAlarmSound(task.timerAlarmSound ?? defaultAlarmSound),
    });
    setEditError(null);
  }

  function cancelEditingTask() {
    setEditingTaskId(null);
    setEditDraft(null);
    setEditError(null);
  }

  function handleSaveTaskEdit(
    event: FormEvent<HTMLFormElement>,
    taskId: string,
  ) {
    event.preventDefault();
    if (!editDraft) return;

    const result = updateTask(tasks, subjects, taskId, editDraft);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }

    onUpdateTasks(result.tasks);
    cancelEditingTask();
  }

  function handleConfirmDelete(taskId: string) {
    const result = deleteTask(tasks, taskId);
    if (result.ok) {
      onUpdateTasks(result.tasks);
      setConfirmDeleteId(null);
      if (editingTaskId === taskId) {
        cancelEditingTask();
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-xs text-[var(--tone-violet-text)]"
          >
            Must-Have Group 2 · Academic Tasks
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Academic Tasks &amp; Due Dates
          </h1>
          <p className="text-sm text-muted-foreground">
            Add assignments, quizzes, and study tasks associated with a subject,
            along with due date, estimated duration, and importance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate('subjects')}
            className="h-9 border-border bg-card px-3.5 text-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" />
            <span>Subjects</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigate('plan')}
            className="h-9 border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-3.5 text-[var(--tone-info-text)] hover:bg-[var(--tone-info-bg)]"
          >
            <span>Next: Daily Plan</span>
            <ArrowRight className="size-3.5 text-[var(--tone-info-text)]" />
          </Button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="luminca-glass-card rounded-2xl border px-5 py-4">
          <dt className="text-[11px] font-medium text-muted-foreground">
            Active Tasks
          </dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {taskSummary.activeCount}
          </dd>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Across {subjects.length}{' '}
            {subjects.length === 1 ? 'subject' : 'subjects'}
          </p>
        </div>

        <div className="luminca-glass-card rounded-2xl border px-5 py-4">
          <dt className="text-[11px] font-medium text-muted-foreground">
            Due Within 7 Days
          </dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {taskSummary.dueThisWeekCount}
          </dd>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {taskSummary.highImportanceCount} high priority
          </p>
        </div>

        <div className="luminca-glass-card rounded-2xl border px-5 py-4">
          <dt className="text-[11px] font-medium text-muted-foreground">
            Total Study Load
          </dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {formatStudyLoad(taskSummary.totalEstimatedMinutes)}
          </dd>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Estimated minutes across saved tasks
          </p>
        </div>
      </dl>

      {/* Tasks vs Assignments & Exams View Toggle */}
      {onUpdateAssignments && onUpdateExams && (
        <div
          role="tablist"
          aria-label="Academic workspace section"
          className="inline-flex rounded-xl border border-border bg-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'tasks'}
            onClick={() => setActiveSection('tasks')}
            className={cn(
              'cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all',
              activeSection === 'tasks'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Academic Tasks ({tasks.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'assignments-exams'}
            onClick={() => setActiveSection('assignments-exams')}
            className={cn(
              'cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all',
              activeSection === 'assignments-exams'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Assignments &amp; Exams ({assignments.length + exams.length})
          </button>
        </div>
      )}

      {activeSection === 'assignments-exams' &&
      onUpdateAssignments &&
      onUpdateExams ? (
        <AssignmentsExamsPanel
          subjects={subjects}
          assignments={assignments}
          exams={exams}
          onUpdateAssignments={onUpdateAssignments}
          onUpdateExams={onUpdateExams}
        />
      ) : (
        <>
          {/* Missing Subjects Guard */}
      {subjects.length === 0 ? (
        <Card className="luminca-glass-card">
          <CardContent className="py-4">
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]">
                <BookOpen className="size-5" />
              </div>
              <div className="max-w-md space-y-1.5">
                <p className="text-sm font-medium text-foreground">
                  Add a subject before creating tasks
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Every assignment, quiz, and study task must be linked to one of
                  your subjects. Create your first subject in the Subjects
                  section first.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => onNavigate('subjects')}
                className="h-10 bg-[var(--cta-bg)] px-5 font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
              >
                <span>Go to Subjects</span>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Task Creation Form */}
          <Card className="luminca-glass-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <ClipboardList className="size-4 text-[var(--tone-info-text)]" />
                <span>Add Academic Task</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Capture upcoming coursework with its subject, deadline, study
                minutes, and importance.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateTask}
                noValidate
                className="space-y-4"
              >
                <TaskFormFields
                  idPrefix="create-task"
                  draft={newTaskDraft}
                  subjects={subjects}
                  error={createError}
                  todayIso={todayIso}
                  alarmVolume={alarmVolume}
                  onChange={(nextDraft) => {
                    setNewTaskDraft(nextDraft);
                    if (createError) {
                      setCreateError(null);
                    }
                  }}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    className="h-10 bg-[var(--cta-bg)] px-5 font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <Plus className="size-4" />
                    <span>Add Task</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Saved Tasks List with Filter & Search */}
          <section aria-labelledby="saved-tasks-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="saved-tasks-heading"
                  className="text-base font-semibold text-foreground sm:text-lg"
                >
                  Saved Academic Tasks
                </h2>
                <p className="text-xs text-muted-foreground">
                  Ordered by deadline urgency so upcoming work stays visible.
                </p>
              </div>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                Showing {visibleTasks.length} of {tasks.length}{' '}
                {tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            {tasks.length > 0 && (
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/90 p-3.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Filter tasks by importance"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted p-1"
                  >
                    {IMPORTANCE_FILTERS.map((filterOption) => {
                      const isSelected = importanceFilter === filterOption;
                      return (
                        <button
                          key={filterOption}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setImportanceFilter(filterOption)}
                          className={cn(
                            'min-h-[32px] cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-all duration-200',
                            isSelected
                              ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-xs'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {filterOption}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    role="group"
                    aria-label="Filter tasks by status"
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted p-1"
                  >
                    {(['All', 'Pending', 'Completed'] as const).map(
                      (statusOpt) => (
                        <button
                          key={statusOpt}
                          type="button"
                          aria-pressed={statusFilter === statusOpt}
                          onClick={() => setStatusFilter(statusOpt)}
                          className={cn(
                            'min-h-[32px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-200',
                            statusFilter === statusOpt
                              ? 'border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {statusOpt}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="relative w-full lg:max-w-[260px]">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search tasks or subjects..."
                    aria-label="Search tasks or subjects"
                    className="luminca-input h-9 w-full rounded-xl pr-3 pl-8 text-xs placeholder:text-muted-foreground"
                  />
                </div>
              </div>
            )}

            {sortedTasks.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-4">
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted px-6 py-10 text-center">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]">
                      <ClipboardList className="size-5" />
                    </div>
                    <div className="max-w-md space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        No academic tasks saved yet
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Add your assignments, quizzes, and study tasks above so
                        LUMINCA can include them in your daily plan.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : visibleTasks.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-4">
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted px-6 py-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No tasks match your current filter
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Clear the search text or switch back to All to inspect all{' '}
                      {tasks.length} saved tasks.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setImportanceFilter('All');
                        setSearchQuery('');
                      }}
                      className="h-8 border-border bg-card text-xs text-foreground hover:bg-accent"
                    >
                      Clear filters
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {visibleTasks.map((task) => {
                  const isEditing = editingTaskId === task.id && editDraft;
                  const isConfirmingDelete = confirmDeleteId === task.id;
                  const hasValidSubject = subjectMap.has(task.subjectId);
                  const subjectName =
                    subjectMap.get(task.subjectId) ?? 'Missing subject';
                  const deadline = getDeadlineInfo(task.dueDate, todayIso);

                  return (
                    <Card
                      key={task.id}
                      className="luminca-glass-card luminca-glass-card-interactive py-4"
                    >
                      <CardContent className="px-5">
                        {isEditing ? (
                          <form
                            onSubmit={(event) =>
                              handleSaveTaskEdit(event, task.id)
                            }
                            noValidate
                            className="luminca-reveal space-y-4"
                          >
                            <div className="flex items-center justify-between border-b border-border pb-2.5">
                              <span className="text-xs font-medium tracking-wide text-[var(--tone-info-text)] uppercase">
                                Editing Task
                              </span>
                            </div>

                            <TaskFormFields
                              idPrefix={`edit-${task.id}`}
                              draft={editDraft}
                              subjects={subjects}
                              error={editError}
                              todayIso={todayIso}
                              alarmVolume={alarmVolume}
                              onChange={(nextDraft) => {
                                setEditDraft(nextDraft);
                                if (editError) {
                                  setEditError(null);
                                }
                              }}
                            />

                            <div className="flex flex-wrap justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={cancelEditingTask}
                                className="border-border bg-card text-muted-foreground hover:bg-muted"
                              >
                                <X className="size-3.5" />
                                <span>Cancel</span>
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                className="bg-[var(--cta-bg)] font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                              >
                                <Check className="size-3.5" />
                                <span>Save Changes</span>
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                            <div className="flex min-w-0 items-stretch gap-3">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'w-1 shrink-0 rounded-full',
                                  IMPORTANCE_ACCENT_BAR[task.importance],
                                )}
                              />
                              <div className="min-w-0 space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  {onToggleTaskCompleted && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onToggleTaskCompleted(task.id)
                                      }
                                      aria-label={
                                        task.completed
                                          ? `Mark ${task.title} pending`
                                          : `Mark ${task.title} completed`
                                      }
                                      aria-pressed={Boolean(task.completed)}
                                      className={cn(
                                        'inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                                        task.completed
                                          ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                          : 'border-border bg-muted text-foreground hover:bg-accent',
                                      )}
                                    >
                                      <CheckCircle2 className="size-3.5" />
                                      <span>
                                        {task.completed ? 'Completed' : 'Complete'}
                                      </span>
                                    </button>
                                  )}
                                  <h3
                                    className={cn(
                                      'text-base font-medium',
                                      task.completed
                                        ? 'text-muted-foreground line-through'
                                        : 'text-foreground',
                                    )}
                                  >
                                    {task.title}
                                  </h3>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[11px] font-medium',
                                      TASK_TYPE_STYLES[task.type],
                                    )}
                                  >
                                    {task.type}
                                  </Badge>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[11px] font-medium',
                                      IMPORTANCE_BADGE_STYLES[task.importance],
                                    )}
                                  >
                                    {task.importance} importance
                                  </Badge>
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                                  <span
                                    className={cn(
                                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1',
                                      hasValidSubject
                                        ? 'border-border bg-muted text-foreground'
                                        : 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/70 text-[var(--tone-warning-text)]',
                                    )}
                                  >
                                    <BookOpen className="size-3.5 text-[var(--tone-info-text)]" />
                                    <span>{subjectName}</span>
                                  </span>

                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'gap-1.5 text-[11px] font-medium',
                                      DEADLINE_TONE_STYLES[deadline.tone],
                                    )}
                                  >
                                    <Calendar className="size-3" />
                                    <span>{deadline.label}</span>
                                    <span className="font-mono opacity-80">
                                      ({task.dueDate})
                                    </span>
                                  </Badge>

                                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-foreground tabular-nums">
                                    <Clock className="size-3.5 text-[var(--tone-info-text)]" />
                                    <span>{task.estimatedMinutes} min</span>
                                  </span>
                                  {task.startTime && (
                                    <Badge
                                      variant="outline"
                                      className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/60 font-mono text-[11px] font-medium text-[var(--tone-info-text)] tabular-nums"
                                    >
                                      Starts {task.startTime}
                                    </Badge>
                                  )}
                                  {task.category && (
                                    <Badge
                                      variant="outline"
                                      className="border-border bg-muted/60 text-[11px] font-medium text-muted-foreground"
                                    >
                                      {task.category}
                                    </Badge>
                                  )}
                                  {task.createdAt && (
                                    <span className="font-mono text-[11px] text-muted-foreground">
                                      Added {task.createdAt.slice(0, 10)}
                                    </span>
                                  )}
                                </div>
                                {task.description && (
                                  <p className="text-xs leading-relaxed text-muted-foreground">
                                    {task.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {isConfirmingDelete ? (
                                <div className="luminca-reveal flex flex-wrap items-center gap-2">
                                  <Button
                                    type="button"
                                    size="xs"
                                    onClick={() => handleConfirmDelete(task.id)}
                                    className="h-8 bg-destructive px-3 text-destructive-foreground hover:opacity-90"
                                  >
                                    Confirm Delete
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="h-8 border-border bg-card px-3 text-muted-foreground hover:bg-muted"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <>
                                  {onPostponeTask && !task.completed && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="xs"
                                      onClick={() => onPostponeTask(task.id)}
                                      className="h-8 border-border bg-muted px-2.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                                    >
                                      <CalendarPlus className="size-3" />
                                      <span>+1d</span>
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={() => startEditingTask(task)}
                                    className="h-8 border-border bg-muted px-3 text-foreground hover:bg-accent"
                                  >
                                    <Pencil className="size-3" />
                                    <span>Edit</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={() => {
                                      setEditingTaskId(null);
                                      setConfirmDeleteId(task.id);
                                    }}
                                    className="h-8 border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/45 px-3 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                                  >
                                    <Trash2 className="size-3" />
                                    <span>Delete</span>
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                        {!isEditing &&
                          task.timerEnabled &&
                          onStartOrResumeTimer &&
                          onPauseTimer &&
                          onResetTimer &&
                          onRestartTimer && (
                            <TaskTimerControls
                              task={task}
                              nowMs={nowMs}
                              isAlarmRinging={ringingTaskId === task.id}
                              defaultAlarmSound={defaultAlarmSound}
                              onStartOrResume={onStartOrResumeTimer}
                              onPause={onPauseTimer}
                              onReset={onResetTimer}
                              onRestart={onRestartTimer}
                              onStopAlarm={onStopAlarm}
                              onMarkComplete={onToggleTaskCompleted}
                            />
                          )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
        </>
      )}
    </div>
  );
}
