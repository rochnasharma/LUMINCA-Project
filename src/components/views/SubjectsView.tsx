import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  FolderPlus,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { SoapBubbleButton } from '@/components/soap-bubble';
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
  addSubject,
  addTopicToSubject,
  updateSubjectName,
  updateTopicConfidence,
  updateTopicName,
} from '@/lib/subjects';
import { cn } from '@/lib/utils';
import type { AppView, ConfidenceLevel, Subject } from '@/types/study';

interface SubjectsViewProps {
  subjects: Subject[];
  onUpdateSubjects: (nextSubjects: Subject[]) => void;
  onToggleTopicCompleted?: (subjectId: string, topicId: string) => void;
  onRecordTopicRevision?: (subjectId: string, topicId: string) => void;
  onNavigate: (view: AppView) => void;
}

const CONFIDENCE_OPTIONS: readonly ConfidenceLevel[] = ['Low', 'Medium', 'High'];

const CONFIDENCE_BADGE_STYLES: Record<ConfidenceLevel, string> = {
  Low: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]',
  Medium:
    'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]',
  High: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]',
};

const CONFIDENCE_ACTIVE_PILL_STYLES: Record<ConfidenceLevel, string> = {
  Low: 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)] shadow-xs',
  Medium:
    'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)] shadow-xs',
  High: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)] shadow-xs',
};

export function SubjectsView({
  subjects,
  onUpdateSubjects,
  onToggleTopicCompleted,
  onRecordTopicRevision,
  onNavigate,
}: SubjectsViewProps) {
  const [newSubjectName, setNewSubjectName] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => subjects[0]?.id ?? '',
  );
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicConfidence, setNewTopicConfidence] =
    useState<ConfidenceLevel>('Medium');
  const [topicError, setTopicError] = useState<string | null>(null);

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingSubjectName, setEditingSubjectName] = useState('');
  const [editSubjectError, setEditSubjectError] = useState<string | null>(null);

  const [editingTopicKey, setEditingTopicKey] = useState<string | null>(null);
  const [editingTopicName, setEditingTopicName] = useState('');
  const [editTopicError, setEditTopicError] = useState<string | null>(null);

  useEffect(() => {
    if (subjects.length === 0) {
      if (selectedSubjectId !== '') {
        setSelectedSubjectId('');
      }
      return;
    }

    if (!subjects.some((subject) => subject.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const totalTopicCount = subjects.reduce(
    (sum, subject) => sum + subject.topics.length,
    0,
  );

  function handleAddSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addSubject(subjects, newSubjectName);
    if (!result.ok) {
      setSubjectError(result.error);
      return;
    }

    const createdSubject = result.subjects[result.subjects.length - 1];
    onUpdateSubjects(result.subjects);
    setNewSubjectName('');
    setSubjectError(null);
    if (createdSubject) {
      setSelectedSubjectId(createdSubject.id);
    }
  }

  function handleAddTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetId = selectedSubjectId || subjects[0]?.id || '';
    const result = addTopicToSubject(
      subjects,
      targetId,
      newTopicName,
      newTopicConfidence,
    );
    if (!result.ok) {
      setTopicError(result.error);
      return;
    }

    onUpdateSubjects(result.subjects);
    setNewTopicName('');
    setTopicError(null);
  }

  function startEditSubject(subject: Subject) {
    setEditingSubjectId(subject.id);
    setEditingSubjectName(subject.name);
    setEditSubjectError(null);
  }

  function cancelEditSubject() {
    setEditingSubjectId(null);
    setEditingSubjectName('');
    setEditSubjectError(null);
  }

  function handleSaveSubjectEdit(
    event: FormEvent<HTMLFormElement>,
    subjectId: string,
  ) {
    event.preventDefault();
    const result = updateSubjectName(subjects, subjectId, editingSubjectName);
    if (!result.ok) {
      setEditSubjectError(result.error);
      return;
    }

    onUpdateSubjects(result.subjects);
    cancelEditSubject();
  }

  function startEditTopic(subjectId: string, topicId: string, currentName: string) {
    setEditingTopicKey(`${subjectId}:${topicId}`);
    setEditingTopicName(currentName);
    setEditTopicError(null);
  }

  function cancelEditTopic() {
    setEditingTopicKey(null);
    setEditingTopicName('');
    setEditTopicError(null);
  }

  function handleSaveTopicEdit(
    event: FormEvent<HTMLFormElement>,
    subjectId: string,
    topicId: string,
  ) {
    event.preventDefault();
    const result = updateTopicName(subjects, subjectId, topicId, editingTopicName);
    if (!result.ok) {
      setEditTopicError(result.error);
      return;
    }

    onUpdateSubjects(result.subjects);
    cancelEditTopic();
  }

  function handleConfidenceChange(
    subjectId: string,
    topicId: string,
    confidence: ConfidenceLevel,
  ) {
    const result = updateTopicConfidence(subjects, subjectId, topicId, confidence);
    if (result.ok) {
      onUpdateSubjects(result.subjects);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-xs text-[var(--tone-success-text)]"
          >
            Must-Have Group 1 · Subjects &amp; Topics
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Subjects, Topics &amp; Confidence
          </h1>
          <p className="text-sm text-muted-foreground">
            Add and edit subjects, add topics under each subject, and assign
            Low, Medium, or High confidence.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate('dashboard')}
            className="h-9 border-border bg-card px-3.5 text-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" />
            <span>Dashboard</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigate('tasks')}
            className="h-9 border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-3.5 text-[var(--tone-info-text)] hover:opacity-90"
          >
            <span>Next: Tasks</span>
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Forms Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="luminca-glass-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <FolderPlus className="size-4 text-[var(--tone-info-text)]" />
              <span>Add Subject</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Create a course or subject container before adding its topics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddSubject} noValidate className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="subject-name-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Subject name
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="subject-name-input"
                    type="text"
                    value={newSubjectName}
                    onChange={(event) => {
                      setNewSubjectName(event.target.value);
                      if (subjectError) {
                        setSubjectError(null);
                      }
                    }}
                    placeholder="e.g. Data Structures & Algorithms"
                    aria-invalid={Boolean(subjectError)}
                    className="luminca-input h-10 min-w-0 flex-1 rounded-lg px-3 text-sm placeholder:text-muted-foreground"
                  />
                  <SoapBubbleButton
                    type="submit"
                    radius={12}
                    className="h-10 !min-h-[40px] shrink-0 !px-4 text-sm font-medium text-foreground transition-transform duration-200 motion-safe:active:scale-[0.985]"
                  >
                    <Plus className="size-4" />
                    <span>Add Subject</span>
                  </SoapBubbleButton>
                </div>
              </div>

              {subjectError && (
                <p
                  role="alert"
                  className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2 text-xs text-[var(--tone-danger-text)]"
                >
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{subjectError}</span>
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="luminca-glass-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Layers className="size-4 text-[var(--tone-info-text)]" />
              <span>Add Topic &amp; Confidence</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Assign a topic to a subject and set your current confidence level.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {subjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/70 p-4 text-xs leading-relaxed text-muted-foreground">
                Add at least one subject first so topics can be grouped under it.
              </div>
            ) : (
              <form onSubmit={handleAddTopic} noValidate className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="topic-subject-select"
                      className="block text-xs font-medium text-foreground"
                    >
                      Subject
                    </label>
                    <select
                      id="topic-subject-select"
                      value={selectedSubjectId}
                      onChange={(event) => {
                        setSelectedSubjectId(event.target.value);
                        if (topicError) {
                          setTopicError(null);
                        }
                      }}
                      className="luminca-input h-10 w-full rounded-lg px-3 text-sm"
                    >
                      {subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="topic-name-input"
                      className="block text-xs font-medium text-foreground"
                    >
                      Topic name
                    </label>
                    <input
                      id="topic-name-input"
                      type="text"
                      value={newTopicName}
                      onChange={(event) => {
                        setNewTopicName(event.target.value);
                        if (topicError) {
                          setTopicError(null);
                        }
                      }}
                      placeholder="e.g. Recursion & Trees"
                      aria-invalid={Boolean(topicError)}
                      className="luminca-input h-10 w-full rounded-lg px-3 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-foreground">
                      Topic confidence
                    </span>
                    <div
                      role="group"
                      aria-label="New topic confidence"
                      className="inline-flex rounded-lg border border-border bg-muted p-1"
                    >
                      {CONFIDENCE_OPTIONS.map((level) => {
                        const isSelected = newTopicConfidence === level;
                        return (
                          <button
                            key={level}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setNewTopicConfidence(level)}
                            className={cn(
                              'min-h-[34px] cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-all duration-200',
                              isSelected
                                ? CONFIDENCE_ACTIVE_PILL_STYLES[level]
                                : 'border-transparent text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {level}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="h-10 shrink-0 bg-[var(--cta-bg)] px-4 font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <Plus className="size-4" />
                    <span>Add Topic</span>
                  </Button>
                </div>

                {topicError && (
                  <p
                    role="alert"
                    className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2 text-xs text-[var(--tone-danger-text)]"
                  >
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{topicError}</span>
                  </p>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Saved Subjects */}
      <section aria-labelledby="saved-subjects-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="saved-subjects-heading"
              className="text-base font-semibold text-foreground sm:text-lg"
            >
              Saved Subjects
            </h2>
            <p className="text-xs text-muted-foreground">
              Topics stay grouped under their subject. Update confidence or edit
              names anytime.
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'} ·{' '}
            {totalTopicCount} {totalTopicCount === 1 ? 'topic' : 'topics'}
          </span>
        </div>

        {subjects.length === 0 ? (
          <Card className="luminca-glass-card">
            <CardContent className="py-4">
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/60 px-6 py-10 text-center">
                <div className="flex size-11 items-center justify-center rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]">
                  <BookOpen className="size-5" />
                </div>
                <div className="max-w-md space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    No subjects saved yet
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Use the Add Subject form above to add courses such as
                    Mathematics, Data Structures, or Chemistry.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {subjects.map((subject) => {
              const isEditingSubject = editingSubjectId === subject.id;

              return (
                <Card
                  key={subject.id}
                  className="luminca-glass-card luminca-glass-card-interactive"
                >
                  <CardHeader className="border-b border-border pb-4">
                    {isEditingSubject ? (
                      <form
                        onSubmit={(event) =>
                          handleSaveSubjectEdit(event, subject.id)
                        }
                        noValidate
                        className="luminca-reveal space-y-2.5"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <label
                            htmlFor={`edit-subject-${subject.id}`}
                            className="sr-only"
                          >
                            Edit subject name
                          </label>
                          <input
                            id={`edit-subject-${subject.id}`}
                            type="text"
                            value={editingSubjectName}
                            onChange={(event) => {
                              setEditingSubjectName(event.target.value);
                              if (editSubjectError) {
                                setEditSubjectError(null);
                              }
                            }}
                            aria-invalid={Boolean(editSubjectError)}
                            className="luminca-input h-9 min-w-0 flex-1 rounded-lg px-3 text-sm"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              type="submit"
                              size="sm"
                              className="bg-[var(--cta-bg)] text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                            >
                              <Check className="size-3.5" />
                              <span>Save</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={cancelEditSubject}
                              className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <X className="size-3.5" />
                              <span>Cancel</span>
                            </Button>
                          </div>
                        </div>

                        {editSubjectError && (
                          <p
                            role="alert"
                            className="luminca-reveal flex items-center gap-1.5 text-xs text-[var(--tone-danger-text)]"
                          >
                            <AlertCircle className="size-3.5 shrink-0" />
                            <span>{editSubjectError}</span>
                          </p>
                        )}
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                          <CardTitle className="truncate text-base text-foreground sm:text-lg">
                            {subject.name}
                          </CardTitle>
                          <Badge
                            variant="secondary"
                            className="bg-muted font-mono text-[11px] text-muted-foreground tabular-nums"
                          >
                            {subject.topics.length}{' '}
                            {subject.topics.length === 1 ? 'topic' : 'topics'}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => startEditSubject(subject)}
                            className="h-8 border-border bg-muted px-2.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Pencil className="size-3" />
                            <span>Edit Subject</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent>
                    {subject.topics.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border bg-muted/60 px-4 py-4 text-xs text-muted-foreground">
                        No topics added under {subject.name} yet. Select{' '}
                        <span className="font-medium text-foreground">
                          {subject.name}
                        </span>{' '}
                        in the Add Topic form above to add its topics.
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {subject.topics.map((topic) => {
                          const topicKey = `${subject.id}:${topic.id}`;
                          const isEditingTopic = editingTopicKey === topicKey;

                          return (
                            <li
                              key={topic.id}
                              className="rounded-xl border border-border bg-muted/75 px-4 py-3 transition-colors duration-200 hover:border-[var(--ring)] hover:bg-card"
                            >
                              {isEditingTopic ? (
                                <form
                                  onSubmit={(event) =>
                                    handleSaveTopicEdit(
                                      event,
                                      subject.id,
                                      topic.id,
                                    )
                                  }
                                  noValidate
                                  className="luminca-reveal space-y-2"
                                >
                                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                    <label
                                      htmlFor={`edit-topic-${topic.id}`}
                                      className="sr-only"
                                    >
                                      Edit topic name
                                    </label>
                                    <input
                                      id={`edit-topic-${topic.id}`}
                                      type="text"
                                      value={editingTopicName}
                                      onChange={(event) => {
                                        setEditingTopicName(event.target.value);
                                        if (editTopicError) {
                                          setEditTopicError(null);
                                        }
                                      }}
                                      aria-invalid={Boolean(editTopicError)}
                                      className="luminca-input h-9 min-w-0 flex-1 rounded-lg bg-card px-3 text-sm"
                                    />
                                    <div className="flex items-center gap-2">
                                      <Button
                                        type="submit"
                                        size="xs"
                                        className="h-8 bg-[var(--cta-bg)] px-3 text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                                      >
                                        <Check className="size-3.5" />
                                        <span>Save</span>
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={cancelEditTopic}
                                        className="h-8 border-border bg-card px-3 text-muted-foreground hover:bg-muted"
                                      >
                                        <X className="size-3.5" />
                                        <span>Cancel</span>
                                      </Button>
                                    </div>
                                  </div>
                                  {editTopicError && (
                                    <p
                                      role="alert"
                                      className="luminca-reveal flex items-center gap-1.5 text-xs text-[var(--tone-danger-text)]"
                                    >
                                      <AlertCircle className="size-3.5 shrink-0" />
                                      <span>{editTopicError}</span>
                                    </p>
                                  )}
                                </form>
                              ) : (
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    {onToggleTopicCompleted && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onToggleTopicCompleted(
                                            subject.id,
                                            topic.id,
                                          )
                                        }
                                        aria-label={
                                          topic.completed
                                            ? `Mark ${topic.name} incomplete`
                                            : `Mark ${topic.name} completed`
                                        }
                                        aria-pressed={Boolean(topic.completed)}
                                        className={cn(
                                          'inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                                          topic.completed
                                            ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                            : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                                        )}
                                      >
                                        <CheckCircle2 className="size-3" />
                                        <span>
                                          {topic.completed ? 'Done' : 'Complete'}
                                        </span>
                                      </button>
                                    )}
                                    <span
                                      className={cn(
                                        'truncate text-sm font-medium',
                                        topic.completed
                                          ? 'text-muted-foreground line-through'
                                          : 'text-foreground',
                                      )}
                                    >
                                      {topic.name}
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        'text-[11px] font-medium',
                                        CONFIDENCE_BADGE_STYLES[
                                          topic.confidence
                                        ],
                                      )}
                                    >
                                      {topic.confidence} confidence
                                    </Badge>
                                    {(topic.revisionCount ?? 0) > 0 && (
                                      <Badge
                                        variant="outline"
                                        className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] font-mono text-[10px] text-[var(--tone-info-text)]"
                                      >
                                        {topic.revisionCount}x revised
                                      </Badge>
                                    )}
                                    {onRecordTopicRevision && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onRecordTopicRevision(
                                            subject.id,
                                            topic.id,
                                          )
                                        }
                                        aria-label={`Log revision for ${topic.name}`}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)] px-2 py-1 text-[11px] font-medium text-[var(--tone-violet-text)] transition-opacity hover:opacity-85"
                                      >
                                        <RefreshCw className="size-3" />
                                        <span>Revise</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startEditTopic(
                                          subject.id,
                                          topic.id,
                                          topic.name,
                                        )
                                      }
                                      aria-label={`Edit topic ${topic.name}`}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors duration-200 hover:bg-accent hover:text-foreground"
                                    >
                                      <Pencil className="size-3" />
                                      <span>Edit</span>
                                    </button>
                                  </div>

                                  <div
                                    role="group"
                                    aria-label={`Confidence for ${topic.name}`}
                                    className="inline-flex w-fit rounded-lg border border-border bg-card p-1"
                                  >
                                    {CONFIDENCE_OPTIONS.map((level) => {
                                      const isSelected =
                                        topic.confidence === level;
                                      return (
                                        <button
                                          key={level}
                                          type="button"
                                          aria-pressed={isSelected}
                                          onClick={() =>
                                            handleConfidenceChange(
                                              subject.id,
                                              topic.id,
                                              level,
                                            )
                                          }
                                          className={cn(
                                            'min-h-[32px] cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-all duration-200',
                                            isSelected
                                              ? CONFIDENCE_ACTIVE_PILL_STYLES[
                                                  level
                                                ]
                                              : 'border-transparent text-muted-foreground hover:text-foreground',
                                          )}
                                        >
                                          {level}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
