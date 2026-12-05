import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Info,
  ListOrdered,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { ChromaticButton } from '@/components/chromatic-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { generateDailyPlan, validateAvailableMinutes } from '@/lib/planner';
import { getTodayIsoDate } from '@/lib/tasks';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  DailyPlan,
  StudySessionKind,
  StudySessionRecord,
  Subject,
  ThemeId,
} from '@/types/study';

interface DailyPlanViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  plan: DailyPlan;
  sessions?: StudySessionRecord[];
  themeId?: ThemeId;
  onUpdatePlan: (nextPlan: DailyPlan) => void;
  onLogSession?: (input: {
    subjectId: string;
    taskId?: string | null;
    title: string;
    minutes: number;
    kind: StudySessionKind;
    dateIso?: string;
    startTime?: string | null;
    endTime?: string | null;
    completed?: boolean;
    markTaskDone?: boolean;
  }) => void;
  onUpdateSessions?: (nextSessions: StudySessionRecord[], removedId?: string) => void;
  onPlanGenerationStart?: () => void;
  onPlanGenerationError?: () => void;
  onNavigate: (view: AppView) => void;
}

const PRESET_MINUTES = [30, 60, 90, 120] as const;

export function DailyPlanView({
  subjects,
  tasks,
  plan,
  sessions = [],
  themeId,
  onUpdatePlan,
  onLogSession,
  onUpdateSessions,
  onPlanGenerationStart,
  onPlanGenerationError,
  onNavigate,
}: DailyPlanViewProps) {
  const themeDef = useMemo(() => resolveThemeDefinition(themeId), [themeId]);
  const [minutesInput, setMinutesInput] = useState<string>(() =>
    plan.availableMinutes > 0 ? String(plan.availableMinutes) : '120',
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const [logSubjectId, setLogSubjectId] = useState<string>(
    () => subjects[0]?.id ?? '',
  );
  const [logTitle, setLogTitle] = useState('');
  const [logMinutes, setLogMinutes] = useState('30');
  const [logDate, setLogDate] = useState(() => getTodayIsoDate());
  const [logStartTime, setLogStartTime] = useState('16:00');
  const [logEndTime, setLogEndTime] = useState('16:30');
  const [logCompleted, setLogCompleted] = useState(true);
  const [logKind, setLogKind] = useState<'study' | 'revision'>('study');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [loggedConfirm, setLoggedConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === logSubjectId)) {
      setLogSubjectId(subjects[0].id);
    }
  }, [subjects, logSubjectId]);

  useEffect(() => {
    if (plan.availableMinutes > 0) {
      setMinutesInput(String(plan.availableMinutes));
    }
  }, [plan.availableMinutes]);

  const subjectMap = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects],
  );

  const taskMap = useMemo(
    () => new Map(tasks.map((task) => [task.id, task])),
    [tasks],
  );

  const visibleItems = useMemo(
    () =>
      plan.items.filter((item) => taskMap.has(item.taskId)),
    [plan.items, taskMap],
  );

  const visibleUnscheduled = useMemo(
    () =>
      plan.unscheduledTasks.filter((entry) => taskMap.has(entry.taskId)),
    [plan.unscheduledTasks, taskMap],
  );

  const remainingMinutes = Math.max(
    0,
    plan.availableMinutes - plan.totalAllocatedMinutes,
  );
  const allocationPercent =
    plan.availableMinutes > 0
      ? Math.min(
          100,
          Math.round((plan.totalAllocatedMinutes / plan.availableMinutes) * 100),
        )
      : 0;

  function runPlanGeneration(minutes: number) {
    onPlanGenerationStart?.();
    try {
      const nextPlan = generateDailyPlan({
        subjects,
        tasks,
        availableMinutes: minutes,
      });
      onUpdatePlan(nextPlan);
    } catch {
      onPlanGenerationError?.();
    }
  }

  function handleGenerateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateAvailableMinutes(minutesInput);
    if (!validation.ok) {
      setInputError(validation.error);
      onPlanGenerationError?.();
      return;
    }

    if (tasks.length === 0) {
      onPlanGenerationError?.();
      return;
    }

    setInputError(null);
    runPlanGeneration(validation.minutes);
  }

  function handleCustomSessionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!logSubjectId) {
      setLogError('Select a subject first.');
      return;
    }
    const mins = Number(logMinutes.trim());
    if (!Number.isFinite(mins) || !Number.isInteger(mins) || mins <= 0) {
      setLogError('Session duration must be a positive whole number of minutes.');
      return;
    }
    const subjectName = subjectMap.get(logSubjectId) ?? 'Study';
    const finalTitle =
      logTitle.trim() ||
      `${subjectName} ${logKind === 'revision' ? 'Revision' : 'Study Session'}`;

    if (editingSessionId && onUpdateSessions) {
      onUpdateSessions(
        sessions.map((s) =>
          s.id === editingSessionId
            ? {
                ...s,
                subjectId: logSubjectId,
                title: finalTitle,
                minutes: mins,
                kind: logKind,
                dateIso: logDate || getTodayIsoDate(),
                startTime: logStartTime || null,
                endTime: logEndTime || null,
                completed: logCompleted,
              }
            : s,
        ),
      );
      setEditingSessionId(null);
      setLogTitle('');
      setLogError(null);
      setLoggedConfirm(`Updated session "${finalTitle}".`);
      return;
    }

    if (!onLogSession) return;
    onLogSession({
      subjectId: logSubjectId,
      title: finalTitle,
      minutes: mins,
      kind: logKind,
      dateIso: logDate || getTodayIsoDate(),
      startTime: logStartTime || null,
      endTime: logEndTime || null,
      completed: logCompleted,
    });
    setLogTitle('');
    setLogError(null);
    setLoggedConfirm(`Logged ${mins}m ${logKind} session for ${subjectName}.`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-xs text-[var(--tone-info-text)]"
          >
            Must-Have Group 3 · Daily Plan
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Available Time &amp; Daily Plan
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter how many minutes you have today to generate a deterministic
            study sequence within your time limit.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onNavigate('tasks')}
          className="h-9 w-fit border-border bg-card px-3.5 text-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Tasks</span>
        </Button>
      </div>

      {/* Time Budget & Generate Card */}
      <Card className="luminca-glass-card">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-foreground">
            <SlidersHorizontal className="size-4 text-[var(--tone-info-text)]" />
            <span>Study Time Budget</span>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Rule-based scoring: 40% deadline urgency, 25% importance, 25%
            subject topic confidence, and 10% duration suitability.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleGenerateSubmit} noValidate className="space-y-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
                <div className="w-full space-y-1.5 sm:max-w-[220px]">
                  <label
                    htmlFor="available-minutes-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Available minutes today
                  </label>
                  <input
                    id="available-minutes-input"
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={minutesInput}
                    onChange={(event) => {
                      setMinutesInput(event.target.value);
                      if (inputError) {
                        setInputError(null);
                      }
                    }}
                    placeholder="120"
                    aria-invalid={Boolean(inputError)}
                    className="luminca-input h-11 w-full rounded-lg px-3.5 font-mono text-base tabular-nums placeholder:text-muted-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-muted-foreground">
                    Quick presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_MINUTES.map((preset) => {
                      const isActive = minutesInput.trim() === String(preset);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setMinutesInput(String(preset));
                            setInputError(null);
                          }}
                          className={cn(
                            'h-11 cursor-pointer rounded-lg border px-3.5 font-mono text-xs font-medium tabular-nums transition-all duration-200',
                            isActive
                              ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                              : 'border-border bg-muted text-muted-foreground hover:border-[var(--ring)] hover:bg-accent hover:text-foreground',
                          )}
                        >
                          {preset}m
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <ChromaticButton
                type="submit"
                disabled={tasks.length === 0}
                color={themeDef.isDark ? '#0284c7' : themeDef.preview.text}
                color2={themeDef.charts.series[0]}
                color3={themeDef.charts.series[2]}
                borderRadius={18}
                intensity={0.95}
                entrance="none"
                className="h-11 min-h-[44px] w-full cursor-pointer px-6 text-sm font-medium text-white transition-transform duration-200 motion-safe:active:scale-[0.985] sm:w-auto"
              >
                <span>
                  {plan.generatedAt
                    ? 'Regenerate Daily Plan'
                    : 'Generate Daily Plan'}
                </span>
                <ArrowRight className="size-4" />
              </ChromaticButton>
            </div>

            {inputError && (
              <p
                role="alert"
                className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/70 px-3 py-2 text-xs text-[var(--tone-danger-text)]"
              >
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{inputError}</span>
              </p>
            )}
          </form>

          {/* Time Budget Summary Bar */}
          {plan.generatedAt && (
            <div className="luminca-reveal space-y-3 rounded-xl border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)]/65 p-4">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Total Available</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                    {plan.availableMinutes} min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Total Allocated</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-[var(--tone-info-text)] tabular-nums">
                    {plan.totalAllocatedMinutes} min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Remaining Time</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-[var(--tone-success-text)] tabular-nums">
                    {remainingMinutes} min
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--chart-1)] to-[var(--chart-3)] transition-all duration-300"
                    style={{ width: `${allocationPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {allocationPercent}% of available study time allocated
                  </span>
                  <span className="font-mono tabular-nums">
                    {plan.totalAllocatedMinutes} / {plan.availableMinutes} min
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Missing Tasks Empty State */}
      {tasks.length === 0 ? (
        <Card className="luminca-glass-card">
          <CardContent className="py-4">
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]">
                <ClipboardList className="size-5" />
              </div>
              <div className="max-w-md space-y-1.5">
                <p className="text-sm font-medium text-foreground">
                  {subjects.length === 0
                    ? 'Add subjects and academic tasks first'
                    : 'Add academic tasks to generate a daily plan'}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {subjects.length === 0
                    ? 'Start by adding your subjects and topic confidence, then capture upcoming tasks with due dates and durations.'
                    : 'Your subjects are ready. Add at least one assignment, quiz, or study task so LUMINCA can prioritise your study queue.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {subjects.length === 0 ? (
                  <Button
                    type="button"
                    onClick={() => onNavigate('subjects')}
                    className="h-10 bg-[var(--cta-bg)] px-5 font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    Go to Subjects
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="h-10 bg-[var(--cta-bg)] px-5 font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    Go to Academic Tasks
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : !plan.generatedAt ? (
        <Card className="luminca-glass-card">
          <CardContent className="py-4">
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]">
                <ListOrdered className="size-5" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Ready to build today&apos;s study plan
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  You have {tasks.length}{' '}
                  {tasks.length === 1 ? 'task' : 'tasks'} saved. Confirm your
                  available minutes above and click{' '}
                  <span className="font-medium text-foreground">
                    Generate Daily Plan
                  </span>
                  .
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="luminca-reveal space-y-6">
          {/* Ordered Study Plan */}
          <section aria-labelledby="ordered-plan-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="ordered-plan-heading"
                className="text-base font-semibold text-foreground sm:text-lg"
              >
                Prioritised Study Sequence
              </h2>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {visibleItems.length}{' '}
                {visibleItems.length === 1 ? 'activity' : 'activities'} scheduled
              </span>
            </div>

            {visibleItems.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-3">
                  <div className="rounded-xl border border-dashed border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/55 p-5 text-xs leading-relaxed text-[var(--tone-warning-text)]">
                    No saved tasks fit within your {plan.availableMinutes}-minute
                    budget without splitting work. Increase your available
                    minutes or review the unscheduled tasks below.
                  </div>
                </CardContent>
              </Card>
            ) : (
              <ol className="space-y-3">
                {visibleItems.map((item, index) => {
                  const task = taskMap.get(item.taskId);
                  if (!task) return null;

                  const subjectName =
                    subjectMap.get(task.subjectId) ?? 'Unknown subject';
                  const isFirst = index === 0;

                  return (
                    <li key={item.taskId}>
                      <Card
                        className={cn(
                          'luminca-glass-card-interactive py-5',
                          isFirst
                            ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/55 shadow-[0_14px_34px_rgba(37,61,102,0.08)]'
                            : 'luminca-glass-card',
                        )}
                      >
                        <CardContent className="space-y-3.5 px-5">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-3">
                              <span
                                className={cn(
                                  'flex size-8 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-semibold tabular-nums',
                                  isFirst
                                    ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                                    : 'border-border bg-muted text-foreground',
                                )}
                              >
                                {index + 1}
                              </span>

                              <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  {isFirst && (
                                    <Badge className="border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[11px] font-medium text-[var(--tone-info-text)] hover:bg-[var(--tone-info-bg)]">
                                      <CheckCircle2 className="size-3" />
                                      <span>Recommended Next</span>
                                    </Badge>
                                  )}
                                  <Badge
                                    variant="outline"
                                    className="border-border bg-muted text-[11px] text-muted-foreground"
                                  >
                                    {task.type}
                                  </Badge>
                                </div>

                                <h3 className="text-base font-semibold text-foreground sm:text-lg">
                                  {task.title}
                                </h3>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <span className="inline-flex items-center gap-1.5 text-foreground">
                                    <BookOpen className="size-3.5 text-[var(--tone-info-text)]" />
                                    <span>{subjectName}</span>
                                  </span>
                                  <span className="text-muted-foreground">·</span>
                                  <span className="font-mono text-muted-foreground">
                                    Due {task.dueDate}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 self-start">
                              <Badge
                                variant="outline"
                                className="border-border bg-muted font-mono text-xs text-muted-foreground tabular-nums"
                              >
                                Score {item.priorityScore}
                              </Badge>
                              <Badge
                                variant="secondary"
                                className="gap-1 border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-3 py-1 font-mono text-xs font-medium text-[var(--tone-info-text)] tabular-nums"
                              >
                                <Clock className="size-3.5 text-[var(--tone-info-text)]" />
                                <span>{item.allocatedMinutes} min</span>
                              </Badge>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                                Priority factors:
                              </span>
                              {item.reasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                                >
                                  {reason}
                                </span>
                              ))}
                            </div>

                            {onLogSession && (
                              <Button
                                type="button"
                                size="xs"
                                onClick={() =>
                                  onLogSession({
                                    subjectId: task.subjectId,
                                    taskId: task.id,
                                    title: task.title,
                                    minutes: item.allocatedMinutes,
                                    kind:
                                      task.type === 'Assignment'
                                        ? 'assignment'
                                        : task.type === 'Quiz'
                                          ? 'quiz'
                                          : 'study',
                                    markTaskDone: true,
                                  })
                                }
                                className="h-8 border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-3 text-xs font-medium text-[var(--tone-success-text)] hover:opacity-90"
                              >
                                <CheckCircle2 className="size-3.5" />
                                <span>Mark Block Complete (+XP)</span>
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Unscheduled / Skipped Tasks */}
          {visibleUnscheduled.length > 0 && (
            <section
              aria-labelledby="unscheduled-heading"
              className="space-y-3"
            >
              <div className="flex items-center gap-2">
                <Info className="size-4 text-muted-foreground" />
                <h2
                  id="unscheduled-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Not Scheduled Within Today&apos;s Budget (
                  {visibleUnscheduled.length})
                </h2>
              </div>

              <div className="space-y-2">
                {visibleUnscheduled.map((entry) => {
                  const task = taskMap.get(entry.taskId);
                  if (!task) return null;
                  const subjectName =
                    subjectMap.get(task.subjectId) ?? 'Unknown subject';

                  return (
                    <div
                      key={entry.taskId}
                      className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {subjectName} · {task.type} ·{' '}
                          <span className="font-mono tabular-nums">
                            {task.estimatedMinutes} min
                          </span>
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[var(--tone-warning-text)]">
                        {entry.reason}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Manual Study / Revision Session Logger */}
      {subjects.length > 0 && onLogSession && (
        <Card className="luminca-glass-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Play className="size-4 text-[var(--tone-success-text)]" />
              <span>Log Completed Study or Revision Session</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Record completed study blocks directly to update XP, streaks,
              analytics, and your weekly report.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <form
              onSubmit={handleCustomSessionSubmit}
              noValidate
              className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
            >
              <div className="space-y-1 sm:col-span-3">
                <label
                  htmlFor="session-subject-select"
                  className="block text-xs font-medium text-foreground"
                >
                  Subject
                </label>
                <select
                  id="session-subject-select"
                  value={logSubjectId}
                  onChange={(e) => setLogSubjectId(e.target.value)}
                  className="luminca-input h-9 w-full rounded-lg px-2.5 text-xs"
                >
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 sm:col-span-4">
                <label
                  htmlFor="session-title-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Session focus
                </label>
                <input
                  id="session-title-input"
                  type="text"
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  placeholder="e.g. Calculus practice problems"
                  className="luminca-input h-9 w-full rounded-lg px-2.5 text-xs placeholder:text-muted-foreground"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="session-minutes-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Minutes
                </label>
                <input
                  id="session-minutes-input"
                  type="number"
                  min={1}
                  step={1}
                  value={logMinutes}
                  onChange={(e) => {
                    setLogMinutes(e.target.value);
                    if (logError) setLogError(null);
                  }}
                  className="luminca-input h-9 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>

              <div className="space-y-1 sm:col-span-3">
                <label
                  htmlFor="session-date-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Study date
                </label>
                <input
                  id="session-date-input"
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="luminca-input h-9 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>

              <div className="space-y-1 sm:col-span-3">
                <label
                  htmlFor="session-start-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Start time
                </label>
                <input
                  id="session-start-input"
                  type="time"
                  value={logStartTime}
                  onChange={(e) => setLogStartTime(e.target.value)}
                  className="luminca-input h-9 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>

              <div className="space-y-1 sm:col-span-3">
                <label
                  htmlFor="session-end-input"
                  className="block text-xs font-medium text-foreground"
                >
                  End time
                </label>
                <input
                  id="session-end-input"
                  type="time"
                  value={logEndTime}
                  onChange={(e) => setLogEndTime(e.target.value)}
                  className="luminca-input h-9 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>

              <div className="flex items-center gap-2 sm:col-span-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={logCompleted}
                    onChange={(e) => setLogCompleted(e.target.checked)}
                    className="size-4 rounded accent-[var(--cta-bg)]"
                  />
                  <span>Completed</span>
                </label>
                {editingSessionId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingSessionId(null);
                      setLogTitle('');
                    }}
                    className="h-8 px-2.5 text-xs"
                  >
                    Cancel Edit
                  </Button>
                )}
              </div>

              <div className="space-y-1 sm:col-span-3">
                <span className="block text-xs font-medium text-foreground">
                  Type &amp; Action
                </span>
                <div className="flex gap-1.5">
                  <select
                    aria-label="Session kind"
                    value={logKind}
                    onChange={(e) =>
                      setLogKind(e.target.value as 'study' | 'revision')
                    }
                    className="luminca-input h-9 rounded-lg px-2 text-xs"
                  >
                    <option value="study">Study</option>
                    <option value="revision">Revision</option>
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 flex-1 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    {editingSessionId ? 'Save Edit' : 'Log (+XP)'}
                  </Button>
                </div>
              </div>
            </form>

            {logError && (
              <p className="text-xs text-[var(--tone-danger-text)]">{logError}</p>
            )}
            {loggedConfirm && (
              <p className="text-xs font-medium text-[var(--tone-success-text)]">
                {loggedConfirm}
              </p>
            )}

            {sessions.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="text-xs font-medium text-muted-foreground">
                  Study sessions ({sessions.length} total)
                </div>
                <ul className="space-y-1.5">
                  {sessions.slice(0, 8).map((sess) => {
                    const isDone = sess.completed ?? true;
                    return (
                      <li
                        key={sess.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span
                            className={cn(
                              'font-medium',
                              isDone
                                ? 'text-foreground'
                                : 'text-muted-foreground',
                            )}
                          >
                            {sess.title}
                          </span>{' '}
                          <span className="font-normal text-muted-foreground">
                            · {subjectMap.get(sess.subjectId) ?? 'Subject'} (
                            {sess.kind})
                            {sess.startTime && sess.endTime
                              ? ` · ${sess.startTime}–${sess.endTime}`
                              : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[var(--tone-success-text)]">
                            {sess.minutes}m · {sess.dateIso}
                          </span>
                          {onUpdateSessions && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSessions(
                                    sessions.map((item) =>
                                      item.id === sess.id
                                        ? {
                                            ...item,
                                            completed: !(item.completed ?? true),
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className={cn(
                                  'cursor-pointer rounded border px-1.5 py-0.5 text-[10px] font-medium',
                                  isDone
                                    ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                    : 'border-border bg-card text-muted-foreground',
                                )}
                              >
                                {isDone ? 'Done' : 'Planned'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSessionId(sess.id);
                                  setLogSubjectId(sess.subjectId);
                                  setLogTitle(sess.title);
                                  setLogMinutes(String(sess.minutes));
                                  setLogDate(sess.dateIso);
                                  setLogStartTime(sess.startTime ?? '16:00');
                                  setLogEndTime(sess.endTime ?? '16:30');
                                  setLogCompleted(sess.completed ?? true);
                                  setLogKind(
                                    sess.kind === 'revision'
                                      ? 'revision'
                                      : 'study',
                                  );
                                }}
                                className="cursor-pointer rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-foreground hover:bg-accent"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSessions(
                                    sessions.filter((item) => item.id !== sess.id),
                                    sess.id,
                                  )
                                }
                                className="cursor-pointer rounded border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-1.5 py-0.5 text-[10px] text-[var(--tone-danger-text)]"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
