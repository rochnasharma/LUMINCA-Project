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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[#EADFA6] bg-[#FCF7DF] text-xs text-[#635116]"
          >
            Rewards &amp; Progress
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-[#252A36]">
            XP, Streaks &amp; Achievements
          </h1>
          <p className="text-sm text-[#5B6273]">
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
          className="h-9 w-fit border-[#DFD8CA] bg-[#FFFFFF] px-3.5 text-[#252A36] hover:bg-[#F4F1EA]"
        >
          <span>Log Study Session</span>
        </Button>
      </div>

      {/* Rewards Dashboard Summary */}
      <section aria-label="Rewards summary" className="space-y-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-[#5B6273]">
                Total Experience
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-[#252A36] tabular-nums">
                  {levelInfo.totalXp}
                </span>
                <span className="text-xs font-medium text-[#965710]">XP</span>
              </div>
              <div className="mt-1 text-[11px] text-[#5B6273]">
                {levelInfo.xpRemainingForNext} XP to Level {levelInfo.level + 1}
              </div>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-[#5B6273]">
                Current Level
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-[#252A36] tabular-nums">
                  Lv.{levelInfo.level}
                </span>
                <span className="truncate text-xs font-medium text-[#2E528E]">
                  {levelInfo.title}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#5B6273]">
                {levelInfo.progressPercent}% through current tier
              </div>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-[#5B6273]">
                Achievements Unlocked
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-[#252A36] tabular-nums">
                  {unlockedCount}
                </span>
                <span className="font-mono text-xs text-[#6F7685]">
                  / {badges.length}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#5B6273]">
                Across {REWARD_CATEGORIES.length} study categories
              </div>
            </CardContent>
          </Card>

          <Card className="luminca-glass-card py-4">
            <CardContent className="px-4">
              <div className="text-[11px] font-medium text-[#5B6273]">
                Weekly Challenge Progress
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-[#252A36] tabular-nums">
                  {completedChallengesCount}
                </span>
                <span className="font-mono text-xs text-[#6F7685]">
                  / {challenges.length}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#5B6273]">
                {weekMinutes} / {rewards.weeklyGoalMinutes} min this week
              </div>
            </CardContent>
          </Card>
        </div>

        {recentUnlocked.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#EADFA6]/80 bg-[#FFFDF7]/85 px-4 py-2.5">
            <span className="text-xs font-medium text-[#635116]">
              Recently earned:
            </span>
            {recentUnlocked.map((badge) => (
              <button
                key={badge.id}
                type="button"
                onClick={() => setSelectedBadgeId(badge.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#EADFA6] bg-[#FAF2CC]/75 px-2.5 py-1 text-xs font-medium text-[#635116] transition-colors hover:bg-[#FAF2CC]"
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
        <Card className="luminca-glass-card border-[#B4CEF0] bg-gradient-to-br from-[#FFFFFF] via-[#FBF9F5] to-[#EBF3FD]/60">
          <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div
                className={cn(
                  'flex size-12 shrink-0 items-center justify-center rounded-2xl border',
                  selectedBadge.unlocked
                    ? 'border-[#EADFA6] bg-[#FAF2CC] text-[#7A4B0F]'
                    : 'border-[#DFD8CA] bg-[#F8F6F0] text-[#7B8393]',
                )}
              >
                <AchievementIcon
                  iconKey={selectedBadge.iconKey}
                  className="size-6"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-[#252A36]">
                    {selectedBadge.name}
                  </h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      'font-mono text-[11px]',
                      selectedBadge.unlocked
                        ? 'border-[#A7D3B8] bg-[#D8EBE0] text-[#226042]'
                        : 'border-[#DFD8CA] bg-[#FFFFFF] text-[#5B6273]',
                    )}
                  >
                    {selectedBadge.unlocked
                      ? `Unlocked · +${selectedBadge.xpBonus} XP`
                      : `Locked · +${selectedBadge.xpBonus} XP`}
                  </Badge>
                </div>
                <p className="text-xs text-[#5B6273]">
                  {selectedBadge.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#252A36]">
                  <span>
                    <strong>Requirement:</strong>{' '}
                    {selectedBadge.unlockCondition}
                  </span>
                  <span className="font-mono text-[#2E528E] tabular-nums">
                    Progress: {selectedBadge.progressCurrent} /{' '}
                    {selectedBadge.progressTarget} (
                    {selectedBadge.progressPercent}%)
                  </span>
                  {selectedBadge.unlocked && selectedBadge.unlockedAt && (
                    <span className="font-mono text-[#226042]">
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
                  className="h-8 bg-[#252A36] px-3 text-xs text-[#FAF8F4] hover:bg-[#353C4D]"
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
                className="size-8 p-0 text-[#5B6273] hover:text-[#252A36]"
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
        <Card className="luminca-glass-card border-[#EADFA6] bg-gradient-to-br from-[#FFFFFF] via-[#FDFBF6] to-[#FCF7DF]/70 lg:col-span-7">
          <CardHeader className="border-b border-[#EAE4D9] pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
                <Trophy className="size-4 text-[#965710]" />
                <span>
                  Level {levelInfo.level}: {levelInfo.title}
                </span>
              </CardTitle>
              <Badge className="border border-[#EADFA6] bg-[#FAF2CC] font-mono text-xs text-[#635116] hover:bg-[#FAF2CC]">
                <Zap className="size-3" />
                <span>{levelInfo.totalXp} XP total</span>
              </Badge>
            </div>
            <CardDescription className="text-xs text-[#5B6273]">
              Next milestone: {levelInfo.nextMilestoneTitle} (
              {levelInfo.nextLevelXp} XP)
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#5B6273]">
                <span>Level progression</span>
                <span className="font-mono font-medium text-[#252A36] tabular-nums">
                  {levelInfo.xpIntoLevel} / {levelInfo.xpRequiredForNext} XP (
                  {levelInfo.progressPercent}%)
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#EAE4D9]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#252A36] to-[#5F86C2] transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-[#5B6273]">
                {levelInfo.xpRemainingForNext === 0
                  ? 'Milestone reached!'
                  : `${levelInfo.xpRemainingForNext} XP needed for ${levelInfo.nextMilestoneTitle}.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#EAE4D9] pt-3 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-[#EAE4D9] bg-[#FFFFFF]/80 px-3 py-2">
                <div className="text-[#6F7685]">Study Session</div>
                <div className="mt-0.5 font-mono font-semibold text-[#252A36]">
                  +30 XP
                </div>
              </div>
              <div className="rounded-xl border border-[#EAE4D9] bg-[#FFFFFF]/80 px-3 py-2">
                <div className="text-[#6F7685]">Task Done</div>
                <div className="mt-0.5 font-mono font-semibold text-[#252A36]">
                  +25–40 XP
                </div>
              </div>
              <div className="rounded-xl border border-[#EAE4D9] bg-[#FFFFFF]/80 px-3 py-2">
                <div className="text-[#6F7685]">Topic Finished</div>
                <div className="mt-0.5 font-mono font-semibold text-[#252A36]">
                  +15 XP
                </div>
              </div>
              <div className="rounded-xl border border-[#EAE4D9] bg-[#FFFFFF]/80 px-3 py-2">
                <div className="text-[#6F7685]">Revision</div>
                <div className="mt-0.5 font-mono font-semibold text-[#252A36]">
                  +20 XP
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Daily Streak Tracker */}
        <Card className="luminca-glass-card lg:col-span-5">
          <CardHeader className="border-b border-[#EAE4D9] pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
              <Flame className="size-4 text-[#B4362B]" />
              <span>Study Streaks</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#5B6273]">
              Consistent daily effort without punishing occasional rest days.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-[#F4BCB7] bg-[#FCDAD7]/45 px-2.5 py-2.5">
                <dt className="text-[11px] text-[#B4362B]">Current</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold text-[#252A36] tabular-nums">
                  {streaks.currentStreak}d
                </dd>
              </div>
              <div className="rounded-xl border border-[#EAE4D9] bg-[#F8F6F0] px-2.5 py-2.5">
                <dt className="text-[11px] text-[#5B6273]">Longest</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold text-[#252A36] tabular-nums">
                  {streaks.longestStreak}d
                </dd>
              </div>
              <div className="rounded-xl border border-[#C3DFCE] bg-[#EAF5EE] px-2.5 py-2.5">
                <dt className="text-[11px] text-[#226042]">Total Days</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold text-[#252A36] tabular-nums">
                  {streaks.daysStudiedTotal}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#5B6273]">
                <span>Last 7 days activity</span>
                <span className="font-mono text-[#252A36]">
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
                        ? 'border-[#A7D3B8] bg-[#D8EBE0] text-[#1D5439]'
                        : 'border-[#EAE4D9] bg-[#F8F6F0] text-[#8A909E]',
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
                <p className="text-xs text-[#5B6273]">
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
          <CardHeader className="border-b border-[#EAE4D9] pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
              <Target className="size-4 text-[#2E528E]" />
              <span>Weekly Study Goal</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#5B6273]">
              Adjust your target study minutes for week {activeWeekKey}.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl border border-[#B4CEF0] bg-[#EBF3FD]/70 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#1F3E68]">
                  This week&apos;s progress
                </span>
                <span className="font-mono text-sm font-semibold text-[#252A36] tabular-nums">
                  {weekMinutes} / {rewards.weeklyGoalMinutes} min (
                  {weeklyGoalPercent}%)
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#FFFFFF]">
                <div
                  className="h-full rounded-full bg-[#2E528E] transition-all duration-300"
                  style={{ width: `${weeklyGoalPercent}%` }}
                />
              </div>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-2.5">
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <label
                    htmlFor="weekly-goal-input"
                    className="block text-xs font-medium text-[#252A36]"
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
                  className="h-9 bg-[#252A36] px-4 text-xs text-[#FAF8F4] hover:bg-[#353C4D]"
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
                        ? 'border-[#252A36] bg-[#252A36] text-[#FAF8F4]'
                        : 'border-[#DFD8CA] bg-[#F8F6F0] text-[#5B6273] hover:text-[#252A36]',
                    )}
                  >
                    {preset}m
                  </button>
                ))}
              </div>
              {goalSavedMsg && (
                <p className="text-xs text-[#226042]">{goalSavedMsg}</p>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="luminca-glass-card lg:col-span-7">
          <CardHeader className="border-b border-[#EAE4D9] pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-[#252A36]">
              <CalendarCheck className="size-4 text-[#43356E]" />
              <span>Weekly Challenges ({activeWeekKey})</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#5B6273]">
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
                      ? 'border-[#C3DFCE] bg-[#EAF5EE]/75'
                      : 'border-[#EAE4D9] bg-[#F8F6F0]',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {challenge.completed ? (
                        <CheckCircle2 className="size-4 shrink-0 text-[#226042]" />
                      ) : (
                        <Sparkles className="size-4 shrink-0 text-[#43356E]" />
                      )}
                      <span className="text-sm font-medium text-[#252A36]">
                        {challenge.title}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        'font-mono text-[11px]',
                        challenge.completed
                          ? 'border-[#A7D3B8] bg-[#D8EBE0] text-[#226042]'
                          : 'border-[#D3C9F2] bg-[#F1EEFC] text-[#43356E]',
                      )}
                    >
                      +{challenge.xpReward} XP · {challenge.current}/
                      {challenge.target}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#5B6273]">
                    {challenge.description}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#FFFFFF]">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        challenge.completed ? 'bg-[#3C8D63]' : 'bg-[#6D5CA3]',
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
              className="text-base font-semibold text-[#252A36] sm:text-lg"
            >
              Achievement Categories
            </h2>
            <p className="text-xs text-[#5B6273]">
              Explore rewards across {REWARD_CATEGORIES.length} academic
              disciplines — track live progress even before unlocking.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-[#DFD8CA] bg-[#FFFFFF] font-mono text-xs text-[#252A36]"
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
                ? 'border-[#252A36] bg-[#252A36] text-[#FAF8F4]'
                : 'border-[#DFD8CA] bg-[#FFFFFF] text-[#5B6273] hover:text-[#252A36]',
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
                    ? 'border-[#252A36] bg-[#252A36] text-[#FAF8F4]'
                    : 'border-[#DFD8CA] bg-[#FFFFFF] text-[#5B6273] hover:text-[#252A36]',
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
                    ? 'border-[#EADFA6] bg-gradient-to-br from-[#FFFFFF] to-[#FCF7DF]/80'
                    : 'border-[#EAE4D9] bg-[#F8F6F0]/85 opacity-95',
                  isSelected && 'ring-2 ring-[#2E528E]/55',
                )}
              >
                <CardHeader className="gap-2 px-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex size-9 items-center justify-center rounded-xl border',
                        badge.unlocked
                          ? 'border-[#EADFA6] bg-[#FAF2CC] text-[#7A4B0F]'
                          : 'border-[#DFD8CA] bg-[#FFFFFF] text-[#8A909E]',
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
                            ? 'border-[#A7D3B8] bg-[#D8EBE0] text-[#226042]'
                            : 'border-[#DFD8CA] bg-[#FFFFFF] text-[#6F7685]',
                        )}
                      >
                        {badge.unlocked ? 'Unlocked' : `+${badge.xpBonus} XP`}
                      </Badge>
                      {category && (
                        <span className="text-[10px] text-[#6F7685]">
                          {category.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <CardTitle className="pt-1 text-sm text-[#252A36]">
                    {badge.name}
                  </CardTitle>
                  <CardDescription className="text-xs leading-relaxed text-[#5B6273]">
                    {badge.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-2 border-t border-[#EAE4D9] px-4 pt-2.5 text-[11px]">
                  <div className="flex items-center gap-1.5 text-[#5B6273]">
                    <BookOpen className="size-3 shrink-0 text-[#2E528E]" />
                    <span>{badge.unlockCondition}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#5B6273] tabular-nums">
                      <span>Progress</span>
                      <span>
                        {badge.progressCurrent} / {badge.progressTarget} (
                        {badge.progressPercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E0D5]">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          badge.unlocked ? 'bg-[#3C8D63]' : 'bg-[#5F86C2]',
                        )}
                        style={{ width: `${badge.progressPercent}%` }}
                      />
                    </div>
                  </div>
                  {badge.unlocked && badge.unlockedAt && (
                    <div className="font-mono text-[10px] text-[#226042]">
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
