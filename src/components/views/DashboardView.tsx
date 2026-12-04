import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock,
  ListOrdered,
} from 'lucide-react';
import { ChromaticButton } from '@/components/chromatic-button';
import {
  LiquidGlassOrb,
  type LiquidGlassOrbState,
} from '@/components/liquid-glass-orb';
import { SoapBubbleButton } from '@/components/soap-bubble';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { AcademicTask, AppView, DailyPlan, Subject } from '@/types/study';

interface DashboardViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  topicCount: number;
  plan: DailyPlan;
  orbState: LiquidGlassOrbState;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({
  subjects,
  tasks,
  topicCount,
  plan,
  orbState,
  onNavigate,
}: DashboardViewProps) {
  const subjectCount = subjects.length;
  const taskCount = tasks.length;

  const subjectMap = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects],
  );
  const taskMap = useMemo(
    () => new Map(tasks.map((task) => [task.id, task])),
    [tasks],
  );

  const scheduledPreview = useMemo(
    () =>
      plan.items
        .map((item) => ({ item, task: taskMap.get(item.taskId) }))
        .filter(
          (entry): entry is { item: DailyPlan['items'][number]; task: AcademicTask } =>
            Boolean(entry.task),
        ),
    [plan.items, taskMap],
  );

  const hasPlan = scheduledPreview.length > 0;

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-400/20 bg-gradient-to-br from-[#0F1D3D]/95 via-[#0B152D]/95 to-[#070E20]/98 p-5 shadow-[0_24px_60px_rgba(2,6,23,0.55)] backdrop-blur-md sm:p-6 md:p-7 lg:p-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/50 to-transparent" />

        <div className="flex flex-col items-center gap-6 md:flex-row md:items-center md:justify-between md:gap-6 lg:gap-10">
          <div className="w-full min-w-0 flex-1 space-y-5">
            <div className="space-y-3">
              <Badge
                variant="outline"
                className="border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300"
              >
                Personalised Study Prioritisation
              </Badge>
              <h1 className="max-w-xl text-2xl leading-tight font-semibold tracking-tight text-slate-50 sm:text-3xl lg:text-[2rem] lg:leading-[1.18]">
                Decide what to study next, within the time you have today.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
                Add your subjects and topic confidence, capture academic tasks
                with due dates, and generate a prioritised daily plan that stays
                within your available minutes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ChromaticButton
                type="button"
                onClick={() => onNavigate('plan')}
                color="#1d4ed8"
                color2="#38bdf8"
                color3="#0ea5e9"
                borderRadius={18}
                intensity={1.05}
                entrance="none"
                className="h-11 min-h-[44px] cursor-pointer px-5 text-sm font-medium transition-transform duration-200 motion-safe:active:scale-[0.985]"
              >
                <span>Open Daily Plan</span>
                <ArrowRight className="size-4" />
              </ChromaticButton>

              <SoapBubbleButton
                type="button"
                radius={18}
                tint="rgba(13, 24, 52, 0.5)"
                soapColor="rgba(56, 189, 248, 0.25)"
                iridescence={1.2}
                oilOpacity={0.7}
                onClick={() => onNavigate('subjects')}
                className="h-11 !min-h-[44px] !px-5 text-sm font-medium text-slate-100 transition-transform duration-200 motion-safe:active:scale-[0.985]"
              >
                Add Subjects
              </SoapBubbleButton>
            </div>
          </div>

          <div className="pointer-events-none flex shrink-0 select-none items-center justify-center">
            <LiquidGlassOrb
              baseColor="#ffffff"
              colorA="#000000"
              colorB="#4d4d4d"
              colorC="#a9a9a9"
              seed={145}
              startTime={18}
              speed={1.5}
              distortion={0.8}
              clusterCount={7.2}
              clusterIntensity={3}
              clusterSize={22.5}
              scale={0.23}
              spotSize={1.15}
              rotation={0}
              softness={0.31}
              relief={2.94}
              refraction={0.65}
              roughness={0}
              reflection={1.3}
              caustics={0}
              dispersion={1}
              colorDistribution={0}
              grain={0.3}
              grainSize={1}
              paused={false}
              animateDistortion={true}
              grainMode="fine"
              flowType="drift"
              state={orbState}
              thinkingAnimation="ripples"
              searchingAnimation="lens"
              preserveWhites={true}
              animateEntrance={true}
              size={250}
              audioLevel={0}
              aria-label={`Study planner status: ${orbState}`}
            />
          </div>
        </div>
      </section>

      {/* Core MVP Workflow Cards */}
      <section aria-labelledby="journey-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="journey-heading"
              className="text-base font-semibold text-slate-100 sm:text-lg"
            >
              Study Planning Workflow
            </h2>
            <p className="text-xs text-slate-400 sm:text-sm">
              Three core inputs power your ordered daily plan.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {subjectCount} subjects · {topicCount} topics · {taskCount} tasks
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                  <BookOpen className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="bg-[#16254A] font-mono text-[11px] text-slate-300 tabular-nums"
                >
                  {subjectCount} subjects · {topicCount} topics
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-slate-100">
                1. Subjects &amp; Confidence
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-slate-400">
                Organise subjects, add topics under each subject, and assign
                Low, Medium, or High confidence.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onNavigate('subjects')}
                className="h-9 w-full justify-between bg-[#142244] text-slate-100 hover:bg-[#1C305E]"
              >
                <span>Manage Subjects</span>
                <ArrowRight className="size-3.5 text-sky-300" />
              </Button>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                  <ClipboardList className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="bg-[#16254A] font-mono text-[11px] text-slate-300 tabular-nums"
                >
                  {taskCount} tasks
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-slate-100">
                2. Academic Tasks
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-slate-400">
                Log assignments, quizzes, and study tasks linked to a subject
                with due dates, duration, and importance.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onNavigate('tasks')}
                className="h-9 w-full justify-between bg-[#142244] text-slate-100 hover:bg-[#1C305E]"
              >
                <span>Manage Tasks</span>
                <ArrowRight className="size-3.5 text-sky-300" />
              </Button>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                  <Clock className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="bg-[#16254A] font-mono text-[11px] text-slate-300 tabular-nums"
                >
                  {plan.availableMinutes > 0
                    ? `${plan.totalAllocatedMinutes}/${plan.availableMinutes}m`
                    : 'No time set'}
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-slate-100">
                3. Today&apos;s Daily Plan
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-slate-400">
                Set available minutes and generate a prioritised study sequence
                that never exceeds your budget.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onNavigate('plan')}
                className="h-9 w-full justify-between bg-[#142244] text-slate-100 hover:bg-[#1C305E]"
              >
                <span>Generate Plan</span>
                <ArrowRight className="size-3.5 text-sky-300" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Today's Priority Overview */}
      <section aria-labelledby="queue-heading">
        <Card className="luminca-glass-card">
          <CardHeader className="flex flex-col gap-3 border-b border-slate-400/15 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base text-slate-100">
                <ListOrdered className="size-4 text-sky-300" />
                <span id="queue-heading">Today&apos;s Priority Overview</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-400">
                Live summary of your stored subjects, academic tasks, and
                available study time.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className="w-fit border-slate-400/25 bg-[#0A1328] font-mono text-xs text-slate-300 tabular-nums"
            >
              Available: {plan.availableMinutes} min
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-400/15 bg-[#081024]/85 px-4 py-3 transition-colors duration-200 hover:border-slate-400/25">
                <dt className="text-xs text-slate-400">Subjects</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                  {subjectCount}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-400/15 bg-[#081024]/85 px-4 py-3 transition-colors duration-200 hover:border-slate-400/25">
                <dt className="text-xs text-slate-400">Academic Tasks</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                  {taskCount}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-400/15 bg-[#081024]/85 px-4 py-3 transition-colors duration-200 hover:border-slate-400/25">
                <dt className="text-xs text-slate-400">Available Time</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                  {plan.availableMinutes} min
                </dd>
              </div>
            </dl>

            {hasPlan ? (
              <div className="space-y-3">
                <ol className="space-y-2">
                  {scheduledPreview.slice(0, 3).map(({ item, task }, index) => (
                    <li
                      key={item.taskId}
                      className="flex flex-col gap-2 rounded-xl border border-slate-400/15 bg-[#081024]/85 px-4 py-3 transition-colors duration-200 hover:border-sky-400/25 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#16254A] font-mono text-xs font-semibold text-sky-200 tabular-nums">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-100">
                            {task.title}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {subjectMap.get(task.subjectId) ?? 'Subject'} ·{' '}
                            {item.reasons[0]}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium text-sky-300 tabular-nums">
                        {item.allocatedMinutes} min
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {scheduledPreview.length} study{' '}
                    {scheduledPreview.length === 1 ? 'block' : 'blocks'}{' '}
                    scheduled ({plan.totalAllocatedMinutes} /{' '}
                    {plan.availableMinutes} min)
                  </span>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => onNavigate('plan')}
                    className="h-auto p-0 text-sky-300 hover:text-sky-200"
                  >
                    View full plan
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-200">
                    No daily study plan generated yet
                  </p>
                  <p className="text-xs text-slate-400">
                    Start with Step 1 to add your subjects and topic confidence,
                    then add tasks and your available study minutes.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onNavigate(taskCount > 0 ? 'plan' : 'subjects')}
                  className="shrink-0 bg-sky-400 text-slate-950 hover:bg-sky-300"
                >
                  {taskCount > 0 ? 'Generate Daily Plan' : 'Start Step 1'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
