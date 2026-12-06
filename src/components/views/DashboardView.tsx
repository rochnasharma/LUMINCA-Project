import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  GraduationCap,
  ListOrdered,
  Plus,
  X,
} from 'lucide-react';
import {
  LiquidGlassOrb,
  type LiquidGlassOrbState,
} from '@/components/liquid-glass-orb';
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
  buildCalendarFeed,
  formatFullDateLabel,
  formatShortDateLabel,
  formatTimeDisplay,
  getUpcomingCalendarSummary,
} from '@/lib/calendar';
import { computeExamCountdown } from '@/lib/exams';
import { computeLevelProgress, computeStudyStreaks, getIsoWeekKey } from '@/lib/rewards';
import { getDeadlineInfo, getTodayIsoDate } from '@/lib/tasks';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  AssignmentRecord,
  CalendarEventRecord,
  DailyPlan,
  ExamRecord,
  ImportanceLevel,
  RewardsState,
  StudySessionRecord,
  Subject,
  ThemeId,
} from '@/types/study';

interface DashboardViewProps {
  userName?: string;
  subjects: Subject[];
  tasks: AcademicTask[];
  assignments?: AssignmentRecord[];
  exams?: ExamRecord[];
  calendarEvents?: CalendarEventRecord[];
  topicCount: number;
  plan: DailyPlan;
  sessions: StudySessionRecord[];
  rewards: RewardsState;
  themeId: ThemeId;
  orbState: LiquidGlassOrbState;
  onNavigate: (view: AppView) => void;
  onToggleTaskCompleted?: (taskId: string) => void;
  onQuickAddTask?: (input: {
    title: string;
    subjectId: string;
    dueDate: string;
    estimatedMinutes: number;
    importance: ImportanceLevel;
  }) => void;
}

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView({
  userName,
  subjects,
  tasks,
  assignments = [],
  exams = [],
  calendarEvents = [],
  plan,
  sessions,
  rewards,
  themeId,
  orbState,
  onNavigate,
  onToggleTaskCompleted,
  onQuickAddTask,
}: DashboardViewProps) {
  const themeDef = useMemo(() => resolveThemeDefinition(themeId), [themeId]);
  const todayIso = getTodayIsoDate();
  const todayFormatted = useMemo(() => formatFullDateLabel(todayIso), [todayIso]);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickSubjectId, setQuickSubjectId] = useState(
    () => subjects[0]?.id ?? '',
  );
  const [quickDueDate, setQuickDueDate] = useState(todayIso);
  const [quickMinutes, setQuickMinutes] = useState('45');
  const [quickImportance, setQuickImportance] =
    useState<ImportanceLevel>('Medium');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === quickSubjectId)) {
      setQuickSubjectId(subjects[0].id);
    }
  }, [subjects, quickSubjectId]);

  useEffect(() => {
    if (!quickAddOpen) return;
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setQuickAddOpen(false);
    }
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [quickAddOpen]);

  useEffect(() => {
    if (!feedbackBanner) return;
    const t = window.setTimeout(() => setFeedbackBanner(null), 2600);
    return () => window.clearTimeout(t);
  }, [feedbackBanner]);

  const subjectMap = useMemo(
    () => new Map(subjects.map((subject) => [subject.id, subject.name])),
    [subjects],
  );
  const taskMap = useMemo(
    () => new Map(tasks.map((task) => [task.id, task])),
    [tasks],
  );

  const pendingTasks = useMemo(
    () => tasks.filter((task) => !task.completed),
    [tasks],
  );
  const completedCount = tasks.length - pendingTasks.length;

  // Prioritize today's tasks, overdue items, or planned items cleanly
  const todaysActionableTasks = useMemo(() => {
    const dueTodayOrOverdue = tasks.filter(
      (t) => !t.completed && t.dueDate <= todayIso,
    );
    const recentlyCompletedToday = tasks.filter(
      (t) =>
        t.completed &&
        (t.dueDate === todayIso ||
          (t.completedAt && t.completedAt.startsWith(todayIso))),
    );
    const plannedOther = plan.items
      .map((p) => taskMap.get(p.taskId))
      .filter(
        (t): t is AcademicTask =>
          Boolean(t) &&
          !t!.completed &&
          !dueTodayOrOverdue.some((d) => d.id === t!.id),
      );

    const combined = [
      ...dueTodayOrOverdue,
      ...plannedOther,
      ...recentlyCompletedToday,
    ];
    if (combined.length > 0) return combined.slice(0, 6);
    return pendingTasks.slice(0, 5);
  }, [tasks, todayIso, plan.items, taskMap, pendingTasks]);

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
  const weeklyGoalPercent = Math.min(
    100,
    Math.round((weekMinutes / Math.max(1, rewards.weeklyGoalMinutes)) * 100),
  );

  const calendarSummary = useMemo(() => {
    const feed = buildCalendarFeed({
      calendarEvents,
      tasks,
      assignments,
      exams,
      sessions,
      subjects,
    });
    return getUpcomingCalendarSummary(feed, todayIso);
  }, [calendarEvents, tasks, assignments, exams, sessions, subjects, todayIso]);

  const upcomingDeadlines = useMemo(() => {
    const combined: Array<{
      id: string;
      title: string;
      subject: string;
      date: string;
      badge: string;
      urgent: boolean;
      targetView: AppView;
    }> = [];

    for (const exam of exams) {
      if (exam.completed) continue;
      const countdown = computeExamCountdown(exam, todayIso);
      combined.push({
        id: `exam:${exam.id}`,
        title: exam.title,
        subject:
          exam.subjectName || subjectMap.get(exam.subjectId) || 'Exam',
        date: exam.examDate,
        badge: countdown.label,
        urgent: countdown.daysRemaining !== null && countdown.daysRemaining <= 3,
        targetView: 'exams',
      });
    }

    for (const assign of assignments) {
      if (assign.completed) continue;
      const info = getDeadlineInfo(assign.deadline, todayIso);
      combined.push({
        id: `assign:${assign.id}`,
        title: assign.title,
        subject: subjectMap.get(assign.subjectId) || 'Assignment',
        date: assign.deadline,
        badge: info.label,
        urgent: info.tone === 'overdue' || info.tone === 'today',
        targetView: 'tasks',
      });
    }

    for (const task of pendingTasks) {
      const info = getDeadlineInfo(task.dueDate, todayIso);
      combined.push({
        id: `task:${task.id}`,
        title: task.title,
        subject: subjectMap.get(task.subjectId) || task.type,
        date: task.dueDate,
        badge: info.label,
        urgent: info.tone === 'overdue' || info.tone === 'today',
        targetView: 'tasks',
      });
    }

    return combined
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      .slice(0, 5);
  }, [exams, assignments, pendingTasks, subjectMap, todayIso]);

  const upcomingCalendarEvents = useMemo(
    () =>
      [...calendarSummary.todayEvents, ...calendarSummary.tomorrowEvents].slice(
        0,
        5,
      ),
    [calendarSummary],
  );

  function handleQuickTaskToggle(task: AcademicTask) {
    if (!onToggleTaskCompleted) return;
    const willComplete = !task.completed;
    onToggleTaskCompleted(task.id);
    if (willComplete) {
      setFeedbackBanner(`Completed "${task.title}"`);
    }
  }

  function handleQuickAddSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title) {
      setQuickError('Please enter a task title.');
      return;
    }
    const mins = Number(quickMinutes);
    if (!Number.isFinite(mins) || mins < 5) {
      setQuickError('Estimated minutes must be at least 5.');
      return;
    }
    if (!onQuickAddTask) return;

    onQuickAddTask({
      title,
      subjectId: quickSubjectId,
      dueDate: quickDueDate || todayIso,
      estimatedMinutes: Math.round(mins),
      importance: quickImportance,
    });
    setQuickTitle('');
    setQuickError(null);
    setQuickAddOpen(false);
    setFeedbackBanner(`Added "${title}" to your tasks.`);
  }

  const displayName = userName?.trim() ? `, ${userName.trim()}` : '';

  return (
    <div className="space-y-6">
      {/* Clean Workspace Greeting Header */}
      <section className="luminca-hero-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {todayFormatted}
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {getGreetingPrefix()}
              {displayName}
            </h1>
            <p className="text-sm text-muted-foreground">
              {pendingTasks.length === 0
                ? 'Your schedule is clear. Add a task or open your calendar to plan ahead.'
                : `${pendingTasks.length} pending ${pendingTasks.length === 1 ? 'task' : 'tasks'} · ${completedCount} completed`}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {onQuickAddTask && (
                <Button
                  type="button"
                  data-sound-effect="modal-open"
                  onClick={() => {
                    setQuickDueDate(todayIso);
                    setQuickError(null);
                    setQuickAddOpen(true);
                  }}
                  className="h-9 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] shadow-2xs hover:bg-[var(--cta-hover-bg)]"
                >
                  <Plus className="size-4" />
                  Quick Add Task
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => onNavigate('plan')}
                className="h-9 rounded-xl border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-accent"
              >
                <ListOrdered className="size-3.5 text-primary" />
                Open Daily Plan
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => onNavigate('calendar')}
                className="h-9 rounded-xl border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-accent"
              >
                <CalendarDays className="size-3.5 text-primary" />
                Calendar
              </Button>
            </div>
          </div>

          {/* Tasteful studio Liquid Glass Orb status indicator */}
          <div className="pointer-events-none hidden shrink-0 select-none sm:flex sm:items-center sm:justify-center">
            <LiquidGlassOrb
              baseColor={themeDef.orb.baseColor}
              colorA={themeDef.orb.colorA}
              colorB={themeDef.orb.colorB}
              colorC={themeDef.orb.colorC}
              seed={145}
              startTime={18}
              speed={1.25}
              distortion={0.75}
              clusterCount={7.2}
              clusterIntensity={2.8}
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
              grain={themeDef.isDark ? 0.25 : 0.18}
              grainSize={1}
              paused={false}
              animateDistortion={true}
              grainMode="fine"
              flowType="drift"
              state={orbState}
              thinkingAnimation="ripples"
              searchingAnimation="lens"
              preserveWhites={true}
              animateEntrance={false}
              size={108}
              audioLevel={0}
              aria-label={`Study planner status: ${orbState}`}
            />
          </div>
        </div>
      </section>

      {feedbackBanner && (
        <div
          role="status"
          className="luminca-reveal flex items-center gap-2 rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--tone-success-text)]"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Minimalist Progress Overview Strip */}
      <section aria-label="Progress overview">
        <Card className="luminca-glass-card py-4">
          <CardContent className="px-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Tasks Done
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
                  {completedCount}
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    / {tasks.length}
                  </span>
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Weekly Focus
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
                  {weekMinutes}m
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    / {rewards.weeklyGoalMinutes}m
                  </span>
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Study Streak
                </p>
                <p className="mt-1 flex items-center gap-1 font-mono text-xl font-semibold text-foreground tabular-nums">
                  <Flame className="size-4 text-[var(--tone-warning-text)]" />
                  <span>{streaks.currentStreak}d</span>
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Level &amp; XP
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums">
                  Lv.{levelInfo.level}
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    · {levelInfo.totalXp} XP
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${weeklyGoalPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Main Two-Column Actionable Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Today's Tasks */}
        <section className="lg:col-span-7">
          <Card className="luminca-glass-card h-full py-5">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 pb-3.5">
              <div>
                <CardTitle className="text-base text-foreground">
                  Today&apos;s Tasks
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Check off completed items directly from your dashboard.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('tasks')}
                className="h-8 gap-1 text-xs font-medium text-primary hover:bg-accent"
              >
                <span>All Tasks</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </CardHeader>

            <CardContent className="space-y-2.5 px-5 pt-4">
              {todaysActionableTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No tasks scheduled right now
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Capture a study task, assignment, or quiz to get started.
                  </p>
                  {onQuickAddTask && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setQuickAddOpen(true)}
                      className="mt-3 h-8 rounded-lg bg-[var(--cta-bg)] px-3 text-xs font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                    >
                      <Plus className="size-3.5" />
                      Add Your First Task
                    </Button>
                  )}
                </div>
              ) : (
                todaysActionableTasks.map((task) => {
                  const deadline = getDeadlineInfo(task.dueDate, todayIso);
                  return (
                    <div
                      key={task.id}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 transition-colors hover:border-[var(--ring)]/55',
                        task.completed && 'opacity-65',
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          data-sound-effect="false"
                          onClick={() => handleQuickTaskToggle(task)}
                          aria-label={
                            task.completed
                              ? `Mark ${task.title} incomplete`
                              : `Mark ${task.title} completed`
                          }
                          className="shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-[var(--tone-success-text)]"
                        >
                          {task.completed ? (
                            <CheckCircle2 className="size-4.5 text-[var(--tone-success-text)]" />
                          ) : (
                            <Circle className="size-4.5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'truncate text-sm font-medium text-foreground',
                              task.completed && 'line-through',
                            )}
                          >
                            {task.title}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {subjectMap.get(task.subjectId) ?? 'General'} ·{' '}
                            {deadline.label}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                        <Clock className="size-3" />
                        {task.estimatedMinutes}m
                      </span>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </section>

        {/* Right: Upcoming Deadlines & Calendar Events */}
        <section className="space-y-6 lg:col-span-5">
          {/* Upcoming Deadlines */}
          <Card className="luminca-glass-card py-5">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 pb-3">
              <div>
                <CardTitle className="text-base text-foreground">
                  Upcoming Deadlines
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Nearest coursework and exams
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('exams')}
                className="h-8 gap-1 text-xs font-medium text-primary hover:bg-accent"
              >
                <GraduationCap className="size-3.5" />
                <span>Exams</span>
              </Button>
            </CardHeader>

            <CardContent className="space-y-2 px-5 pt-3.5">
              {upcomingDeadlines.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  No upcoming assignments or exam dates.
                </p>
              ) : (
                upcomingDeadlines.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-btn-flat="true"
                    onClick={() => onNavigate(item.targetView)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left transition-colors hover:border-[var(--ring)]/55"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {item.subject} · {formatShortDateLabel(item.date)}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        'shrink-0 text-[10px]',
                        item.urgent
                          ? 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]'
                          : 'text-muted-foreground',
                      )}
                    >
                      {item.badge}
                    </Badge>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {/* Upcoming Calendar Events */}
          <Card className="luminca-glass-card py-5">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 pb-3">
              <div>
                <CardTitle className="text-base text-foreground">
                  Upcoming Calendar Events
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Today &amp; tomorrow
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('calendar')}
                className="h-8 gap-1 text-xs font-medium text-primary hover:bg-accent"
              >
                <span>Calendar</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </CardHeader>

            <CardContent className="space-y-2 px-5 pt-3.5">
              {upcomingCalendarEvents.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  No events on your calendar for today or tomorrow.
                </p>
              ) : (
                upcomingCalendarEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    data-btn-flat="true"
                    onClick={() => onNavigate('calendar')}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left transition-colors hover:border-[var(--ring)]/55"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {ev.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {formatShortDateLabel(ev.date)} ·{' '}
                        {formatTimeDisplay(ev.startTime)} · {ev.category}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Quick Add Task Modal */}
      {quickAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickAddOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-add-task-title"
            className="luminca-glass-card luminca-reveal w-full max-w-md rounded-2xl border p-5 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <div>
                <h2
                  id="quick-add-task-title"
                  className="text-base font-semibold text-foreground"
                >
                  Quick Add Task
                </h2>
                <p className="text-xs text-muted-foreground">
                  Adds cleanly to Tasks, Daily Plan, and Calendar.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setQuickAddOpen(false)}
                aria-label="Close quick add"
              >
                <X className="size-4" />
              </Button>
            </div>

            <form onSubmit={handleQuickAddSubmit} className="mt-4 space-y-3.5">
              {quickError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2 text-xs text-[var(--tone-danger-text)]"
                >
                  {quickError}
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="quick-task-title"
                  className="text-xs font-medium text-foreground"
                >
                  Task name
                </label>
                <input
                  id="quick-task-title"
                  type="text"
                  autoFocus
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="e.g., Read Chapter 4 notes"
                  className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {subjects.length > 0 && (
                  <div className="space-y-1">
                    <label
                      htmlFor="quick-task-subject"
                      className="text-xs font-medium text-foreground"
                    >
                      Subject
                    </label>
                    <select
                      id="quick-task-subject"
                      value={quickSubjectId}
                      onChange={(e) => setQuickSubjectId(e.target.value)}
                      className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                    >
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="quick-task-due"
                    className="text-xs font-medium text-foreground"
                  >
                    Due date
                  </label>
                  <input
                    id="quick-task-due"
                    type="date"
                    value={quickDueDate}
                    onChange={(e) => setQuickDueDate(e.target.value)}
                    className="luminca-input h-10 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="quick-task-mins"
                    className="text-xs font-medium text-foreground"
                  >
                    Minutes
                  </label>
                  <input
                    id="quick-task-mins"
                    type="number"
                    min={5}
                    max={480}
                    value={quickMinutes}
                    onChange={(e) => setQuickMinutes(e.target.value)}
                    className="luminca-input h-10 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="quick-task-priority"
                    className="text-xs font-medium text-foreground"
                  >
                    Priority
                  </label>
                  <select
                    id="quick-task-priority"
                    value={quickImportance}
                    onChange={(e) =>
                      setQuickImportance(e.target.value as ImportanceLevel)
                    }
                    className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3.5">
                <Button
                  type="button"
                  variant="outline"
                  data-sound-effect="modal-close"
                  onClick={() => setQuickAddOpen(false)}
                  className="h-9 rounded-xl px-4 text-xs font-medium"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  data-sound-effect="false"
                  className="h-9 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  Add Task
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
