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
import type { AcademicTask, AppView, DailyPlan, Subject } from '@/types/study';

interface DailyPlanViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  plan: DailyPlan;
  onUpdatePlan: (nextPlan: DailyPlan) => void;
  onPlanGenerationStart?: () => void;
  onPlanGenerationError?: () => void;
  onNavigate: (view: AppView) => void;
}

const PRESET_MINUTES = [30, 60, 90, 120] as const;

export function DailyPlanView({
  subjects,
  tasks,
  plan,
  onUpdatePlan,
  onPlanGenerationStart,
  onPlanGenerationError,
  onNavigate,
}: DailyPlanViewProps) {
  const [minutesInput, setMinutesInput] = useState<string>(() =>
    plan.availableMinutes > 0 ? String(plan.availableMinutes) : '120',
  );
  const [inputError, setInputError] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-sky-400/30 bg-sky-500/10 text-xs text-sky-300"
          >
            Must-Have Group 3 · Daily Plan
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Available Time &amp; Daily Plan
          </h1>
          <p className="text-sm text-slate-400">
            Enter how many minutes you have today to generate a deterministic
            study sequence within your time limit.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onNavigate('tasks')}
          className="h-9 w-fit border-slate-400/25 bg-[#0C162E] px-3.5 text-slate-200 hover:bg-[#16254A]"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Tasks</span>
        </Button>
      </div>

      {/* Time Budget & Generate Card */}
      <Card className="luminca-glass-card">
        <CardHeader className="border-b border-slate-400/15 pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-slate-100">
            <SlidersHorizontal className="size-4 text-sky-300" />
            <span>Study Time Budget</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-400">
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
                    className="block text-xs font-medium text-slate-300"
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
                    className="luminca-input h-11 w-full rounded-lg px-3.5 font-mono text-base tabular-nums placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-400">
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
                              ? 'border-sky-400/45 bg-[#16254A] text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.12)]'
                              : 'border-slate-400/20 bg-[#081024] text-slate-300 hover:border-slate-400/35 hover:bg-[#122042] hover:text-white',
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
                color="#1d4ed8"
                color2="#38bdf8"
                color3="#0ea5e9"
                borderRadius={18}
                intensity={1.08}
                entrance="none"
                className="h-11 min-h-[44px] w-full cursor-pointer px-6 text-sm font-medium transition-transform duration-200 motion-safe:active:scale-[0.985] sm:w-auto"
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
                className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{inputError}</span>
              </p>
            )}
          </form>

          {/* Time Budget Summary Bar */}
          {plan.generatedAt && (
            <div className="luminca-reveal space-y-3 rounded-xl border border-slate-400/15 bg-[#081024]/85 p-4">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-400">Total Available</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                    {plan.availableMinutes} min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Total Allocated</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-sky-300 tabular-nums">
                    {plan.totalAllocatedMinutes} min
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Remaining Time</dt>
                  <dd className="mt-0.5 font-mono text-lg font-semibold text-emerald-300 tabular-nums">
                    {remainingMinutes} min
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#13203D]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 transition-all duration-300"
                    style={{ width: `${allocationPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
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
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
                <ClipboardList className="size-5" />
              </div>
              <div className="max-w-md space-y-1.5">
                <p className="text-sm font-medium text-slate-100">
                  {subjects.length === 0
                    ? 'Add subjects and academic tasks first'
                    : 'Add academic tasks to generate a daily plan'}
                </p>
                <p className="text-xs leading-relaxed text-slate-400">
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
                    className="h-10 bg-sky-400 px-5 font-medium text-slate-950 hover:bg-sky-300"
                  >
                    Go to Subjects
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="h-10 bg-sky-400 px-5 font-medium text-slate-950 hover:bg-sky-300"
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
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 px-6 py-10 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
                <ListOrdered className="size-5" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-medium text-slate-200">
                  Ready to build today&apos;s study plan
                </p>
                <p className="text-xs leading-relaxed text-slate-400">
                  You have {tasks.length}{' '}
                  {tasks.length === 1 ? 'task' : 'tasks'} saved. Confirm your
                  available minutes above and click{' '}
                  <span className="font-medium text-slate-200">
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
                className="text-base font-semibold text-slate-100 sm:text-lg"
              >
                Prioritised Study Sequence
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {visibleItems.length}{' '}
                {visibleItems.length === 1 ? 'activity' : 'activities'} scheduled
              </span>
            </div>

            {visibleItems.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-3">
                  <div className="rounded-xl border border-dashed border-amber-400/30 bg-amber-500/10 p-5 text-xs leading-relaxed text-amber-200">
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
                          'luminca-glass-card-interactive py-5 backdrop-blur-md',
                          isFirst
                            ? 'border-sky-400/45 bg-gradient-to-br from-[#12244D]/95 via-[#0E1B3B]/95 to-[#0A1328]/95 shadow-[inset_0_1px_0_rgba(186,230,253,0.12),0_16px_44px_rgba(56,189,248,0.14)]'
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
                                    ? 'border-sky-400/50 bg-sky-400 text-slate-950'
                                    : 'border-slate-400/25 bg-[#081024] text-slate-200',
                                )}
                              >
                                {index + 1}
                              </span>

                              <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  {isFirst && (
                                    <Badge className="bg-sky-400/20 text-[11px] font-medium text-sky-200 hover:bg-sky-400/20">
                                      <CheckCircle2 className="size-3" />
                                      <span>Recommended Next</span>
                                    </Badge>
                                  )}
                                  <Badge
                                    variant="outline"
                                    className="border-slate-400/25 bg-[#081024] text-[11px] text-slate-300"
                                  >
                                    {task.type}
                                  </Badge>
                                </div>

                                <h3 className="text-base font-semibold text-slate-50 sm:text-lg">
                                  {task.title}
                                </h3>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                                  <span className="inline-flex items-center gap-1.5 text-slate-200">
                                    <BookOpen className="size-3.5 text-sky-300" />
                                    <span>{subjectName}</span>
                                  </span>
                                  <span className="text-slate-500">·</span>
                                  <span className="font-mono text-slate-400">
                                    Due {task.dueDate}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 self-start">
                              <Badge
                                variant="outline"
                                className="border-slate-400/25 bg-[#081024] font-mono text-xs text-slate-300 tabular-nums"
                              >
                                Score {item.priorityScore}
                              </Badge>
                              <Badge
                                variant="secondary"
                                className="gap-1 bg-[#16254A] px-3 py-1 font-mono text-xs font-medium text-sky-200 tabular-nums"
                              >
                                <Clock className="size-3.5 text-sky-300" />
                                <span>{item.allocatedMinutes} min</span>
                              </Badge>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-400/15 pt-3">
                            <span className="mr-1 text-[11px] font-medium text-slate-400">
                              Priority factors:
                            </span>
                            {item.reasons.map((reason) => (
                              <span
                                key={reason}
                                className="rounded-md border border-slate-400/15 bg-[#081024]/90 px-2 py-0.5 text-[11px] text-slate-300"
                              >
                                {reason}
                              </span>
                            ))}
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
                <Info className="size-4 text-slate-400" />
                <h2
                  id="unscheduled-heading"
                  className="text-sm font-semibold text-slate-200"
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
                      className="flex flex-col gap-1.5 rounded-xl border border-slate-400/15 bg-[#081024]/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-200">
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {subjectName} · {task.type} ·{' '}
                          <span className="font-mono tabular-nums">
                            {task.estimatedMinutes} min
                          </span>
                        </p>
                      </div>
                      <span className="text-xs text-amber-200/90">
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
    </div>
  );
}
