import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  Pencil,
  Plus,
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
  getDeadlineInfo,
  getTodayIsoDate,
  IMPORTANCE_LEVELS,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type {
  AssignmentRecord,
  ExamRecord,
  ImportanceLevel,
  Subject,
} from '@/types/study';

interface AssignmentsExamsPanelProps {
  subjects: Subject[];
  assignments: AssignmentRecord[];
  exams: ExamRecord[];
  onUpdateAssignments: (next: AssignmentRecord[], removedId?: string) => void;
  onUpdateExams: (next: ExamRecord[], removedId?: string) => void;
}

function makeUuid(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AssignmentsExamsPanel({
  subjects,
  assignments,
  exams,
  onUpdateAssignments,
  onUpdateExams,
}: AssignmentsExamsPanelProps) {
  const todayIso = getTodayIsoDate();
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects],
  );

  // Assignment form state
  const [aTitle, setATitle] = useState('');
  const [aSubjectId, setASubjectId] = useState(() => subjects[0]?.id ?? '');
  const [aDesc, setADesc] = useState('');
  const [aDeadline, setADeadline] = useState(todayIso);
  const [aMinutes, setAMinutes] = useState('60');
  const [aPriority, setAPriority] = useState<ImportanceLevel>('Medium');
  const [aError, setAError] = useState<string | null>(null);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);

  // Exam form state
  const [eTitle, setETitle] = useState('');
  const [eSubjectId, setESubjectId] = useState(() => subjects[0]?.id ?? '');
  const [eDesc, setEDesc] = useState('');
  const [eDate, setEDate] = useState(todayIso);
  const [eTime, setETime] = useState('09:00');
  const [eLocation, setELocation] = useState('');
  const [eError, setEError] = useState<string | null>(null);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);

  const sortedAssignments = useMemo(
    () =>
      [...assignments].sort((a, b) =>
        a.completed !== b.completed
          ? Number(a.completed) - Number(b.completed)
          : a.deadline.localeCompare(b.deadline),
      ),
    [assignments],
  );

  const sortedExams = useMemo(
    () =>
      [...exams].sort((a, b) =>
        a.completed !== b.completed
          ? Number(a.completed) - Number(b.completed)
          : a.examDate.localeCompare(b.examDate),
      ),
    [exams],
  );

  function resetAssignmentForm() {
    setATitle('');
    setADesc('');
    setADeadline(todayIso);
    setAMinutes('60');
    setAPriority('Medium');
    setEditingAssignmentId(null);
    setAError(null);
  }

  function resetExamForm() {
    setETitle('');
    setEDesc('');
    setEDate(todayIso);
    setETime('09:00');
    setELocation('');
    setEditingExamId(null);
    setEError(null);
  }

  function handleSaveAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = aTitle.trim();
    if (!title) {
      setAError('Assignment title is required.');
      return;
    }
    if (!aDeadline) {
      setAError('Submission deadline is required.');
      return;
    }
    const mins = Math.max(15, Number.parseInt(aMinutes, 10) || 60);
    const subjectId = aSubjectId || subjects[0]?.id || '';

    if (editingAssignmentId) {
      const next = assignments.map((item) =>
        item.id === editingAssignmentId
          ? {
              ...item,
              title,
              subjectId,
              description: aDesc.trim(),
              deadline: aDeadline,
              estimatedMinutes: mins,
              priority: aPriority,
            }
          : item,
      );
      onUpdateAssignments(next);
      resetAssignmentForm();
      return;
    }

    const created: AssignmentRecord = {
      id: makeUuid(),
      subjectId,
      title,
      description: aDesc.trim(),
      deadline: aDeadline,
      estimatedMinutes: mins,
      priority: aPriority,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    onUpdateAssignments([created, ...assignments]);
    resetAssignmentForm();
  }

  function handleSaveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = eTitle.trim();
    if (!title) {
      setEError('Examination title is required.');
      return;
    }
    if (!eDate) {
      setEError('Examination date is required.');
      return;
    }
    const subjectId = eSubjectId || subjects[0]?.id || '';

    if (editingExamId) {
      const next = exams.map((item) =>
        item.id === editingExamId
          ? {
              ...item,
              title,
              subjectId,
              description: eDesc.trim(),
              examDate: eDate,
              startTime: eTime || null,
              location: eLocation.trim(),
            }
          : item,
      );
      onUpdateExams(next);
      resetExamForm();
      return;
    }

    const created: ExamRecord = {
      id: makeUuid(),
      subjectId,
      title,
      description: eDesc.trim(),
      examDate: eDate,
      startTime: eTime || null,
      location: eLocation.trim(),
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    onUpdateExams([created, ...exams]);
    resetExamForm();
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      {/* Assignments Column */}
      <Card className="luminca-glass-card">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-foreground">
            <FileText className="size-4 text-[var(--tone-info-text)]" />
            <span>
              {editingAssignmentId ? 'Edit Assignment' : 'Assignments Tracker'}
            </span>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Track graded submissions with descriptions, deadlines, and priority.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleSaveAssignment} noValidate className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={aTitle}
                onChange={(e) => {
                  setATitle(e.target.value);
                  if (aError) setAError(null);
                }}
                placeholder="Assignment title"
                className="luminca-input h-9 rounded-lg px-3 text-xs"
              />
              <select
                value={aSubjectId || subjects[0]?.id || ''}
                onChange={(e) => setASubjectId(e.target.value)}
                className="luminca-input h-9 rounded-lg px-2.5 text-xs"
              >
                {subjects.length === 0 ? (
                  <option value="">General</option>
                ) : (
                  subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <textarea
              rows={2}
              value={aDesc}
              onChange={(e) => setADesc(e.target.value)}
              placeholder="Assignment description, rubric notes, or submission portal..."
              className="luminca-input w-full rounded-lg px-3 py-2 text-xs"
            />

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="date"
                aria-label="Assignment deadline"
                value={aDeadline}
                onChange={(e) => setADeadline(e.target.value)}
                className="luminca-input h-9 rounded-lg px-2.5 font-mono text-xs"
              />
              <input
                type="number"
                min={15}
                step={5}
                aria-label="Assignment estimated minutes"
                value={aMinutes}
                onChange={(e) => setAMinutes(e.target.value)}
                className="luminca-input h-9 rounded-lg px-2.5 font-mono text-xs"
                placeholder="60 min"
              />
              <select
                aria-label="Assignment priority"
                value={aPriority}
                onChange={(e) => setAPriority(e.target.value as ImportanceLevel)}
                className="luminca-input h-9 rounded-lg px-2.5 text-xs"
              >
                {IMPORTANCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl} priority
                  </option>
                ))}
              </select>
            </div>

            {aError && (
              <p className="flex items-center gap-1.5 text-xs text-[var(--tone-danger-text)]">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{aError}</span>
              </p>
            )}

            <div className="flex justify-end gap-2">
              {editingAssignmentId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={resetAssignmentForm}
                  className="h-8 text-xs"
                >
                  <X className="size-3.5" />
                  <span>Cancel</span>
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                className="h-8 bg-[var(--cta-bg)] px-3.5 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
              >
                <Plus className="size-3.5" />
                <span>
                  {editingAssignmentId ? 'Save Assignment' : 'Add Assignment'}
                </span>
              </Button>
            </div>
          </form>

          {sortedAssignments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-muted/60 px-4 py-6 text-center text-xs text-muted-foreground">
              No dedicated assignments yet. Add one above to track submission deadlines.
            </p>
          ) : (
            <ul className="space-y-2.5 border-t border-border pt-3">
              {sortedAssignments.map((item) => {
                const deadlineInfo = getDeadlineInfo(item.deadline, todayIso);
                return (
                  <li
                    key={item.id}
                    className="rounded-xl border border-border bg-card/80 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateAssignments(
                                assignments.map((a) =>
                                  a.id === item.id
                                    ? {
                                        ...a,
                                        completed: !a.completed,
                                        completedAt: !a.completed
                                          ? new Date().toISOString()
                                          : null,
                                      }
                                    : a,
                                ),
                              )
                            }
                            aria-pressed={item.completed}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                              item.completed
                                ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                : 'border-border bg-muted text-foreground',
                            )}
                          >
                            <CheckCircle2 className="size-3" />
                            <span>{item.completed ? 'Done' : 'Complete'}</span>
                          </button>
                          <span
                            className={cn(
                              'font-semibold',
                              item.completed
                                ? 'text-muted-foreground line-through'
                                : 'text-foreground',
                            )}
                          >
                            {item.title}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.priority}
                          </Badge>
                        </div>
                        {item.description && (
                          <p className="text-muted-foreground">{item.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="size-3" />
                            {subjectMap.get(item.subjectId) ?? 'General'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Calendar className="size-3" />
                            {item.deadline} · {deadlineInfo.label}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="size-3" />
                            {item.estimatedMinutes}m
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAssignmentId(item.id);
                            setATitle(item.title);
                            setASubjectId(item.subjectId);
                            setADesc(item.description);
                            setADeadline(item.deadline);
                            setAMinutes(String(item.estimatedMinutes));
                            setAPriority(item.priority);
                          }}
                          aria-label={`Edit ${item.title}`}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAssignments(
                              assignments.filter((a) => a.id !== item.id),
                              item.id,
                            )
                          }
                          aria-label={`Delete ${item.title}`}
                          className="rounded-md p-1.5 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Exams Column */}
      <Card className="luminca-glass-card">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-foreground">
            <GraduationCap className="size-4 text-[var(--tone-violet-text)]" />
            <span>
              {editingExamId ? 'Edit Examination' : 'Examinations Schedule'}
            </span>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Track upcoming exams, dates, start times, rooms, and syllabus notes.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleSaveExam} noValidate className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={eTitle}
                onChange={(e) => {
                  setETitle(e.target.value);
                  if (eError) setEError(null);
                }}
                placeholder="Exam title (e.g. Midterm Exam)"
                className="luminca-input h-9 rounded-lg px-3 text-xs"
              />
              <select
                value={eSubjectId || subjects[0]?.id || ''}
                onChange={(e) => setESubjectId(e.target.value)}
                className="luminca-input h-9 rounded-lg px-2.5 text-xs"
              >
                {subjects.length === 0 ? (
                  <option value="">General</option>
                ) : (
                  subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <textarea
              rows={2}
              value={eDesc}
              onChange={(e) => setEDesc(e.target.value)}
              placeholder="Exam syllabus topics, format, or allowed materials..."
              className="luminca-input w-full rounded-lg px-3 py-2 text-xs"
            />

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="date"
                aria-label="Exam date"
                value={eDate}
                onChange={(e) => setEDate(e.target.value)}
                className="luminca-input h-9 rounded-lg px-2.5 font-mono text-xs"
              />
              <input
                type="time"
                aria-label="Exam start time"
                value={eTime}
                onChange={(e) => setETime(e.target.value)}
                className="luminca-input h-9 rounded-lg px-2.5 font-mono text-xs"
              />
              <input
                type="text"
                aria-label="Exam room or location"
                value={eLocation}
                onChange={(e) => setELocation(e.target.value)}
                placeholder="Hall / Online"
                className="luminca-input h-9 rounded-lg px-2.5 text-xs"
              />
            </div>

            {eError && (
              <p className="flex items-center gap-1.5 text-xs text-[var(--tone-danger-text)]">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{eError}</span>
              </p>
            )}

            <div className="flex justify-end gap-2">
              {editingExamId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={resetExamForm}
                  className="h-8 text-xs"
                >
                  <X className="size-3.5" />
                  <span>Cancel</span>
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                className="h-8 bg-[var(--cta-bg)] px-3.5 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
              >
                <Plus className="size-3.5" />
                <span>{editingExamId ? 'Save Exam' : 'Add Exam'}</span>
              </Button>
            </div>
          </form>

          {sortedExams.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-muted/60 px-4 py-6 text-center text-xs text-muted-foreground">
              No exams scheduled yet. Add an exam date above to monitor upcoming tests.
            </p>
          ) : (
            <ul className="space-y-2.5 border-t border-border pt-3">
              {sortedExams.map((exam) => {
                const examDeadline = getDeadlineInfo(exam.examDate, todayIso);
                return (
                  <li
                    key={exam.id}
                    className="rounded-xl border border-border bg-card/80 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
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
                            aria-pressed={exam.completed}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                              exam.completed
                                ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                : 'border-border bg-muted text-foreground',
                            )}
                          >
                            <CheckCircle2 className="size-3" />
                            <span>
                              {exam.completed ? 'Completed' : 'Mark Done'}
                            </span>
                          </button>
                          <span
                            className={cn(
                              'font-semibold',
                              exam.completed
                                ? 'text-muted-foreground line-through'
                                : 'text-foreground',
                            )}
                          >
                            {exam.title}
                          </span>
                        </div>
                        {exam.description && (
                          <p className="text-muted-foreground">{exam.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="size-3" />
                            {subjectMap.get(exam.subjectId) ?? 'General'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Calendar className="size-3" />
                            {exam.examDate}
                            {exam.startTime ? ` · ${exam.startTime}` : ''} ·{' '}
                            {examDeadline.label}
                          </span>
                          {exam.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3" />
                              {exam.location}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExamId(exam.id);
                            setETitle(exam.title);
                            setESubjectId(exam.subjectId);
                            setEDesc(exam.description);
                            setEDate(exam.examDate);
                            setETime(exam.startTime ?? '');
                            setELocation(exam.location ?? '');
                          }}
                          aria-label={`Edit ${exam.title}`}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateExams(
                              exams.filter((e) => e.id !== exam.id),
                              exam.id,
                            )
                          }
                          aria-label={`Delete ${exam.title}`}
                          className="rounded-md p-1.5 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
