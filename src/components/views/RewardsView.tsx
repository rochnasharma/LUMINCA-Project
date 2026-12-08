import { type FormEvent, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Flame,
  Lock,
  Sparkles,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { AchievementIcon } from '@/components/rewards/AchievementIcon';
import { RewardsCarousel } from '@/components/rewards/RewardsCarousel';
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
  REWARD_CATEGORIES,
  computeLevelProgress,
  computeStudyStreaks,
  evaluateWeeklyChallenges,
  getBadgeGallery,
  getIsoWeekKey,
  type BadgeStatus,
} from '@/lib/rewards';
import { getTodayIsoDate } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  RewardCategoryId,
  RewardsState,
  StudySessionRecord,
  Subject,
} from '@/types/study';

interface RewardsViewProps {
  rewards: RewardsState;
  subjects: Subject[];
  tasks: AcademicTask[];
  sessions: StudySessionRecord[];
  onUpdateWeeklyGoal: (minutes: number) => void;
  onNavigate: (view: AppView) => void;
}

const WEEKLY_GOAL_PRESETS = [120, 180, 300, 420] as const;

export function RewardsView({
  rewards,
  subjects,
  tasks,
  sessions,
  onUpdateWeeklyGoal,
  onNavigate,
}: RewardsViewProps) {
  const todayIso = getTodayIsoDate();
  const [goalInput, setGoalInput] = useState<string>(() =>
    String(rewards.weeklyGoalMinutes),
  );
  const [goalSavedMsg, setGoalSavedMsg] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | RewardCategoryId>('all');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);

  const levelInfo = useMemo(
    () => computeLevelProgress(rewards.totalXp),
    [rewards.totalXp],
  );
  const streaks = useMemo(
    () => computeStudyStreaks(sessions, todayIso),
    [sessions, todayIso],
  );
  const badges = useMemo(
    () =>
      getBadgeGallery(rewards, {
        subjects,
        tasks,
        sessions,
        todayIso,
      }),
    [rewards, subjects, tasks, sessions, todayIso],
  );
  const challenges = useMemo(
    () => evaluateWeeklyChallenges(subjects, tasks, sessions, todayIso),
    [subjects, tasks, sessions, todayIso],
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
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const completedChallengesCount = challenges.filter((c) => c.completed).length;

  const recentUnlocked = useMemo(
    () =>
      badges
        .filter((badge) => badge.unlocked && badge.unlockedAt)
        .sort((a, b) =>
          (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? ''),
        )
        .slice(0, 4),
    [badges],
  );

  const filteredBadges = useMemo(
    () =>
      selectedCategory === 'all'
        ? badges
        : badges.filter((b) => b.category === selectedCategory),
    [badges, selectedCategory],
  );

  const selectedBadge: BadgeStatus | null = useMemo(
    () => badges.find((b) => b.id === selectedBadgeId) ?? null,
    [badges, selectedBadgeId],
  );

  function handleSaveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(goalInput.trim());
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 15) {
      setGoalSavedMsg('Enter a whole number of minutes (at least 15).');
      return;
    }
    onUpdateWeeklyGoal(parsed);
    setGoalSavedMsg(`Weekly target updated to ${parsed} minutes.`);
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-xs text-[var(--tone-gold-text)]"
          >
            Rewards &amp; Progress
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            XP, Streaks &amp; Achievements
          </h1>
          <p className="text-sm text-muted-foreground">
            Every point, badge, streak, and challenge is earned exclusively from
            your real study sessions, finished topics, revisions, and completed
            tasks.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onNavigate('plan')}
          className="h-9 w-fit border-border bg-card px-3.5 text-foreground hover:bg-muted"
        >
          <span>Log Study Session</span>
        </Button>
      </div>

      {/* Rewards Dashboard Summary */}
      <section aria-label="Rewards summary" className="space-y-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Total Experience
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                  {levelInfo.totalXp}
                </span>
                <span className="text-xs font-medium text-[var(--tone-warning-text)]">XP</span>
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {levelInfo.xpRemainingForNext} XP to Level {levelInfo.level + 1}
              </div>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Current Level
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                  Lv.{levelInfo.level}
                </span>
                <span className="truncate text-xs font-medium text-[var(--tone-info-text)]">
                  {levelInfo.title}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {levelInfo.progressPercent}% through current tier
              </div>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Achievements Unlocked
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                  {unlockedCount}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  / {badges.length}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Across {REWARD_CATEGORIES.length} study categories
              </div>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Weekly Challenge Progress
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                  {completedChallengesCount}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  / {challenges.length}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {weekMinutes} / {rewards.weeklyGoalMinutes} min this week
              </div>
            </CardContent>
          </Card>
        </div>

        {recentUnlocked.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--tone-gold-border)]/80 bg-[var(--tone-gold-bg)]/55 px-4 py-2.5">
            <span className="text-xs font-medium text-[var(--tone-gold-text)]">
              Recently earned:
            </span>
            {recentUnlocked.map((badge) => (
              <button
                key={badge.id}
                type="button"
                onClick={() => setSelectedBadgeId(badge.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)]/75 px-2.5 py-1 text-xs font-medium text-[var(--tone-gold-text)] transition-colors hover:bg-[var(--tone-gold-bg)]"
              >
                <AchievementIcon iconKey={badge.iconKey} className="size-3.5" />
                <span>{badge.name}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Horizontal Bubble & Glass Rewards Slider */}
      <RewardsCarousel
        badges={badges}
        selectedBadgeId={selectedBadgeId}
        onSelectBadge={(badge) =>
          setSelectedBadgeId((prev) => (prev === badge.id ? null : badge.id))
        }
      />

      {/* Selected Reward Detail Drawer */}
      {selectedBadge && (
        <Card className="luminca-glass-card border-[var(--tone-info-border)] bg-card">
          <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div
                className={cn(
                  'flex size-12 shrink-0 items-center justify-center rounded-2xl border',
                  selectedBadge.unlocked
                    ? 'border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-[var(--tone-gold-text)]'
                    : 'border-border bg-muted text-muted-foreground',
                )}
              >
                <AchievementIcon
                  iconKey={selectedBadge.iconKey}
                  className="size-6"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">
                    {selectedBadge.name}
                  </h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      'font-mono text-[11px]',
                      selectedBadge.unlocked
                        ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                        : 'border-border bg-card text-muted-foreground',
                    )}
                  >
                    {selectedBadge.unlocked
                      ? `Unlocked · +${selectedBadge.xpBonus} XP`
                      : `Locked · +${selectedBadge.xpBonus} XP`}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {selectedBadge.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground">
                  <span>
                    <strong>Requirement:</strong>{' '}
                    {selectedBadge.unlockCondition}
                  </span>
                  <span className="font-mono text-[var(--tone-info-text)] tabular-nums">
                    Progress: {selectedBadge.progressCurrent} /{' '}
                    {selectedBadge.progressTarget} (
                    {selectedBadge.progressPercent}%)
                  </span>
                  {selectedBadge.unlocked && selectedBadge.unlockedAt && (
                    <span className="font-mono text-[var(--tone-success-text)]">
                      Earned {selectedBadge.unlockedAt.slice(0, 10)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
              {!selectedBadge.unlocked && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onNavigate('plan')}
                  className="h-8 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  Work Toward This
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedBadgeId(null)}
                aria-label="Close reward details"
                className="size-8 p-0 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Level & Streak Top Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Level Progress */}
        <Card className="luminca-glass-card border-[var(--tone-gold-border)] bg-card lg:col-span-7">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <Trophy className="size-4 text-[var(--tone-warning-text)]" />
                <span>
                  Level {levelInfo.level}: {levelInfo.title}
                </span>
              </CardTitle>
              <Badge className="border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] font-mono text-xs text-[var(--tone-gold-text)] hover:bg-[var(--tone-gold-bg)]">
                <Zap className="size-3" />
                <span>{levelInfo.totalXp} XP total</span>
              </Badge>
            </div>
            <CardDescription className="text-xs text-muted-foreground">
              Next milestone: {levelInfo.nextMilestoneTitle} (
              {levelInfo.nextLevelXp} XP)
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Level progression</span>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {levelInfo.xpIntoLevel} / {levelInfo.xpRequiredForNext} XP (
                  {levelInfo.progressPercent}%)
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--chart-1)] to-[var(--chart-3)] transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {levelInfo.xpRemainingForNext === 0
                  ? 'Milestone reached!'
                  : `${levelInfo.xpRemainingForNext} XP needed for ${levelInfo.nextMilestoneTitle}.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-3 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-card/80 px-3 py-2">
                <div className="text-muted-foreground">Study Session</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  +30 XP
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card/80 px-3 py-2">
                <div className="text-muted-foreground">Task Done</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  +25–40 XP
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card/80 px-3 py-2">
                <div className="text-muted-foreground">Topic Finished</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  +15 XP
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card/80 px-3 py-2">
                <div className="text-muted-foreground">Revision</div>
                <div className="mt-0.5 font-mono font-semibold text-foreground">
                  +20 XP
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Daily Streak Tracker */}
        <Card className="luminca-glass-card lg:col-span-5">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Flame className="size-4 text-[var(--tone-danger-text)]" />
              <span>Study Streaks</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Consistent daily effort without punishing occasional rest days.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/45 px-2.5 py-2.5">
                <dt className="text-[11px] text-[var(--tone-danger-text)]">Current</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                  {streaks.currentStreak}d
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-muted px-2.5 py-2.5">
                <dt className="text-[11px] text-muted-foreground">Longest</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                  {streaks.longestStreak}d
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-2.5 py-2.5">
                <dt className="text-[11px] text-[var(--tone-success-text)]">Total Days</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                  {streaks.daysStudiedTotal}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Last 7 days activity</span>
                <span className="font-mono text-foreground">
                  {streaks.weeklyActiveDays} / 7 days active
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {streaks.weeklyActivity.map((day) => (
                  <div
                    key={day.dateIso}
                    title={`${day.dateIso}: ${day.minutes} min`}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border py-2 text-center transition-colors',
                      day.active
                        ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                        : 'border-border bg-muted text-muted-foreground',
                    )}
                  >
                    <span className="text-[10px] font-medium">
                      {day.dayLabel}
                    </span>
                    <span className="mt-0.5 font-mono text-[10px] tabular-nums">
                      {day.minutes > 0 ? `${day.minutes}m` : '—'}
                    </span>
                  </div>
                ))}
              </div>
              {streaks.daysStudiedTotal === 0 && (
                <p className="text-xs text-muted-foreground">
                  No study streak logged yet—complete your first study block in
                  Daily Plan to start Day 1.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Goal & Challenges */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="luminca-glass-card lg:col-span-5">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Target className="size-4 text-[var(--tone-info-text)]" />
              <span>Weekly Study Goal</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Adjust your target study minutes for week {activeWeekKey}.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/70 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[var(--tone-info-text)]">
                  This week&apos;s progress
                </span>
                <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {weekMinutes} / {rewards.weeklyGoalMinutes} min (
                  {weeklyGoalPercent}%)
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                <div
                  className="h-full rounded-full bg-[var(--chart-1)] transition-all duration-300"
                  style={{ width: `${weeklyGoalPercent}%` }}
                />
              </div>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-2.5">
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <label
                    htmlFor="weekly-goal-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Weekly target (minutes)
                  </label>
                  <input
                    id="weekly-goal-input"
                    type="number"
                    min={15}
                    step={15}
                    value={goalInput}
                    onChange={(event) => {
                      setGoalInput(event.target.value);
                      if (goalSavedMsg) setGoalSavedMsg(null);
                    }}
                    className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-sm tabular-nums"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 bg-[var(--cta-bg)] px-4 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  Save Goal
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WEEKLY_GOAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setGoalInput(String(preset));
                      onUpdateWeeklyGoal(preset);
                      setGoalSavedMsg(`Weekly target updated to ${preset} minutes.`);
                    }}
                    className={cn(
                      'cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors',
                      rewards.weeklyGoalMinutes === preset
                        ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                        : 'border-border bg-muted text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {preset}m
                  </button>
                ))}
              </div>
              {goalSavedMsg && (
                <p className="text-xs text-[var(--tone-success-text)]">{goalSavedMsg}</p>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="luminca-glass-card lg:col-span-7">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <CalendarCheck className="size-4 text-[var(--tone-violet-text)]" />
              <span>Weekly Challenges ({activeWeekKey})</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Optional challenges tracked live against your real study activity.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            {challenges.map((challenge) => {
              const pct = Math.min(
                100,
                Math.round((challenge.current / challenge.target) * 100),
              );
              return (
                <div
                  key={challenge.id}
                  className={cn(
                    'rounded-xl border p-3.5 transition-colors',
                    challenge.completed
                      ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/75'
                      : 'border-border bg-muted',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {challenge.completed ? (
                        <CheckCircle2 className="size-4 shrink-0 text-[var(--tone-success-text)]" />
                      ) : (
                        <Sparkles className="size-4 shrink-0 text-[var(--tone-violet-text)]" />
                      )}
                      <span className="text-sm font-medium text-foreground">
                        {challenge.title}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        'font-mono text-[11px]',
                        challenge.completed
                          ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                          : 'border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]',
                      )}
                    >
                      +{challenge.xpReward} XP · {challenge.current}/
                      {challenge.target}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {challenge.description}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        challenge.completed ? 'bg-[var(--chart-2)]' : 'bg-[var(--chart-3)]',
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Achievement Categories & Full Badge Gallery */}
      <section aria-labelledby="badges-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="badges-heading"
              className="text-base font-semibold text-foreground sm:text-lg"
            >
              Achievement Categories
            </h2>
            <p className="text-xs text-muted-foreground">
              Explore rewards across {REWARD_CATEGORIES.length} academic
              disciplines — track live progress even before unlocking.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-border bg-card font-mono text-xs text-foreground"
          >
            {unlockedCount} / {badges.length} unlocked
          </Badge>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Reward categories"
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={cn(
              'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              selectedCategory === 'all'
                ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            All ({unlockedCount}/{badges.length})
          </button>
          {REWARD_CATEGORIES.map((category) => {
            const catBadges = badges.filter((b) => b.category === category.id);
            const catUnlocked = catBadges.filter((b) => b.unlocked).length;
            const active = selectedCategory === category.id;

            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category.id)}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {category.label} ({catUnlocked}/{catBadges.length})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {filteredBadges.map((badge) => {
            const category = REWARD_CATEGORIES.find(
              (c) => c.id === badge.category,
            );
            const isSelected = selectedBadgeId === badge.id;

            return (
              <Card
                key={badge.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setSelectedBadgeId((prev) =>
                    prev === badge.id ? null : badge.id,
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedBadgeId((prev) =>
                      prev === badge.id ? null : badge.id,
                    );
                  }
                }}
                className={cn(
                  'luminca-glass-card-interactive cursor-pointer justify-between py-4 transition-all',
                  badge.unlocked
                    ? 'border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)]/45'
                    : 'border-border bg-muted/85 opacity-95',
                  isSelected && 'ring-2 ring-[var(--ring)]/55',
                )}
              >
                <CardHeader className="gap-2 px-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex size-9 items-center justify-center rounded-xl border',
                        badge.unlocked
                          ? 'border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-[var(--tone-gold-text)]'
                          : 'border-border bg-card text-muted-foreground',
                      )}
                    >
                      {badge.unlocked ? (
                        <AchievementIcon
                          iconKey={badge.iconKey}
                          className="size-4"
                        />
                      ) : (
                        <Lock className="size-4" />
                      )}
                    </span>
                    <div className="flex flex-col items-end gap-1">
                      <Badge
                        variant="outline"
                        className={cn(
                          'font-mono text-[10px]',
                          badge.unlocked
                            ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                            : 'border-border bg-card text-muted-foreground',
                        )}
                      >
                        {badge.unlocked ? 'Unlocked' : `+${badge.xpBonus} XP`}
                      </Badge>
                      {category && (
                        <span className="text-[10px] text-muted-foreground">
                          {category.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <CardTitle className="pt-1 text-sm text-foreground">
                    {badge.name}
                  </CardTitle>
                  <CardDescription className="text-xs leading-relaxed text-muted-foreground">
                    {badge.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2 border-t border-border px-4 pt-2.5 text-[11px]">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <BookOpen className="size-3 shrink-0 text-[var(--tone-info-text)]" />
                    <span>{badge.unlockCondition}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                      <span>Progress</span>
                      <span>
                        {badge.progressCurrent} / {badge.progressTarget} (
                        {badge.progressPercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          badge.unlocked ? 'bg-[var(--chart-2)]' : 'bg-[var(--chart-1)]',
                        )}
                        style={{ width: `${badge.progressPercent}%` }}
                      />
                    </div>
                  </div>
                  {badge.unlocked && badge.unlockedAt && (
                    <div className="font-mono text-[10px] text-[var(--tone-success-text)]">
                      Unlocked on {badge.unlockedAt.slice(0, 10)}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
