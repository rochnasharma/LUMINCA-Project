import {
  Bell,
  BellOff,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { getAlarmSoundDefinition } from '@/lib/sound';
import {
  computeTaskTimerRemainingSeconds,
  formatCountdown,
  getTaskTimerDurationSeconds,
  getTaskTimerProgress,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type { AcademicTask, AlarmSoundId } from '@/types/study';

interface TaskTimerControlsProps {
  task: AcademicTask;
  nowMs: number;
  isAlarmRinging?: boolean;
  onStartOrResume: (taskId: string) => void;
  onPause: (taskId: string) => void;
  onReset: (taskId: string) => void;
  onRestart: (taskId: string) => void;
  onStopAlarm?: () => void;
  onMarkComplete?: (taskId: string) => void;
  defaultAlarmSound?: AlarmSoundId;
}

export function TaskTimerControls({
  task,
  nowMs,
  isAlarmRinging = false,
  onStartOrResume,
  onPause,
  onReset,
  onRestart,
  onStopAlarm,
  onMarkComplete,
  defaultAlarmSound,
}: TaskTimerControlsProps) {
  if (!task.timerEnabled) {
    return null;
  }

  const durationSeconds = getTaskTimerDurationSeconds(task);
  const remainingSeconds = computeTaskTimerRemainingSeconds(task, nowMs);
  const progress = getTaskTimerProgress(task, nowMs);
  const status = task.timerStatus ?? 'idle';
  const alarmDef = getAlarmSoundDefinition(
    task.timerAlarmSound ?? defaultAlarmSound,
  );

  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const pct = Math.round(progress * 100);

  const ringStrokeClass =
    status === 'completed'
      ? 'stroke-[var(--tone-success-text)]'
      : status === 'paused'
        ? 'stroke-[var(--tone-warning-text)]'
        : status === 'running'
          ? 'stroke-primary'
          : 'stroke-muted-foreground/60';

  const statusBadge =
    status === 'running'
      ? {
          label: 'Running',
          cls: 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
        }
      : status === 'paused'
        ? {
            label: 'Paused',
            cls: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
          }
        : status === 'completed'
          ? {
              label: isAlarmRinging ? 'Alarm Ringing' : 'Timer Done',
              cls: isAlarmRinging
                ? 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)] animate-pulse'
                : 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
            }
          : {
              label: 'Ready',
              cls: 'border-border bg-card text-muted-foreground',
            };

  return (
    <div
      data-testid={`task-timer-${task.id}`}
      className={cn(
        'mt-3 flex flex-col gap-3 rounded-2xl border p-3 transition-all sm:flex-row sm:items-center sm:justify-between',
        status === 'running'
          ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/35'
          : status === 'completed'
            ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]/35'
            : 'border-border bg-muted/50',
      )}
    >
      {/* Left: Animated SVG Ring + Monospace Countdown + Alarm Info */}
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'relative flex size-14 shrink-0 items-center justify-center',
            status === 'running' && 'luminca-timer-ring-running',
          )}
        >
          <svg
            viewBox="0 0 56 56"
            className="size-14 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              r={radius}
              fill="none"
              strokeWidth="4"
              className="stroke-border/75"
            />
            <circle
              cx="28"
              cy="28"
              r={radius}
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className={cn(
                'transition-[stroke-dashoffset,stroke] duration-300 ease-out',
                ringStrokeClass,
              )}
            />
          </svg>
          <span className="absolute font-mono text-[10px] font-semibold text-foreground tabular-nums">
            {pct}%
          </span>
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-label={`Remaining time ${formatCountdown(remainingSeconds)}`}
              className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatCountdown(remainingSeconds)}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                statusBadge.cls,
              )}
            >
              {statusBadge.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="font-mono tabular-nums">
              {Math.round(durationSeconds / 60)}m focus timer
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Bell className="size-3 text-[var(--tone-info-text)]" />
              <span>{alarmDef.name}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Right: Timer Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        {status === 'idle' && (
          <button
            type="button"
            onClick={() => onStartOrResume(task.id)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--cta-bg)] px-3 text-xs font-medium text-[var(--cta-fg)] shadow-xs transition-all hover:bg-[var(--cta-hover-bg)]"
          >
            <Play className="size-3 fill-current" />
            <span>Start Timer</span>
          </button>
        )}

        {status === 'running' && (
          <button
            type="button"
            onClick={() => onPause(task.id)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 text-xs font-medium text-[var(--tone-warning-text)] transition-colors hover:opacity-90"
          >
            <Pause className="size-3 fill-current" />
            <span>Pause Timer</span>
          </button>
        )}

        {status === 'paused' && (
          <button
            type="button"
            onClick={() => onStartOrResume(task.id)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--cta-bg)] px-3 text-xs font-medium text-[var(--cta-fg)] shadow-xs transition-all hover:bg-[var(--cta-hover-bg)]"
          >
            <Play className="size-3 fill-current" />
            <span>Resume Timer</span>
          </button>
        )}

        {status === 'completed' && (
          <>
            {isAlarmRinging && onStopAlarm && (
              <button
                type="button"
                data-sound-effect="false"
                onClick={onStopAlarm}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 text-xs font-semibold text-[var(--tone-danger-text)] transition-colors hover:opacity-90"
              >
                <BellOff className="size-3.5" />
                <span>Stop Alarm</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRestart(task.id)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <RotateCcw className="size-3" />
              <span>Restart Timer</span>
            </button>
            {!task.completed && onMarkComplete && (
              <button
                type="button"
                onClick={() => onMarkComplete(task.id)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-3 text-xs font-medium text-[var(--tone-success-text)] transition-colors hover:opacity-90"
              >
                <CheckCircle2 className="size-3.5" />
                <span>Mark Task Complete</span>
              </button>
            )}
          </>
        )}

        {(status === 'running' ||
          status === 'paused' ||
          (status === 'idle' && remainingSeconds < durationSeconds)) && (
          <button
            type="button"
            onClick={() => onReset(task.id)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <RotateCcw className="size-3" />
            <span>Reset Timer</span>
          </button>
        )}
      </div>
    </div>
  );
}
