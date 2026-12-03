import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSubjects, saveSubjects, STORAGE_KEYS } from '../lib/storage.ts';
import {
  addSubject,
  addTopicToSubject,
  updateSubjectName,
  updateTopicConfidence,
  updateTopicName,
} from '../lib/subjects.ts';
import type { Subject } from '../types/study.ts';

test('Acceptance 1-5: add subject, edit subject, add grouped topics, set confidence levels', () => {
  // 1. Add subjects
  const first = addSubject([], 'Data Structures');
  assert.equal(first.ok, true);
  if (!first.ok) return;

  const second = addSubject(first.subjects, 'Linear Algebra');
  assert.equal(second.ok, true);
  if (!second.ok) return;

  assert.equal(second.subjects.length, 2);
  const dsaId = second.subjects[0].id;
  const mathId = second.subjects[1].id;
  assert.notEqual(dsaId, mathId);

  // 2. Edit subject name
  const renamed = updateSubjectName(second.subjects, dsaId, 'Data Structures & Algorithms');
  assert.equal(renamed.ok, true);
  if (!renamed.ok) return;
  assert.equal(renamed.subjects[0].name, 'Data Structures & Algorithms');

  // 3 & 4. Add multiple topics with Low, Medium, High confidence
  const t1 = addTopicToSubject(renamed.subjects, dsaId, 'Recursion & Trees', 'Low');
  assert.equal(t1.ok, true);
  if (!t1.ok) return;

  const t2 = addTopicToSubject(t1.subjects, dsaId, 'Hash Tables', 'High');
  assert.equal(t2.ok, true);
  if (!t2.ok) return;

  const t3 = addTopicToSubject(t2.subjects, mathId, 'Eigenvalues', 'Medium');
  assert.equal(t3.ok, true);
  if (!t3.ok) return;

  // Update confidence on existing topic
  const topicId = t3.subjects[0].topics[1].id;
  const updatedConfidence = updateTopicConfidence(t3.subjects, dsaId, topicId, 'Medium');
  assert.equal(updatedConfidence.ok, true);
  if (!updatedConfidence.ok) return;

  // 5. Verify topics are grouped strictly under their respective subjects
  const dsa = updatedConfidence.subjects.find((s) => s.id === dsaId);
  const math = updatedConfidence.subjects.find((s) => s.id === mathId);
  assert.ok(dsa);
  assert.ok(math);
  assert.equal(dsa.topics.length, 2);
  assert.deepEqual(
    dsa.topics.map((t) => [t.name, t.confidence]),
    [
      ['Recursion & Trees', 'Low'],
      ['Hash Tables', 'Medium'],
    ],
  );
  assert.equal(math.topics.length, 1);
  assert.deepEqual(
    math.topics.map((t) => [t.name, t.confidence]),
    [['Eigenvalues', 'Medium']],
  );
});

test('Acceptance 6-7: reject invalid/blank inputs and prevent duplicate subjects or topics', () => {
  const created = addSubject([], 'Operating Systems');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const osId = created.subjects[0].id;

  // Empty / whitespace subject name
  const emptySubject = addSubject(created.subjects, '   ');
  assert.equal(emptySubject.ok, false);

  // Duplicate subject name (case-insensitive & collapsed whitespace)
  const dupSubject = addSubject(created.subjects, '  operating   systems ');
  assert.equal(dupSubject.ok, false);

  // Add second subject and ensure editing to collide with first fails
  const second = addSubject(created.subjects, 'DBMS');
  assert.equal(second.ok, true);
  if (!second.ok) return;

  const dbmsId = second.subjects[1].id;
  const collideEdit = updateSubjectName(second.subjects, dbmsId, 'operating systems');
  assert.equal(collideEdit.ok, false);

  // Empty / duplicate topic validation
  const emptyTopic = addTopicToSubject(second.subjects, osId, '   ', 'Low');
  assert.equal(emptyTopic.ok, false);

  const topic1 = addTopicToSubject(second.subjects, osId, 'Deadlocks', 'Low');
  assert.equal(topic1.ok, true);
  if (!topic1.ok) return;

  const topic2 = addTopicToSubject(topic1.subjects, osId, 'Paging', 'High');
  assert.equal(topic2.ok, true);
  if (!topic2.ok) return;

  const dupTopic = addTopicToSubject(topic2.subjects, osId, 'deadlocks', 'Medium');
  assert.equal(dupTopic.ok, false);
  assert.equal(topic2.subjects[0].topics.length, 2);

  // Correct topic name (casing/spelling) on itself succeeds without duplicate
  const deadlockId = topic2.subjects[0].topics[0].id;
  const selfRename = updateTopicName(topic2.subjects, osId, deadlockId, 'Deadlocks & Banker');
  assert.equal(selfRename.ok, true);
  if (!selfRename.ok) return;
  assert.equal(selfRename.subjects[0].topics[0].name, 'Deadlocks & Banker');

  // Renaming topic to match sibling topic fails
  const pagingId = selfRename.subjects[0].topics[1].id;
  const topicCollision = updateTopicName(selfRename.subjects, osId, pagingId, 'deadlocks & banker');
  assert.equal(topicCollision.ok, false);
});

test('Persistence: saveSubjects and loadSubjects round-trip cleanly via localStorage', () => {
  const store = new Map<string, string>();
  const previousWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    },
  };

  try {
    const sample: Subject[] = [
      {
        id: 'sub-1',
        name: 'Discrete Mathematics',
        topics: [
          { id: 'top-1', name: 'Graph Theory', confidence: 'Low' },
          { id: 'top-2', name: 'Logic', confidence: 'High' },
        ],
      },
    ];

    saveSubjects(sample);
    assert.ok(store.has(STORAGE_KEYS.subjects));

    const loaded = loadSubjects();
    assert.deepEqual(loaded, sample);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
});
