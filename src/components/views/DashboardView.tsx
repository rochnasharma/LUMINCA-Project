import { useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardList,
  Clock,
  Flame,
  ListOrdered,
  Trophy,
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
import {
  computeLevelProgress,
  computeStudyStreaks,
  getIsoWeekKey,
} from '@/lib/rewards';
import { getTodayIsoDate } from '@/lib/tasks';
import type {
  AcademicTask,
  AppView,
  DailyPlan,
  RewardsState,
  StudySessionRecord,
  Subject,
} from '@/types/study';

interface DashboardViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  topicCount: number;
  plan: DailyPlan;
  sessions: StudySessionRecord[];
  rewards: RewardsState;
  orbState: LiquidGlassOrbState;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({
  subjects,
  tasks,
  topicCount,
  plan,
  sessions,
  rewards,
  orbState,
  onNavigate,
}: DashboardViewProps) {
  const subjectCount = subjects.length;
  const taskCount = tasks.length;
  const pendingCount = useMemo(
    () => tasks.filter((task) => !task.completed).length,
    [tasks],
  );
  const completedCount = taskCount - pendingCount;
  const todayIso = getTodayIsoDate();
  const levelInfo = useMemo(
    () => computeLevelProgress(rewards.totalXp),
    [rewards.totalXp],
  );
  const streaks = useMemo(
    () => computeStudyStreaks(sessions, todayIso),
    [sessions, todayIso],
  );
  const activeWeekKey = getIsoWeekKey(todayIso);
  const weekMinutes = useMemo(
    () =>
      sessions
        .filter((s) => getIsoWeekKey(s.dateIso) === activeWeekKey)
        .reduce((sum, s) => sum + s.minutes, 0),
    [sessions, activeWeekKey],
  );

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
      <section className="relative overflow-hidden rounded-3xl border border-[#EAE4D9] bg-gradient-to-br from-[#FFFFFF] via-[#FBF9F4] to-[#EFF4FC] p-5 shadow-[0_14px_36px_rgba(37,42,54,0.06)] sm:p-6 md:p-7 lg:p-8">
        <div className="flex flex-col items-center gap-6 md:flex-row md:items-center md:justify-between md:gap-6 lg:gap-10">
          <div className="w-full min-w-0 flex-1 space-y-5">
            <div className="space-y-3">
              <Badge
                variant="outline"
                className="border-[#B4CEF0] bg-[#EBF3FD] px-3 py-1 text-xs font-medium text-[#1F3E68]"
              >
                Personalised Study Prioritisation
              </Badge>
              <h1 className="max-w-xl text-2xl leading-tight font-semibold tracking-tight text-[#252A36] sm:text-3xl lg:text-[2rem] lg:leading-[1.18]">
                Decide what to study next, within the time you have today.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#5B6273] sm:text-[15px]">
                Add your subjects and topic confidence, capture academic tasks
                with due dates, and generate a prioritised daily plan that stays
                within your available minutes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ChromaticButton
                type="button"
                onClick={() => onNavigate('plan')}
                color="#252a36"
                color2="#3b66ad"
                color3="#6b95d6"
                borderRadius={18}
                intensity={0.95}
                entrance="none"
                className="h-11 min-h-[44px] cursor-pointer px-5 text-sm font-medium text-white transition-transform duration-200 motion-safe:active:scale-[0.985]"
              >
                <span>Open Daily Plan</span>
                <ArrowRight className="size-4" />
              </ChromaticButton>

              <SoapBubbleButton
                type="button"
                radius={18}
                tint="rgba(255, 255, 255, 0.78)"
                soapColor="rgba(107, 149, 214, 0.35)"
                iridescence={0.8}
                oilOpacity={0.65}
                onClick={() => onNavigate('subjects')}
                className="h-11 !min-h-[44px] !px-5 text-sm font-medium text-[#252A36] transition-transform duration-200 motion-safe:active:scale-[0.985]"
              >
                Add Subjects
              </SoapBubbleButton>
            </div>
          </div>

          <div className="pointer-events-none flex shrink-0 select-none items-center justify-center">
            <LiquidGlassOrb
              baseColor="#faf8f4"
              colorA="#252a36"
              colorB="#5f86c2"
              colorC="#b6a8e8"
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
              grain={0.2}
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
              className="text-base font-semibold text-[#252A36] sm:text-lg"
            >
              Study Planning Workflow
            </h2>
            <p className="text-xs text-[#5B6273] sm:text-sm">
              Three core inputs power your ordered daily plan.
            </p>
          </div>
          <span className="font-mono text-xs text-[#5B6273] tabular-nums">
            {subjectCount} subjects · {topicCount} topics · {taskCount} tasks
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[#C3DFCE] bg-[#EAF5EE] text-[#226042]">
                  <BookOpen className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="bg-[#EAF5EE] font-mono text-[11px] text-[#226042] tabular-nums"
                >
                  {subjectCount} subjects · {topicCount} topics
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-[#252A36]">
                1. Subjects &amp; Confidence
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-[#5B6273]">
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
                className="h-9 w-full justify-between border border-[#E5DFD3] bg-[#F8F6F0] text-[#252A36] hover:bg-[#EAE7DF]"
              >
                <span>Manage Subjects</span>
                <ArrowRight className="size-3.5 text-[#2E528E]" />
              </Button>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[#D3C9F2] bg-[#F1EEFC] text-[#43356E]">
                  <ClipboardList className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="bg-[#F1EEFC] font-mono text-[11px] text-[#43356E] tabular-nums"
                >
                  {taskCount} tasks
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-[#252A36]">
                2. Academic Tasks
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-[#5B6273]">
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
                className="h-9 w-full justify-between border border-[#E5DFD3] bg-[#F8F6F0] text-[#252A36] hover:bg-[#EAE7DF]"
              >
                <span>Manage Tasks</span>
                <ArrowRight className="size-3.5 text-[#2E528E]" />
              </Button>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[#B4CEF0] bg-[#EBF3FD] text-[#1F3E68]">
                  <Clock className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="bg-[#EBF3FD] font-mono text-[11px] text-[#1F3E68] tabular-nums"
                >
                  {plan.availableMinutes > 0
                    ? `${plan.totalAllocatedMinutes}/${plan.availableMinutes}m`
                    : 'No time set'}
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-[#252A36]">
                3. Today&apos;s Daily Plan
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-[#5B6273]">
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
                className="h-9 w-full justify-between border border-[#E5DFD3] bg-[#F8F6F0] text-[#252A36] hover:bg-[#EAE7DF]"
              >
                <span>Generate Plan</span>
                <ArrowRight className="size-3.5 text-[#2E528E]" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Today's Priority Overview */}
      <section aria-labelledby="queue-heading">
        <Card className="luminca-glass-card">
          <CardHeader className="flex flex-col gap-3 border-b border-[#EAE4D9] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
                <ListOrdered className="size-4 text-[#2E528E]" />
                <span id="queue-heading">Today&apos;s Priority Overview</span>
              </CardTitle>
              <CardDescription className="text-xs text-[#5B6273]">
                Live summary of your stored subjects, academic tasks, and
                available study time.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className="w-fit border-[#EADFA6] bg-[#FCF7DF] font-mono text-xs text-[#635116] tabular-nums"
            >
              Available: {plan.availableMinutes} min
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#C3DFCE] bg-[#EAF5EE]/65 px-4 py-3 transition-colors duration-200 hover:bg-[#EAF5EE]">
                <dt className="text-xs text-[#226042]">Subjects</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[#252A36] tabular-nums">
                  {subjectCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[#D3C9F2] bg-[#F1EEFC]/65 px-4 py-3 transition-colors duration-200 hover:bg-[#F1EEFC]">
                <dt className="text-xs text-[#43356E]">Pending / Completed</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[#252A36] tabular-nums">
                  {pendingCount} / {completedCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[#B4CEF0] bg-[#EBF3FD]/70 px-4 py-3 transition-colors duration-200 hover:bg-[#EBF3FD]">
                <dt className="text-xs text-[#1F3E68]">Logged This Week</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[#252A36] tabular-nums">
                  {weekMinutes}/{rewards.weeklyGoalMinutes}m
                </dd>
              </div>
              <div className="rounded-xl border border-[#EADFA6] bg-[#FCF7DF]/75 px-4 py-3 transition-colors duration-200 hover:bg-[#FCF7DF]">
                <dt className="text-xs text-[#635116]">Available Today</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[#252A36] tabular-nums">
                  {plan.availableMinutes} min
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE4D9] bg-[#F8F6F0] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#252A36]">
                  <Trophy className="size-3.5 text-[#965710]" />
                  <span>
                    Level {levelInfo.level}: {levelInfo.title} ({levelInfo.totalXp} XP)
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[#B4362B]">
                  <Flame className="size-3.5" />
                  <span>{streaks.currentStreak}d streak</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onNavigate('rewards')}
                  className="h-7 border-[#DFD8CA] bg-[#FFFFFF] px-2.5 text-[11px] text-[#252A36] hover:bg-[#EAE7DF]"
                >
                  <Trophy className="size-3 text-[#965710]" />
                  <span>Rewards</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onNavigate('analytics')}
                  className="h-7 border-[#DFD8CA] bg-[#FFFFFF] px-2.5 text-[11px] text-[#252A36] hover:bg-[#EAE7DF]"
                >
                  <BarChart3 className="size-3 text-[#2E528E]" />
                  <span>Analytics &amp; Report</span>
                </Button>
              </div>
            </div>

            {hasPlan ? (
              <div className="space-y-3">
                <ol className="space-y-2">
                  {scheduledPreview.slice(0, 3).map(({ item, task }, index) => (
                    <li
                      key={item.taskId}
                      className="flex flex-col gap-2 rounded-xl border border-[#EAE4D9] bg-[#F8F6F0] px-4 py-3 transition-colors duration-200 hover:border-[#B4CEF0] hover:bg-[#FFFFFF] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-[#B4CEF0] bg-[#D6E4F8] font-mono text-xs font-semibold text-[#1E2D47] tabular-nums">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#252A36]">
                            {task.title}
                          </p>
                          <p className="truncate text-xs text-[#5B6273]">
                            {subjectMap.get(task.subjectId) ?? 'Subject'} ·{' '}
                            {item.reasons[0]}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium text-[#2E528E] tabular-nums">
                        {item.allocatedMinutes} min
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex items-center justify-between text-xs text-[#5B6273]">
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
                    className="h-auto p-0 text-[#2E528E] hover:text-[#1F3E68]"
                  >
                    View full plan
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-[#DFD8CA] bg-[#F8F6F0] p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#252A36]">
                    No daily study plan generated yet
                  </p>
                  <p className="text-xs text-[#5B6273]">
                    Start with Step 1 to add your subjects and topic confidence,
                    then add tasks and your available study minutes.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onNavigate(taskCount > 0 ? 'plan' : 'subjects')}
                  className="h-9 shrink-0 bg-[#252A36] px-4 text-[#FAF8F4] hover:bg-[#353C4D]"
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
