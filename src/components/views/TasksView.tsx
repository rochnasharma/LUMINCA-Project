import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Flag,
  Keyboard,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Timer,
  Trash2,
} from 'lucide-react';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { TaskTimerControls } from '@/components/tasks/TaskTimerControls';
import { AssignmentsExamsPanel } from '@/components/views/AssignmentsExamsPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import {
  resolveAlarmSound,
  resolveAlarmVolume,
} from '@/lib/sound';
import {
  addTask,
  deleteTask,
  filterTasks,
  formatDisplayDate,
  formatDisplayTime12h,
  getDeadlineInfo,
  getTodayIsoDate,
  sortTasks,
  summarizeTasks,
  TASK_SORT_OPTIONS,
  type TaskImportanceFilter,
  type TaskInput,
  type TaskSortOption,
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
  onFocusInStudyTimer?: (taskId: string) => void;
  timeSpentByTaskId?: ReadonlyMap<string, number>;
  syncingTasks?: boolean;
}

const IMPORTANCE_FILTERS: readonly TaskImportanceFilter[] = [
  'All',
  'High',
  'Medium',
  'Low',
];

const PRIORITY_BADGE_STYLES: Record<ImportanceLevel, string> = {
  High: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  Medium:
    'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  Low: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
};

const IMPORTANCE_ACCENT_BAR: Record<ImportanceLevel, string> = {
  High: 'bg-[var(--destructive)]',
  Medium: 'bg-[var(--chart-4)]',
  Low: 'bg-[var(--chart-2)]',
};

const DEADLINE_TONE_STYLES = {
  overdue:
    'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  today:
    'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  soon: 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
  upcoming: 'border-border bg-muted text-muted-foreground',
} as const;

const TASK_TYPE_STYLES: Record<TaskType, string> = {
  Assignment:
    'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
  Quiz: 'border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]',
  'Study Task':
    'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
};

function formatStudyLoad(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0 min';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

function createEmptyModalDraft(
  defaultSubjectId: string,
  defaultAlarmSound?: AlarmSoundId,
): TaskInput {
  return {
    title: '',
    description: '',
    subjectId: defaultSubjectId,
    type: 'Assignment',
    category: 'General',
    dueDate: '',
    startTime: '',
    estimatedMinutes: '45',
    importance: 'Medium',
    timerEnabled: false,
    timerDurationMinutes: '25',
    timerAlarmSound: resolveAlarmSound(defaultAlarmSound),
  };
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
  onFocusInStudyTimer,
  timeSpentByTaskId,
  syncingTasks = false,
}: TasksViewProps) {
  const todayIso = getTodayIsoDate();
  const defaultAlarmSound = resolveAlarmSound(soundPrefs?.alarmSound);
  const alarmVolume = resolveAlarmVolume(soundPrefs?.alarmVolume);

  const [activeSection, setActiveSection] = useState<'tasks' | 'assignments-exams'>(
    'tasks',
  );
  const [taskModal, setTaskModal] = useState<{
    mode: 'add' | 'edit';
    taskId?: string;
    draft: TaskInput;
  } | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importanceFilter, setImportanceFilter] =
    useState<TaskImportanceFilter>('All');
  const [sortBy, setSortBy] = useState<TaskSortOption>('due-date-asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [completedOpen, setCompletedOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!saveBanner) return;
    const t = window.setTimeout(() => setSaveBanner(null), 3200);
    return () => window.clearTimeout(t);
  }, [saveBanner]);

  const subjectMap = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects],
  );

  const openAddModal = useCallback(() => {
    if (subjects.length === 0) return;
    setConfirmDeleteId(null);
    setTaskModal({
      mode: 'add',
      draft: createEmptyModalDraft(subjects[0]?.id ?? '', defaultAlarmSound),
    });
  }, [subjects, defaultAlarmSound]);

  function openEditModal(task: AcademicTask) {
    setConfirmDeleteId(null);
    const validSubjectId = subjectMap.has(task.subjectId)
      ? task.subjectId
      : (subjects[0]?.id ?? '');
    setTaskModal({
      mode: 'edit',
      taskId: task.id,
      draft: {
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
        timerAlarmSound: resolveAlarmSound(
          task.timerAlarmSound ?? defaultAlarmSound,
        ),
      },
    });
  }

  // Global keyboard shortcut: press "N" inside TasksView to open Add Task Modal cleanly
  useEffect(() => {
    if (activeSection !== 'tasks' || subjects.length === 0) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (taskModal) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        openAddModal();
      } else if (event.key === 'Escape' && confirmDeleteId) {
        setConfirmDeleteId(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSection, subjects.length, taskModal, confirmDeleteId, openAddModal]);

  const activeTasksRaw = useMemo(
    () => tasks.filter((t) => !t.completed),
    [tasks],
  );
  const completedTasksRaw = useMemo(
    () => tasks.filter((t) => Boolean(t.completed)),
    [tasks],
  );

  const sortedActiveTasks = useMemo(
    () => sortTasks(activeTasksRaw, sortBy),
    [activeTasksRaw, sortBy],
  );
  const sortedCompletedTasks = useMemo(
    () => sortTasks(completedTasksRaw, sortBy),
    [completedTasksRaw, sortBy],
  );

  const visibleActiveTasks = useMemo(
    () =>
      filterTasks(
        sortedActiveTasks,
        importanceFilter,
        searchQuery,
        subjectMap,
      ),
    [sortedActiveTasks, importanceFilter, searchQuery, subjectMap],
  );
  const visibleCompletedTasks = useMemo(
    () =>
      filterTasks(
        sortedCompletedTasks,
        importanceFilter,
        searchQuery,
        subjectMap,
      ),
    [sortedCompletedTasks, importanceFilter, searchQuery, subjectMap],
  );

  const taskSummary = useMemo(
    () => summarizeTasks(activeTasksRaw, todayIso),
    [activeTasksRaw, todayIso],
  );

  function handleModalSubmit(draft: TaskInput): { ok: boolean; error?: string } {
    if (!taskModal) return { ok: false, error: 'Modal state missing.' };

    if (taskModal.mode === 'add') {
      const result = addTask(tasks, subjects, draft);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      onUpdateTasks(result.tasks);
      setSaveBanner(`Added "${draft.title.trim()}" cleanly.`);
      return { ok: true };
    }

    if (!taskModal.taskId) {
      return { ok: false, error: 'Task not found.' };
    }
    const result = updateTask(tasks, subjects, taskModal.taskId, draft);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    onUpdateTasks(result.tasks);
    setSaveBanner(`Saved changes to "${draft.title.trim()}".`);
    return { ok: true };
  }

  function handleConfirmDelete(taskId: string) {
    const result = deleteTask(tasks, taskId);
    if (result.ok) {
      onUpdateTasks(result.tasks);
      setConfirmDeleteId(null);
      if (taskModal?.taskId === taskId) {
        setTaskModal(null);
      }
    }
  }

  function renderTaskCard(task: AcademicTask, isCompletedSection: boolean) {
    const isConfirmingDelete = confirmDeleteId === task.id;
    const hasValidSubject = subjectMap.has(task.subjectId);
    const subjectName = subjectMap.get(task.subjectId) ?? 'Missing subject';
    const deadline = getDeadlineInfo(task.dueDate, todayIso, Boolean(task.completed));
    const formattedDate = formatDisplayDate(task.dueDate);
    const formattedTime = formatDisplayTime12h(task.startTime);

    return (
      <Card
        key={task.id}
        className={cn(
          'luminca-glass-card luminca-glass-card-interactive py-4 transition-all duration-200',
          isCompletedSection && 'opacity-85',
        )}
      >
        <CardContent className="px-4 sm:px-5">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-start md:justify-between">
            <div className="flex min-w-0 items-stretch gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  'w-1 shrink-0 rounded-full',
                  IMPORTANCE_ACCENT_BAR[task.importance],
                )}
              />

              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {onToggleTaskCompleted && (
                    <button
                      type="button"
                      onClick={() => onToggleTaskCompleted(task.id)}
                      aria-label={
                        task.completed
                          ? `Restore ${task.title} to active tasks`
                          : `Mark ${task.title} completed`
                      }
                      aria-pressed={Boolean(task.completed)}
                      className={cn(
                        'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-all',
                        task.completed
                          ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                          : 'border-border bg-muted text-foreground hover:bg-accent',
                      )}
                    >
                      {task.completed ? (
                        <>
                          <RotateCcw className="size-3.5" />
                          <span>Restore</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-3.5" />
                          <span>Complete</span>
                        </>
                      )}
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
                      'gap-1 text-[11px] font-semibold',
                      PRIORITY_BADGE_STYLES[task.importance],
                    )}
                  >
                    <Flag className="size-2.5" />
                    <span>{task.importance} Priority</span>
                  </Badge>

                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[11px] font-medium',
                      TASK_TYPE_STYLES[task.type],
                    )}
                  >
                    {task.type}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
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

                  {/* Relative Countdown Badge (never shows overdue on completed tasks) */}
                  {!task.completed ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        'gap-1.5 text-[11px] font-medium',
                        DEADLINE_TONE_STYLES[deadline.tone],
                      )}
                    >
                      <Calendar className="size-3" />
                      <span>{deadline.label}</span>
                      <span className="font-mono opacity-85">
                        ({formattedDate || task.dueDate})
                      </span>
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="gap-1.5 border-border bg-muted/60 text-[11px] font-medium text-muted-foreground"
                    >
                      <Calendar className="size-3" />
                      <span>Due {formattedDate || task.dueDate}</span>
                    </Badge>
                  )}

                  {formattedTime && (
                    <Badge
                      variant="outline"
                      className="gap-1 border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/60 font-mono text-[11px] font-medium text-[var(--tone-info-text)] tabular-nums"
                    >
                      <Clock className="size-3" />
                      <span>{formattedTime}</span>
                    </Badge>
                  )}

                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-foreground tabular-nums">
                    <Clock className="size-3.5 text-[var(--tone-info-text)]" />
                    <span>{task.estimatedMinutes} min</span>
                  </span>

                  {(timeSpentByTaskId?.get(task.id) ?? 0) > 0 && (
                    <Badge
                      variant="outline"
                      className="gap-1 border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/60 font-mono text-[11px] font-medium text-[var(--tone-success-text)] tabular-nums"
                    >
                      <Timer className="size-3" />
                      <span>{timeSpentByTaskId!.get(task.id)}m focused</span>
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
                </div>

                {task.description && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {task.description}
                  </p>
                )}
              </div>
            </div>

            {/* Always-Visible Row Actions (ISS-07) */}
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {isConfirmingDelete ? (
                <div className="luminca-reveal flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => handleConfirmDelete(task.id)}
                    className="h-9 bg-destructive px-3 text-destructive-foreground hover:opacity-90"
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setConfirmDeleteId(null)}
                    className="h-9 border-border bg-card px-3 text-muted-foreground hover:bg-muted"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  {onFocusInStudyTimer && !task.completed && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      title="Open in Study Timer"
                      onClick={() => onFocusInStudyTimer(task.id)}
                      className="h-9 border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/65 px-2.5 text-[var(--tone-info-text)] hover:bg-[var(--tone-info-bg)]"
                    >
                      <Timer className="size-3.5" />
                      <span>Focus Timer</span>
                    </Button>
                  )}
                  {onPostponeTask && !task.completed && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      title="Postpone deadline by 1 day"
                      onClick={() => onPostponeTask(task.id)}
                      className="h-9 border-border bg-card/85 px-2.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <CalendarPlus className="size-3.5" />
                      <span>+1d</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-label="Edit Task"
                    title="Edit Task"
                    onClick={() => openEditModal(task)}
                    className="h-9 border-border bg-card/90 px-3 text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <Pencil className="size-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-label={`Delete ${task.title}`}
                    title="Delete Task"
                    onClick={() => setConfirmDeleteId(task.id)}
                    className="h-9 border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/45 px-3 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Delete</span>
                  </Button>
                </>
              )}
            </div>
          </div>

          {!isCompletedSection &&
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
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-xs text-[var(--tone-violet-text)]"
            >
              Academic Tasks &amp; Deadlines
            </Badge>
            {syncingTasks && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tone-info-text)]">
                <Loader2 className="size-3 animate-spin" />
                <span>Syncing…</span>
              </span>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Academic Tasks &amp; Due Dates
          </h1>
          <p className="text-sm text-muted-foreground">
            Automatically sorted by deadline urgency, priority, and due time with
            built-in focus timers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShortcutsOpen((prev) => !prev)}
            aria-expanded={shortcutsOpen}
            title="Keyboard shortcuts"
            className="h-9 border-border bg-card px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Keyboard className="size-3.5" />
            <span className="hidden sm:inline">Shortcuts</span>
          </Button>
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
          {subjects.length > 0 && (
            <Button
              type="button"
              size="sm"
              data-sound-effect="modal-open"
              onClick={openAddModal}
              className="h-9 bg-[var(--cta-bg)] px-4 font-semibold text-[var(--cta-fg)] shadow-2xs hover:bg-[var(--cta-hover-bg)]"
            >
              <Plus className="size-4" />
              <span>Add Task</span>
              <kbd className="ml-1 hidden rounded border border-current/25 px-1 font-mono text-[10px] opacity-80 sm:inline">
                N
              </kbd>
            </Button>
          )}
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

      {/* Keyboard Shortcuts Help Panel (ISS-09) */}
      {shortcutsOpen && (
        <div
          role="region"
          aria-label="Keyboard shortcuts help"
          className="luminca-glass-card luminca-reveal flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
        >
          <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
            <span className="font-semibold text-foreground">
              Keyboard Shortcuts:
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                N
              </kbd>
              <span>New Task modal</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                Enter
              </kbd>
              <span>Submit valid form</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                Esc
              </kbd>
              <span>Close active dialog</span>
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Tasks automatically sort by urgency without manual dragging.
          </span>
        </div>
      )}

      {/* Save Confirmation Banner */}
      {saveBanner && (
        <div
          role="status"
          className="luminca-reveal flex items-center gap-2 rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--tone-success-text)]"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{saveBanner}</span>
        </div>
      )}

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
            {completedTasksRaw.length} completed · {subjects.length}{' '}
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
            Remaining Study Load
          </dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
            {formatStudyLoad(taskSummary.totalEstimatedMinutes)}
          </dd>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Across active pending tasks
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
      ) : subjects.length === 0 ? (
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
          {/* Filter, Automatic Sorting & Search Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/90 p-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Filter tasks by priority"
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

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="tasks-sort-select"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"
                >
                  <ArrowUpDown className="size-3.5" />
                  <span className="hidden sm:inline">Sort:</span>
                </label>
                <select
                  id="tasks-sort-select"
                  aria-label="Sort tasks"
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(event.target.value as TaskSortOption)
                  }
                  className="luminca-input h-9 rounded-xl px-2.5 text-xs font-medium"
                >
                  {TASK_SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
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

          {/* Active Tasks Section */}
          <section aria-labelledby="active-tasks-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="active-tasks-heading"
                  className="text-base font-semibold text-foreground sm:text-lg"
                >
                  Active Tasks
                </h2>
                <p className="text-xs text-muted-foreground">
                  Sorted automatically ({
                    TASK_SORT_OPTIONS.find((o) => o.id === sortBy)?.label
                  }).
                </p>
              </div>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {visibleActiveTasks.length} active
              </span>
            </div>

            {activeTasksRaw.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-6">
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted px-6 py-9 text-center">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]">
                      <ClipboardList className="size-5" />
                    </div>
                    <div className="max-w-md space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        {completedTasksRaw.length > 0
                          ? 'All current tasks are completed!'
                          : 'No active tasks yet'}
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Click Add Task or press{' '}
                        <kbd className="rounded border border-border bg-card px-1 font-mono text-[11px]">
                          N
                        </kbd>{' '}
                        to schedule a new task with a mandatory due date and priority.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={openAddModal}
                      className="mt-1 h-9 bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                    >
                      <Plus className="size-3.5" />
                      <span>Add Task</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : visibleActiveTasks.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-5">
                  <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted px-6 py-7 text-center">
                    <p className="text-sm font-medium text-foreground">
                      No active tasks match your current filter
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setImportanceFilter('All');
                        setSearchQuery('');
                      }}
                      className="mt-1 h-8 border-border bg-card text-xs text-foreground hover:bg-accent"
                    >
                      Clear filters
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {visibleActiveTasks.map((task) => renderTaskCard(task, false))}
              </div>
            )}
          </section>

          {/* Collapsible Completed Tasks Drawer (ISS-05) */}
          <section
            aria-labelledby="completed-tasks-drawer-heading"
            className="rounded-2xl border border-border bg-card/75 backdrop-blur-sm"
          >
            <button
              type="button"
              aria-expanded={completedOpen}
              onClick={() => setCompletedOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 sm:px-5"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 text-[var(--tone-success-text)]" />
                <h2
                  id="completed-tasks-drawer-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Completed Tasks
                </h2>
                <Badge
                  variant="outline"
                  className="border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] font-mono text-[11px] font-semibold text-[var(--tone-success-text)] tabular-nums"
                >
                  {completedTasksRaw.length}
                </Badge>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span>{completedOpen ? 'Hide' : 'Show completed'}</span>
                {completedOpen ? (
                  <ChevronUp className="size-4" />
                ) : (
                  <ChevronDown className="size-4" />
                )}
              </span>
            </button>

            {completedOpen && (
              <div className="space-y-3 border-t border-border px-4 py-4 sm:px-5">
                {visibleCompletedTasks.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {completedTasksRaw.length === 0
                      ? 'Completed tasks will appear here so your progress is never lost.'
                      : 'No completed tasks match your current search or priority filter.'}
                  </p>
                ) : (
                  visibleCompletedTasks.map((task) => renderTaskCard(task, true))
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* Responsive Unsaved-Protected Add / Edit Task Modal */}
      {taskModal && (
        <TaskFormModal
          open={Boolean(taskModal)}
          mode={taskModal.mode}
          initialDraft={taskModal.draft}
          subjects={subjects}
          todayIso={todayIso}
          alarmVolume={alarmVolume}
          submitting={syncingTasks}
          onSubmitDraft={handleModalSubmit}
          onClose={() => setTaskModal(null)}
        />
      )}
    </div>
  );
}
