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
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  DailyPlan,
  StudySessionKind,
  StudySessionRecord,
  Subject,
} from '@/types/study';

interface DailyPlanViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  plan: DailyPlan;
  sessions?: StudySessionRecord[];
  onUpdatePlan: (nextPlan: DailyPlan) => void;
  onLogSession?: (input: {
    subjectId: string;
    taskId?: string | null;
    title: string;
    minutes: number;
    kind: StudySessionKind;
    markTaskDone?: boolean;
  }) => void;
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
  onUpdatePlan,
  onLogSession,
  onPlanGenerationStart,
  onPlanGenerationError,
  onNavigate,
}: DailyPlanViewProps) {
  const [minutesInput, setMinutesInput] = useState<string>(() =>
    plan.availableMinutes > 0 ? String(plan.availableMinutes) : '120',
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const [logSubjectId, setLogSubjectId] = useState<string>(
    () => subjects[0]?.id ?? '',
  );
  const [logTitle, setLogTitle] = useState('');
  const [logMinutes, setLogMinutes] = useState('30');
  const [logKind, setLogKind] = useState<'study' | 'revision'>('study');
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
    if (!onLogSession) return;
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
    const finalTitle = logTitle.trim() || `${subjectName} ${logKind === 'revision' ? 'Revision' : 'Study Session'}`;
    onLogSession({
      subjectId: logSubjectId,
      title: finalTitle,
      minutes: mins,
      kind: logKind,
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
            className="border-[#B4CEF0] bg-[#EBF3FD] text-xs text-[#1F3E68]"
          >
            Must-Have Group 3 · Daily Plan
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-[#252A36]">
            Available Time &amp; Daily Plan
          </h1>
          <p className="text-sm text-[#5B6273]">
            Enter how many minutes you have today to generate a deterministic
            study sequence within your time limit.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onNavigate('tasks')}
          className="h-9 w-fit border-[#DFD8CA] bg-[#FFFFFF] px-3.5 text-[#252A36] hover:bg-[#F4F1EA]"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Tasks</span>
        </Button>
      </div>

      {/* Time Budget & Generate Card */}
      <Card className="luminca-glass-card">
        <CardHeader className="border-b border-[#EAE4D9] pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
            <SlidersHorizontal className="size-4 text-[#2E528E]" />
            <span>Study Time Budget</span>
          </CardTitle>
          <CardDescription className="text-xs text-[#5B6273]">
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
                    className="block text-xs font-medium text-[#252A36]"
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
                    className="luminca-input h-11 w-full rounded-lg px-3.5 font-mono text-base tabular-nums placeholder:text-[#8A909E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#5B6273]">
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
                              ? 'border-[#252A36] bg-[#252A36] text-[#FAF8F4]'
                              : 'border-[#DFD8CA] bg-[#F8F6F0] text-[#5B6273] hover:border-[#C7BFae] hover:bg-[#EAE7DF] hover:text-[#252A36]',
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
                color="#252a36"
                color2="#3b66ad"
                color3="#6b95d6"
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
                className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[#F4BCB7] bg-[#FCDAD7]/70 px-3 py-2 text-xs text-[#B4362B]"
              >
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{inputError}</span>
              </p>
            )}
          </form>

          {/* Time Budget Summary Bar */}
          {plan.generatedAt && (
            <div className="luminca-reveal space-y-3 rounded-xl border border-[#EADFA6] bg-[#FCF7DF]/65 p-4">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-[#5B6273]">Total Available</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-[#252A36] tabular-nums">
                    {plan.availableMinutes} min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B6273]">Total Allocated</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-[#1F3E68] tabular-nums">
                    {plan.totalAllocatedMinutes} min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B6273]">Remaining Time</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-[#226042] tabular-nums">
                    {remainingMinutes} min
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE4D9]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#3B66AD] to-[#7AA2DC] transition-all duration-300"
                    style={{ width: `${allocationPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#5B6273]">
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
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-[#DFD8CA] bg-[#F8F6F0] px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[#B4CEF0] bg-[#EBF3FD] text-[#1F3E68]">
                <ClipboardList className="size-5" />
              </div>
              <div className="max-w-md space-y-1.5">
                <p className="text-sm font-medium text-[#252A36]">
                  {subjects.length === 0
                    ? 'Add subjects and academic tasks first'
                    : 'Add academic tasks to generate a daily plan'}
                </p>
                <p className="text-xs leading-relaxed text-[#5B6273]">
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
                    className="h-10 bg-[#252A36] px-5 font-medium text-[#FAF8F4] hover:bg-[#353C4D]"
                  >
                    Go to Subjects
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="h-10 bg-[#252A36] px-5 font-medium text-[#FAF8F4] hover:bg-[#353C4D]"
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
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#DFD8CA] bg-[#F8F6F0] px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-[#B4CEF0] bg-[#EBF3FD] text-[#1F3E68]">
                <ListOrdered className="size-5" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-medium text-[#252A36]">
                  Ready to build today&apos;s study plan
                </p>
                <p className="text-xs leading-relaxed text-[#5B6273]">
                  You have {tasks.length}{' '}
                  {tasks.length === 1 ? 'task' : 'tasks'} saved. Confirm your
                  available minutes above and click{' '}
                  <span className="font-medium text-[#252A36]">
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
                className="text-base font-semibold text-[#252A36] sm:text-lg"
              >
                Prioritised Study Sequence
              </h2>
              <span className="font-mono text-xs text-[#5B6273] tabular-nums">
                {visibleItems.length}{' '}
                {visibleItems.length === 1 ? 'activity' : 'activities'} scheduled
              </span>
            </div>

            {visibleItems.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-3">
                  <div className="rounded-xl border border-dashed border-[#F6D09B] bg-[#FDE6C4]/55 p-5 text-xs leading-relaxed text-[#965710]">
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
                            ? 'border-[#9EC0EC] bg-gradient-to-br from-[#FFFFFF] via-[#F5F9FE] to-[#EBF3FD] shadow-[0_14px_34px_rgba(37,61,102,0.08)]'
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
                                    ? 'border-[#252A36] bg-[#252A36] text-[#FAF8F4]'
                                    : 'border-[#DFD8CA] bg-[#F8F6F0] text-[#252A36]',
                                )}
                              >
                                {index + 1}
                              </span>

                              <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  {isFirst && (
                                    <Badge className="border border-[#9EC0EC] bg-[#D6E4F8] text-[11px] font-medium text-[#1E2D47] hover:bg-[#D6E4F8]">
                                      <CheckCircle2 className="size-3" />
                                      <span>Recommended Next</span>
                                    </Badge>
                                  )}
                                  <Badge
                                    variant="outline"
                                    className="border-[#DFD8CA] bg-[#F8F6F0] text-[11px] text-[#5B6273]"
                                  >
                                    {task.type}
                                  </Badge>
                                </div>

                                <h3 className="text-base font-semibold text-[#252A36] sm:text-lg">
                                  {task.title}
                                </h3>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6273]">
                                  <span className="inline-flex items-center gap-1.5 text-[#252A36]">
                                    <BookOpen className="size-3.5 text-[#2E528E]" />
                                    <span>{subjectName}</span>
                                  </span>
                                  <span className="text-[#B8B1A2]">·</span>
                                  <span className="font-mono text-[#5B6273]">
                                    Due {task.dueDate}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 self-start">
                              <Badge
                                variant="outline"
                                className="border-[#DFD8CA] bg-[#F8F6F0] font-mono text-xs text-[#5B6273] tabular-nums"
                              >
                                Score {item.priorityScore}
                              </Badge>
                              <Badge
                                variant="secondary"
                                className="gap-1 border border-[#B4CEF0] bg-[#EBF3FD] px-3 py-1 font-mono text-xs font-medium text-[#1F3E68] tabular-nums"
                              >
                                <Clock className="size-3.5 text-[#2E528E]" />
                                <span>{item.allocatedMinutes} min</span>
                              </Badge>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE4D9] pt-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mr-1 text-[11px] font-medium text-[#5B6273]">
                                Priority factors:
                              </span>
                              {item.reasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="rounded-md border border-[#E5DFD3] bg-[#F8F6F0] px-2 py-0.5 text-[11px] text-[#5B6273]"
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
                                className="h-8 bg-[#226042] px-3 text-xs font-medium text-white hover:bg-[#1A4B33]"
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
                <Info className="size-4 text-[#5B6273]" />
                <h2
                  id="unscheduled-heading"
                  className="text-sm font-semibold text-[#252A36]"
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
                      className="flex flex-col gap-1.5 rounded-xl border border-[#EAE4D9] bg-[#F8F6F0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#252A36]">
                          {task.title}
                        </p>
                        <p className="text-xs text-[#5B6273]">
                          {subjectName} · {task.type} ·{' '}
                          <span className="font-mono tabular-nums">
                            {task.estimatedMinutes} min
                          </span>
                        </p>
                      </div>
                      <span className="text-xs font-medium text-[#965710]">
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
          <CardHeader className="border-b border-[#EAE4D9] pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
              <Play className="size-4 text-[#226042]" />
              <span>Log Completed Study or Revision Session</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#5B6273]">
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
                  className="block text-xs font-medium text-[#252A36]"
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
                  className="block text-xs font-medium text-[#252A36]"
                >
                  Session focus
                </label>
                <input
                  id="session-title-input"
                  type="text"
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  placeholder="e.g. Calculus practice problems"
                  className="luminca-input h-9 w-full rounded-lg px-2.5 text-xs placeholder:text-[#8A909E]"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="session-minutes-input"
                  className="block text-xs font-medium text-[#252A36]"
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
                <span className="block text-xs font-medium text-[#252A36]">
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
                    className="h-9 flex-1 bg-[#252A36] px-3 text-xs text-[#FAF8F4] hover:bg-[#353C4D]"
                  >
                    Log (+XP)
                  </Button>
                </div>
              </div>
            </form>

            {logError && (
              <p className="text-xs text-[#B4362B]">{logError}</p>
            )}
            {loggedConfirm && (
              <p className="text-xs font-medium text-[#226042]">
                {loggedConfirm}
              </p>
            )}

            {sessions.length > 0 && (
              <div className="space-y-2 border-t border-[#EAE4D9] pt-3">
                <div className="text-xs font-medium text-[#5B6273]">
                  Recent completed sessions ({sessions.length} total)
                </div>
                <ul className="space-y-1.5">
                  {sessions.slice(0, 4).map((sess) => (
                    <li
                      key={sess.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EAE4D9] bg-[#F8F6F0] px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[#252A36]">
                        {sess.title}{' '}
                        <span className="font-normal text-[#5B6273]">
                          · {subjectMap.get(sess.subjectId) ?? 'Subject'} (
                          {sess.kind})
                        </span>
                      </span>
                      <span className="font-mono text-[#226042]">
                        {sess.minutes}m · {sess.dateIso}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
