import {
  AlarmClockCheck,
  Bell,
  BellOff,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { getAlarmSoundDefinition } from '@/lib/sound';
import {
  computeTaskTimerRemainingSeconds,
  formatCountdown,
  getTaskTimerDurationSeconds,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type { AcademicTask, AlarmSoundId } from '@/types/study';

interface TimerCompletionModalProps {
  task: AcademicTask | null;
  subjectName?: string;
  alarmRinging: boolean;
  defaultAlarmSound?: AlarmSoundId;
  onStopAlarm: () => void;
  onRestartTimer: (taskId: string) => void;
  onMarkTaskComplete: (taskId: string) => void;
  onDismiss: () => void;
}

export function TimerCompletionModal({
  task,
  subjectName,
  alarmRinging,
  defaultAlarmSound,
  onStopAlarm,
  onRestartTimer,
  onMarkTaskComplete,
  onDismiss,
}: TimerCompletionModalProps) {
  if (!task) {
    return null;
  }

  const alarmDef = getAlarmSoundDefinition(
    task.timerAlarmSound ?? defaultAlarmSound,
  );
  const minutesLabel = Math.max(
    1,
    Math.round(getTaskTimerDurationSeconds(task) / 60),
  );

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onDismiss();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="luminca-timer-completed-title"
        className="luminca-glass-card luminca-celebrate-enter relative w-full max-w-md overflow-hidden rounded-3xl border p-6 shadow-2xl"
      >
        <button
          type="button"
          data-sound-effect="modal-close"
          onClick={onDismiss}
          aria-label="Dismiss timer completed notification"
          className="absolute top-4 right-4 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card/80 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" />
        </button>

        <div className="flex flex-col items-center space-y-4 text-center">
          {/* Completion Emblem + Glow */}
          <div className="relative flex size-20 items-center justify-center">
            <span
              aria-hidden="true"
              className={cn(
                'luminca-timer-complete-beacon absolute inset-0 rounded-full border-2',
                alarmRinging
                  ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]'
                  : 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]',
              )}
            />
            <div className="relative flex size-14 items-center justify-center rounded-full border border-border bg-card shadow-lg">
              <AlarmClockCheck className="size-7 text-primary" />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--tone-success-text)]">
              <Timer className="size-3" />
              <span>Timer Completed · {minutesLabel} min</span>
            </span>
            <h2
              id="luminca-timer-completed-title"
              className="text-lg font-semibold tracking-tight text-foreground sm:text-xl"
            >
              {task.title}
            </h2>
            {subjectName && (
              <p className="text-xs text-muted-foreground">{subjectName}</p>
            )}
          </div>

          {/* Alarm Status Pill */}
          <div
            className={cn(
              'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium',
              alarmRinging
                ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                : 'border-border bg-muted/60 text-muted-foreground',
            )}
          >
            {alarmRinging ? (
              <>
                <Bell className="size-3.5 animate-bounce" />
                <span>Playing Alarm: {alarmDef.name}</span>
              </>
            ) : (
              <>
                <BellOff className="size-3.5" />
                <span>Alarm Stopped ({alarmDef.name})</span>
              </>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid w-full grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            {alarmRinging && (
              <button
                type="button"
                data-sound-effect="false"
                onClick={onStopAlarm}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-4 text-xs font-semibold text-[var(--tone-danger-text)] transition-colors hover:opacity-90 sm:col-span-2"
              >
                <BellOff className="size-4" />
                <span>Stop Alarm</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onRestartTimer(task.id)}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <RotateCcw className="size-3.5" />
              <span>Restart Timer</span>
            </button>

            <button
              type="button"
              onClick={() => onMarkTaskComplete(task.id)}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] shadow-xs transition-all hover:bg-[var(--cta-hover-bg)]"
            >
              <CheckCircle2 className="size-3.5" />
              <span>
                {task.completed ? 'Task Completed' : 'Mark Task Complete'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FloatingTaskTimerPillProps {
  task: AcademicTask | null;
  nowMs: number;
  onPause: (taskId: string) => void;
  onResume: (taskId: string) => void;
  onOpenTasks: () => void;
}

export function FloatingTaskTimerPill({
  task,
  nowMs,
  onPause,
  onResume,
  onOpenTasks,
}: FloatingTaskTimerPillProps) {
  if (!task) {
    return null;
  }

  const remaining = computeTaskTimerRemainingSeconds(task, nowMs);
  const isRunning = task.timerStatus === 'running';

  return (
    <div
      role="status"
      aria-label={`Active task timer for ${task.title}`}
      className="luminca-glass-card luminca-reveal fixed right-4 bottom-20 z-40 flex max-w-xs items-center gap-2.5 rounded-2xl border bg-popover/95 px-3.5 py-2 text-xs shadow-xl backdrop-blur-xl lg:bottom-5"
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 shrink-0 rounded-full',
          isRunning
            ? 'animate-pulse bg-primary'
            : 'bg-[var(--tone-warning-text)]',
        )}
      />

      <button
        type="button"
        onClick={onOpenTasks}
        className="min-w-0 flex-1 cursor-pointer text-left"
        title="View task timer"
      >
        <div className="truncate text-[11px] font-medium text-muted-foreground">
          {task.title}
        </div>
        <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
          {formatCountdown(remaining)}
        </div>
      </button>

      <button
        type="button"
        onClick={() => (isRunning ? onPause(task.id) : onResume(task.id))}
        aria-label={isRunning ? 'Pause timer' : 'Resume timer'}
        className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-accent"
      >
        {isRunning ? (
          <Pause className="size-3.5 fill-current" />
        ) : (
          <Play className="size-3.5 fill-current" />
        )}
      </button>
    </div>
  );
}
