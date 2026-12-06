import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit3,
  Filter,
  GraduationCap,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { triggerUiSound } from '@/hooks/useButtonClickSound';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  buildCalendarFeed,
  buildMonthGrid,
  buildWeekDays,
  CALENDAR_CATEGORIES,
  CALENDAR_CATEGORY_META,
  type CalendarDisplayItem,
  type CalendarViewMode,
  formatFullDateLabel,
  formatMonthYearLabel,
  formatShortDateLabel,
  formatTimeDisplay,
  formatTimeRange,
  getUpcomingCalendarSummary,
  parseIsoDateParts,
  shiftIsoDate,
  shiftMonth,
  validateCalendarEventInput,
  WEEKDAY_SHORT_NAMES,
} from '@/lib/calendar';
import { getTodayIsoDate } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AcademicTask,
  AppView,
  AssignmentRecord,
  CalendarEventCategory,
  CalendarEventRecord,
  ExamRecord,
  ImportanceLevel,
  RevisionTaskRecord,
  StudySessionRecord,
  Subject,
} from '@/types/study';

interface CalendarViewProps {
  calendarEvents: CalendarEventRecord[];
  tasks: AcademicTask[];
  assignments?: AssignmentRecord[];
  exams?: ExamRecord[];
  sessions?: StudySessionRecord[];
  revisionTasks?: RevisionTaskRecord[];
  subjects: Subject[];
  onCreateEvent: (event: {
    title: string;
    description: string;
    date: string;
    startTime?: string | null;
    endTime?: string | null;
    category: CalendarEventCategory;
    priority: ImportanceLevel;
  }) => void;
  onUpdateEvent: (event: CalendarEventRecord) => void;
  onDeleteEvent: (eventId: string) => void;
  onToggleTaskCompleted: (taskId: string) => void;
  onUpdateTasks: (tasks: AcademicTask[]) => void;
  onUpdateAssignments?: (assignments: AssignmentRecord[]) => void;
  onUpdateExams?: (exams: ExamRecord[]) => void;
  onUpdateRevisionTasks?: (tasks: RevisionTaskRecord[]) => void;
  onNavigate?: (view: AppView) => void;
}

const PRIORITY_OPTIONS: readonly ImportanceLevel[] = ['High', 'Medium', 'Low'];

const PRIORITY_TONE: Record<
  ImportanceLevel,
  { bg: string; border: string; text: string }
> = {
  High: {
    bg: 'var(--tone-danger-bg)',
    border: 'var(--tone-danger-border)',
    text: 'var(--tone-danger-text)',
  },
  Medium: {
    bg: 'var(--tone-warning-bg)',
    border: 'var(--tone-warning-border)',
    text: 'var(--tone-warning-text)',
  },
  Low: {
    bg: 'var(--tone-info-bg)',
    border: 'var(--tone-info-border)',
    text: 'var(--tone-info-text)',
  },
};

export function CalendarView({
  calendarEvents,
  tasks,
  assignments = [],
  exams = [],
  sessions = [],
  revisionTasks = [],
  subjects,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onToggleTaskCompleted,
  onUpdateTasks,
  onUpdateAssignments,
  onUpdateExams,
  onUpdateRevisionTasks,
  onNavigate,
}: CalendarViewProps) {
  const todayIso = getTodayIsoDate();
  const initialParts = parseIsoDateParts(todayIso);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorYear, setCursorYear] = useState(initialParts.year);
  const [cursorMonth, setCursorMonth] = useState(initialParts.monthIndex);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [categoryFilter, setCategoryFilter] = useState<
    CalendarEventCategory | 'All'
  >('All');

  // Add / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CalendarDisplayItem | null>(
    null,
  );
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDate, setFormDate] = useState(todayIso);
  const [formStartTime, setFormStartTime] = useState('');
  const [formEndTime, setFormEndTime] = useState('');
  const [formCategory, setFormCategory] =
    useState<CalendarEventCategory>('Study Session');
  const [formPriority, setFormPriority] = useState<ImportanceLevel>('Medium');
  const [formError, setFormError] = useState<string | null>(null);

  // Details popup state
  const [detailItemId, setDetailItemId] = useState<string | null>(null);

  const allFeedItems = useMemo(
    () =>
      buildCalendarFeed({
        calendarEvents,
        tasks,
        assignments,
        exams,
        sessions,
        revisionTasks,
        subjects,
      }),
    [
      calendarEvents,
      tasks,
      assignments,
      exams,
      sessions,
      revisionTasks,
      subjects,
    ],
  );

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'All') return allFeedItems;
    return allFeedItems.filter((item) => item.category === categoryFilter);
  }, [allFeedItems, categoryFilter]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarDisplayItem[]>();
    for (const item of filteredItems) {
      const bucket = map.get(item.date);
      if (bucket) {
        bucket.push(item);
      } else {
        map.set(item.date, [item]);
      }
    }
    return map;
  }, [filteredItems]);

  const monthCells = useMemo(
    () => buildMonthGrid(cursorYear, cursorMonth),
    [cursorYear, cursorMonth],
  );

  const weekDays = useMemo(() => buildWeekDays(selectedDate), [selectedDate]);

  const selectedDayItems = useMemo(
    () => itemsByDate.get(selectedDate) ?? [],
    [itemsByDate, selectedDate],
  );

  const selectedDayBreakdown = useMemo(() => {
    const completedTasks = selectedDayItems.filter((item) => item.completed);
    const pendingAssignments = selectedDayItems.filter(
      (item) =>
        !item.completed &&
        (item.source === 'assignment' ||
          item.category === 'Assignment' ||
          (item.source === 'task' && item.category !== 'Examination')),
    );
    const upcomingExaminations = selectedDayItems.filter(
      (item) =>
        !item.completed &&
        (item.source === 'exam' || item.category === 'Examination'),
    );
    const studySessions = selectedDayItems.filter(
      (item) =>
        !item.completed &&
        (item.source === 'session' ||
          item.source === 'revision' ||
          item.category === 'Study Session'),
    );
    const scheduledEvents = selectedDayItems.filter(
      (item) => item.source === 'event' && !item.completed,
    );

    return {
      scheduledEvents,
      pendingAssignments,
      upcomingExaminations,
      studySessions,
      completedTasks,
    };
  }, [selectedDayItems]);

  const upcomingSummary = useMemo(
    () => getUpcomingCalendarSummary(allFeedItems, todayIso),
    [allFeedItems, todayIso],
  );

  const activeDetailItem = useMemo(
    () =>
      detailItemId
        ? (allFeedItems.find((item) => item.id === detailItemId) ?? null)
        : null,
    [allFeedItems, detailItemId],
  );

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (formOpen) setFormOpen(false);
        else if (detailItemId) setDetailItemId(null);
      }
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [formOpen, detailItemId]);

  function openCreateModal(presetDate = selectedDate) {
    setEditingItem(null);
    setFormTitle('');
    setFormDescription('');
    setFormDate(presetDate);
    setFormStartTime('');
    setFormEndTime('');
    setFormCategory('Study Session');
    setFormPriority('Medium');
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(item: CalendarDisplayItem) {
    setDetailItemId(null);
    setEditingItem(item);
    setFormTitle(item.title);
    setFormDescription(item.description);
    setFormDate(item.date);
    setFormStartTime(item.startTime ?? '');
    setFormEndTime(item.endTime ?? '');
    setFormCategory(item.category);
    setFormPriority(item.priority);
    setFormError(null);
    setFormOpen(true);
  }

  function handleSelectDate(iso: string) {
    if (iso !== selectedDate) {
      triggerUiSound('calendar-nav');
    }
    setSelectedDate(iso);
    const parts = parseIsoDateParts(iso);
    setCursorYear(parts.year);
    setCursorMonth(parts.monthIndex);
  }

  function handleJumpToToday() {
    handleSelectDate(todayIso);
  }

  function handleNavigateRange(direction: -1 | 1) {
    if (viewMode === 'month') {
      const shifted = shiftMonth(cursorYear, cursorMonth, direction);
      setCursorYear(shifted.year);
      setCursorMonth(shifted.monthIndex);
      return;
    }
    const deltaDays = viewMode === 'week' ? direction * 7 : direction;
    handleSelectDate(shiftIsoDate(selectedDate, deltaDays));
  }

  function handleSaveEventForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateCalendarEventInput({
      title: formTitle,
      date: formDate,
      startTime: formStartTime || null,
      endTime: formEndTime || null,
    });
    if (!validation.valid) {
      setFormError(validation.error ?? 'Please verify your event inputs.');
      return;
    }

    const cleanTitle = formTitle.trim();
    const cleanDesc = formDescription.trim();
    const cleanStart = formStartTime.trim() || null;
    const cleanEnd = formEndTime.trim() || null;

    if (!editingItem) {
      onCreateEvent({
        title: cleanTitle,
        description: cleanDesc,
        date: formDate,
        startTime: cleanStart,
        endTime: cleanEnd,
        category: formCategory,
        priority: formPriority,
      });
      handleSelectDate(formDate);
      setFormOpen(false);
      return;
    }

    // Editing existing item cleanly without creating duplicates
    if (editingItem.source === 'event' && editingItem.eventRecord) {
      onUpdateEvent({
        ...editingItem.eventRecord,
        title: cleanTitle,
        description: cleanDesc,
        date: formDate,
        startTime: cleanStart,
        endTime: cleanEnd,
        category: formCategory,
        priority: formPriority,
        updatedAt: new Date().toISOString(),
      });
    } else if (editingItem.source === 'task') {
      onUpdateTasks(
        tasks.map((t) =>
          t.id === editingItem.sourceId
            ? {
                ...t,
                title: cleanTitle,
                dueDate: formDate,
                importance: formPriority,
              }
            : t,
        ),
      );
    } else if (editingItem.source === 'assignment' && onUpdateAssignments) {
      onUpdateAssignments(
        assignments.map((a) =>
          a.id === editingItem.sourceId
            ? {
                ...a,
                title: cleanTitle,
                description: cleanDesc,
                deadline: formDate,
                priority: formPriority,
              }
            : a,
        ),
      );
    } else if (editingItem.source === 'exam' && onUpdateExams) {
      onUpdateExams(
        exams.map((ex) =>
          ex.id === editingItem.sourceId
            ? {
                ...ex,
                title: cleanTitle,
                description: cleanDesc,
                examDate: formDate,
                startTime: cleanStart,
                priority: formPriority,
              }
            : ex,
        ),
      );
    } else if (editingItem.source === 'revision' && onUpdateRevisionTasks) {
      onUpdateRevisionTasks(
        revisionTasks.map((rev) =>
          rev.id === editingItem.sourceId
            ? {
                ...rev,
                topic: cleanTitle,
                plannedDate: formDate,
                notes: cleanDesc,
              }
            : rev,
        ),
      );
    }

    handleSelectDate(formDate);
    setFormOpen(false);
  }

  function handleToggleItemCompletion(item: CalendarDisplayItem) {
    const nowIso = new Date().toISOString();
    if (item.source === 'event' && item.eventRecord) {
      const nextCompleted = !item.eventRecord.completed;
      onUpdateEvent({
        ...item.eventRecord,
        completed: nextCompleted,
        completedAt: nextCompleted ? nowIso : null,
        updatedAt: nowIso,
      });
      return;
    }

    if (item.source === 'task') {
      onToggleTaskCompleted(item.sourceId);
      return;
    }

    if (item.source === 'assignment' && onUpdateAssignments) {
      onUpdateAssignments(
        assignments.map((a) =>
          a.id === item.sourceId
            ? {
                ...a,
                completed: !a.completed,
                completedAt: !a.completed ? nowIso : null,
              }
            : a,
        ),
      );
      return;
    }

    if (item.source === 'exam' && onUpdateExams) {
      onUpdateExams(
        exams.map((ex) =>
          ex.id === item.sourceId
            ? {
                ...ex,
                completed: !ex.completed,
                completedAt: !ex.completed ? nowIso : null,
              }
            : ex,
        ),
      );
      return;
    }

    if (item.source === 'revision' && onUpdateRevisionTasks) {
      onUpdateRevisionTasks(
        revisionTasks.map((r) =>
          r.id === item.sourceId ? { ...r, completed: !r.completed } : r,
        ),
      );
    }
  }

  function handleDeleteCalendarItem(item: CalendarDisplayItem) {
    setDetailItemId(null);
    if (item.source === 'event') {
      onDeleteEvent(item.sourceId);
      return;
    }
    if (item.source === 'task') {
      onUpdateTasks(tasks.filter((t) => t.id !== item.sourceId));
      return;
    }
    if (item.source === 'assignment' && onUpdateAssignments) {
      onUpdateAssignments(
        assignments.filter((a) => a.id !== item.sourceId),
      );
      return;
    }
    if (item.source === 'exam' && onUpdateExams) {
      onUpdateExams(exams.filter((ex) => ex.id !== item.sourceId));
      return;
    }
    if (item.source === 'revision' && onUpdateRevisionTasks) {
      onUpdateRevisionTasks(
        revisionTasks.filter((r) => r.id !== item.sourceId),
      );
    }
  }

  const headerPeriodLabel = useMemo(() => {
    if (viewMode === 'month') {
      return formatMonthYearLabel(cursorYear, cursorMonth);
    }
    if (viewMode === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      return `${formatShortDateLabel(start.iso)} – ${formatShortDateLabel(end.iso)}`;
    }
    return formatFullDateLabel(selectedDate);
  }, [viewMode, cursorYear, cursorMonth, weekDays, selectedDate]);

  const monthEventCount = useMemo(() => {
    const prefix = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}`;
    return allFeedItems.filter((item) => item.date.startsWith(prefix)).length;
  }, [allFeedItems, cursorYear, cursorMonth]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="luminca-hero-surface rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--tone-info-text)]"
              >
                Unified Academic Calendar
              </Badge>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {allFeedItems.length} synced items · {monthEventCount} this month
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
              Academic Calendar &amp; Daily Schedule
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Track events, assignment deadlines, examinations, and study
              sessions in one synchronized timeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              data-sound-effect="calendar-nav"
              onClick={handleJumpToToday}
              className="h-10 rounded-xl border-border bg-card/85 px-3.5 text-xs font-medium text-foreground hover:bg-card"
            >
              <CalendarIcon className="size-3.5" />
              Today
            </Button>

            <Button
              type="button"
              data-sound-effect="modal-open"
              onClick={() => openCreateModal(selectedDate)}
              className="h-10 rounded-xl bg-[var(--cta-bg)] px-4 text-xs font-semibold text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover-bg)]"
            >
              <Plus className="size-4" />
              Add Event
            </Button>
          </div>
        </div>

        {/* Navigation, View Mode Switcher & Category Filter Bar */}
        <div className="mt-5 flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card/75 p-1">
              <button
                type="button"
                aria-label="Previous period"
                data-sound-effect="calendar-nav"
                onClick={() => handleNavigateRange(-1)}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="min-w-[138px] px-2 text-center text-sm font-semibold text-foreground sm:min-w-[165px]">
                {headerPeriodLabel}
              </span>
              <button
                type="button"
                aria-label="Next period"
                data-sound-effect="calendar-nav"
                onClick={() => handleNavigateRange(1)}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          {/* Monthly / Weekly / Daily switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Calendar view mode"
              className="inline-flex items-center rounded-xl border border-border bg-card/75 p-1"
            >
              {(
                [
                  { id: 'month', label: 'Monthly' },
                  { id: 'week', label: 'Weekly' },
                  { id: 'day', label: 'Daily' },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewMode(tab.id)}
                    className={cn(
                      'min-h-[32px] cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-all duration-150',
                      active
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Category filter select */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/75 px-2.5 py-1">
              <Filter className="size-3.5 text-muted-foreground" />
              <select
                aria-label="Filter calendar by category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as CalendarEventCategory | 'All',
                  )
                }
                className="cursor-pointer bg-transparent py-1 pr-1 text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="All">All Categories</option>
                {CALENDAR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Category Color Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
          {CALENDAR_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat ? 'All' : cat))
              }
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-0.5 transition-colors',
                categoryFilter === cat
                  ? 'bg-card font-semibold text-foreground ring-1 ring-border'
                  : 'hover:text-foreground',
              )}
            >
              <span
                className="size-2 rounded-full"
                style={{
                  backgroundColor: CALENDAR_CATEGORY_META[cat].dotColor,
                }}
              />
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Main Layout: Calendar Canvas + Selected Date Schedule & Upcoming Rail */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          {/* MONTHLY VIEW */}
          {viewMode === 'month' && (
            <Card className="luminca-glass-card overflow-hidden py-4 sm:py-5">
              <CardHeader className="px-4 pb-2 sm:px-6">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base text-foreground">
                    <CalendarDays className="size-4 text-[var(--tone-info-text)]" />
                    <span>{formatMonthYearLabel(cursorYear, cursorMonth)}</span>
                  </CardTitle>
                  <span className="text-xs text-muted-foreground">
                    Tap any date to view its schedule
                  </span>
                </div>
              </CardHeader>

              <CardContent className="px-2 sm:px-5">
                {/* Weekday headers */}
                <div className="grid grid-cols-7 gap-1 pb-2 text-center">
                  {WEEKDAY_SHORT_NAMES.map((dayName) => (
                    <div
                      key={dayName}
                      className="py-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                {/* 42-day Month Grid */}
                <div
                  role="grid"
                  aria-label="Monthly calendar"
                  className="grid grid-cols-7 gap-1 sm:gap-1.5"
                >
                  {monthCells.map((cell) => {
                    const dayItems = itemsByDate.get(cell.iso) ?? [];
                    const isToday = cell.iso === todayIso;
                    const isSelected = cell.iso === selectedDate;
                    const visiblePreview = dayItems.slice(0, 2);
                    const hiddenCount = Math.max(0, dayItems.length - 2);
                    const uniqueCats = Array.from(
                      new Set(dayItems.map((i) => i.category)),
                    ).slice(0, 4);

                    return (
                      <div
                        key={cell.iso}
                        role="gridcell"
                        aria-selected={isSelected}
                        onClick={() => handleSelectDate(cell.iso)}
                        className={cn(
                          'group relative flex min-h-[68px] cursor-pointer flex-col rounded-xl border p-1.5 text-left transition-all duration-150 sm:min-h-[96px] sm:p-2',
                          isSelected
                            ? 'border-[var(--ring)] bg-[var(--tone-info-bg)]/55 ring-2 ring-[var(--ring)]/35'
                            : isToday
                              ? 'border-[var(--primary)] bg-[var(--tone-info-bg)]/30'
                              : cell.inCurrentMonth
                                ? 'border-border bg-card/65 hover:border-[var(--ring)]/55 hover:bg-card'
                                : 'border-border/45 bg-muted/25 opacity-60 hover:opacity-90',
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              'inline-flex size-6 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums',
                              isToday
                                ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-2xs'
                                : cell.inCurrentMonth
                                  ? 'text-foreground'
                                  : 'text-muted-foreground',
                            )}
                          >
                            {cell.day}
                          </span>
                          {dayItems.length > 0 && (
                            <span className="hidden font-mono text-[10px] text-muted-foreground tabular-nums sm:inline">
                              {dayItems.length}
                            </span>
                          )}
                        </div>

                        {/* Category indicator dots (always visible cleanly on compact mobile screens) */}
                        {uniqueCats.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 sm:hidden">
                            {uniqueCats.map((cat) => (
                              <span
                                key={cat}
                                className="size-1.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    CALENDAR_CATEGORY_META[cat].dotColor,
                                }}
                              />
                            ))}
                          </div>
                        )}

                        {/* Desktop/Tablet inline event chips */}
                        <div className="mt-1.5 hidden w-full space-y-1 sm:block">
                          {visiblePreview.map((item) => {
                            const meta = CALENDAR_CATEGORY_META[item.category];
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDate(cell.iso);
                                  setDetailItemId(item.id);
                                }}
                                title={`${item.title} (${item.category})`}
                                className={cn(
                                  'flex w-full cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 text-left text-[10px] leading-tight font-medium transition-opacity hover:opacity-90',
                                  item.completed && 'line-through opacity-60',
                                )}
                                style={{
                                  backgroundColor: meta.badgeStyle.bg,
                                  borderColor: meta.badgeStyle.border,
                                  color: meta.badgeStyle.text,
                                }}
                              >
                                <span
                                  className="size-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: meta.dotColor }}
                                />
                                <span className="truncate">{item.title}</span>
                              </button>
                            );
                          })}
                          {hiddenCount > 0 && (
                            <div className="px-1 text-[10px] font-medium text-muted-foreground">
                              +{hiddenCount} more
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* WEEKLY VIEW */}
          {viewMode === 'week' && (
            <Card className="luminca-glass-card py-5">
              <CardHeader className="px-5 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base text-foreground">
                      <Layers className="size-4 text-[var(--tone-info-text)]" />
                      <span>Weekly Calendar</span>
                    </CardTitle>
                    <CardDescription>{headerPeriodLabel}</CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openCreateModal(selectedDate)}
                    className="h-8 rounded-lg text-xs text-foreground"
                  >
                    <Plus className="size-3.5" />
                    Add to {formatShortDateLabel(selectedDate)}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="px-4 sm:px-5">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-7">
                  {weekDays.map((dayCell) => {
                    const dayItems = itemsByDate.get(dayCell.iso) ?? [];
                    const isToday = dayCell.iso === todayIso;
                    const isSelected = dayCell.iso === selectedDate;
                    return (
                      <div
                        key={dayCell.iso}
                        onClick={() => handleSelectDate(dayCell.iso)}
                        className={cn(
                          'flex min-h-[160px] cursor-pointer flex-col rounded-2xl border p-2.5 transition-all',
                          isSelected
                            ? 'border-[var(--ring)] bg-[var(--tone-info-bg)]/45 ring-2 ring-[var(--ring)]/30'
                            : isToday
                              ? 'border-[var(--primary)] bg-[var(--tone-info-bg)]/20'
                              : 'border-border bg-card/70 hover:bg-card',
                        )}
                      >
                        <div className="flex items-center justify-between border-b border-border/60 pb-2">
                          <div>
                            <p className="text-[11px] font-medium text-muted-foreground uppercase">
                              {dayCell.weekdayShort}
                            </p>
                            <p className="text-sm font-semibold text-foreground">
                              {dayCell.day} {dayCell.monthShort}
                            </p>
                          </div>
                          {isToday && (
                            <Badge className="bg-[var(--cta-bg)] px-1.5 py-0 text-[10px] text-[var(--cta-fg)]">
                              Today
                            </Badge>
                          )}
                        </div>

                        <div className="mt-2.5 flex-1 space-y-1.5">
                          {dayItems.length === 0 ? (
                            <p className="py-4 text-center text-[11px] text-muted-foreground">
                              No items
                            </p>
                          ) : (
                            dayItems.map((item) => {
                              const meta = CALENDAR_CATEGORY_META[item.category];
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedDate(dayCell.iso);
                                    setDetailItemId(item.id);
                                  }}
                                  className={cn(
                                    'w-full cursor-pointer rounded-lg border px-2 py-1.5 text-left transition-all hover:opacity-90',
                                    item.completed && 'opacity-60',
                                  )}
                                  style={{
                                    backgroundColor: meta.badgeStyle.bg,
                                    borderColor: meta.badgeStyle.border,
                                    color: meta.badgeStyle.text,
                                  }}
                                >
                                  <p
                                    className={cn(
                                      'truncate text-[11px] font-semibold',
                                      item.completed && 'line-through',
                                    )}
                                  >
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] opacity-85">
                                    {formatTimeDisplay(item.startTime)} ·{' '}
                                    {item.category}
                                  </p>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* DAILY VIEW */}
          {viewMode === 'day' && (
            <Card className="luminca-glass-card py-5">
              <CardHeader className="px-5 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base text-foreground">
                      <Clock className="size-4 text-[var(--tone-info-text)]" />
                      <span>{formatFullDateLabel(selectedDate)}</span>
                      {selectedDate === todayIso && (
                        <Badge
                          variant="outline"
                          className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[11px] text-[var(--tone-info-text)]"
                        >
                          Today
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription>
                      Chronological schedule across events, assignments, exams,
                      and study sessions.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openCreateModal(selectedDate)}
                    className="h-9 rounded-xl bg-[var(--cta-bg)] px-3 text-xs font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <Plus className="size-3.5" />
                    Add Event Here
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 px-5">
                {selectedDayItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      Nothing scheduled for {formatShortDateLabel(selectedDate)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Add an event, deadline, or study session using the button
                      above.
                    </p>
                  </div>
                ) : (
                  selectedDayItems.map((item) => (
                    <CalendarTimelineRow
                      key={item.id}
                      item={item}
                      onOpenDetails={() => setDetailItemId(item.id)}
                      onToggleCompleted={() => handleToggleItemCompletion(item)}
                      onEdit={() => openEditModal(item)}
                    />
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {/* SELECTED DATE DAILY SCHEDULE SECTION (always visible in Month/Week for quick inspection) */}
          {viewMode !== 'day' && (
            <Card className="luminca-glass-card py-5">
              <CardHeader className="px-5 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base text-foreground">
                      <Clock className="size-4 text-[var(--tone-info-text)]" />
                      <span>
                        Daily Schedule — {formatFullDateLabel(selectedDate)}
                      </span>
                      {selectedDate === todayIso && (
                        <Badge
                          variant="outline"
                          className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[10px] text-[var(--tone-info-text)]"
                        >
                          Today
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription>
                      {selectedDayItems.length === 0
                        ? 'No scheduled items on this date yet.'
                        : `${selectedDayBreakdown.scheduledEvents.length} events · ${selectedDayBreakdown.pendingAssignments.length} assignments · ${selectedDayBreakdown.upcomingExaminations.length} exams · ${selectedDayBreakdown.studySessions.length} study · ${selectedDayBreakdown.completedTasks.length} completed`}
                    </CardDescription>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openCreateModal(selectedDate)}
                    className="h-8 rounded-lg border-border text-xs font-medium text-foreground"
                  >
                    <Plus className="size-3.5" />
                    Schedule on Day
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 px-5">
                {selectedDayItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-card/45 px-4 py-6 text-center">
                    <p className="text-xs font-medium text-foreground">
                      Free day — zero pending deadlines or events.
                    </p>
                    <button
                      type="button"
                      onClick={() => openCreateModal(selectedDate)}
                      className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--tone-info-text)] hover:underline"
                    >
                      <Plus className="size-3.5" />
                      Add an event for {formatShortDateLabel(selectedDate)}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedDayItems.map((item) => (
                      <CalendarTimelineRow
                        key={item.id}
                        item={item}
                        onOpenDetails={() => setDetailItemId(item.id)}
                        onToggleCompleted={() =>
                          handleToggleItemCompletion(item)
                        }
                        onEdit={() => openEditModal(item)}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* UPCOMING EVENTS SIDEBAR */}
        <aside className="space-y-4 xl:col-span-4">
          <Card className="luminca-glass-card py-5">
            <CardHeader className="px-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-foreground">
                <Sparkles className="size-4 text-[var(--tone-gold-text)]" />
                <span>Upcoming Events</span>
              </CardTitle>
              <CardDescription>
                Nearest upcoming events, deadlines, and exams appear first.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 px-5">
              {/* Today */}
              <UpcomingSectionGroup
                title="Today"
                emptyText="No events scheduled for today."
                items={upcomingSummary.todayEvents}
                onSelectItem={(item) => {
                  handleSelectDate(item.date);
                  setDetailItemId(item.id);
                }}
              />

              {/* Tomorrow */}
              <UpcomingSectionGroup
                title="Tomorrow"
                emptyText="Nothing scheduled for tomorrow."
                items={upcomingSummary.tomorrowEvents}
                onSelectItem={(item) => {
                  handleSelectDate(item.date);
                  setDetailItemId(item.id);
                }}
              />

              {/* Upcoming Deadlines */}
              <UpcomingSectionGroup
                title="Upcoming Deadlines"
                emptyText="No upcoming assignment or task deadlines."
                items={upcomingSummary.upcomingDeadlines}
                onSelectItem={(item) => {
                  handleSelectDate(item.date);
                  setDetailItemId(item.id);
                }}
              />

              {/* Upcoming Examinations */}
              <UpcomingSectionGroup
                title="Upcoming Examinations"
                emptyText="No upcoming examinations scheduled."
                items={upcomingSummary.upcomingExams}
                onSelectItem={(item) => {
                  handleSelectDate(item.date);
                  setDetailItemId(item.id);
                }}
              />

              {onNavigate && (
                <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('tasks')}
                    className="h-8 flex-1 rounded-lg text-xs text-foreground"
                  >
                    Manage Tasks
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('exams')}
                    className="h-8 flex-1 rounded-lg text-xs text-foreground"
                  >
                    <GraduationCap className="size-3.5" />
                    Exam Countdown
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* ADD / EDIT EVENT MODAL */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="luminca-calendar-form-title"
            className="luminca-glass-card luminca-reveal max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <h2
                  id="luminca-calendar-form-title"
                  className="text-lg font-semibold text-foreground"
                >
                  {editingItem ? 'Edit Calendar Item' : 'Add Calendar Event'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {editingItem && editingItem.source !== 'event'
                    ? `Updating synced ${editingItem.source} directly (zero duplicates created).`
                    : 'Schedule an academic milestone, study session, or personal event.'}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
                className="text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>

            <form onSubmit={handleSaveEventForm} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2 text-xs text-[var(--tone-danger-text)]"
                >
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="cal-event-title"
                  className="text-xs font-medium text-foreground"
                >
                  Event title
                </label>
                <input
                  id="cal-event-title"
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Linear Algebra Midterm Review"
                  className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cal-event-desc"
                  className="text-xs font-medium text-foreground"
                >
                  Event description
                </label>
                <textarea
                  id="cal-event-desc"
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Optional chapters, room location, or preparation notes..."
                  className="luminca-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cal-event-date"
                    className="text-xs font-medium text-foreground"
                  >
                    Event date
                  </label>
                  <input
                    id="cal-event-date"
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="luminca-input h-10 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cal-event-start"
                    className="text-xs font-medium text-foreground"
                  >
                    Start time
                  </label>
                  <input
                    id="cal-event-start"
                    type="time"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className="luminca-input h-10 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cal-event-end"
                    className="text-xs font-medium text-foreground"
                  >
                    End time
                  </label>
                  <input
                    id="cal-event-end"
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="luminca-input h-10 w-full rounded-xl px-3 font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cal-event-category"
                    className="text-xs font-medium text-foreground"
                  >
                    Event category
                  </label>
                  <select
                    id="cal-event-category"
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as CalendarEventCategory)
                    }
                    disabled={Boolean(editingItem && editingItem.source !== 'event')}
                    className="luminca-input h-10 w-full rounded-xl px-3 text-sm disabled:opacity-60"
                  >
                    {CALENDAR_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cal-event-priority"
                    className="text-xs font-medium text-foreground"
                  >
                    Priority
                  </label>
                  <select
                    id="cal-event-priority"
                    value={formPriority}
                    onChange={(e) =>
                      setFormPriority(e.target.value as ImportanceLevel)
                    }
                    className="luminca-input h-10 w-full rounded-xl px-3 text-sm"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p} Priority
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  data-sound-effect="modal-close"
                  onClick={() => setFormOpen(false)}
                  className="h-10 rounded-xl px-4 text-xs font-medium text-foreground"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  data-sound-effect="false"
                  className="h-10 rounded-xl bg-[var(--cta-bg)] px-5 text-xs font-semibold text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  Save Event
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EVENT DETAILS POPUP MODAL */}
      {activeDetailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailItemId(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="luminca-calendar-detail-title"
            className="luminca-glass-card luminca-reveal w-full max-w-md rounded-3xl border p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    style={{
                      backgroundColor:
                        CALENDAR_CATEGORY_META[activeDetailItem.category]
                          .badgeStyle.bg,
                      borderColor:
                        CALENDAR_CATEGORY_META[activeDetailItem.category]
                          .badgeStyle.border,
                      color:
                        CALENDAR_CATEGORY_META[activeDetailItem.category]
                          .badgeStyle.text,
                    }}
                  >
                    {activeDetailItem.category}
                  </Badge>
                  <Badge
                    variant="outline"
                    style={{
                      backgroundColor: PRIORITY_TONE[activeDetailItem.priority].bg,
                      borderColor:
                        PRIORITY_TONE[activeDetailItem.priority].border,
                      color: PRIORITY_TONE[activeDetailItem.priority].text,
                    }}
                  >
                    {activeDetailItem.priority} Priority
                  </Badge>
                  {activeDetailItem.completed && (
                    <Badge
                      variant="outline"
                      className="border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]"
                    >
                      Completed
                    </Badge>
                  )}
                </div>
                <h2
                  id="luminca-calendar-detail-title"
                  className={cn(
                    'text-lg font-semibold text-foreground',
                    activeDetailItem.completed && 'line-through opacity-75',
                  )}
                >
                  {activeDetailItem.title}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setDetailItemId(null)}
                aria-label="Close event details"
                className="text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="mt-4 space-y-3 rounded-2xl border border-border bg-card/65 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Date</span>
                <span className="font-medium text-foreground">
                  {formatFullDateLabel(activeDetailItem.date)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Time</span>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {formatTimeRange(
                    activeDetailItem.startTime,
                    activeDetailItem.endTime,
                  )}
                </span>
              </div>
              {activeDetailItem.subjectName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Subject</span>
                  <span className="font-medium text-foreground">
                    {activeDetailItem.subjectName}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Source</span>
                <span className="capitalize font-medium text-foreground">
                  {activeDetailItem.source === 'event'
                    ? 'Calendar Event'
                    : `Synced ${activeDetailItem.source}`}
                </span>
              </div>
            </div>

            {activeDetailItem.description && (
              <p className="mt-3 rounded-2xl border border-border/70 bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
                {activeDetailItem.description}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              {activeDetailItem.source !== 'session' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleToggleItemCompletion(activeDetailItem)}
                  className="h-9 rounded-xl text-xs font-medium text-foreground"
                >
                  <CheckCircle2 className="size-3.5" />
                  {activeDetailItem.completed ? 'Mark Pending' : 'Mark Completed'}
                </Button>
              )}

              <div className="ml-auto flex flex-wrap items-center gap-2">
                {activeDetailItem.source !== 'session' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(activeDetailItem)}
                    className="h-9 rounded-xl text-xs font-medium text-foreground"
                  >
                    <Edit3 className="size-3.5" />
                    Edit
                  </Button>
                )}

                {activeDetailItem.source !== 'session' && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    data-sound-effect="delete"
                    onClick={() => handleDeleteCalendarItem(activeDetailItem)}
                    className="h-9 rounded-xl text-xs font-medium"
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CalendarTimelineRow({
  item,
  onOpenDetails,
  onToggleCompleted,
  onEdit,
}: {
  item: CalendarDisplayItem;
  onOpenDetails: () => void;
  onToggleCompleted: () => void;
  onEdit: () => void;
}) {
  const meta = CALENDAR_CATEGORY_META[item.category];
  return (
    <div
      className={cn(
        'flex flex-col gap-2.5 rounded-2xl border border-border bg-card/75 p-3.5 transition-all hover:border-[var(--ring)]/55 hover:bg-card sm:flex-row sm:items-center sm:justify-between',
        item.completed && 'opacity-75',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {item.source !== 'session' ? (
          <button
            type="button"
            onClick={onToggleCompleted}
            aria-label={
              item.completed ? 'Mark item incomplete' : 'Mark item completed'
            }
            className="mt-0.5 shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-[var(--tone-success-text)]"
          >
            {item.completed ? (
              <CheckCircle2 className="size-4.5 text-[var(--tone-success-text)]" />
            ) : (
              <Circle className="size-4.5" />
            )}
          </button>
        ) : (
          <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-[var(--tone-info-text)]" />
        )}

        <button
          type="button"
          onClick={onOpenDetails}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: meta.dotColor }}
            />
            <span
              className={cn(
                'text-sm font-semibold text-foreground',
                item.completed && 'line-through',
              )}
            >
              {item.title}
            </span>
            <Badge
              variant="outline"
              className="px-2 py-0 text-[10px]"
              style={{
                backgroundColor: meta.badgeStyle.bg,
                borderColor: meta.badgeStyle.border,
                color: meta.badgeStyle.text,
              }}
            >
              {item.category}
            </Badge>
            {item.subjectName && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                {item.subjectName}
              </span>
            )}
          </div>
          {item.description && (
            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
              {item.description}
            </p>
          )}
        </button>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {formatTimeRange(item.startTime, item.endTime)}
        </span>
        {item.source !== 'session' && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${item.title}`}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted"
          >
            <Edit3 className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function UpcomingSectionGroup({
  title,
  emptyText,
  items,
  onSelectItem,
}: {
  title: string;
  emptyText: string;
  items: CalendarDisplayItem[];
  onSelectItem: (item: CalendarDisplayItem) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">
          {title}
        </h3>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/70 px-3 py-2 text-[11px] text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-1.5">
          {items.slice(0, 4).map((item) => {
            const meta = CALENDAR_CATEGORY_META[item.category];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border border-border bg-card/70 px-3 py-2 text-left transition-colors hover:border-[var(--ring)]/55 hover:bg-card"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span
                    className="mt-1.5 size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.dotColor }}
                  />
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'truncate text-xs font-medium text-foreground',
                        item.completed && 'line-through opacity-65',
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatShortDateLabel(item.date)} ·{' '}
                      {formatTimeDisplay(item.startTime)} · {item.category}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
