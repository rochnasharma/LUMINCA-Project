import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  FolderPlus,
  Layers,
  Pencil,
  Plus,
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
  onNavigate: (view: AppView) => void;
}

const CONFIDENCE_OPTIONS: readonly ConfidenceLevel[] = ['Low', 'Medium', 'High'];

const CONFIDENCE_BADGE_STYLES: Record<ConfidenceLevel, string> = {
  Low: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
  Medium: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
  High: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
};

const CONFIDENCE_ACTIVE_PILL_STYLES: Record<ConfidenceLevel, string> = {
  Low: 'border-rose-400/50 bg-rose-500/20 text-rose-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
  Medium:
    'border-amber-400/50 bg-amber-500/20 text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
  High: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
};

export function SubjectsView({
  subjects,
  onUpdateSubjects,
  onNavigate,
}: SubjectsViewProps) {
  // Add Subject form state
  const [newSubjectName, setNewSubjectName] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);

  // Add Topic form state
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => subjects[0]?.id ?? '',
  );
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicConfidence, setNewTopicConfidence] =
    useState<ConfidenceLevel>('Medium');
  const [topicError, setTopicError] = useState<string | null>(null);

  // Inline Subject edit state
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingSubjectName, setEditingSubjectName] = useState('');
  const [editSubjectError, setEditSubjectError] = useState<string | null>(null);

  // Inline Topic edit state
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
            className="border-sky-400/30 bg-sky-500/10 text-xs text-sky-300"
          >
            Must-Have Group 1 · Subjects &amp; Topics
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Subjects, Topics &amp; Confidence
          </h1>
          <p className="text-sm text-slate-400">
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
            className="border-slate-400/25 bg-[#0C162E] text-slate-200 hover:bg-[#16254A]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Dashboard</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigate('tasks')}
            className="bg-[#16254A] text-slate-100 hover:bg-[#1F3466]"
          >
            <span>Next: Tasks</span>
            <ArrowRight className="size-3.5 text-sky-300" />
          </Button>
        </div>
      </div>

      {/* Forms Grid: Add Subject + Add Topic */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Add Subject Form */}
        <Card className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md">
          <CardHeader className="border-b border-slate-400/15 pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-slate-100">
              <FolderPlus className="size-4 text-sky-300" />
              <span>Add Subject</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-400">
              Create a course or subject container before adding its topics.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <form onSubmit={handleAddSubject} noValidate className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="subject-name-input"
                  className="block text-xs font-medium text-slate-300"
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
                    className="h-10 min-w-0 flex-1 rounded-lg border border-slate-400/20 bg-[#081024] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
                  />
                  <SoapBubbleButton
                    type="submit"
                    radius={12}
                    tint="rgba(37, 99, 235, 0.35)"
                    soapColor="rgba(56, 189, 248, 0.45)"
                    className="h-10 !min-h-[40px] shrink-0 !px-4 text-sm font-medium text-sky-50"
                  >
                    <Plus className="size-4" />
                    <span>Add Subject</span>
                  </SoapBubbleButton>
                </div>
              </div>

              {subjectError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                >
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{subjectError}</span>
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Add Topic Form */}
        <Card className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md">
          <CardHeader className="border-b border-slate-400/15 pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-slate-100">
              <Layers className="size-4 text-sky-300" />
              <span>Add Topic &amp; Confidence</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-400">
              Assign a topic to a subject and set your current confidence level.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {subjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 p-4 text-xs leading-relaxed text-slate-400">
                Add at least one subject first so topics can be grouped under it.
              </div>
            ) : (
              <form onSubmit={handleAddTopic} noValidate className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="topic-subject-select"
                      className="block text-xs font-medium text-slate-300"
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
                      className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#081024] px-3 text-sm text-slate-100 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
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
                      className="block text-xs font-medium text-slate-300"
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
                      className="h-10 w-full rounded-lg border border-slate-400/20 bg-[#081024] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400/40"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-slate-300">
                      Topic confidence
                    </span>
                    <div
                      role="group"
                      aria-label="New topic confidence"
                      className="inline-flex rounded-lg border border-slate-400/20 bg-[#081024] p-1"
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
                              'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                              isSelected
                                ? CONFIDENCE_ACTIVE_PILL_STYLES[level]
                                : 'border-transparent text-slate-400 hover:text-slate-200',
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
                    className="h-10 shrink-0 bg-sky-400 px-4 font-medium text-slate-950 hover:bg-sky-300"
                  >
                    <Plus className="size-4" />
                    <span>Add Topic</span>
                  </Button>
                </div>

                {topicError && (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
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

      {/* Saved Subjects & Grouped Topics */}
      <section aria-labelledby="saved-subjects-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="saved-subjects-heading"
              className="text-base font-semibold text-slate-100 sm:text-lg"
            >
              Saved Subjects
            </h2>
            <p className="text-xs text-slate-400">
              Topics stay grouped under their subject. Update confidence or edit
              names anytime.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'} ·{' '}
            {totalTopicCount} {totalTopicCount === 1 ? 'topic' : 'topics'}
          </span>
        </div>

        {subjects.length === 0 ? (
          <Card className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md">
            <CardContent className="py-8">
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 px-6 py-10 text-center">
                <div className="flex size-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
                  <BookOpen className="size-5" />
                </div>
                <div className="max-w-md space-y-1">
                  <p className="text-sm font-medium text-slate-200">
                    No subjects saved yet
                  </p>
                  <p className="text-xs leading-relaxed text-slate-400">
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
                  className="border-slate-400/15 bg-[#0C162E]/90 backdrop-blur-md"
                >
                  <CardHeader className="border-b border-slate-400/15 pb-4">
                    {isEditingSubject ? (
                      <form
                        onSubmit={(event) =>
                          handleSaveSubjectEdit(event, subject.id)
                        }
                        noValidate
                        className="space-y-2.5"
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
                            className="h-9 min-w-0 flex-1 rounded-lg border border-sky-400/40 bg-[#081024] px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400/40"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              type="submit"
                              size="sm"
                              className="bg-sky-400 text-slate-950 hover:bg-sky-300"
                            >
                              <Check className="size-3.5" />
                              <span>Save</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={cancelEditSubject}
                              className="border-slate-400/25 bg-[#081024] text-slate-300 hover:bg-[#16254A]"
                            >
                              <X className="size-3.5" />
                              <span>Cancel</span>
                            </Button>
                          </div>
                        </div>

                        {editSubjectError && (
                          <p
                            role="alert"
                            className="flex items-center gap-1.5 text-xs text-rose-300"
                          >
                            <AlertCircle className="size-3.5 shrink-0" />
                            <span>{editSubjectError}</span>
                          </p>
                        )}
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                          <CardTitle className="truncate text-base text-slate-100 sm:text-lg">
                            {subject.name}
                          </CardTitle>
                          <Badge
                            variant="secondary"
                            className="bg-[#16254A] font-mono text-[11px] text-slate-300 tabular-nums"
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
                            className="border-slate-400/20 bg-[#081024] px-2.5 text-slate-300 hover:bg-[#16254A] hover:text-white"
                          >
                            <Pencil className="size-3" />
                            <span>Edit Subject</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="pt-2">
                    {subject.topics.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 px-4 py-4 text-xs text-slate-400">
                        No topics added under {subject.name} yet. Select{' '}
                        <span className="font-medium text-slate-200">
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
                              className="rounded-xl border border-slate-400/15 bg-[#081024]/85 px-4 py-3"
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
                                  className="space-y-2"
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
                                      className="h-9 min-w-0 flex-1 rounded-lg border border-sky-400/40 bg-[#0C162E] px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400/40"
                                    />
                                    <div className="flex items-center gap-2">
                                      <Button
                                        type="submit"
                                        size="xs"
                                        className="h-8 bg-sky-400 px-3 text-slate-950 hover:bg-sky-300"
                                      >
                                        <Check className="size-3.5" />
                                        <span>Save</span>
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={cancelEditTopic}
                                        className="h-8 border-slate-400/25 bg-[#0C162E] px-3 text-slate-300 hover:bg-[#16254A]"
                                      >
                                        <X className="size-3.5" />
                                        <span>Cancel</span>
                                      </Button>
                                    </div>
                                  </div>
                                  {editTopicError && (
                                    <p
                                      role="alert"
                                      className="flex items-center gap-1.5 text-xs text-rose-300"
                                    >
                                      <AlertCircle className="size-3.5 shrink-0" />
                                      <span>{editTopicError}</span>
                                    </p>
                                  )}
                                </form>
                              ) : (
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                                    <span className="truncate text-sm font-medium text-slate-100">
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
                                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-[#16254A] hover:text-slate-100"
                                    >
                                      <Pencil className="size-3" />
                                      <span>Edit</span>
                                    </button>
                                  </div>

                                  <div
                                    role="group"
                                    aria-label={`Confidence for ${topic.name}`}
                                    className="inline-flex w-fit rounded-lg border border-slate-400/20 bg-[#0C162E] p-1"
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
                                            'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                                            isSelected
                                              ? CONFIDENCE_ACTIVE_PILL_STYLES[
                                                  level
                                                ]
                                              : 'border-transparent text-slate-400 hover:text-slate-200',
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
