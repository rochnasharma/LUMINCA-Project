import type { ConfidenceLevel, Subject } from '../types/study.ts';

export type SubjectActionResult =
  | { ok: true; subjects: Subject[] }
  | { ok: false; error: string };

export function normalizeLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

function createId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function addSubject(subjects: Subject[], rawName: string): SubjectActionResult {
  const name = normalizeLabel(rawName);
  if (!name) {
    return { ok: false, error: 'Subject name cannot be empty.' };
  }

  const normalized = name.toLowerCase();
  if (subjects.some((subject) => normalizeLabel(subject.name).toLowerCase() === normalized)) {
    return { ok: false, error: 'A subject with this name already exists.' };
  }

  const nextSubject: Subject = {
    id: createId(),
    name,
    topics: [],
  };

  return { ok: true, subjects: [...subjects, nextSubject] };
}

export function updateSubjectName(
  subjects: Subject[],
  subjectId: string,
  rawName: string,
): SubjectActionResult {
  const name = normalizeLabel(rawName);
  if (!name) {
    return { ok: false, error: 'Subject name cannot be empty.' };
  }

  const targetIndex = subjects.findIndex((subject) => subject.id === subjectId);
  if (targetIndex === -1) {
    return { ok: false, error: 'Selected subject was not found.' };
  }

  const normalized = name.toLowerCase();
  if (
    subjects.some(
      (subject) =>
        subject.id !== subjectId &&
        normalizeLabel(subject.name).toLowerCase() === normalized,
    )
  ) {
    return { ok: false, error: 'Another subject with this name already exists.' };
  }

  const nextSubjects = subjects.map((subject) =>
    subject.id === subjectId ? { ...subject, name } : subject,
  );

  return { ok: true, subjects: nextSubjects };
}

export function addTopicToSubject(
  subjects: Subject[],
  subjectId: string,
  rawTopicName: string,
  confidence: ConfidenceLevel,
): SubjectActionResult {
  const name = normalizeLabel(rawTopicName);
  if (!name) {
    return { ok: false, error: 'Topic name cannot be empty.' };
  }

  const target = subjects.find((subject) => subject.id === subjectId);
  if (!target) {
    return { ok: false, error: 'Select a valid subject before adding a topic.' };
  }

  const normalized = name.toLowerCase();
  if (target.topics.some((topic) => normalizeLabel(topic.name).toLowerCase() === normalized)) {
    return {
      ok: false,
      error: `Topic "${name}" already exists under ${target.name}.`,
    };
  }

  const nextSubjects = subjects.map((subject) =>
    subject.id === subjectId
      ? {
          ...subject,
          topics: [
            ...subject.topics,
            {
              id: createId(),
              name,
              confidence,
            },
          ],
        }
      : subject,
  );

  return { ok: true, subjects: nextSubjects };
}

export function updateTopicName(
  subjects: Subject[],
  subjectId: string,
  topicId: string,
  rawTopicName: string,
): SubjectActionResult {
  const name = normalizeLabel(rawTopicName);
  if (!name) {
    return { ok: false, error: 'Topic name cannot be empty.' };
  }

  const targetSubject = subjects.find((subject) => subject.id === subjectId);
  if (!targetSubject) {
    return { ok: false, error: 'Selected subject was not found.' };
  }

  const targetTopic = targetSubject.topics.find((topic) => topic.id === topicId);
  if (!targetTopic) {
    return { ok: false, error: 'Selected topic was not found.' };
  }

  const normalized = name.toLowerCase();
  if (
    targetSubject.topics.some(
      (topic) =>
        topic.id !== topicId &&
        normalizeLabel(topic.name).toLowerCase() === normalized,
    )
  ) {
    return {
      ok: false,
      error: `Another topic named "${name}" already exists under ${targetSubject.name}.`,
    };
  }

  const nextSubjects = subjects.map((subject) =>
    subject.id === subjectId
      ? {
          ...subject,
          topics: subject.topics.map((topic) =>
            topic.id === topicId ? { ...topic, name } : topic,
          ),
        }
      : subject,
  );

  return { ok: true, subjects: nextSubjects };
}

export function updateTopicConfidence(
  subjects: Subject[],
  subjectId: string,
  topicId: string,
  confidence: ConfidenceLevel,
): SubjectActionResult {
  const targetSubject = subjects.find((subject) => subject.id === subjectId);
  if (!targetSubject) {
    return { ok: false, error: 'Selected subject was not found.' };
  }

  if (!targetSubject.topics.some((topic) => topic.id === topicId)) {
    return { ok: false, error: 'Selected topic was not found.' };
  }

  const nextSubjects = subjects.map((subject) =>
    subject.id === subjectId
      ? {
          ...subject,
          topics: subject.topics.map((topic) =>
            topic.id === topicId ? { ...topic, confidence } : topic,
          ),
        }
      : subject,
  );

  return { ok: true, subjects: nextSubjects };
}

export function toggleTopicCompleted(
  subjects: Subject[],
  subjectId: string,
  topicId: string,
  completedAt = new Date().toISOString(),
): SubjectActionResult {
  const targetSubject = subjects.find((subject) => subject.id === subjectId);
  if (!targetSubject) {
    return { ok: false, error: 'Selected subject was not found.' };
  }

  if (!targetSubject.topics.some((topic) => topic.id === topicId)) {
    return { ok: false, error: 'Selected topic was not found.' };
  }

  const nextSubjects = subjects.map((subject) =>
    subject.id === subjectId
      ? {
          ...subject,
          topics: subject.topics.map((topic) => {
            if (topic.id !== topicId) return topic;
            const nextCompleted = !topic.completed;
            return {
              ...topic,
              completed: nextCompleted,
              completedAt: nextCompleted ? completedAt : null,
            };
          }),
        }
      : subject,
  );

  return { ok: true, subjects: nextSubjects };
}

export function recordTopicRevision(
  subjects: Subject[],
  subjectId: string,
  topicId: string,
  revisedAt = new Date().toISOString(),
  nextRevisionDate?: string | null,
): SubjectActionResult {
  const targetSubject = subjects.find((subject) => subject.id === subjectId);
  if (!targetSubject) {
    return { ok: false, error: 'Selected subject was not found.' };
  }

  if (!targetSubject.topics.some((topic) => topic.id === topicId)) {
    return { ok: false, error: 'Selected topic was not found.' };
  }

  const nextSubjects = subjects.map((subject) =>
    subject.id === subjectId
      ? {
          ...subject,
          topics: subject.topics.map((topic) =>
            topic.id === topicId
              ? {
                  ...topic,
                  lastRevisedAt: revisedAt,
                  revisionCount: (topic.revisionCount ?? 0) + 1,
                  nextRevisionDate:
                    nextRevisionDate !== undefined
                      ? nextRevisionDate
                      : topic.nextRevisionDate,
                }
              : topic,
          ),
        }
      : subject,
  );

  return { ok: true, subjects: nextSubjects };
}
