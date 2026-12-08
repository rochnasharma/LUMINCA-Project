import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ClipboardList,
  Flag,
  Pencil,
  Plus,
  Timer,
  X,
} from 'lucide-react';
import { AlarmSoundSelector } from '@/components/tasks/AlarmSoundSelector';
import { SeparateDateTimePicker } from '@/components/tasks/SeparateDateTimePicker';
import { Button } from '@/components/ui/button';
import { DEFAULT_ALARM_VOLUME, resolveAlarmSound } from '@/lib/sound';
import {
  getTodayIsoDate,
  IMPORTANCE_LEVELS,
  TASK_CATEGORIES,
  TASK_TIMER_PRESETS,
  TASK_TYPES,
  type TaskFieldErrors,
  type TaskInput,
  validateTaskInputDetailed,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type { ImportanceLevel, Subject } from '@/types/study';

interface TaskFormModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialDraft: TaskInput;
  subjects: Subject[];
  todayIso?: string;
  alarmVolume?: number;
  submitting?: boolean;
  submitError?: string | null;
  onSubmitDraft: (draft: TaskInput) => { ok: boolean; error?: string };
  onClose: () => void;
}

const PRIORITY_DOT_CLASSES: Record<ImportanceLevel, string> = {
  High: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  Medium:
    'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  Low: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
};

function serializeDraftSignature(d: TaskInput): string {
  return JSON.stringify({
    title: d.title.trim(),
    description: (d.description ?? '').trim(),
    subjectId: d.subjectId,
    type: d.type,
    category: d.category || 'General',
    dueDate: d.dueDate.trim(),
    startTime: (d.startTime ?? '').trim(),
    estimatedMinutes: String(d.estimatedMinutes).trim(),
    importance: d.importance,
    timerEnabled: Boolean(d.timerEnabled),
    timerDurationMinutes: Boolean(d.timerEnabled)
      ? String(d.timerDurationMinutes ?? '25').trim()
      : '',
    timerAlarmSound: Boolean(d.timerEnabled)
      ? resolveAlarmSound(d.timerAlarmSound)
      : '',
  });
}

export function TaskFormModal({
  open,
  mode,
  initialDraft,
  subjects,
  todayIso = getTodayIsoDate(),
  alarmVolume = DEFAULT_ALARM_VOLUME,
  submitting = false,
  submitError = null,
  onSubmitDraft,
  onClose,
}: TaskFormModalProps) {
  const [draft, setDraft] = useState<TaskInput>(initialDraft);
  const [fieldErrors, setFieldErrors] = useState<TaskFieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [showAllAlarms, setShowAllAlarms] = useState(false);

  const initialSignatureRef = useRef<string>(serializeDraftSignature(initialDraft));
  const titleInputRef = useRef<HTMLInputElement>(null);
  const dateInputId = `${mode}-task-modal`;

  useEffect(() => {
    if (!open) return;
    setDraft(initialDraft);
    initialSignatureRef.current = serializeDraftSignature(initialDraft);
    setFieldErrors({});
    setGeneralError(null);
    setDiscardDialogOpen(false);
    setShowAllAlarms(false);
    const raf = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, initialDraft]);

  const hasUnsavedChanges = useMemo(() => {
    return serializeDraftSignature(draft) !== initialSignatureRef.current;
  }, [draft]);

  function requestClose() {
    if (submitting) return;
    if (hasUnsavedChanges) {
      setDiscardDialogOpen(true);
      return;
    }
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (discardDialogOpen) {
        setDiscardDialogOpen(false);
        return;
      }
      requestClose();
    }
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  });

  if (!open) {
    return null;
  }

  const currentTimerStr = String(draft.timerDurationMinutes ?? '25').trim();
  const isCustomDuration =
    currentTimerStr === '' ||
    !TASK_TIMER_PRESETS.some((p) => String(p) === currentTimerStr);
  const activePriority = (IMPORTANCE_LEVELS.includes(
    draft.importance as ImportanceLevel,
  )
    ? draft.importance
    : 'Medium') as ImportanceLevel;

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateTaskInputDetailed(draft, subjects);
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setGeneralError(validation.error);
      if (validation.fieldErrors.title) {
        titleInputRef.current?.focus();
      } else if (validation.fieldErrors.dueDate) {
        document.getElementById(`${dateInputId}-due-date`)?.focus();
      }
      return;
    }

    const res = onSubmitDraft(draft);
    if (!res.ok) {
      setGeneralError(res.error || 'Could not save task.');
      return;
    }

    setFieldErrors({});
    setGeneralError(null);
    onClose();
  }

  const activeBannerError = generalError || submitError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${mode}-task-modal-title`}
        className="luminca-glass-card luminca-reveal relative flex max-h-[90vh] w-full max-w-[92vw] flex-col overflow-hidden rounded-3xl border shadow-2xl sm:max-w-xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--tone-info-text)]">
              {mode === 'edit' ? (
                <Pencil className="size-3.5" />
              ) : (
                <ClipboardList className="size-3.5" />
              )}
              <span>
                {mode === 'edit' ? 'Edit Task Details' : 'Create Study Task'}
              </span>
            </div>
            <h2
              id={`${mode}-task-modal-title`}
              className="text-base font-semibold text-foreground sm:text-lg"
            >
              {mode === 'edit' ? 'Update Academic Task' : 'Add Academic Task'}
            </h2>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            data-sound-effect="modal-close"
            onClick={requestClose}
            aria-label="Close task modal"
            className="shrink-0 rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Scrollable Body + Sticky Footer Form */}
        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            {activeBannerError && (
              <div
                role="alert"
                className="luminca-reveal flex items-center gap-2 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)]/80 px-3 py-2 text-xs font-medium text-[var(--tone-danger-text)]"
              >
                <AlertCircle className="size-4 shrink-0" />
                <span>{activeBannerError}</span>
              </div>
            )}

            {/* Task Title + Subject */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${dateInputId}-title`}
                  className="block text-xs font-medium text-foreground"
                >
                  Task title <span className="text-[var(--tone-danger-text)]">*</span>
                </label>
                <input
                  ref={titleInputRef}
                  id={`${dateInputId}-title`}
                  type="text"
                  value={draft.title}
                  onChange={(event) => {
                    setDraft({ ...draft, title: event.target.value });
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    }
                    if (generalError) setGeneralError(null);
                  }}
                  placeholder="e.g. Literature Review Outline"
                  aria-invalid={Boolean(fieldErrors.title)}
                  className={cn(
                    'luminca-input h-10 w-full rounded-xl px-3 text-sm placeholder:text-muted-foreground',
                    fieldErrors.title &&
                      'border-[var(--tone-danger-border)] ring-2 ring-[var(--destructive)]/25',
                  )}
                />
                {fieldErrors.title && (
                  <p
                    role="alert"
                    className="flex items-center gap-1 text-[11px] font-medium text-[var(--tone-danger-text)]"
                  >
                    <AlertCircle className="size-3 shrink-0" />
                    <span>{fieldErrors.title}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${dateInputId}-subject`}
                  className="block text-xs font-medium text-foreground"
                >
                  Subject <span className="text-[var(--tone-danger-text)]">*</span>
                </label>
                <select
                  id={`${dateInputId}-subject`}
                  value={draft.subjectId}
                  onChange={(event) => {
                    setDraft({ ...draft, subjectId: event.target.value });
                    if (fieldErrors.subjectId) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        subjectId: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.subjectId)}
                  className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                >
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.subjectId && (
                  <p
                    role="alert"
                    className="text-[11px] font-medium text-[var(--tone-danger-text)]"
                  >
                    {fieldErrors.subjectId}
                  </p>
                )}
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label
                htmlFor={`${dateInputId}-description`}
                className="block text-xs font-medium text-foreground"
              >
                Task description{' '}
                <span className="text-muted-foreground">(optional)</span>
              </label>
              <textarea
                id={`${dateInputId}-description`}
                rows={2}
                value={draft.description ?? ''}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
                placeholder="Key readings, rubric items, or study notes..."
                className="luminca-input w-full resize-y rounded-xl px-3 py-2 text-sm placeholder:text-muted-foreground"
              />
            </div>

            {/* Separate Date & Time Inputs with clear AM/PM */}
            <SeparateDateTimePicker
              idPrefix={dateInputId}
              dueDate={draft.dueDate}
              startTime={draft.startTime ?? ''}
              todayIso={todayIso}
              dateError={fieldErrors.dueDate}
              timeError={fieldErrors.startTime}
              onChangeDate={(nextDate) => {
                setDraft({ ...draft, dueDate: nextDate });
                if (fieldErrors.dueDate) {
                  setFieldErrors((prev) => ({ ...prev, dueDate: undefined }));
                }
                if (generalError) setGeneralError(null);
              }}
              onChangeTime={(nextTime) => {
                setDraft({ ...draft, startTime: nextTime });
                if (fieldErrors.startTime) {
                  setFieldErrors((prev) => ({ ...prev, startTime: undefined }));
                }
              }}
            />

            {/* Priority Dropdown + Expected Duration + Category + Type */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`${dateInputId}-priority`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
                  >
                    <Flag className="size-3.5 text-[var(--tone-info-text)]" />
                    <span>Priority</span>
                  </label>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      PRIORITY_DOT_CLASSES[activePriority],
                    )}
                  >
                    {activePriority} Priority
                  </span>
                </div>
                <select
                  id={`${dateInputId}-priority`}
                  aria-label="Priority"
                  value={activePriority}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      importance: event.target.value as ImportanceLevel,
                    })
                  }
                  className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                >
                  <option value="High">High — Urgent / High Impact</option>
                  <option value="Medium">Medium — Standard Priority</option>
                  <option value="Low">Low — Flexible / Routine</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${dateInputId}-minutes`}
                  className="block text-xs font-medium text-foreground"
                >
                  Expected duration (minutes){' '}
                  <span className="text-[var(--tone-danger-text)]">*</span>
                </label>
                <input
                  id={`${dateInputId}-minutes`}
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={draft.estimatedMinutes}
                  onChange={(event) => {
                    setDraft({ ...draft, estimatedMinutes: event.target.value });
                    if (fieldErrors.estimatedMinutes) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        estimatedMinutes: undefined,
                      }));
                    }
                  }}
                  placeholder="45"
                  aria-invalid={Boolean(fieldErrors.estimatedMinutes)}
                  className={cn(
                    'luminca-input h-10 w-full rounded-xl px-3 font-mono text-sm tabular-nums',
                    fieldErrors.estimatedMinutes &&
                      'border-[var(--tone-danger-border)] ring-2 ring-[var(--destructive)]/25',
                  )}
                />
                {fieldErrors.estimatedMinutes && (
                  <p
                    role="alert"
                    className="text-[11px] font-medium text-[var(--tone-danger-text)]"
                  >
                    {fieldErrors.estimatedMinutes}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-foreground">
                  Task type
                </span>
                <div
                  role="group"
                  aria-label="Task type"
                  className="inline-flex w-full rounded-xl border border-border bg-muted p-1"
                >
                  {TASK_TYPES.map((taskType) => {
                    const isSelected = draft.type === taskType;
                    return (
                      <button
                        key={taskType}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setDraft({ ...draft, type: taskType })}
                        className={cn(
                          'min-h-[32px] flex-1 cursor-pointer rounded-lg border px-2 py-1 text-xs font-medium transition-colors',
                          isSelected
                            ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)] shadow-2xs'
                            : 'border-transparent text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {taskType}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${dateInputId}-category`}
                  className="block text-xs font-medium text-foreground"
                >
                  Category
                </label>
                <select
                  id={`${dateInputId}-category`}
                  value={draft.category || 'General'}
                  onChange={(event) =>
                    setDraft({ ...draft, category: event.target.value })
                  }
                  className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                >
                  {TASK_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Task Timer & Completion Alarm */}
            <div className="space-y-3 rounded-2xl border border-border bg-muted/45 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]">
                    <Timer className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Task Timer &amp; Completion Alarm
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Optional countdown timer and custom alarm for this task.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(draft.timerEnabled)}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      timerEnabled: !draft.timerEnabled,
                      timerDurationMinutes: draft.timerDurationMinutes || '25',
                      timerAlarmSound: resolveAlarmSound(draft.timerAlarmSound),
                    })
                  }
                  className={cn(
                    'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors',
                    draft.timerEnabled
                      ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Timer className="size-3.5" />
                  <span>
                    {draft.timerEnabled ? 'Timer Enabled' : 'Enable Task Timer'}
                  </span>
                </button>
              </div>

              {draft.timerEnabled && (
                <div className="luminca-reveal space-y-3 border-t border-border pt-3">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-foreground">
                      Timer duration
                    </span>
                    <div
                      role="group"
                      aria-label="Timer duration presets"
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      {TASK_TIMER_PRESETS.map((presetMin) => {
                        const isSelected = currentTimerStr === String(presetMin);
                        return (
                          <button
                            key={presetMin}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                timerDurationMinutes: String(presetMin),
                              })
                            }
                            className={cn(
                              'h-8 cursor-pointer rounded-lg border px-2.5 font-mono text-xs font-medium transition-colors tabular-nums',
                              isSelected
                                ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                                : 'border-border bg-card text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {presetMin}m
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label
                        htmlFor={`${dateInputId}-custom-timer`}
                        className="text-[11px] font-medium text-muted-foreground"
                      >
                        {isCustomDuration ? 'Custom minutes:' : 'Or custom (min):'}
                      </label>
                      <input
                        id={`${dateInputId}-custom-timer`}
                        type="number"
                        min={1}
                        max={600}
                        step={1}
                        inputMode="numeric"
                        value={draft.timerDurationMinutes ?? ''}
                        onChange={(event) => {
                          setDraft({
                            ...draft,
                            timerDurationMinutes: event.target.value,
                          });
                          if (fieldErrors.timerDurationMinutes) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              timerDurationMinutes: undefined,
                            }));
                          }
                        }}
                        className="luminca-input h-8 w-24 rounded-lg px-2.5 font-mono text-xs tabular-nums"
                      />
                      <span className="text-[11px] text-muted-foreground">
                        (1–600 min)
                      </span>
                    </div>
                    {fieldErrors.timerDurationMinutes && (
                      <p
                        role="alert"
                        className="text-[11px] font-medium text-[var(--tone-danger-text)]"
                      >
                        {fieldErrors.timerDurationMinutes}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-border/70 pt-3">
                    <AlarmSoundSelector
                      id={`${dateInputId}-alarm-sound`}
                      label="Task Alarm Sound"
                      value={resolveAlarmSound(draft.timerAlarmSound)}
                      onChange={(nextAlarm) =>
                        setDraft({ ...draft, timerAlarmSound: nextAlarm })
                      }
                      volume={alarmVolume}
                      compact={!showAllAlarms}
                    />
                    <button
                      type="button"
                      data-sound-effect="false"
                      onClick={() => setShowAllAlarms((prev) => !prev)}
                      className="cursor-pointer text-[11px] font-medium text-[var(--tone-info-text)] underline-offset-2 hover:underline"
                    >
                      {showAllAlarms
                        ? 'Show compact alarm dropdown'
                        : 'Compare & preview all 10 alarm cards'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card/95 px-4 py-3.5 backdrop-blur-md sm:px-6">
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Press <kbd className="rounded border border-border px-1 font-mono">Esc</kbd> to
              close ·{' '}
              <kbd className="rounded border border-border px-1 font-mono">Enter</kbd> to save
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                data-sound-effect="modal-close"
                onClick={requestClose}
                disabled={submitting}
                className="h-9 rounded-xl border-border bg-card px-4 text-xs font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={submitting}
                disabled={submitting}
                data-sound-effect="false"
                className="h-9 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] shadow-2xs hover:bg-[var(--cta-hover-bg)]"
              >
                {mode === 'edit' ? (
                  <>
                    <Check className="size-3.5" />
                    <span>Save Changes</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" />
                    <span>Add Task</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>

        {/* Unsaved Changes Confirmation Dialog Overlay */}
        {discardDialogOpen && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`${mode}-discard-title`}
            aria-describedby={`${mode}-discard-desc`}
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          >
            <div className="luminca-glass-card luminca-reveal w-full max-w-sm space-y-4 rounded-2xl border bg-popover p-5 text-popover-foreground shadow-2xl">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]">
                  <AlertTriangle className="size-4" />
                </span>
                <div className="space-y-1">
                  <h3
                    id={`${mode}-discard-title`}
                    className="text-sm font-semibold text-foreground"
                  >
                    Discard unsaved changes?
                  </h3>
                  <p
                    id={`${mode}-discard-desc`}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    You have unsaved changes. Are you sure you want to close this form?
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  autoFocus
                  onClick={() => setDiscardDialogOpen(false)}
                  className="h-9 rounded-xl border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-accent"
                >
                  Continue Editing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setDiscardDialogOpen(false);
                    onClose();
                  }}
                  className="h-9 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3.5 text-xs font-semibold text-[var(--tone-danger-text)] hover:opacity-90"
                >
                  Discard Changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
