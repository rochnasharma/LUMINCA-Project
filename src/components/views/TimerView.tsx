import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlarmClockCheck,
  AlertCircle,
  BarChart3,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AlarmSoundSelector } from '@/components/tasks/AlarmSoundSelector';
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
  getAlarmPlaybackState,
  getAlarmSoundDefinition,
  isTimerAlarmEnabled,
  playTaskAlarm,
  resolveAlarmSound,
  resolveAlarmVolume,
  stopTaskAlarm,
  subscribeAlarmPlaybackState,
} from '@/lib/sound';
import { formatCountdown, formatDisplayDate } from '@/lib/tasks';
import {
  BREAK_DURATION_PRESETS,
  type BrowserNotificationState,
  computeStudyHistoryStats,
  computeStudyTimerRemainingSeconds,
  DEFAULT_POMODORO_SETTINGS,
  getBrowserNotificationStatus,
  getStudyTimerProgress,
  requestBrowserNotificationAccess,
  setCustomStudyDuration,
  STUDY_DURATION_PRESETS,
} from '@/lib/timer';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AlarmSoundId,
  AppView,
  PomodoroSettings,
  SoundPreference,
  StudySessionRecord,
  StudyTimerMode,
  StudyTimerRuntimeState,
  Subject,
} from '@/types/study';

interface TimerViewProps {
  timerState: StudyTimerRuntimeState;
  nowMs: number;
  tasks: AcademicTask[];
  subjects: Subject[];
  sessions: StudySessionRecord[];
  soundPrefs: SoundPreference;
  alarmRinging: boolean;
  alarmBlocked: boolean;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  onStartOrResume: () => void;
  onPause: () => void;
  onReset: () => void;
  onStop: () => void;
  onSelectPresetMinutes: (minutes: number) => void;
  onApplyCustomDuration: (nextState: StudyTimerRuntimeState) => void;
  onSwitchMode: (mode: StudyTimerMode) => void;
  onUpdatePomodoro: (partial: Partial<PomodoroSettings>) => void;
  onSelectTask: (taskId: string | null) => void;
  onSelectAlarmSound: (alarmId: AlarmSoundId) => void;
  onStartBreak: (breakMinutes: number) => void;
  onStartAgain: () => void;
  onStopAlarm: () => void;
  onRetryBlockedAlarm: () => void;
  onNavigate: (view: AppView) => void;
}

function formatTotalDurationHuman(totalSeconds: number): string {
  const mins = Math.max(1, Math.round(totalSeconds / 60));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${mins} min`;
  return rem === 0 ? `${hours}h` : `${hours}h ${rem}m`;
}

export function TimerView({
  timerState,
  nowMs,
  tasks,
  subjects,
  sessions,
  soundPrefs,
  alarmRinging,
  alarmBlocked,
  onUpdateSoundPrefs,
  onStartOrResume,
  onPause,
  onReset,
  onStop,
  onSelectPresetMinutes,
  onApplyCustomDuration,
  onSwitchMode,
  onUpdatePomodoro,
  onSelectTask,
  onSelectAlarmSound,
  onStartBreak,
  onStartAgain,
  onStopAlarm,
  onRetryBlockedAlarm,
  onNavigate,
}: TimerViewProps) {
  const [customHoursInput, setCustomHoursInput] = useState(() =>
    String(timerState.customHours),
  );
  const [customMinutesInput, setCustomMinutesInput] = useState(() =>
    String(timerState.customMinutes),
  );
  const [customDurationError, setCustomDurationError] = useState<string | null>(
    null,
  );
  const [customBreakInput, setCustomBreakInput] = useState(() =>
    String(timerState.customBreakMinutes || 5),
  );
  const [notifStatus, setNotifStatus] = useState<BrowserNotificationState>(() =>
    getBrowserNotificationStatus(),
  );
  const [playbackState, setPlaybackState] = useState(getAlarmPlaybackState);

  useEffect(() => {
    setCustomHoursInput(String(timerState.customHours));
    setCustomMinutesInput(String(timerState.customMinutes));
    setCustomBreakInput(String(timerState.customBreakMinutes || 5));
  }, [
    timerState.customHours,
    timerState.customMinutes,
    timerState.customBreakMinutes,
  ]);

  useEffect(() => {
    return subscribeAlarmPlaybackState(() => {
      setPlaybackState(getAlarmPlaybackState());
    });
  }, []);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects],
  );
  const taskMap = useMemo(
    () => new Map(tasks.map((t) => [t.id, t])),
    [tasks],
  );
  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.completed),
    [tasks],
  );
  const historyStats = useMemo(
    () => computeStudyHistoryStats(sessions, tasks),
    [sessions, tasks],
  );

  const remainingSeconds = computeStudyTimerRemainingSeconds(timerState, nowMs);
  const progress = getStudyTimerProgress(timerState, nowMs);
  const durationMinutes = Math.max(
    1,
    Math.round(timerState.durationSeconds / 60),
  );

  const linkedTask = timerState.linkedTaskId
    ? taskMap.get(timerState.linkedTaskId) ?? null
    : null;
  const linkedTaskSubject = linkedTask
    ? subjectMap.get(linkedTask.subjectId) ?? 'General'
    : null;

  const activeAlarmId = resolveAlarmSound(
    timerState.alarmSound ?? soundPrefs.alarmSound,
  );
  const activeAlarmDef = getAlarmSoundDefinition(activeAlarmId);
  const alarmEnabled = isTimerAlarmEnabled(soundPrefs);
  const alarmVolume = resolveAlarmVolume(soundPrefs.alarmVolume);
  const isTestingAlarm =
    playbackState.mode === 'alarm' && playbackState.taskId === 'study-timer-test';

  // Large progress ring geometry
  const ringRadius = 92;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progress);

  const phaseMeta =
    timerState.phase === 'short-break'
      ? {
          label: 'Short Break',
          badgeCls:
            'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
          strokeCls: 'stroke-[var(--tone-success-text)]',
        }
      : timerState.phase === 'long-break'
        ? {
            label: 'Long Break',
            badgeCls:
              'border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]',
            strokeCls: 'stroke-[var(--tone-violet-text)]',
          }
        : {
            label: timerState.mode === 'pomodoro' ? 'Pomodoro Focus' : 'Focus Study',
            badgeCls:
              'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
            strokeCls: 'stroke-primary',
          };

  const statusText =
    timerState.status === 'running'
      ? 'Running'
      : timerState.status === 'paused'
        ? 'Paused'
        : timerState.status === 'completed'
          ? 'Completed'
          : 'Ready';

  function handleCustomDurationSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const hours = customHoursInput.trim() === '' ? 0 : Number(customHoursInput);
    const mins =
      customMinutesInput.trim() === '' ? 0 : Number(customMinutesInput);
    const res = setCustomStudyDuration(timerState, hours, mins);
    if (!res.ok) {
      setCustomDurationError(res.error);
      return;
    }
    setCustomDurationError(null);
    onApplyCustomDuration(res.state);
  }

  function handleStartCustomBreak() {
    const mins = Number(customBreakInput);
    const safeMin =
      Number.isFinite(mins) && mins >= 1 ? Math.min(90, Math.round(mins)) : 5;
    onStartBreak(safeMin);
  }

  async function handleEnableNotifications() {
    const res = await requestBrowserNotificationAccess();
    setNotifStatus(res);
  }

  function handleToggleTestAlarm() {
    if (isTestingAlarm) {
      stopTaskAlarm();
      return;
    }
    void playTaskAlarm(activeAlarmId, soundPrefs, 'study-timer-test', {
      maxDurationMs: 15_000,
    });
  }

  const isCompletedPhase = timerState.status === 'completed';
  const suggestedBreakMinutes =
    timerState.mode === 'pomodoro'
      ? timerState.pomodoroCompletedSessions > 0 &&
        timerState.pomodoroCompletedSessions %
          timerState.pomodoroSettings.sessionsBeforeLongBreak ===
          0
        ? timerState.pomodoroSettings.longBreakMinutes
        : timerState.pomodoroSettings.shortBreakMinutes
      : timerState.customBreakMinutes || 5;

  return (
    <div className="box-border w-full max-w-full min-w-0 space-y-6">
      {/* Header + Mode Switcher + Notification Permission Pill */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-xs text-[var(--tone-info-text)]"
          >
            Focus Studio · Timestamp Accurate
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Study Timer &amp; Alarms
          </h1>
          <p className="text-sm text-muted-foreground">
            Customize countdowns, Pomodoro cycles, breaks, task focus links, and
            10 selectable alarm tones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Study timer mode"
            className="inline-flex rounded-xl border border-border bg-muted p-1"
          >
            {(
              [
                { id: 'countdown', label: 'Countdown' },
                { id: 'pomodoro', label: 'Pomodoro' },
                { id: 'break', label: 'Break' },
              ] as const
            ).map((opt) => {
              const selected = timerState.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSwitchMode(opt.id)}
                  className={cn(
                    'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                    selected
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {notifStatus === 'granted' ? (
            <Badge
              variant="outline"
              className="h-9 gap-1.5 rounded-xl border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-3 text-xs text-[var(--tone-success-text)]"
            >
              <BellRing className="size-3.5" />
              <span>Alerts Enabled</span>
            </Badge>
          ) : notifStatus === 'denied' ? (
            <Badge
              variant="outline"
              title="Browser notifications are currently blocked. Allow notifications in your browser site settings to receive desktop alerts when timers finish."
              className="h-9 gap-1.5 rounded-xl border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 text-xs text-[var(--tone-warning-text)]"
            >
              <BellOff className="size-3.5" />
              <span>Alerts Blocked in Browser</span>
            </Badge>
          ) : notifStatus === 'default' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleEnableNotifications}
              className="h-9 rounded-xl border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-accent"
            >
              <Bell className="size-3.5 text-primary" />
              <span>Enable Browser Alerts</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Browser notification help text when blocked or ungranted */}
      {notifStatus === 'denied' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/70 px-4 py-2.5 text-xs text-[var(--tone-warning-text)]"
        >
          <span>
            Browser desktop notifications are currently blocked. Open site
            permissions in your browser&apos;s address bar and allow
            Notifications to get alerts when studying in other tabs.
          </span>
        </div>
      )}

      {/* Active Task Association Bar */}
      <Card className="luminca-glass-card">
        <CardContent className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="study-timer-task-select"
              className="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
            >
              {linkedTask ? 'Currently Studying' : 'Link Study Task (Optional)'}
            </label>
            {linkedTask ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-semibold text-foreground">
                  {linkedTaskSubject} — {linkedTask.title}
                </span>
                {(historyStats.timeSpentByTaskId.get(linkedTask.id) ?? 0) >
                  0 && (
                  <Badge
                    variant="outline"
                    className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] font-mono text-[11px] text-[var(--tone-info-text)]"
                  >
                    {historyStats.timeSpentByTaskId.get(linkedTask.id)}m total
                    spent
                  </Badge>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Associate a task so completed focus blocks track time spent on
                that assignment without auto-completing it.
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              id="study-timer-task-select"
              aria-label="Select task to study"
              value={timerState.linkedTaskId ?? ''}
              onChange={(e) => onSelectTask(e.target.value || null)}
              className="luminca-input h-9 w-full min-w-[210px] rounded-xl px-3 text-xs font-medium sm:w-64"
            >
              <option value="">Free Study Session (No task)</option>
              {activeTasks.map((task) => {
                const subj = subjectMap.get(task.subjectId) ?? 'General';
                const logged = historyStats.timeSpentByTaskId.get(task.id) ?? 0;
                return (
                  <option key={task.id} value={task.id}>
                    {subj} — {task.title}
                    {logged > 0 ? ` (${logged}m)` : ''}
                  </option>
                );
              })}
            </select>
            {activeTasks.length === 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('tasks')}
                className="h-9 rounded-xl border-border bg-card px-3 text-xs"
              >
                Add Task
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Main Central Countdown Card + Controls */}
      <Card className="luminca-hero-surface relative overflow-hidden rounded-3xl">
        <CardContent className="px-4 py-7 sm:px-8 sm:py-9">
          <div className="flex flex-col items-center space-y-6 text-center">
            {/* Phase & Status Badges */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge variant="outline" className={cn('text-xs', phaseMeta.badgeCls)}>
                {timerState.phase === 'study' ? (
                  <Timer className="size-3.5" />
                ) : (
                  <Coffee className="size-3.5" />
                )}
                <span>{phaseMeta.label}</span>
              </Badge>

              <Badge
                variant="outline"
                className="border-border bg-card/85 font-mono text-xs text-foreground"
              >
                {statusText}
              </Badge>

              <Badge
                variant="outline"
                className="border-border bg-card/85 text-xs text-muted-foreground"
              >
                {alarmEnabled ? (
                  <>
                    <Bell className="size-3 text-primary" />
                    <span>{activeAlarmDef.name}</span>
                  </>
                ) : (
                  <>
                    <BellOff className="size-3" />
                    <span>Alarm Muted</span>
                  </>
                )}
              </Badge>
            </div>

            {/* Audio Blocked Alert Banner */}
            {alarmBlocked && (
              <div
                role="alert"
                className="flex w-full max-w-md flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-4 py-2.5 text-left text-xs text-[var(--tone-warning-text)]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>
                    Browser blocked automatic alarm audio playback.
                  </span>
                </div>
                <button
                  type="button"
                  data-sound-effect="false"
                  onClick={onRetryBlockedAlarm}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-current/25 bg-background/80 px-2.5 text-[11px] font-semibold text-foreground"
                >
                  <Volume2 className="size-3" />
                  <span>Enable Audio</span>
                </button>
              </div>
            )}

            {/* Central Progress Ring OR Completion Celebration View */}
            {isCompletedPhase ? (
              <div
                role="status"
                aria-live="polite"
                className="luminca-celebrate-enter flex w-full max-w-lg flex-col items-center space-y-4 rounded-3xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/35 px-6 py-7"
              >
                <div className="relative flex size-20 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="luminca-timer-complete-beacon absolute inset-0 rounded-full border-2 border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]"
                  />
                  <div className="relative flex size-14 items-center justify-center rounded-full border border-border bg-card shadow-md">
                    <AlarmClockCheck className="size-7 text-[var(--tone-success-text)]" />
                  </div>
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                    {timerState.phase === 'study'
                      ? 'Study session completed!'
                      : 'Break completed!'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Completed{' '}
                    <strong className="text-foreground">
                      {formatTotalDurationHuman(
                        timerState.completedDurationSeconds ||
                          timerState.durationSeconds,
                      )}
                    </strong>
                    {linkedTask
                      ? ` · Logged for "${linkedTask.title}"`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {alarmRinging && (
                    <Button
                      type="button"
                      data-sound-effect="false"
                      onClick={onStopAlarm}
                      className="h-10 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-4 text-xs font-semibold text-[var(--tone-danger-text)] hover:opacity-90"
                    >
                      <BellOff className="size-4" />
                      <span>Stop Alarm</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    onClick={onStartAgain}
                    className="h-10 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover-bg)]"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Start Again</span>
                  </Button>

                  {timerState.phase === 'study' && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onStartBreak(suggestedBreakMinutes)}
                      className="h-10 rounded-xl border-border bg-card px-4 text-xs font-medium text-foreground hover:bg-accent"
                    >
                      <Coffee className="size-3.5 text-[var(--tone-success-text)]" />
                      <span>Take a Break ({suggestedBreakMinutes}m)</span>
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  'relative flex size-56 items-center justify-center sm:size-64',
                  timerState.status === 'running' && 'luminca-timer-ring-running',
                )}
              >
                <svg
                  viewBox="0 0 220 220"
                  className="size-full -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="110"
                    cy="110"
                    r={ringRadius}
                    fill="none"
                    strokeWidth="9"
                    className="stroke-border/75"
                  />
                  <circle
                    cx="110"
                    cy="110"
                    r={ringRadius}
                    fill="none"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    className={cn(
                      'transition-[stroke-dashoffset,stroke] duration-300 ease-out',
                      phaseMeta.strokeCls,
                    )}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center space-y-1 px-4">
                  <span
                    data-testid="study-timer-countdown"
                    aria-label={`Remaining time ${formatCountdown(remainingSeconds)}`}
                    className="font-mono text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-5xl"
                  >
                    {formatCountdown(remainingSeconds)}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    of {formatTotalDurationHuman(timerState.durationSeconds)} ·{' '}
                    {Math.round(progress * 100)}%
                  </span>
                </div>
              </div>
            )}

            {/* Pomodoro Session Progress Dots */}
            {timerState.mode === 'pomodoro' && (
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  Pomodoro Cycle:
                </span>
                <div className="flex items-center gap-1.5">
                  {Array.from({
                    length: timerState.pomodoroSettings.sessionsBeforeLongBreak,
                  }).map((_, idx) => {
                    const cyclePos =
                      timerState.pomodoroCompletedSessions %
                      timerState.pomodoroSettings.sessionsBeforeLongBreak;
                    const filled =
                      timerState.pomodoroCompletedSessions > 0 &&
                      cyclePos === 0
                        ? true
                        : idx < cyclePos;
                    return (
                      <span
                        key={idx}
                        aria-hidden="true"
                        className={cn(
                          'size-3 rounded-full border transition-all',
                          filled
                            ? 'border-primary bg-primary shadow-2xs'
                            : 'border-border bg-card',
                        )}
                      />
                    );
                  })}
                </div>
                <span className="font-mono text-[11px] tabular-nums">
                  ({timerState.pomodoroCompletedSessions} sessions done)
                </span>
              </div>
            )}

            {/* Primary Timer Transport Controls */}
            {!isCompletedPhase && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {timerState.status === 'idle' && (
                  <Button
                    type="button"
                    onClick={onStartOrResume}
                    className="h-11 rounded-2xl bg-[var(--cta-bg)] px-6 text-sm font-semibold text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover-bg)]"
                  >
                    <Play className="size-4 fill-current" />
                    <span>Start</span>
                  </Button>
                )}

                {timerState.status === 'running' && (
                  <Button
                    type="button"
                    onClick={onPause}
                    className="h-11 rounded-2xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-6 text-sm font-semibold text-[var(--tone-warning-text)] hover:opacity-90"
                  >
                    <Pause className="size-4 fill-current" />
                    <span>Pause</span>
                  </Button>
                )}

                {timerState.status === 'paused' && (
                  <Button
                    type="button"
                    onClick={onStartOrResume}
                    className="h-11 rounded-2xl bg-[var(--cta-bg)] px-6 text-sm font-semibold text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover-bg)]"
                  >
                    <Play className="size-4 fill-current" />
                    <span>Resume</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={onReset}
                  className="h-11 rounded-2xl border-border bg-card px-4 text-xs font-medium text-foreground hover:bg-accent"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Reset</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={onStop}
                  className="h-11 rounded-2xl border-border bg-card px-4 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <Square className="size-3.5 fill-current" />
                  <span>Stop</span>
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Configuration & Alarm Studio Grid */}
      <div className="grid w-full max-w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Duration Presets, Custom Hours/Mins, Pomodoro or Break Settings */}
        <Card className="luminca-glass-card min-w-0 lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <SlidersHorizontal className="size-4 text-primary" />
              <span>
                {timerState.mode === 'pomodoro'
                  ? 'Pomodoro Configuration'
                  : timerState.mode === 'break'
                    ? 'Break Timer Presets'
                    : 'Study Duration Presets'}
              </span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {timerState.mode === 'pomodoro'
                ? 'Customize focus intervals, short breaks, long breaks, and cycles.'
                : timerState.mode === 'break'
                  ? 'Recharge cleanly between study blocks without auto-starting focus next.'
                  : 'Pick any preset (5m–90m) or enter exact custom hours and minutes.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            {timerState.mode === 'countdown' && (
              <>
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-foreground">
                    Quick Duration Options
                  </span>
                  <div
                    role="group"
                    aria-label="Study duration presets"
                    className="grid grid-cols-5 gap-2"
                  >
                    {STUDY_DURATION_PRESETS.map((mins) => {
                      const active =
                        durationMinutes === mins &&
                        timerState.phase === 'study';
                      return (
                        <button
                          key={mins}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelectPresetMinutes(mins)}
                          className={cn(
                            'h-9 cursor-pointer rounded-xl border font-mono text-xs font-semibold transition-all tabular-nums',
                            active
                              ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)] shadow-2xs'
                              : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                          )}
                        >
                          {mins}m
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form
                  onSubmit={handleCustomDurationSubmit}
                  noValidate
                  className="space-y-2.5 border-t border-border pt-4"
                >
                  <span className="block text-xs font-medium text-foreground">
                    Custom Duration (Hours &amp; Minutes)
                  </span>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="custom-timer-hours"
                        className="block text-[11px] text-muted-foreground"
                      >
                        Hours
                      </label>
                      <input
                        id="custom-timer-hours"
                        type="number"
                        min={0}
                        max={12}
                        step={1}
                        inputMode="numeric"
                        value={customHoursInput}
                        onChange={(e) => {
                          setCustomHoursInput(e.target.value);
                          setCustomDurationError(null);
                        }}
                        className="luminca-input h-9 w-20 rounded-xl px-2.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="custom-timer-minutes"
                        className="block text-[11px] text-muted-foreground"
                      >
                        Minutes
                      </label>
                      <input
                        id="custom-timer-minutes"
                        type="number"
                        min={0}
                        max={59}
                        step={1}
                        inputMode="numeric"
                        value={customMinutesInput}
                        onChange={(e) => {
                          setCustomMinutesInput(e.target.value);
                          setCustomDurationError(null);
                        }}
                        className="luminca-input h-9 w-20 rounded-xl px-2.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-xl border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-accent"
                    >
                      Set Duration
                    </Button>
                  </div>
                  {customDurationError && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-[var(--tone-danger-text)]"
                    >
                      {customDurationError}
                    </p>
                  )}
                </form>
              </>
            )}

            {timerState.mode === 'pomodoro' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="pomo-study-min"
                      className="block text-xs font-medium text-foreground"
                    >
                      Study duration (min)
                    </label>
                    <input
                      id="pomo-study-min"
                      type="number"
                      min={1}
                      max={180}
                      value={timerState.pomodoroSettings.studyMinutes}
                      onChange={(e) =>
                        onUpdatePomodoro({
                          studyMinutes: Number(e.target.value) || 25,
                        })
                      }
                      className="luminca-input h-9 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pomo-short-break"
                      className="block text-xs font-medium text-foreground"
                    >
                      Short break (min)
                    </label>
                    <input
                      id="pomo-short-break"
                      type="number"
                      min={1}
                      max={60}
                      value={timerState.pomodoroSettings.shortBreakMinutes}
                      onChange={(e) =>
                        onUpdatePomodoro({
                          shortBreakMinutes: Number(e.target.value) || 5,
                        })
                      }
                      className="luminca-input h-9 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pomo-long-break"
                      className="block text-xs font-medium text-foreground"
                    >
                      Long break (min)
                    </label>
                    <input
                      id="pomo-long-break"
                      type="number"
                      min={1}
                      max={90}
                      value={timerState.pomodoroSettings.longBreakMinutes}
                      onChange={(e) =>
                        onUpdatePomodoro({
                          longBreakMinutes: Number(e.target.value) || 15,
                        })
                      }
                      className="luminca-input h-9 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pomo-cycle-count"
                      className="block text-xs font-medium text-foreground"
                    >
                      Sessions before long break
                    </label>
                    <input
                      id="pomo-cycle-count"
                      type="number"
                      min={1}
                      max={10}
                      value={
                        timerState.pomodoroSettings.sessionsBeforeLongBreak
                      }
                      onChange={(e) =>
                        onUpdatePomodoro({
                          sessionsBeforeLongBreak: Number(e.target.value) || 4,
                        })
                      }
                      className="luminca-input h-9 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => onUpdatePomodoro(DEFAULT_POMODORO_SETTINGS)}
                    className="h-8 rounded-lg border-border bg-card px-3 text-[11px]"
                  >
                    Reset Defaults (25 / 5 / 15 × 4)
                  </Button>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        onStartBreak(
                          timerState.pomodoroSettings.shortBreakMinutes,
                        )
                      }
                      className="h-8 rounded-lg border-border bg-card px-2.5 text-[11px]"
                    >
                      Start Short Break
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        onStartBreak(
                          timerState.pomodoroSettings.longBreakMinutes,
                        )
                      }
                      className="h-8 rounded-lg border-border bg-card px-2.5 text-[11px]"
                    >
                      Start Long Break
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {timerState.mode === 'break' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {BREAK_DURATION_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onStartBreak(mins)}
                      className="flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
                    >
                      <span className="font-mono text-sm">{mins}m</span>
                      <span className="text-[10px] font-normal text-muted-foreground">
                        {mins === 5 ? 'Short break' : 'Recharge'}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-break-minutes"
                      className="block text-[11px] font-medium text-muted-foreground"
                    >
                      Custom Break (minutes)
                    </label>
                    <input
                      id="custom-break-minutes"
                      type="number"
                      min={1}
                      max={90}
                      value={customBreakInput}
                      onChange={(e) => setCustomBreakInput(e.target.value)}
                      className="luminca-input h-9 w-28 rounded-xl px-3 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={handleStartCustomBreak}
                    className="h-9 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <Coffee className="size-3.5" />
                    <span>Start Break</span>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: 10 Selectable Alarm Sounds, Volume, Preview & Test */}
        <Card className="luminca-glass-card min-w-0 lg:col-span-6">
          <CardHeader className="border-b border-border px-4 pb-4 sm:px-6">
            <div className="flex w-full max-w-full min-w-0 flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <CardTitle className="flex items-center gap-2 text-base text-foreground">
                  <Bell className="size-4 shrink-0 text-primary" />
                  <span>Alarm Sound &amp; Volume</span>
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  10 selectable completion alarms saved automatically across
                  sessions.
                </CardDescription>
              </div>

              <button
                type="button"
                data-sound-effect="false"
                onClick={() =>
                  onUpdateSoundPrefs({
                    ...soundPrefs,
                    alarmEnabled: !alarmEnabled,
                    alarmSound: activeAlarmId,
                    alarmVolume,
                  })
                }
                aria-pressed={alarmEnabled}
                className={cn(
                  'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors',
                  alarmEnabled
                    ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {alarmEnabled ? (
                  <>
                    <Volume2 className="size-3.5" />
                    <span>Alarm ON</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="size-3.5" />
                    <span>Alarm OFF</span>
                  </>
                )}
              </button>
            </div>
          </CardHeader>

          <CardContent className="box-border w-full max-w-full min-w-0 space-y-4 px-4 pt-5 sm:px-6">
            {/* Alarm Volume Slider + Test Alarm Button */}
            <div className="box-border flex w-full max-w-full min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/45 p-3.5">
              <div className="min-w-[160px] flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="timer-view-alarm-volume"
                    className="font-medium text-muted-foreground"
                  >
                    Alarm Volume
                  </label>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {alarmVolume}%
                  </span>
                </div>
                <input
                  id="timer-view-alarm-volume"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  data-sound-effect="false"
                  value={alarmVolume}
                  onChange={(e) =>
                    onUpdateSoundPrefs({
                      ...soundPrefs,
                      alarmEnabled: true,
                      alarmSound: activeAlarmId,
                      alarmVolume: Number(e.target.value),
                    })
                  }
                  className="h-1.5 w-full cursor-pointer accent-primary"
                />
              </div>

              <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-sound-effect="false"
                  onClick={handleToggleTestAlarm}
                  className={cn(
                    'h-9 rounded-xl px-3.5 text-xs font-semibold',
                    isTestingAlarm
                      ? 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]'
                      : 'border-border bg-card text-foreground hover:bg-accent',
                  )}
                >
                  {isTestingAlarm ? (
                    <>
                      <Square className="size-3 fill-current" />
                      <span>Stop Test</span>
                    </>
                  ) : (
                    <>
                      <BellRing className="size-3.5 text-primary" />
                      <span>Test Alarm</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onUpdateSoundPrefs({
                      ...soundPrefs,
                      alarmEnabled,
                      alarmSound: activeAlarmId,
                      alarmVolume,
                    })
                  }
                  className="h-9 rounded-xl border-border bg-card px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Check className="size-3.5 text-[var(--tone-success-text)]" />
                  <span>Default Saved</span>
                </Button>
              </div>
            </div>

            <AlarmSoundSelector
              id="study-timer-alarm-selector"
              label="Choose Completion Alarm (10 Sounds)"
              value={activeAlarmId}
              onChange={(nextAlarm) => {
                onSelectAlarmSound(nextAlarm);
                onUpdateSoundPrefs({
                  ...soundPrefs,
                  alarmEnabled: true,
                  alarmSound: nextAlarm,
                  alarmVolume,
                });
              }}
              volume={alarmVolume}
              compact={false}
            />
          </CardContent>
        </Card>
      </div>

      {/* Study Session History Section */}
      <section aria-labelledby="study-history-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="study-history-heading"
              className="flex items-center gap-2 text-lg font-semibold text-foreground"
            >
              <BarChart3 className="size-4 text-primary" />
              <span>Study Session History</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Completed study sessions saved automatically across refreshes and
              Supabase sessions.
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {historyStats.completedSessionsCount} recorded
          </span>
        </div>

        {/* History Summary KPI Cards */}
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="luminca-glass-card rounded-2xl border px-4 py-3.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              Total Today
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {historyStats.todayMinutes} min
            </dd>
          </div>
          <div className="luminca-glass-card rounded-2xl border px-4 py-3.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              Total This Week
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {historyStats.weekMinutes} min
            </dd>
          </div>
          <div className="luminca-glass-card rounded-2xl border px-4 py-3.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              Completed Sessions
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {historyStats.completedSessionsCount}
            </dd>
          </div>
          <div className="luminca-glass-card rounded-2xl border px-4 py-3.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              Average Session
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {historyStats.averageSessionMinutes} min
            </dd>
          </div>
        </dl>

        {/* Recent Study Sessions List */}
        <Card className="luminca-glass-card">
          <CardContent className="p-4 sm:p-5">
            {historyStats.recentSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/40 px-6 py-8 text-center">
                <Flame className="size-6 text-primary" />
                <p className="text-sm font-medium text-foreground">
                  No completed study sessions yet
                </p>
                <p className="max-w-md text-xs text-muted-foreground">
                  Start the countdown or Pomodoro timer above to record your first
                  study session and build your study streak.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {historyStats.recentSessions.slice(0, 12).map((sess) => {
                  const linked = sess.taskId ? taskMap.get(sess.taskId) : null;
                  const subjName = subjectMap.get(sess.subjectId) ?? 'Study';
                  return (
                    <div
                      key={sess.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/80 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CheckCircle2 className="size-4 shrink-0 text-[var(--tone-success-text)]" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {sess.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span>{subjName}</span>
                            {linked && (
                              <>
                                <span>·</span>
                                <span className="font-medium text-[var(--tone-info-text)]">
                                  Task: {linked.title}
                                </span>
                              </>
                            )}
                            <span>·</span>
                            <span>
                              {formatDisplayDate(sess.dateIso) || sess.dateIso}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="border-border bg-muted text-[10px] capitalize"
                        >
                          {sess.kind}
                        </Badge>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                          <Clock className="size-3 text-primary" />
                          {sess.minutes}m
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
