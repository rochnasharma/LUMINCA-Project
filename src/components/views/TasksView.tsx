import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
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
  addTask,
  deleteTask,
  getDeadlineInfo,
  getTodayIsoDate,
  IMPORTANCE_LEVELS,
  isValidIsoDate,
  sortTasksByDeadline,
  TASK_TYPES,
  type TaskInput,
  updateTask,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  ImportanceLevel,
  Subject,
  TaskType,
} from '@/types/study';

interface TasksViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  onUpdateTasks: (nextTasks: AcademicTask[]) => void;
  onNavigate: (view: AppView) => void;
}

const IMPORTANCE_BADGE_STYLES: Record<ImportanceLevel, string> = {
  Low: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
  Medium: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
  High: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
};

const IMPORTANCE_ACTIVE_STYLES: Record<ImportanceLevel, string> = {
  Low: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  Medium: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
  High: 'border-rose-400/50 bg-rose-500/20 text-rose-200',
};

const DEADLINE_TONE_STYLES = {
  overdue: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
  today: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
  soon: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  upcoming: 'border-slate-400/25 bg-[#0A1328] text-slate-300',
} as const;

const TASK_TYPE_STYLES: Record<TaskType, string> = {
  Assignment: 'border-blue-400/35 bg-blue-500/15 text-blue-200',
  Quiz: 'border-indigo-400/35 bg-indigo-500/15 text-indigo-200',
  'Study Task': 'border-sky-400/35 bg-sky-500/15 text-sky-200',
};

function createEmptyDraft(defaultSubjectId: string): TaskInput {
  return {
    title: '',
    subjectId: defaultSubjectId,
    type: 'Assignment',
    dueDate: getTodayIsoDate(),
    estimatedMinutes: '45',
    importance: 'Medium',
  };
}

interface TaskFormFieldsProps {
  idPrefix: string;
  draft: TaskInput;
  subjects: Subject[];
  error: string | null;
  todayIso: string;
  onChange: (nextDraft: TaskInput) => void;
}

function TaskFormFields({
  idPrefix,
  draft,
  subjects,
  error,
  todayIso,
  onChange,
}: TaskFormFieldsProps) {
  const pastDueNotice =
    isValidIsoDate(draft.dueDate) &&
    getDeadlineInfo(draft.dueDate, todayIso).isPastDue;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-title`}
            className="block text-xs font-medium text-slate-300"
          >
            Task name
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
            className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#081024] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-subject`}
            className="block text-xs font-medium text-slate-300"
          >
            Associated subject
          </label>
          <select
            id={`${idPrefix}-subject`}
            value={draft.subjectId}
            onChange={(event) =>
              onChange({ ...draft, subjectId: event.target.value })
            }
            className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#081024] px-3 text-sm text-slate-100 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
          >
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-300">
            Task type
          </span>
          <div
            role="group"
            aria-label="Task type"
            className="inline-flex w-full rounded-lg border border-slate-400/20 bg-[#081024] p-1"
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
                    'flex-1 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                    isSelected
                      ? 'border-sky-400/45 bg-[#16254A] text-sky-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200',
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
            className="block text-xs font-medium text-slate-300"
          >
            Due date
          </label>
          <input
            id={`${idPrefix}-due-date`}
            type="date"
            value={draft.dueDate}
            onChange={(event) =>
              onChange({ ...draft, dueDate: event.target.value })
            }
            aria-invalid={Boolean(error)}
            className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#081024] px-3 font-mono text-sm text-slate-100 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-minutes`}
            className="block text-xs font-medium text-slate-300"
          >
            Estimated duration (minutes)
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
            className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#081024] px-3 font-mono text-sm text-slate-100 tabular-nums placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-slate-300">
          Importance
        </span>
        <div
          role="group"
          aria-label="Task importance"
          className="inline-flex rounded-lg border border-slate-400/20 bg-[#081024] p-1"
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
                  'rounded-md border px-3.5 py-1.5 text-xs font-medium transition-colors',
                  isSelected
                    ? IMPORTANCE_ACTIVE_STYLES[level]
                    : 'border-transparent text-slate-400 hover:text-slate-200',
                )}
              >
                {level}
              </button>
            );
          })}
        </div>
      </div>

      {pastDueNotice && (
        <p className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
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
          className="flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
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
  onUpdateTasks,
  onNavigate,
}: TasksViewProps) {
  const todayIso = getTodayIsoDate();
  const [newTaskDraft, setNewTaskDraft] = useState<TaskInput>(() =>
    createEmptyDraft(subjects[0]?.id ?? ''),
  );
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<TaskInput | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
      ...createEmptyDraft(prev.subjectId || subjects[0]?.id || ''),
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
      subjectId: validSubjectId,
      type: task.type,
      dueDate: task.dueDate,
      estimatedMinutes: String(task.estimatedMinutes),
      importance: task.importance,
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
            className="border-sky-400/30 bg-sky-500/10 text-xs text-sky-300"
          >
            Must-Have Group 2 · Academic Tasks
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Academic Tasks &amp; Due Dates
          </h1>
          <p className="text-sm text-slate-400">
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
            className="border-slate-400/25 bg-[#0C162E] text-slate-200 hover:bg-[#16254A]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Subjects</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigate('plan')}
            className="bg-[#16254A] text-slate-100 hover:bg-[#1F3466]"
          >
            <span>Next: Daily Plan</span>
            <ArrowRight className="size-3.5 text-sky-300" />
          </Button>
        </div>
      </div>

      {/* Missing Subjects Guard */}
      {subjects.length === 0 ? (
        <Card className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md">
          <CardContent className="py-8">
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
                <BookOpen className="size-5" />
              </div>
              <div className="max-w-md space-y-1.5">
                <p className="text-sm font-medium text-slate-100">
                  Add a subject before creating tasks
                </p>
                <p className="text-xs leading-relaxed text-slate-400">
                  Every assignment, quiz, and study task must be linked to one of
                  your subjects. Create your first subject in the Subjects
                  section first.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => onNavigate('subjects')}
                className="bg-sky-400 font-medium text-slate-950 hover:bg-sky-300"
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
          <Card className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md">
            <CardHeader className="border-b border-slate-400/15 pb-4">
              <CardTitle className="flex items-center gap-2 text-base text-slate-100">
                <ClipboardList className="size-4 text-sky-300" />
                <span>Add Academic Task</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-400">
                Capture upcoming coursework with its subject, deadline, study
                minutes, and importance.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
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
                    className="h-10 bg-sky-400 px-5 font-medium text-slate-950 hover:bg-sky-300"
                  >
                    <Plus className="size-4" />
                    <span>Add Task</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Saved Tasks List */}
          <section aria-labelledby="saved-tasks-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="saved-tasks-heading"
                  className="text-base font-semibold text-slate-100 sm:text-lg"
                >
                  Saved Academic Tasks
                </h2>
                <p className="text-xs text-slate-400">
                  Ordered by deadline urgency so upcoming work stays visible.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            {sortedTasks.length === 0 ? (
              <Card className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md">
                <CardContent className="py-8">
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 px-6 py-10 text-center">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
                      <ClipboardList className="size-5" />
                    </div>
                    <div className="max-w-md space-y-1">
                      <p className="text-sm font-medium text-slate-200">
                        No academic tasks saved yet
                      </p>
                      <p className="text-xs leading-relaxed text-slate-400">
                        Add your assignments, quizzes, and study tasks above so
                        LUMINCA can include them in your daily plan.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {sortedTasks.map((task) => {
                  const isEditing = editingTaskId === task.id && editDraft;
                  const isConfirmingDelete = confirmDeleteId === task.id;
                  const hasValidSubject = subjectMap.has(task.subjectId);
                  const subjectName =
                    subjectMap.get(task.subjectId) ?? 'Missing subject';
                  const deadline = getDeadlineInfo(task.dueDate, todayIso);

                  return (
                    <Card
                      key={task.id}
                      className="border-slate-400/15 bg-[#0C162E]/90 py-4 backdrop-blur-md"
                    >
                      <CardContent className="px-5">
                        {isEditing ? (
                          <form
                            onSubmit={(event) =>
                              handleSaveTaskEdit(event, task.id)
                            }
                            noValidate
                            className="space-y-4"
                          >
                            <div className="flex items-center justify-between border-b border-slate-400/15 pb-2.5">
                              <span className="text-xs font-medium tracking-wide text-sky-300 uppercase">
                                Editing Task
                              </span>
                            </div>

                            <TaskFormFields
                              idPrefix={`edit-${task.id}`}
                              draft={editDraft}
                              subjects={subjects}
                              error={editError}
                              todayIso={todayIso}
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
                                className="border-slate-400/25 bg-[#081024] text-slate-300 hover:bg-[#16254A]"
                              >
                                <X className="size-3.5" />
                                <span>Cancel</span>
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                className="bg-sky-400 font-medium text-slate-950 hover:bg-sky-300"
                              >
                                <Check className="size-3.5" />
                                <span>Save Changes</span>
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                            <div className="min-w-0 space-y-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-medium text-slate-100">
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

                              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1',
                                    hasValidSubject
                                      ? 'border-slate-400/15 bg-[#081024] text-slate-200'
                                      : 'border-amber-400/35 bg-amber-500/10 text-amber-200',
                                  )}
                                >
                                  <BookOpen className="size-3.5 text-sky-300" />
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

                                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-400/15 bg-[#081024] px-2.5 py-1 font-mono text-slate-200 tabular-nums">
                                  <Clock className="size-3.5 text-sky-300" />
                                  <span>{task.estimatedMinutes} min</span>
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {isConfirmingDelete ? (
                                <>
                                  <Button
                                    type="button"
                                    size="xs"
                                    onClick={() => handleConfirmDelete(task.id)}
                                    className="h-8 bg-rose-500 px-3 text-white hover:bg-rose-400"
                                  >
                                    Confirm Delete
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="h-8 border-slate-400/25 bg-[#081024] px-3 text-slate-300 hover:bg-[#16254A]"
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={() => startEditingTask(task)}
                                    className="h-8 border-slate-400/20 bg-[#081024] px-3 text-slate-200 hover:bg-[#16254A] hover:text-white"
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
                                    className="h-8 border-rose-400/25 bg-[#081024] px-3 text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
                                  >
                                    <Trash2 className="size-3" />
                                    <span>Delete</span>
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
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
    </div>
  );
}
