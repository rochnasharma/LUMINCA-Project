import { AlertCircle, AlertTriangle, Calendar, Clock, X } from 'lucide-react';
import {
  format12hTimeTo24h,
  formatDisplayDate,
  formatDisplayTime12h,
  getDeadlineInfo,
  getTodayIsoDate,
  isValidIsoDate,
  parse24hTimeTo12h,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';

interface SeparateDateTimePickerProps {
  idPrefix: string;
  dueDate: string;
  startTime?: string;
  onChangeDate: (nextDate: string) => void;
  onChangeTime: (nextTime: string) => void;
  dateError?: string;
  timeError?: string;
  todayIso?: string;
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const MINUTES_60 = Array.from({ length: 60 }, (_, idx) => idx);

export function SeparateDateTimePicker({
  idPrefix,
  dueDate,
  startTime = '',
  onChangeDate,
  onChangeTime,
  dateError,
  timeError,
  todayIso = getTodayIsoDate(),
}: SeparateDateTimePickerProps) {
  const formattedDate = formatDisplayDate(dueDate);
  const parsedTime = parse24hTimeTo12h(startTime);
  const formattedTime = formatDisplayTime12h(startTime);
  const pastDueNotice =
    isValidIsoDate(dueDate) && getDeadlineInfo(dueDate, todayIso).isPastDue;

  function handleHourChange(nextHourStr: string) {
    if (!nextHourStr) {
      onChangeTime('');
      return;
    }
    const hour12 = Number(nextHourStr);
    const minute = parsedTime?.minute ?? 0;
    const meridiem = parsedTime?.meridiem ?? 'PM';
    onChangeTime(format12hTimeTo24h(hour12, minute, meridiem));
  }

  function handleMinuteChange(nextMinStr: string) {
    const minute = Number(nextMinStr);
    const hour12 = parsedTime?.hour12 ?? 5;
    const meridiem = parsedTime?.meridiem ?? 'PM';
    onChangeTime(format12hTimeTo24h(hour12, minute, meridiem));
  }

  function handleMeridiemChange(nextMeridiem: 'AM' | 'PM') {
    const hour12 = parsedTime?.hour12 ?? 5;
    const minute = parsedTime?.minute ?? 0;
    onChangeTime(format12hTimeTo24h(hour12, minute, nextMeridiem));
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Date Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-due-date`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <Calendar className="size-3.5 text-[var(--tone-info-text)]" />
              <span>
                Due Date <span className="text-[var(--tone-danger-text)]">*</span>
              </span>
            </label>
            {formattedDate && (
              <span className="font-mono text-[11px] font-medium text-[var(--tone-info-text)]">
                {formattedDate}
              </span>
            )}
          </div>

          <input
            id={`${idPrefix}-due-date`}
            type="date"
            value={dueDate}
            onChange={(event) => onChangeDate(event.target.value)}
            aria-invalid={Boolean(dateError)}
            aria-describedby={dateError ? `${idPrefix}-due-date-error` : undefined}
            className={cn(
              'luminca-input h-10 w-full rounded-xl px-3 font-mono text-sm',
              dateError &&
                'border-[var(--tone-danger-border)] ring-2 ring-[var(--destructive)]/25',
            )}
          />

          {dateError && (
            <p
              id={`${idPrefix}-due-date-error`}
              role="alert"
              className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--tone-danger-text)]"
            >
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{dateError}</span>
            </p>
          )}
        </div>

        {/* Separate Explicit Time Input (Hour + Minute + AM/PM) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-time-hour`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <Clock className="size-3.5 text-[var(--tone-info-text)]" />
              <span>
                Due Time <span className="text-muted-foreground">(optional)</span>
              </span>
            </label>
            {formattedTime ? (
              <span
                data-testid={`${idPrefix}-formatted-time`}
                className="font-mono text-[11px] font-semibold text-[var(--tone-info-text)] tabular-nums"
              >
                {formattedTime}
              </span>
            ) : (
              <span className="text-[11px] text-muted-foreground">No time set</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              id={`${idPrefix}-time-hour`}
              aria-label="Due hour"
              value={parsedTime ? String(parsedTime.hour12) : ''}
              onChange={(event) => handleHourChange(event.target.value)}
              className="luminca-input h-10 min-w-0 flex-1 rounded-xl px-2.5 font-mono text-sm tabular-nums"
            >
              <option value="">Hr</option>
              {HOURS_12.map((h) => (
                <option key={h} value={String(h)}>
                  {String(h).padStart(2, '0')}
                </option>
              ))}
            </select>

            <span className="font-mono text-sm font-semibold text-muted-foreground">
              :
            </span>

            <select
              id={`${idPrefix}-time-minute`}
              aria-label="Due minute"
              disabled={!parsedTime}
              value={parsedTime ? String(parsedTime.minute) : '0'}
              onChange={(event) => handleMinuteChange(event.target.value)}
              className="luminca-input h-10 min-w-0 flex-1 rounded-xl px-2.5 font-mono text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-55"
            >
              {MINUTES_60.map((m) => (
                <option key={m} value={String(m)}>
                  {String(m).padStart(2, '0')}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="Time AM or PM"
              className="inline-flex h-10 shrink-0 items-center rounded-xl border border-border bg-muted p-0.5"
            >
              {(['AM', 'PM'] as const).map((period) => {
                const isSelected = parsedTime?.meridiem === period;
                return (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleMeridiemChange(period)}
                    className={cn(
                      'h-8 cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors',
                      isSelected
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {period}
                  </button>
                );
              })}
            </div>

            {parsedTime && (
              <button
                type="button"
                onClick={() => onChangeTime('')}
                aria-label="Clear due time"
                title="Clear due time"
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {timeError && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--tone-danger-text)]"
            >
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{timeError}</span>
            </p>
          )}
        </div>
      </div>

      {pastDueNotice && (
        <p className="luminca-reveal flex items-center gap-1.5 rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/70 px-3 py-2 text-xs text-[var(--tone-warning-text)]">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span>
            Selected due date is in the past — active tasks will be flagged as Overdue.
          </span>
        </p>
      )}
    </div>
  );
}
