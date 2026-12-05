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
import { computeExamCountdown } from '@/lib/exams';
import { getDeadlineInfo, getTodayIsoDate } from '@/lib/tasks';
import { resolveThemeDefinition } from '@/lib/theme';
import type {
  AcademicTask,
  AppView,
  AssignmentRecord,
  DailyPlan,
  ExamRecord,
  RewardsState,
  StudySessionRecord,
  Subject,
  ThemeId,
} from '@/types/study';

interface DashboardViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  assignments?: AssignmentRecord[];
  exams?: ExamRecord[];
  topicCount: number;
  plan: DailyPlan;
  sessions: StudySessionRecord[];
  rewards: RewardsState;
  themeId: ThemeId;
  orbState: LiquidGlassOrbState;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({
  subjects,
  tasks,
  assignments = [],
  exams = [],
  topicCount,
  plan,
  sessions,
  rewards,
  themeId,
  orbState,
  onNavigate,
}: DashboardViewProps) {
  const themeDef = useMemo(() => resolveThemeDefinition(themeId), [themeId]);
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
      <section className="luminca-hero-surface relative overflow-hidden rounded-3xl p-5 sm:p-6 md:p-7 lg:p-8">
        <div className="flex flex-col items-center gap-6 md:flex-row md:items-center md:justify-between md:gap-6 lg:gap-10">
          <div className="w-full min-w-0 flex-1 space-y-5">
            <div className="space-y-3">
              <Badge
                variant="outline"
                className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-3 py-1 text-xs font-medium text-[var(--tone-info-text)]"
              >
                Personalised Study Prioritisation
              </Badge>
              <h1 className="max-w-xl text-2xl leading-tight font-semibold tracking-tight text-foreground sm:text-3xl lg:text-[2rem] lg:leading-[1.18]">
                Decide what to study next, within the time you have today.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Add your subjects and topic confidence, capture academic tasks
                with due dates, and generate a prioritised daily plan that stays
                within your available minutes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ChromaticButton
                type="button"
                onClick={() => onNavigate('plan')}
                color={themeDef.isDark ? '#0284c7' : themeDef.preview.text}
                color2={themeDef.charts.series[0]}
                color3={themeDef.charts.series[2]}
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
                tint={themeDef.bubble.logoTint}
                soapColor={themeDef.bubble.logoSoap}
                iridescence={themeDef.isDark ? 1.5 : 0.8}
                oilOpacity={0.65}
                onClick={() => onNavigate('subjects')}
                className="h-11 !min-h-[44px] !px-5 text-sm font-medium text-foreground transition-transform duration-200 motion-safe:active:scale-[0.985]"
              >
                Add Subjects
              </SoapBubbleButton>
            </div>
          </div>

          <div className="pointer-events-none flex w-44 shrink-0 select-none items-center justify-center sm:w-56 md:w-auto">
            <LiquidGlassOrb
              baseColor={themeDef.orb.baseColor}
              colorA={themeDef.orb.colorA}
              colorB={themeDef.orb.colorB}
              colorC={themeDef.orb.colorC}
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
              grain={themeDef.isDark ? 0.3 : 0.2}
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
              className="text-base font-semibold text-foreground sm:text-lg"
            >
              Study Planning Workflow
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Three core inputs power your ordered daily plan.
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {subjectCount} subjects · {topicCount} topics · {taskCount} tasks
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]">
                  <BookOpen className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] font-mono text-[11px] text-[var(--tone-success-text)] tabular-nums"
                >
                  {subjectCount} subjects · {topicCount} topics
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-foreground">
                1. Subjects &amp; Confidence
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-muted-foreground">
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
                className="h-9 w-full justify-between border border-border bg-muted text-foreground hover:bg-accent"
              >
                <span>Manage Subjects</span>
                <ArrowRight className="size-3.5 text-[var(--tone-info-text)]" />
              </Button>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]">
                  <ClipboardList className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] font-mono text-[11px] text-[var(--tone-violet-text)] tabular-nums"
                >
                  {taskCount} tasks
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-foreground">
                2. Academic Tasks
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-muted-foreground">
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
                className="h-9 w-full justify-between border border-border bg-muted text-foreground hover:bg-accent"
              >
                <span>Manage Tasks</span>
                <ArrowRight className="size-3.5 text-[var(--tone-info-text)]" />
              </Button>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card luminca-glass-card-interactive h-full justify-between py-5">
            <CardHeader className="gap-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]">
                  <Clock className="size-4" />
                </span>
                <Badge
                  variant="secondary"
                  className="border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] font-mono text-[11px] text-[var(--tone-info-text)] tabular-nums"
                >
                  {plan.availableMinutes > 0
                    ? `${plan.totalAllocatedMinutes}/${plan.availableMinutes}m`
                    : 'No time set'}
                </Badge>
              </div>
              <CardTitle className="pt-1 text-base text-foreground">
                3. Today&apos;s Daily Plan
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed text-muted-foreground">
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
                className="h-9 w-full justify-between border border-border bg-muted text-foreground hover:bg-accent"
              >
                <span>Generate Plan</span>
                <ArrowRight className="size-3.5 text-[var(--tone-info-text)]" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Today's Priority Overview */}
      <section aria-labelledby="queue-heading">
        <Card className="luminca-glass-card">
          <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <ListOrdered className="size-4 text-[var(--tone-info-text)]" />
                <span id="queue-heading">Today&apos;s Priority Overview</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Live summary of your stored subjects, academic tasks, and
                available study time.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className="w-fit border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] font-mono text-xs text-[var(--tone-gold-text)] tabular-nums"
            >
              Available: {plan.availableMinutes} min
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/80 px-4 py-3 transition-colors duration-200 hover:bg-[var(--tone-success-bg)]">
                <dt className="text-xs text-[var(--tone-success-text)]">Subjects</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {subjectCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)]/80 px-4 py-3 transition-colors duration-200 hover:bg-[var(--tone-violet-bg)]">
                <dt className="text-xs text-[var(--tone-violet-text)]">
                  Pending / Completed
                </dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {pendingCount} / {completedCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/80 px-4 py-3 transition-colors duration-200 hover:bg-[var(--tone-info-bg)]">
                <dt className="text-xs text-[var(--tone-info-text)]">
                  Logged This Week
                </dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {weekMinutes}/{rewards.weeklyGoalMinutes}m
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)]/80 px-4 py-3 transition-colors duration-200 hover:bg-[var(--tone-gold-bg)]">
                <dt className="text-xs text-[var(--tone-gold-text)]">
                  Available Today
                </dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {plan.availableMinutes} min
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Trophy className="size-3.5 text-[var(--tone-gold-text)]" />
                  <span>
                    Level {levelInfo.level}: {levelInfo.title} ({levelInfo.totalXp}{' '}
                    XP)
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[var(--tone-danger-text)]">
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
                  className="h-7 border-border bg-card px-2.5 text-[11px] text-foreground hover:bg-accent"
                >
                  <Trophy className="size-3 text-[var(--tone-gold-text)]" />
                  <span>Rewards</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onNavigate('analytics')}
                  className="h-7 border-border bg-card px-2.5 text-[11px] text-foreground hover:bg-accent"
                >
                  <BarChart3 className="size-3 text-[var(--tone-info-text)]" />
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
                      className="flex flex-col gap-2 rounded-xl border border-border bg-muted/80 px-4 py-3 transition-colors duration-200 hover:border-[var(--ring)] hover:bg-card sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] font-mono text-xs font-semibold text-[var(--tone-info-text)] tabular-nums">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {task.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {subjectMap.get(task.subjectId) ?? 'Subject'} ·{' '}
                            {item.reasons[0]}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium text-[var(--tone-info-text)] tabular-nums">
                        {item.allocatedMinutes} min
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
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
                    className="h-auto p-0 text-[var(--tone-info-text)]"
                  >
                    View full plan
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-border bg-muted/70 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    No daily study plan generated yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Start with Step 1 to add your subjects and topic confidence,
                    then add tasks and your available study minutes.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onNavigate(taskCount > 0 ? 'plan' : 'subjects')}
                  className="h-9 shrink-0 bg-[var(--cta-bg)] px-4 text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  {taskCount > 0 ? 'Generate Daily Plan' : 'Start Step 1'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {(assignments.length > 0 || exams.length > 0) && (
        <section aria-labelledby="upcoming-assessments-heading">
          <Card className="luminca-glass-card">
            <CardHeader className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle
                  id="upcoming-assessments-heading"
                  className="text-base text-foreground"
                >
                  Upcoming Assignments &amp; Exams
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Synced coursework deadlines and exam schedules across your subjects.
                </CardDescription>
              </div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('exams')}
                    className="h-8 text-xs"
                  >
                    Exam Countdown
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('grades')}
                    className="h-8 text-xs"
                  >
                    CGPA Tracker
                  </Button>
                </div>
              </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2.5 pt-4 sm:grid-cols-2">
              {assignments
                .filter((a) => !a.completed)
                .slice(0, 3)
                .map((item) => {
                  const info = getDeadlineInfo(item.deadline, todayIso);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-muted/75 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-foreground">
                          {item.title}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          Assignment
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {subjectMap.get(item.subjectId) ?? 'General'} · {info.label} (
                        {item.deadline})
                      </p>
                    </div>
                  );
                })}
              {exams
                .filter((e) => !e.completed)
                .slice(0, 3)
                .map((exam) => {
                  const info = computeExamCountdown(exam, todayIso);
                  return (
                    <div
                      key={exam.id}
                      className="rounded-xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)]/45 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-foreground">
                          {exam.title}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          Exam
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {exam.subjectName || subjectMap.get(exam.subjectId) || 'General'} · {info.label} (
                        {exam.examDate}
                        {exam.startTime ? ` ${exam.startTime}` : ''})
                      </p>
                    </div>
                  );
                })}
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
