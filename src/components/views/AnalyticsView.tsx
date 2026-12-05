import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Target,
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
  computeAssignmentAndProductivityAnalytics,
  computeGoalAnalytics,
  computeRevisionAnalytics,
  computeStudyTimeAnalytics,
  computeSubjectAnalytics,
  computeTopicMasteryAnalytics,
  generateWeeklyReport,
  listReportWeekKeys,
  type StudyTimeRange,
} from '@/lib/analytics';
import { ACHIEVEMENT_DEFINITIONS } from '@/lib/rewards';
import { getTodayIsoDate } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  DailyPlan,
  RewardsState,
  StudyGoal,
  StudyGoalStatus,
  StudySessionRecord,
  Subject,
  ThemeId,
} from '@/types/study';

interface AnalyticsViewProps {
  subjects: Subject[];
  tasks: AcademicTask[];
  plan: DailyPlan;
  sessions: StudySessionRecord[];
  goals: StudyGoal[];
  rewards: RewardsState;
  themeId?: ThemeId;
  onAddGoal: (input: { title: string; targetDate: string; subjectId?: string | null }) => void;
  onUpdateGoalStatus: (goalId: string, status: StudyGoalStatus) => void;
  onNavigate: (view: AppView) => void;
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

const GOAL_STATUS_LABELS: Record<StudyGoalStatus, string> = {
  planned: 'Planned',
  partial: 'Partial',
  completed: 'Completed',
  missed: 'Missed',
};

const GOAL_STATUS_STYLE: Record<StudyGoalStatus, string> = {
  planned: 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
  partial: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  completed: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
  missed: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
};

export function AnalyticsView({
  subjects,
  tasks,
  plan,
  sessions,
  goals,
  rewards,
  onAddGoal,
  onUpdateGoalStatus,
  onNavigate,
}: AnalyticsViewProps) {
  const todayIso = getTodayIsoDate();
  const [timeRange, setTimeRange] = useState<StudyTimeRange>('daily');
  const [hoveredPointKey, setHoveredPointKey] = useState<string | null>(null);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalDate, setNewGoalDate] = useState(todayIso);
  const [goalError, setGoalError] = useState<string | null>(null);

  const studyTime = useMemo(
    () => computeStudyTimeAnalytics(sessions, todayIso),
    [sessions, todayIso],
  );
  const subjectRows = useMemo(
    () => computeSubjectAnalytics(subjects, tasks, sessions),
    [subjects, tasks, sessions],
  );
  const assignmentProductivity = useMemo(
    () => computeAssignmentAndProductivityAnalytics(tasks, plan, sessions, todayIso),
    [tasks, plan, sessions, todayIso],
  );
  const mastery = useMemo(
    () => computeTopicMasteryAnalytics(subjects, todayIso),
    [subjects, todayIso],
  );
  const revisions = useMemo(
    () => computeRevisionAnalytics(subjects, sessions, todayIso),
    [subjects, sessions, todayIso],
  );
  const goalSummary = useMemo(() => computeGoalAnalytics(goals), [goals]);

  const availableWeeks = useMemo(
    () => listReportWeekKeys(sessions, tasks, todayIso),
    [sessions, tasks, todayIso],
  );
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(
    () => availableWeeks[0],
  );

  const activeWeekKey = availableWeeks.includes(selectedWeekKey)
    ? selectedWeekKey
    : availableWeeks[0];

  const weeklyReport = useMemo(
    () =>
      generateWeeklyReport({
        weekKey: activeWeekKey,
        subjects,
        tasks,
        sessions,
        goals,
        unlockedBadges: rewards.unlockedBadges,
        weeklyGoalMinutes: rewards.weeklyGoalMinutes,
        todayIso,
      }),
    [
      activeWeekKey,
      subjects,
      tasks,
      sessions,
      goals,
      rewards.unlockedBadges,
      rewards.weeklyGoalMinutes,
      todayIso,
    ],
  );

  const activeSeries =
    timeRange === 'daily'
      ? studyTime.dailySeries
      : timeRange === 'weekly'
        ? studyTime.weeklySeries
        : studyTime.monthlySeries;

  const maxChartMinutes = Math.max(
    30,
    ...activeSeries.map((pt) => pt.minutes),
  );
  const maxSubjectMinutes = Math.max(
    30,
    ...subjectRows.map((row) => row.minutesSpent),
  );
  const badgeNameMap = useMemo(
    () => new Map(ACHIEVEMENT_DEFINITIONS.map((b) => [b.id, b.name])),
    [],
  );

  function handleGoalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newGoalTitle.trim()) {
      setGoalError('Enter a clear study goal title.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newGoalDate)) {
      setGoalError('Select a valid target date.');
      return;
    }
    onAddGoal({ title: newGoalTitle.trim(), targetDate: newGoalDate });
    setNewGoalTitle('');
    setGoalError(null);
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
            Academic Analytics &amp; Weekly Reports
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Study Insights &amp; Weekly Report
          </h1>
          <p className="text-sm text-muted-foreground">
            Transparent metrics computed exclusively from your saved subjects,
            topics, tasks, goals, and logged study sessions.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onNavigate('plan')}
          className="h-9 w-fit border-border bg-card px-3.5 text-foreground hover:bg-muted"
        >
          <span>Open Daily Plan</span>
          <ArrowRight className="size-3.5" />
        </Button>
      </div>

      {/* A. Study Time Analytics + Interactive Chart */}
      <Card className="luminca-glass-card">
        <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Clock className="size-4 text-[var(--tone-info-text)]" />
              <span>Study Time Analytics</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Logged study &amp; revision duration across daily, weekly, and
              monthly windows.
            </CardDescription>
          </div>

          <div
            role="group"
            aria-label="Study time chart granularity"
            className="inline-flex w-fit rounded-xl border border-border bg-muted p-1"
          >
            {(['daily', 'weekly', 'monthly'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={timeRange === option}
                onClick={() => {
                  setTimeRange(option);
                  setHoveredPointKey(null);
                }}
                className={cn(
                  'cursor-pointer rounded-lg px-3 py-1 text-xs font-medium capitalize transition-colors',
                  timeRange === option
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-border bg-muted px-3.5 py-3">
              <dt className="text-[11px] text-muted-foreground">Total Logged</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                {formatDuration(studyTime.totalMinutes)}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/70 px-3.5 py-3">
              <dt className="text-[11px] text-[var(--tone-info-text)]">Today</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                {formatDuration(studyTime.dailyMinutes)}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/70 px-3.5 py-3">
              <dt className="text-[11px] text-[var(--tone-success-text)]">This Week</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                {formatDuration(studyTime.weeklyMinutes)}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)]/70 px-3.5 py-3">
              <dt className="text-[11px] text-[var(--tone-violet-text)]">This Month</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                {formatDuration(studyTime.monthlyMinutes)}
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)]/75 px-3.5 py-3 sm:col-span-1">
              <dt className="text-[11px] text-[var(--tone-gold-text)]">Avg / Active Day</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                {formatDuration(studyTime.averageDailyMinutes)}
              </dd>
            </div>
          </dl>

          {studyTime.totalSessions === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted px-5 py-7 text-center text-xs text-muted-foreground">
              No completed study sessions logged yet. Mark a scheduled block as
              completed or log a session on Daily Plan to populate study-time
              charts.
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-border bg-muted p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="capitalize">{timeRange} study breakdown</span>
                <span className="font-mono text-foreground">
                  {hoveredPointKey
                    ? (() => {
                        const pt = activeSeries.find(
                          (item) => item.key === hoveredPointKey,
                        );
                        return pt
                          ? `${pt.label}: ${pt.minutes} min (${pt.sessionsCount} sessions)`
                          : `${studyTime.totalSessions} total sessions`;
                      })()
                    : `${studyTime.totalSessions} total logged sessions`}
                </span>
              </div>

              <div className="luminca-no-scrollbar flex h-44 items-end gap-1.5 overflow-x-auto pt-3 sm:grid sm:grid-cols-7">
                {activeSeries.map((pt) => {
                  const pct = Math.max(
                    pt.minutes > 0 ? 10 : 3,
                    Math.round((pt.minutes / maxChartMinutes) * 100),
                  );
                  const isHighlighted = hoveredPointKey === pt.key;
                  return (
                    <button
                      key={pt.key}
                      type="button"
                      onMouseEnter={() => setHoveredPointKey(pt.key)}
                      onFocus={() => setHoveredPointKey(pt.key)}
                      onClick={() => setHoveredPointKey(pt.key)}
                      className="group flex h-full min-w-[44px] flex-1 cursor-pointer flex-col items-center justify-end gap-1.5"
                    >
                      <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {pt.minutes > 0 ? `${pt.minutes}m` : ''}
                      </span>
                      <div className="flex w-full flex-1 items-end justify-center px-1">
                        <div
                          className={cn(
                            'w-full max-w-[36px] rounded-t-lg transition-all duration-200',
                            pt.minutes === 0
                              ? 'bg-[var(--progress-track)]'
                              : isHighlighted
                                ? 'bg-[var(--cta-bg)]'
                                : 'bg-[var(--chart-1)] group-hover:bg-[var(--chart-1)]',
                          )}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {pt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* B. Subject-Wise Analytics & C/D Assignment & Productivity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="luminca-glass-card lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <BookOpen className="size-4 text-[var(--tone-success-text)]" />
              <span>Subject-Wise Comparison</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Logged time, completed topics, and confidence profile per subject.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            {subjectRows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted p-5 text-center text-xs text-muted-foreground">
                Add subjects in Subjects &amp; Topics to view subject comparisons.
              </div>
            ) : (
              subjectRows.map((row) => {
                const timeWidth =
                  row.minutesSpent > 0
                    ? Math.max(
                        8,
                        Math.round((row.minutesSpent / maxSubjectMinutes) * 100),
                      )
                    : 0;
                return (
                  <div
                    key={row.subjectId}
                    className="space-y-2 rounded-xl border border-border bg-muted p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {row.subjectName}
                      </span>
                      <span className="font-mono text-xs text-[var(--tone-info-text)] tabular-nums">
                        {formatDuration(row.minutesSpent)} ·{' '}
                        {row.completedTopics}/{row.totalTopics} topics (
                        {row.completionPercent}%)
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                      <div
                        className="h-full rounded-full bg-[var(--chart-1)] transition-all duration-300"
                        style={{ width: `${timeWidth}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded bg-[var(--tone-success-bg)] px-2 py-0.5 text-[var(--tone-success-text)]">
                        {row.highCount} High
                      </span>
                      <span className="rounded bg-[var(--tone-warning-bg)] px-2 py-0.5 text-[var(--tone-warning-text)]">
                        {row.mediumCount} Medium
                      </span>
                      <span className="rounded bg-[var(--tone-danger-bg)] px-2 py-0.5 text-[var(--tone-danger-text)]">
                        {row.lowCount} Low
                      </span>
                      <span className="ml-auto font-mono text-muted-foreground">
                        {row.pendingTasksCount} pending tasks
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="luminca-glass-card lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <ClipboardCheck className="size-4 text-[var(--tone-violet-text)]" />
              <span>Assignments &amp; Productivity</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Clear separation between planned schedule time and completed
              actual study time.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/70 p-3">
                <div className="text-[11px] text-[var(--tone-info-text)]">
                  Planned in Daily Plan
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-foreground">
                  {formatDuration(assignmentProductivity.plannedMinutes)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/80 p-3">
                <div className="text-[11px] text-[var(--tone-success-text)]">
                  Actual Completed Time
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-foreground">
                  {formatDuration(assignmentProductivity.actualCompletedMinutes)}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
                <dt className="text-muted-foreground">Total Assignments</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {assignmentProductivity.totalAssignments}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
                <dt className="text-muted-foreground">Completed / Pending</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {assignmentProductivity.completedAssignments} /{' '}
                  {assignmentProductivity.pendingAssignments}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
                <dt className="text-muted-foreground">Overdue Assignments</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-[var(--tone-danger-text)]">
                  {assignmentProductivity.overdueAssignments}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
                <dt className="text-muted-foreground">Completion / On-Time</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {assignmentProductivity.completionRate}% /{' '}
                  {assignmentProductivity.onTimeCompletionRate}%
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
                <dt className="text-muted-foreground">All Tasks Done / Postponed</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {assignmentProductivity.tasksCompleted} /{' '}
                  {assignmentProductivity.tasksPostponed}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2.5">
                <dt className="text-muted-foreground">7d Consistency / Wk Trend</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {assignmentProductivity.dailyConsistencyDaysLast7}d (
                  {assignmentProductivity.currentWeekMinutes >=
                  assignmentProductivity.previousWeekMinutes
                    ? '+'
                    : ''}
                  {assignmentProductivity.currentWeekMinutes -
                    assignmentProductivity.previousWeekMinutes}
                  m)
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* E & F. Topic Mastery (clickable!) + Revisions + Goals */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Topic Mastery & Revisions */}
        <Card className="luminca-glass-card lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Layers className="size-4 text-[var(--tone-success-text)]" />
              <span>Topic Mastery &amp; Revisions</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Click any topic to jump directly to Subjects &amp; Topics.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/65 px-2.5 py-2">
                <div className="text-[var(--tone-success-text)]">High Confidence</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {mastery.highConfidence.length}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/65 px-2.5 py-2">
                <div className="text-[var(--tone-warning-text)]">Medium</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {mastery.mediumConfidence.length}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/65 px-2.5 py-2">
                <div className="text-[var(--tone-danger-text)]">Low</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {mastery.lowConfidence.length}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="text-muted-foreground">Revised Topics</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {revisions.topicsRevisedCount}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="text-muted-foreground">Upcoming</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {revisions.upcomingRevisions.length}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="text-muted-foreground">Overdue</div>
                <div className="mt-0.5 font-mono font-semibold text-[var(--tone-danger-text)]">
                  {revisions.overdueRevisions.length}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="text-muted-foreground">Rev. Rate</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  {revisions.revisionCompletionRate}%
                </div>
              </div>
            </div>

            {mastery.needingRevision.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <RefreshCw className="size-3.5 text-[var(--tone-warning-text)]" />
                  <span>Topics needing revision</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mastery.needingRevision.slice(0, 8).map((ref) => (
                    <button
                      key={`${ref.subjectId}:${ref.topic.id}`}
                      type="button"
                      onClick={() => onNavigate('subjects')}
                      className="cursor-pointer rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/50 px-2.5 py-1 text-xs text-[var(--tone-danger-text)] transition-colors hover:bg-[var(--tone-danger-bg)]"
                    >
                      {ref.subjectName}: {ref.topic.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mastery.recentlyCompleted.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <CheckCircle2 className="size-3.5 text-[var(--tone-success-text)]" />
                  <span>Recently completed topics</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mastery.recentlyCompleted.slice(0, 6).map((ref) => (
                    <button
                      key={`${ref.subjectId}:${ref.topic.id}`}
                      type="button"
                      onClick={() => onNavigate('subjects')}
                      className="cursor-pointer rounded-lg border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-2.5 py-1 text-xs text-[var(--tone-success-text)] transition-colors hover:bg-[var(--tone-success-bg)]"
                    >
                      {ref.subjectName}: {ref.topic.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* G. Goal Analytics */}
        <Card className="luminca-glass-card lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Target className="size-4 text-[var(--tone-info-text)]" />
              <span>Study Goal Analytics</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Compare planned vs completed, partial, and missed study goals
              supportively.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <dl className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/70 px-2 py-2">
                <dt className="text-[var(--tone-info-text)]">Planned</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {goalSummary.planned}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/70 px-2 py-2">
                <dt className="text-[var(--tone-success-text)]">Completed</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {goalSummary.completed}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/70 px-2 py-2">
                <dt className="text-[var(--tone-warning-text)]">Partial</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {goalSummary.partial}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/70 px-2 py-2">
                <dt className="text-[var(--tone-danger-text)]">Missed</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {goalSummary.missed}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleGoalSubmit} noValidate className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => {
                    setNewGoalTitle(e.target.value);
                    if (goalError) setGoalError(null);
                  }}
                  placeholder="Add a study goal (e.g. Finish Trees notes)"
                  aria-label="Study goal title"
                  className="luminca-input h-9 min-w-0 flex-1 rounded-lg px-3 text-xs placeholder:text-muted-foreground"
                />
                <input
                  type="date"
                  value={newGoalDate}
                  onChange={(e) => setNewGoalDate(e.target.value)}
                  aria-label="Goal target date"
                  className="luminca-input h-9 rounded-lg px-2.5 font-mono text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 bg-[var(--cta-bg)] px-3.5 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  <Plus className="size-3.5" />
                  <span>Add Goal</span>
                </Button>
              </div>
              {goalError && (
                <p className="flex items-center gap-1 text-xs text-[var(--tone-danger-text)]">
                  <AlertCircle className="size-3.5" />
                  <span>{goalError}</span>
                </p>
              )}
            </form>

            {goals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted p-4 text-center text-xs text-muted-foreground">
                Add your first study goal above to compare planned vs actual
                outcomes honestly.
              </div>
            ) : (
              <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {goals.map((goal) => (
                  <li
                    key={goal.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">
                        {goal.title}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                        {goal.targetDate}
                      </span>
                    </div>
                    <select
                      aria-label={`Status for ${goal.title}`}
                      value={goal.status}
                      onChange={(e) =>
                        onUpdateGoalStatus(
                          goal.id,
                          e.target.value as StudyGoalStatus,
                        )
                      }
                      className={cn(
                        'rounded-lg border px-2 py-1 text-[11px] font-medium',
                        GOAL_STATUS_STYLE[goal.status],
                      )}
                    >
                      {(['planned', 'partial', 'completed', 'missed'] as const).map(
                        (st) => (
                          <option key={st} value={st}>
                            {GOAL_STATUS_LABELS[st]}
                          </option>
                        ),
                      )}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Section 4: Automatic Weekly Academic Report */}
      <Card className="luminca-glass-card border-[var(--tone-gold-border)]/80">
        <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <FileText className="size-4 text-[var(--tone-gold-text)]" />
              <span>Automatic Weekly Academic Report</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Week {weeklyReport.weekKey} ({weeklyReport.weekStartIso} to{' '}
              {weeklyReport.weekEndIso})
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {availableWeeks.map((weekKey, idx) => (
              <button
                key={weekKey}
                type="button"
                onClick={() => setSelectedWeekKey(weekKey)}
                className={cn(
                  'cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors',
                  weeklyReport.weekKey === weekKey
                    ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'border-border bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {idx === 0 ? `Current (${weekKey})` : weekKey}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {!weeklyReport.hasSufficientData ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted px-6 py-10 text-center">
              <BarChart3 className="size-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                Not enough data recorded for {weeklyReport.weekKey} yet
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Complete a study session, finish a topic, or mark an assignment
                completed during this week to generate an automatic summary from
                real records.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* 10 Summary Metrics Grid */}
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-border bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">Study Time</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                    {formatDuration(weeklyReport.totalStudyMinutes)}
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/75 p-3">
                  <dt className="text-[11px] text-[var(--tone-success-text)]">Most Studied</dt>
                  <dd className="mt-0.5 truncate text-sm font-semibold text-foreground">
                    {weeklyReport.mostStudiedSubject
                      ? `${weeklyReport.mostStudiedSubject.name} (${weeklyReport.mostStudiedSubject.minutes}m)`
                      : 'None yet'}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">Least Studied</dt>
                  <dd className="mt-0.5 truncate text-sm font-semibold text-foreground">
                    {weeklyReport.leastStudiedSubject
                      ? `${weeklyReport.leastStudiedSubject.name} (${weeklyReport.leastStudiedSubject.minutes}m)`
                      : 'Need 2+ subjects'}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">
                    Assignments Done / Pending
                  </dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                    {weeklyReport.assignmentsCompleted} /{' '}
                    {weeklyReport.assignmentsPending}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">
                    Topics Done / Need Rev.
                  </dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-foreground">
                    {weeklyReport.topicsCompleted} /{' '}
                    {weeklyReport.topicsNeedingRevision}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Weekly Chart + Consistency */}
                <div className="space-y-3 rounded-xl border border-border bg-muted p-4 lg:col-span-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      Consistency: {weeklyReport.studyConsistencyDays} / 7 days
                    </span>
                    <span className="font-mono text-[var(--tone-info-text)]">
                      Goal: {weeklyReport.weeklyGoalPercent}% (
                      {weeklyReport.totalStudyMinutes}/
                      {weeklyReport.weeklyGoalTargetMinutes}m)
                    </span>
                  </div>

                  <div className="grid h-28 grid-cols-7 items-end gap-1.5">
                    {weeklyReport.dailyBreakdown.map((day) => {
                      const maxDay = Math.max(
                        30,
                        ...weeklyReport.dailyBreakdown.map((d) => d.minutes),
                      );
                      const pct = Math.max(
                        day.minutes > 0 ? 12 : 4,
                        Math.round((day.minutes / maxDay) * 100),
                      );
                      return (
                        <div
                          key={day.key}
                          className="flex h-full flex-col items-center justify-end gap-1"
                        >
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {day.minutes > 0 ? `${day.minutes}m` : ''}
                          </span>
                          <div className="flex w-full flex-1 items-end justify-center">
                            <div
                              className={cn(
                                'w-full max-w-[28px] rounded-t-md',
                                day.minutes > 0 ? 'bg-[var(--chart-1)]' : 'bg-[var(--progress-track)]',
                              )}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {day.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {weeklyReport.achievementsUnlockedThisWeek.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5 text-xs">
                      <Award className="size-3.5 text-[var(--tone-gold-text)]" />
                      <span className="font-medium text-foreground">
                        Unlocked:
                      </span>
                      {weeklyReport.achievementsUnlockedThisWeek.map((entry) => (
                        <Badge
                          key={entry.badgeId}
                          variant="outline"
                          className="border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-[11px] text-[var(--tone-gold-text)]"
                        >
                          {badgeNameMap.get(entry.badgeId) ?? entry.badgeId}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* Suggested Improvements & Upcoming Priorities */}
                <div className="space-y-3 rounded-xl border border-border bg-muted p-4 lg:col-span-6">
                  <div>
                    <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">
                      Suggested Improvements
                    </h3>
                    {weeklyReport.suggestedImprovements.length === 0 ? (
                      <p className="mt-1.5 text-xs text-[var(--tone-success-text)]">
                        Great balance this week—your study target and tasks are
                        on track.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        {weeklyReport.suggestedImprovements.map((tip) => (
                          <li key={tip}>• {tip}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border-t border-border pt-3">
                    <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">
                      Next Week&apos;s Priorities
                    </h3>
                    {weeklyReport.upcomingPriorities.length === 0 ? (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        No pending tasks scheduled yet.
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1.5">
                        {weeklyReport.upcomingPriorities.map((item) => (
                          <li
                            key={`${item.title}-${item.dueDate}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate font-medium text-foreground">
                              {item.title}{' '}
                              <span className="font-normal text-muted-foreground">
                                · {item.subjectName}
                              </span>
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-[var(--tone-info-text)]">
                              <Calendar className="size-3" />
                              {item.dueDate}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
