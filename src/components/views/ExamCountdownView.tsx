import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  ListChecks,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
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
  classifyRevisionTasks,
  computeExamCountdown,
  computeExamNotifications,
  computeExamSyllabusProgress,
  EXAM_TYPES,
  type ExamTimelineFilter,
  filterAndSortExams,
  findNearestUpcomingExam,
  getLocalTodayIso,
} from '@/lib/exams';
import { IMPORTANCE_LEVELS } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AcademicPreferencesRecord,
  AppView,
  ExamRecord,
  ExamTopicRecord,
  ExamType,
  ImportanceLevel,
  RevisionTaskRecord,
  Subject,
} from '@/types/study';

interface ExamCountdownViewProps {
  subjects: Subject[];
  exams: ExamRecord[];
  examTopics: ExamTopicRecord[];
  revisionTasks: RevisionTaskRecord[];
  academicPrefs: AcademicPreferencesRecord;
  onUpdateExams: (next: ExamRecord[], removedId?: string) => void;
  onUpdateExamTopics: (next: ExamTopicRecord[], removedId?: string) => void;
  onUpdateRevisionTasks: (next: RevisionTaskRecord[], removedId?: string) => void;
  onUpdateAcademicPrefs: (next: AcademicPreferencesRecord) => void;
  onNavigate: (view: AppView) => void;
}

function makeUuid(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const COUNTDOWN_TONE_CLASS = {
  completed:
    'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
  today:
    'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  overdue:
    'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  soon: 'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  upcoming:
    'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]',
} as const;

const PRIORITY_BADGE_CLASS: Record<ImportanceLevel, string> = {
  High: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  Medium:
    'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  Low: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
};

const FILTER_OPTIONS: ReadonlyArray<{ id: ExamTimelineFilter; label: string }> = [
  { id: 'all', label: 'All Exams' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'completed', label: 'Completed' },
];

export function ExamCountdownView({
  subjects,
  exams,
  examTopics,
  revisionTasks,
  academicPrefs,
  onUpdateExams,
  onUpdateExamTopics,
  onUpdateRevisionTasks,
  onUpdateAcademicPrefs,
  onNavigate,
}: ExamCountdownViewProps) {
  const todayIso = getLocalTodayIso();
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects],
  );

  const resolveSubjectName = (exam: ExamRecord): string =>
    exam.subjectName?.trim() || subjectMap.get(exam.subjectId) || 'General';

  // Form state for Add/Edit Exam
  const [formOpen, setFormOpen] = useState(exams.length === 0);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(() => subjects[0]?.id ?? '');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [examDate, setExamDate] = useState(todayIso);
  const [startTime, setStartTime] = useState('');
  const [examType, setExamType] = useState<ExamType>('End-semester');
  const [semester, setSemester] = useState('');
  const [priority, setPriority] = useState<ImportanceLevel>('Medium');
  const [location, setLocation] = useState('');
  const [manualProgress, setManualProgress] = useState('0');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Timeline filter & active exam workspace
  const [timelineFilter, setTimelineFilter] =
    useState<ExamTimelineFilter>('all');
  const [selectedExamId, setSelectedExamId] = useState<string | null>(
    () => exams[0]?.id ?? null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Syllabus topic state
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editingTopicTitle, setEditingTopicTitle] = useState('');

  // Revision planner state
  const [revTopic, setRevTopic] = useState('');
  const [revDate, setRevDate] = useState(todayIso);
  const [revNotes, setRevNotes] = useState('');
  const [revError, setRevError] = useState<string | null>(null);

  // Browser notification state
  const browserNotificationSupported =
    typeof window !== 'undefined' && typeof Notification !== 'undefined';
  const [browserPermission, setBrowserPermission] = useState<string>(() =>
    browserNotificationSupported ? Notification.permission : 'unsupported',
  );

  const nearestExam = useMemo(
    () => findNearestUpcomingExam(exams, todayIso),
    [exams, todayIso],
  );

  const filteredExams = useMemo(
    () => filterAndSortExams(exams, timelineFilter, todayIso),
    [exams, timelineFilter, todayIso],
  );

  const reminderAlerts = useMemo(
    () =>
      academicPrefs.examRemindersEnabled
        ? computeExamNotifications(exams, resolveSubjectName, todayIso)
        : [],
    [academicPrefs.examRemindersEnabled, exams, todayIso, subjectMap],
  );

  const activeExam = useMemo(() => {
    if (selectedExamId) {
      const found = exams.find((e) => e.id === selectedExamId);
      if (found) return found;
    }
    return nearestExam ?? filteredExams[0] ?? exams[0] ?? null;
  }, [exams, selectedExamId, nearestExam, filteredExams]);

  const activeExamTopics = useMemo(
    () =>
      activeExam
        ? examTopics
            .filter((t) => t.examId === activeExam.id)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        : [],
    [activeExam, examTopics],
  );

  const activeRevisionTasks = useMemo(
    () =>
      activeExam
        ? revisionTasks.filter((r) => r.examId === activeExam.id)
        : [],
    [activeExam, revisionTasks],
  );

  const classifiedRevisions = useMemo(
    () => classifyRevisionTasks(activeRevisionTasks, todayIso),
    [activeRevisionTasks, todayIso],
  );

  function resetExamForm() {
    setEditingExamId(null);
    setTitle('');
    setSubjectId(subjects[0]?.id ?? '');
    setCustomSubjectName('');
    setExamDate(todayIso);
    setStartTime('');
    setExamType('End-semester');
    setSemester('');
    setPriority('Medium');
    setLocation('');
    setManualProgress('0');
    setNotes('');
    setFormError(null);
  }

  function startEditingExam(exam: ExamRecord) {
    setEditingExamId(exam.id);
    setTitle(exam.title);
    setSubjectId(exam.subjectId || '');
    setCustomSubjectName(
      exam.subjectName ||
        (exam.subjectId ? (subjectMap.get(exam.subjectId) ?? '') : ''),
    );
    setExamDate(exam.examDate);
    setStartTime(exam.startTime ?? '');
    setExamType(exam.examType ?? 'End-semester');
    setSemester(exam.semester ?? '');
    setPriority(exam.priority ?? 'Medium');
    setLocation(exam.location ?? '');
    setManualProgress(String(exam.manualProgress ?? 0));
    setNotes(exam.description ?? '');
    setFormError(null);
    setFormOpen(true);
  }

  function handleSaveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Exam name is required.');
      return;
    }
    const resolvedSubject =
      customSubjectName.trim() ||
      (subjectId ? (subjectMap.get(subjectId) ?? '') : '');
    if (!resolvedSubject) {
      setFormError('Enter or select a subject name.');
      return;
    }
    if (!examDate || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      setFormError('Choose a valid exam date.');
      return;
    }

    const parsedManual = Math.max(
      0,
      Math.min(100, Math.round(Number(manualProgress) || 0)),
    );

    if (editingExamId) {
      const next = exams.map((item) =>
        item.id === editingExamId
          ? {
              ...item,
              title: cleanTitle,
              subjectId,
              subjectName: resolvedSubject,
              examDate,
              startTime: startTime || null,
              examType,
              semester: semester.trim(),
              priority,
              location: location.trim(),
              manualProgress: parsedManual,
              description: notes.trim(),
            }
          : item,
      );
      onUpdateExams(next);
      setSelectedExamId(editingExamId);
      resetExamForm();
      setFormOpen(false);
      return;
    }

    const createdId = makeUuid();
    const created: ExamRecord = {
      id: createdId,
      subjectId,
      subjectName: resolvedSubject,
      title: cleanTitle,
      description: notes.trim(),
      examDate,
      startTime: startTime || null,
      location: location.trim(),
      examType,
      semester: semester.trim(),
      priority,
      manualProgress: parsedManual,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    onUpdateExams([created, ...exams]);
    setSelectedExamId(createdId);
    resetExamForm();
    setFormOpen(false);
  }

  function handleAddSyllabusTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeExam) return;
    const clean = newTopicTitle.trim();
    if (!clean) return;

    const topic: ExamTopicRecord = {
      id: makeUuid(),
      examId: activeExam.id,
      title: clean,
      completed: false,
      sortOrder: activeExamTopics.length,
      createdAt: new Date().toISOString(),
    };
    onUpdateExamTopics([...examTopics, topic]);
    setNewTopicTitle('');
  }

  function handleSaveTopicEdit(topicId: string) {
    const clean = editingTopicTitle.trim();
    if (!clean) return;
    onUpdateExamTopics(
      examTopics.map((t) => (t.id === topicId ? { ...t, title: clean } : t)),
    );
    setEditingTopicId(null);
    setEditingTopicTitle('');
  }

  function handleAddRevisionTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeExam) return;
    const cleanTopic = revTopic.trim();
    if (!cleanTopic) {
      setRevError('Revision topic is required.');
      return;
    }
    if (!revDate || !/^\d{4}-\d{2}-\d{2}$/.test(revDate)) {
      setRevError('Choose a valid planned revision date.');
      return;
    }
    const created: RevisionTaskRecord = {
      id: makeUuid(),
      examId: activeExam.id,
      topic: cleanTopic,
      plannedDate: revDate,
      completed: false,
      notes: revNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    onUpdateRevisionTasks([...revisionTasks, created]);
    setRevTopic('');
    setRevNotes('');
    setRevError(null);
  }

  async function handleEnableBrowserNotifications() {
    if (!browserNotificationSupported) return;
    const perm = await Notification.requestPermission();
    setBrowserPermission(perm);
    onUpdateAcademicPrefs({
      ...academicPrefs,
      examRemindersEnabled: true,
      browserNotificationsEnabled: perm === 'granted',
    });
    if (perm === 'granted' && reminderAlerts.length > 0) {
      new Notification('LUMINCA Exam Reminder', {
        body: reminderAlerts[0].message,
      });
    }
  }

  const nearestCountdown = nearestExam
    ? computeExamCountdown(nearestExam, todayIso)
    : null;
  const nearestProgress = nearestExam
    ? computeExamSyllabusProgress(
        nearestExam,
        examTopics.filter((t) => t.examId === nearestExam.id),
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-xs text-[var(--tone-violet-text)]"
          >
            Exam Countdown &amp; Revision Readiness
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Exam Countdown
          </h1>
          <p className="text-sm text-muted-foreground">
            Track upcoming exams in your local timezone, monitor syllabus
            completion checklists, and plan topic revisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onUpdateAcademicPrefs({
                ...academicPrefs,
                examRemindersEnabled: !academicPrefs.examRemindersEnabled,
              })
            }
            aria-pressed={academicPrefs.examRemindersEnabled}
            className={cn(
              'h-9 gap-1.5 px-3 text-xs',
              academicPrefs.examRemindersEnabled
                ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                : 'border-border bg-card text-muted-foreground',
            )}
          >
            {academicPrefs.examRemindersEnabled ? (
              <Bell className="size-3.5" />
            ) : (
              <BellOff className="size-3.5" />
            )}
            <span>
              Reminders {academicPrefs.examRemindersEnabled ? 'On' : 'Off'}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (editingExamId) resetExamForm();
              setFormOpen((prev) => !prev);
            }}
            className="h-9 bg-[var(--cta-bg)] px-4 text-xs font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
          >
            {formOpen && !editingExamId ? (
              <>
                <X className="size-3.5" />
                <span>Hide Form</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Add Exam</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Exam Reminders Alert Panel (7d, 3d, 1d, Exam Day) */}
      {academicPrefs.examRemindersEnabled && reminderAlerts.length > 0 && (
        <Card className="luminca-glass-card border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)]/45">
          <CardContent className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--tone-warning-text)]">
                <Bell className="size-4" />
                <span>Upcoming Exam Reminders (7d / 3d / 1d / Exam Day)</span>
              </div>
              <ul className="space-y-1 text-xs text-foreground">
                {reminderAlerts.map((alert) => (
                  <li key={`${alert.examId}-${alert.milestone}`}>
                    • {alert.message}{' '}
                    <span className="font-mono text-muted-foreground">
                      ({alert.examDate})
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {browserNotificationSupported &&
              browserPermission !== 'granted' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleEnableBrowserNotifications()}
                  className="h-8 shrink-0 border-border bg-card px-3 text-xs text-foreground"
                >
                  Enable Browser Alerts
                </Button>
              )}
          </CardContent>
        </Card>
      )}

      {/* Nearest Exam Spotlight */}
      {nearestExam && nearestCountdown && nearestProgress && (
        <section aria-labelledby="nearest-exam-heading">
          <Card className="luminca-hero-surface border-[var(--tone-violet-border)]">
            <CardContent className="flex flex-col gap-5 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[11px] font-medium text-[var(--tone-violet-text)]"
                  >
                    <Sparkles className="mr-1 size-3" />
                    Nearest Examination
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[11px] font-medium',
                      PRIORITY_BADGE_CLASS[nearestExam.priority ?? 'Medium'],
                    )}
                  >
                    {nearestExam.priority ?? 'Medium'} priority
                  </Badge>
                  {nearestExam.examType && (
                    <Badge variant="outline" className="text-[11px]">
                      {nearestExam.examType}
                    </Badge>
                  )}
                </div>

                <h2
                  id="nearest-exam-heading"
                  className="text-xl font-semibold text-foreground sm:text-2xl"
                >
                  {nearestExam.title}
                </h2>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {resolveSubjectName(nearestExam)}
                  {nearestExam.semester ? ` · ${nearestExam.semester}` : ''} ·{' '}
                  <span className="font-mono">{nearestExam.examDate}</span>
                  {nearestExam.startTime ? ` at ${nearestExam.startTime}` : ''}
                  {nearestExam.location ? ` · ${nearestExam.location}` : ''}
                </p>

                <div className="max-w-md space-y-1 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      Syllabus Progress
                    </span>
                    <span className="font-mono font-semibold text-foreground">
                      {nearestProgress.percent}%
                      {!nearestProgress.isManual &&
                        ` (${nearestProgress.completedCount}/${nearestProgress.totalCount} topics)`}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                    <div
                      className="h-full rounded-full bg-[var(--chart-1)] transition-all duration-300"
                      style={{ width: `${nearestProgress.percent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-row items-center justify-between gap-4 rounded-2xl border border-border bg-card/85 px-5 py-4 sm:flex-col sm:items-end">
                <div className="text-left sm:text-right">
                  <div className="font-mono text-3xl font-bold text-foreground tabular-nums">
                    {nearestCountdown.daysRemaining ?? 0}
                  </div>
                  <div className="text-xs font-medium text-[var(--tone-violet-text)]">
                    {nearestCountdown.label}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedExamId(nearestExam.id)}
                  className="h-8 text-xs"
                >
                  <span>Open Checklist</span>
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Add / Edit Examination Form */}
      {formOpen && (
        <Card className="luminca-glass-card luminca-reveal">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <GraduationCap className="size-4 text-[var(--tone-violet-text)]" />
              <span>
                {editingExamId ? 'Edit Examination' : 'Add Examination'}
              </span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Enter exam date, optional time, category, semester, priority, and
              personal notes.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSaveExam} noValidate className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor="exam-name-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Exam name
                  </label>
                  <input
                    id="exam-name-input"
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="e.g. Calculus End-Semester Exam"
                    className="luminca-input h-10 w-full rounded-lg px-3 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-subject-select"
                    className="block text-xs font-medium text-foreground"
                  >
                    Subject (select or type below)
                  </label>
                  <div className="flex gap-1.5">
                    {subjects.length > 0 && (
                      <select
                        id="exam-subject-select"
                        value={subjectId}
                        onChange={(e) => {
                          setSubjectId(e.target.value);
                          setCustomSubjectName(
                            subjectMap.get(e.target.value) ?? '',
                          );
                        }}
                        className="luminca-input h-10 w-1/2 rounded-lg px-2 text-xs"
                      >
                        <option value="">Custom</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      id="exam-subject-custom"
                      type="text"
                      value={customSubjectName}
                      onChange={(e) => {
                        setCustomSubjectName(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Subject name"
                      className="luminca-input h-10 flex-1 rounded-lg px-3 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-date-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Exam date
                  </label>
                  <input
                    id="exam-date-input"
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="luminca-input h-10 w-full rounded-lg px-3 font-mono text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-time-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Exam time (optional)
                  </label>
                  <input
                    id="exam-time-input"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="luminca-input h-10 w-full rounded-lg px-3 font-mono text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-type-select"
                    className="block text-xs font-medium text-foreground"
                  >
                    Exam type
                  </label>
                  <select
                    id="exam-type-select"
                    value={examType}
                    onChange={(e) => setExamType(e.target.value as ExamType)}
                    className="luminca-input h-10 w-full rounded-lg px-3 text-xs"
                  >
                    {EXAM_TYPES.map((typeOption) => (
                      <option key={typeOption} value={typeOption}>
                        {typeOption}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-semester-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Semester
                  </label>
                  <input
                    id="exam-semester-input"
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="e.g. Semester 4"
                    className="luminca-input h-10 w-full rounded-lg px-3 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-priority-select"
                    className="block text-xs font-medium text-foreground"
                  >
                    Priority
                  </label>
                  <select
                    id="exam-priority-select"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as ImportanceLevel)
                    }
                    className="luminca-input h-10 w-full rounded-lg px-3 text-xs"
                  >
                    {IMPORTANCE_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p} priority
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-location-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Room / Location (optional)
                  </label>
                  <input
                    id="exam-location-input"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Hall B"
                    className="luminca-input h-10 w-full rounded-lg px-3 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="exam-syllabus-pct-input"
                    className="block text-xs font-medium text-foreground"
                  >
                    Manual Syllabus % (when 0 topics)
                  </label>
                  <input
                    id="exam-syllabus-pct-input"
                    type="number"
                    min={0}
                    max={100}
                    value={manualProgress}
                    onChange={(e) => setManualProgress(e.target.value)}
                    className="luminca-input h-10 w-full rounded-lg px-3 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="exam-notes-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Personal notes
                </label>
                <textarea
                  id="exam-notes-input"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key chapters, calculator rules, or weightage notes..."
                  className="luminca-input w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs text-[var(--tone-danger-text)]"
                >
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{formError}</span>
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    resetExamForm();
                    setFormOpen(false);
                  }}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 bg-[var(--cta-bg)] px-5 text-xs font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  <Check className="size-3.5" />
                  <span>
                    {editingExamId ? 'Save Changes' : 'Save Examination'}
                  </span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Chronological Timeline Filters & Main Split Layout */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter examinations"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted p-1"
        >
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={timelineFilter === opt.id}
              onClick={() => setTimelineFilter(opt.id)}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                timelineFilter === opt.id
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {filteredExams.length} of {exams.length}{' '}
          {exams.length === 1 ? 'exam' : 'exams'}
        </span>
      </div>

      {exams.length === 0 ? (
        <Card className="luminca-glass-card">
          <CardContent className="py-10 text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[var(--tone-violet-text)]">
              <GraduationCap className="size-6" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              No examinations added yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
              Add your upcoming mid-semester, end-semester, practical, or viva
              examinations above to start tracking countdowns and syllabus progress.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Chronological Timeline List */}
          <div className="space-y-3 lg:col-span-6">
            {filteredExams.length === 0 ? (
              <Card className="luminca-glass-card">
                <CardContent className="py-8 text-center text-xs text-muted-foreground">
                  No examinations match the selected filter.
                </CardContent>
              </Card>
            ) : (
              filteredExams.map((exam) => {
                const countdown = computeExamCountdown(exam, todayIso);
                const topicsForExam = examTopics.filter(
                  (t) => t.examId === exam.id,
                );
                const syllabus = computeExamSyllabusProgress(
                  exam,
                  topicsForExam,
                );
                const isSelected = activeExam?.id === exam.id;
                const isConfirmDelete = confirmDeleteId === exam.id;

                return (
                  <Card
                    key={exam.id}
                    className={cn(
                      'luminca-glass-card luminca-glass-card-interactive py-4 transition-all',
                      isSelected && 'ring-2 ring-[var(--ring)]',
                    )}
                  >
                    <CardContent className="space-y-3 px-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedExamId(exam.id)}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                'text-base font-semibold',
                                exam.completed
                                  ? 'text-muted-foreground line-through'
                                  : 'text-foreground',
                              )}
                            >
                              {exam.title}
                            </span>
                            {nearestExam?.id === exam.id && !exam.completed && (
                              <Badge
                                variant="outline"
                                className="border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] text-[10px] text-[var(--tone-violet-text)]"
                              >
                                Next Up
                              </Badge>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="size-3.5" />
                              {resolveSubjectName(exam)}
                            </span>
                            {exam.semester && <span>· {exam.semester}</span>}
                            {exam.examType && <span>· {exam.examType}</span>}
                          </div>
                        </button>

                        <Badge
                          variant="outline"
                          className={cn(
                            'shrink-0 font-mono text-[11px] font-semibold',
                            COUNTDOWN_TONE_CLASS[countdown.tone],
                          )}
                        >
                          {countdown.label}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Calendar className="size-3.5" />
                          {exam.examDate}
                        </span>
                        {exam.startTime && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="size-3.5" />
                            {exam.startTime}
                          </span>
                        )}
                        {exam.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" />
                            {exam.location}
                          </span>
                        )}
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px]',
                            PRIORITY_BADGE_CLASS[exam.priority ?? 'Medium'],
                          )}
                        >
                          {exam.priority ?? 'Medium'}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {countdown.statusLabel}
                        </Badge>
                      </div>

                      {exam.description && (
                        <p className="text-xs text-muted-foreground">
                          {exam.description}
                        </p>
                      )}

                      {/* Syllabus Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground">
                            Syllabus ({syllabus.isManual ? 'Manual' : `${syllabus.completedCount}/${syllabus.totalCount} topics`})
                          </span>
                          <span className="font-mono font-semibold text-foreground">
                            {syllabus.percent}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                          <div
                            className="h-full rounded-full bg-[var(--chart-2)] transition-all duration-300"
                            style={{ width: `${syllabus.percent}%` }}
                          />
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateExams(
                                exams.map((e) =>
                                  e.id === exam.id
                                    ? {
                                        ...e,
                                        completed: !e.completed,
                                        completedAt: !e.completed
                                          ? new Date().toISOString()
                                          : null,
                                      }
                                    : e,
                                ),
                              )
                            }
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium',
                              exam.completed
                                ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                : 'border-border bg-muted text-foreground hover:bg-accent',
                            )}
                          >
                            <CheckCircle2 className="size-3.5" />
                            <span>
                              {exam.completed ? 'Completed' : 'Mark Complete'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedExamId(exam.id)}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium',
                              isSelected
                                ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                                : 'border-border bg-card text-muted-foreground hover:text-foreground',
                            )}
                          >
                            <ListChecks className="size-3.5" />
                            <span>Syllabus &amp; Revision</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          {isConfirmDelete ? (
                            <>
                              <Button
                                type="button"
                                size="xs"
                                onClick={() => {
                                  onUpdateExams(
                                    exams.filter((e) => e.id !== exam.id),
                                    exam.id,
                                  );
                                  setConfirmDeleteId(null);
                                }}
                                className="h-7 bg-destructive px-2 text-[11px] text-destructive-foreground"
                              >
                                Confirm
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 px-2 text-[11px]"
                              >
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditingExam(exam)}
                                aria-label={`Edit ${exam.title}`}
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(exam.id)}
                                aria-label={`Delete ${exam.title}`}
                                className="rounded-md p-1.5 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {/* Right Panel: Selected Exam Syllabus Tracker + Smart Revision Planner */}
          <div className="space-y-6 lg:col-span-6">
            {activeExam && (
              <>
                {/* D. Syllabus Checklist */}
                <Card className="luminca-glass-card">
                  <CardHeader className="border-b border-border pb-4">
                    <CardTitle className="flex items-center gap-2 text-base text-foreground">
                      <ListChecks className="size-4 text-[var(--tone-success-text)]" />
                      <span>Syllabus Tracker · {activeExam.title}</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      {(() => {
                        const p = computeExamSyllabusProgress(
                          activeExam,
                          activeExamTopics,
                        );
                        return p.isManual
                          ? `Manual completion: ${p.percent}% (add topics below for automatic calculation)`
                          : `${p.completedCount} completed · ${p.remainingCount} remaining (${p.percent}%)`;
                      })()}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {activeExamTopics.length === 0 && (
                      <div className="space-y-1.5 rounded-xl border border-border bg-muted/60 p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">
                            Manual Syllabus Completion
                          </span>
                          <span className="font-mono font-semibold text-foreground">
                            {activeExam.manualProgress ?? 0}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          aria-label="Manual syllabus completion percentage"
                          value={activeExam.manualProgress ?? 0}
                          onChange={(e) => {
                            const val = Math.round(Number(e.target.value));
                            onUpdateExams(
                              exams.map((ex) =>
                                ex.id === activeExam.id
                                  ? { ...ex, manualProgress: val }
                                  : ex,
                              ),
                            );
                          }}
                          className="w-full accent-[var(--cta-bg)]"
                        />
                      </div>
                    )}

                    <form
                      onSubmit={handleAddSyllabusTopic}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={newTopicTitle}
                        onChange={(e) => setNewTopicTitle(e.target.value)}
                        placeholder="Add syllabus chapter or topic..."
                        aria-label="New syllabus topic"
                        className="luminca-input h-9 flex-1 rounded-lg px-3 text-xs"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        className="h-9 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                      >
                        <Plus className="size-3.5" />
                        <span>Add Topic</span>
                      </Button>
                    </form>

                    {activeExamTopics.length > 0 && (
                      <ul className="space-y-1.5">
                        {activeExamTopics.map((topic) => (
                          <li
                            key={topic.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/75 px-3 py-2 text-xs"
                          >
                            {editingTopicId === topic.id ? (
                              <div className="flex flex-1 items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editingTopicTitle}
                                  onChange={(e) =>
                                    setEditingTopicTitle(e.target.value)
                                  }
                                  className="luminca-input h-7 flex-1 rounded px-2 text-xs"
                                />
                                <Button
                                  type="button"
                                  size="xs"
                                  onClick={() => handleSaveTopicEdit(topic.id)}
                                  className="h-7 bg-[var(--cta-bg)] px-2 text-[11px] text-[var(--cta-fg)]"
                                >
                                  Save
                                </Button>
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  onClick={() => setEditingTopicId(null)}
                                  className="h-7 px-2 text-[11px]"
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <>
                                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={topic.completed}
                                    onChange={() =>
                                      onUpdateExamTopics(
                                        examTopics.map((t) =>
                                          t.id === topic.id
                                            ? { ...t, completed: !t.completed }
                                            : t,
                                        ),
                                      )
                                    }
                                    className="size-4 rounded accent-[var(--cta-bg)]"
                                  />
                                  <span
                                    className={cn(
                                      'truncate',
                                      topic.completed
                                        ? 'text-muted-foreground line-through'
                                        : 'font-medium text-foreground',
                                    )}
                                  >
                                    {topic.title}
                                  </span>
                                </label>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTopicId(topic.id);
                                      setEditingTopicTitle(topic.title);
                                    }}
                                    aria-label={`Edit topic ${topic.title}`}
                                    className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground"
                                  >
                                    <Pencil className="size-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateExamTopics(
                                        examTopics.filter(
                                          (t) => t.id !== topic.id,
                                        ),
                                        topic.id,
                                      )
                                    }
                                    aria-label={`Delete topic ${topic.title}`}
                                    className="rounded p-1 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                                  >
                                    <Trash2 className="size-3" />
                                  </button>
                                </div>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                {/* E. Smart Revision Planner */}
                <Card className="luminca-glass-card">
                  <CardHeader className="border-b border-border pb-4">
                    <CardTitle className="flex items-center gap-2 text-base text-foreground">
                      <Calendar className="size-4 text-[var(--tone-info-text)]" />
                      <span>Revision Planner · {activeExam.title}</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Create and control your own revision schedule linked to
                      this examination.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <form
                      onSubmit={handleAddRevisionTask}
                      noValidate
                      className="space-y-2.5"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={revTopic}
                          onChange={(e) => {
                            setRevTopic(e.target.value);
                            if (revError) setRevError(null);
                          }}
                          placeholder="Revision topic..."
                          className="luminca-input h-9 rounded-lg px-3 text-xs sm:col-span-2"
                        />
                        <input
                          type="date"
                          aria-label="Planned revision date"
                          value={revDate}
                          onChange={(e) => setRevDate(e.target.value)}
                          className="luminca-input h-9 rounded-lg px-2.5 font-mono text-xs"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={revNotes}
                          onChange={(e) => setRevNotes(e.target.value)}
                          placeholder="Optional notes (e.g. Solve past papers)"
                          className="luminca-input h-9 flex-1 rounded-lg px-3 text-xs"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          className="h-9 bg-[var(--cta-bg)] px-3.5 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                        >
                          <Plus className="size-3.5" />
                          <span>Plan</span>
                        </Button>
                      </div>
                      {revError && (
                        <p className="text-xs text-[var(--tone-danger-text)]">
                          {revError}
                        </p>
                      )}
                    </form>

                    {activeRevisionTasks.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border bg-muted/60 px-4 py-5 text-center text-xs text-muted-foreground">
                        No revision tasks planned for this exam yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {(
                          [
                            {
                              label: 'Overdue Revision Tasks',
                              items: classifiedRevisions.overdue,
                              isOverdue: true,
                            },
                            {
                              label: 'Upcoming Revision Tasks',
                              items: classifiedRevisions.upcoming,
                              isOverdue: false,
                            },
                            {
                              label: 'Completed Revision Tasks',
                              items: classifiedRevisions.completed,
                              isOverdue: false,
                            },
                          ] as const
                        )
                          .filter((grp) => grp.items.length > 0)
                          .map((grp) => (
                            <div key={grp.label} className="space-y-1.5">
                              <div
                                className={cn(
                                  'flex items-center gap-1.5 text-[11px] font-semibold',
                                  grp.isOverdue
                                    ? 'text-[var(--tone-danger-text)]'
                                    : 'text-muted-foreground',
                                )}
                              >
                                {grp.isOverdue && (
                                  <AlertTriangle className="size-3.5" />
                                )}
                                <span>
                                  {grp.label} ({grp.items.length})
                                </span>
                              </div>
                              <ul className="space-y-1.5">
                                {grp.items.map((item) => (
                                  <li
                                    key={item.id}
                                    className="flex items-start justify-between gap-2 rounded-lg border border-border bg-muted/75 px-3 py-2 text-xs"
                                  >
                                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
                                      <input
                                        type="checkbox"
                                        checked={item.completed}
                                        onChange={() =>
                                          onUpdateRevisionTasks(
                                            revisionTasks.map((r) =>
                                              r.id === item.id
                                                ? {
                                                    ...r,
                                                    completed: !r.completed,
                                                  }
                                                : r,
                                            ),
                                          )
                                        }
                                        className="mt-0.5 size-4 rounded accent-[var(--cta-bg)]"
                                      />
                                      <div className="min-w-0">
                                        <span
                                          className={cn(
                                            'block font-medium',
                                            item.completed
                                              ? 'text-muted-foreground line-through'
                                              : 'text-foreground',
                                          )}
                                        >
                                          {item.topic}
                                        </span>
                                        <span className="font-mono text-[11px] text-muted-foreground">
                                          Planned: {item.plannedDate}
                                          {item.notes ? ` · ${item.notes}` : ''}
                                        </span>
                                      </div>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateRevisionTasks(
                                          revisionTasks.filter(
                                            (r) => r.id !== item.id,
                                          ),
                                          item.id,
                                        )
                                      }
                                      aria-label={`Delete revision ${item.topic}`}
                                      className="rounded p-1 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                                    >
                                      <Trash2 className="size-3" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('grades')}
                className="h-9 text-xs"
              >
                <span>Open CGPA &amp; Grade Tracker</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
