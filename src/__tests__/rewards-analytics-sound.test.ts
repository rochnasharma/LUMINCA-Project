import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAssignmentAndProductivityAnalytics,
  computeGoalAnalytics,
  computeRevisionAnalytics,
  computeStudyTimeAnalytics,
  computeSubjectAnalytics,
  computeTopicMasteryAnalytics,
  generateWeeklyReport,
  listReportWeekKeys,
} from '../lib/analytics.ts';
import { generateDailyPlan } from '../lib/planner.ts';
import {
  buildSessionRewardEvent,
  buildTaskCompletionEvent,
  buildTopicCompletionEvent,
  computeLevelProgress,
  computeStudyStreaks,
  evaluateRewardsUpdate,
  evaluateWeeklyChallenges,
  thresholdForLevel,
  XP_VALUES,
} from '../lib/rewards.ts';
import {
  hasPlayedWelcomeSoundThisEntry,
  playWelcomeSound,
  resetWelcomeSoundSessionForTests,
  shouldPlayWelcomeSound,
} from '../lib/sound.ts';
import {
  INITIAL_REWARDS_STATE,
  INITIAL_SOUND_PREFERENCE,
  loadRewardsState,
  loadSoundPreference,
  loadStudyGoals,
  loadStudySessions,
  loadSubjects,
  loadTasks,
  saveRewardsState,
  saveSoundPreference,
  saveStudyGoals,
  saveStudySessions,
  saveSubjects,
  saveTasks,
  STORAGE_KEYS,
} from '../lib/storage.ts';
import { recordTopicRevision, toggleTopicCompleted } from '../lib/subjects.ts';
import { postponeTaskByDays, shiftIsoDate, toggleTaskCompleted } from '../lib/tasks.ts';
import type {
  AcademicTask,
  StudyGoal,
  StudySessionRecord,
  Subject,
} from '../types/study.ts';

function withMockBrowserEnv(
  fn: (opts: { storage: Map<string, string>; startedOscillators: number[] }) => Promise<void> | void,
  audioState: 'running' | 'suspended' = 'running',
) {
  const storage = new Map<string, string>();
  const startedOscillators: number[] = [];
  const prevWindow = (globalThis as { window?: unknown }).window;

  class MockAudioContext {
    state: string = audioState;
    currentTime = 0;
    destination = {};
    async resume() {
      if (audioState === 'running') {
        this.state = 'running';
      }
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: () => undefined,
          exponentialRampToValueAtTime: () => undefined,
        },
        connect: () => undefined,
      };
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: { setValueAtTime: () => undefined },
        connect: () => undefined,
        start: (t: number) => {
          startedOscillators.push(t);
        },
        stop: () => undefined,
      };
    }
  }

  (globalThis as { window: unknown }).window = {
    AudioContext: MockAudioContext,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, val: string) => {
        storage.set(key, val);
      },
    },
  };

  return Promise.resolve(fn({ storage, startedOscillators })).finally(() => {
    resetWelcomeSoundSessionForTests();
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
}

test('1-3. Welcome sound playback, autoplay restriction, mute/disable & preference persistence', async () => {
  await withMockBrowserEnv(async ({ startedOscillators }) => {
    resetWelcomeSoundSessionForTests();

    // Respects mute & permanent disable flags
    assert.equal(shouldPlayWelcomeSound({ enabled: false, welcomeDisabled: false }, false), false);
    assert.equal(shouldPlayWelcomeSound({ enabled: true, welcomeDisabled: true }, false), false);
    assert.equal(shouldPlayWelcomeSound({ enabled: true, welcomeDisabled: false }, true), false);

    // Plays cleanly once per entry
    const first = await playWelcomeSound(INITIAL_SOUND_PREFERENCE);
    assert.equal(first.status, 'played');
    assert.ok(startedOscillators.length > 0);
    assert.equal(hasPlayedWelcomeSoundThisEntry(), true);

    // Does not replay on subsequent renders/triggers without forceReplay
    const countBefore = startedOscillators.length;
    const second = await playWelcomeSound(INITIAL_SOUND_PREFERENCE);
    assert.equal(second.status, 'skipped');
    assert.equal(startedOscillators.length, countBefore);

    // Mute/unmute preference persistence
    saveSoundPreference({ enabled: false, welcomeDisabled: true });
    assert.deepEqual(loadSoundPreference(), { enabled: false, welcomeDisabled: true });
  });

  // Blocked autoplay detection without retry loop
  await withMockBrowserEnv(async () => {
    resetWelcomeSoundSessionForTests();
    const res = await playWelcomeSound(INITIAL_SOUND_PREFERENCE);
    assert.equal(res.status, 'blocked');
    assert.equal(hasPlayedWelcomeSoundThisEntry(), false);
  }, 'suspended');
});

test('4-9. XP calculation, duplicate prevention, expandable levels, all 8 achievements, streaks & challenges', () => {
  const today = '2026-12-04'; // Friday
  let subjects: Subject[] = [
    {
      id: 'sub-math',
      name: 'Mathematics',
      topics: [
        { id: 't1', name: 'Limits', confidence: 'Low' },
        { id: 't2', name: 'Derivatives', confidence: 'Medium' },
        { id: 't3', name: 'Integrals', confidence: 'High' },
      ],
    },
  ];

  let tasks: AcademicTask[] = [1, 2, 3, 4, 5].map((num) => ({
    id: `assign-${num}`,
    title: `Assignment ${num}`,
    subjectId: 'sub-math',
    type: 'Assignment',
    dueDate: '2026-12-06',
    estimatedMinutes: 30,
    importance: 'High',
  }));

  // Build 7 consecutive days of study sessions ending today, totalling >= 180 min this week & >= 5 revisions
  const sessions: StudySessionRecord[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dateIso = shiftIsoDate(today, -offset);
    sessions.push({
      id: `s-${offset}`,
      subjectId: 'sub-math',
      title: `Study Block ${offset}`,
      minutes: 45,
      kind: offset < 5 ? 'revision' : 'study',
      completedAt: `${dateIso}T10:00:00.000Z`,
      dateIso,
    });
  }

  // Complete all 3 topics + all 5 on-time assignments
  for (const tid of ['t1', 't2', 't3']) {
    const res = toggleTopicCompleted(subjects, 'sub-math', tid, `${today}T11:00:00.000Z`);
    assert.equal(res.ok, true);
    if (res.ok) subjects = res.subjects;
  }
  for (const task of tasks) {
    const res = toggleTaskCompleted(tasks, task.id, `${today}T12:00:00.000Z`);
    assert.equal(res.ok, true);
    if (res.ok) tasks = res.tasks;
  }

  const events = [
    ...sessions.map(buildSessionRewardEvent),
    ...tasks.map((task) => buildTaskCompletionEvent(task, today)),
    ...['t1', 't2', 't3'].map((tid) => buildTopicCompletionEvent('sub-math', tid)),
  ];

  const eval1 = evaluateRewardsUpdate({
    currentState: { ...INITIAL_REWARDS_STATE, weeklyGoalMinutes: 180 },
    pendingEvents: events,
    subjects,
    tasks,
    sessions,
    todayIso: today,
  });

  // Check duplicate prevention: repeating the exact same events grants 0 extra XP
  const evalDuplicate = evaluateRewardsUpdate({
    currentState: eval1.nextState,
    pendingEvents: events,
    subjects,
    tasks,
    sessions,
    todayIso: today,
  });
  assert.equal(evalDuplicate.xpGained, 0);
  assert.equal(evalDuplicate.nextState.totalXp, eval1.nextState.totalXp);

  // All 8 badges should be unlocked
  assert.equal(eval1.nextState.unlockedBadges.length, 8);

  // Streak checks
  const streaks = computeStudyStreaks(sessions, today);
  assert.equal(streaks.currentStreak, 7);
  assert.equal(streaks.longestStreak, 7);
  assert.equal(streaks.weeklyActiveDays, 7);

  // Weekly challenges reflect real activity
  const challenges = evaluateWeeklyChallenges(subjects, tasks, sessions, today);
  assert.equal(challenges.find((c) => c.id === 'weekly-sessions-four')?.completed, true);
  assert.equal(challenges.find((c) => c.id === 'weekly-assignments-two')?.completed, true);

  // Expandable level curve beyond preset Level 7
  assert.ok(thresholdForLevel(8) > thresholdForLevel(7));
  const highLevel = computeLevelProgress(thresholdForLevel(9) + 50);
  assert.equal(highLevel.level, 9);
  assert.ok(highLevel.progressPercent > 0);
});

test('10-16. Analytics, separation of planned vs actual study time, weekly report & legacy migration', async () => {
  const today = '2026-12-04';
  const subjects: Subject[] = [
    {
      id: 'sub-a',
      name: 'Algorithms',
      topics: [
        { id: 'ta1', name: 'Graphs', confidence: 'Low', revisionCount: 2, lastRevisedAt: `${today}T09:00:00.000Z` },
        { id: 'ta2', name: 'Greedy', confidence: 'High', completed: true, completedAt: `${today}T10:00:00.000Z` },
      ],
    },
    {
      id: 'sub-b',
      name: 'Chemistry',
      topics: [{ id: 'tb1', name: 'Organic', confidence: 'Medium', nextRevisionDate: '2026-12-01' }],
    },
  ];

  let tasks: AcademicTask[] = [
    {
      id: 'k1',
      title: 'Graphs Problem Set',
      subjectId: 'sub-a',
      type: 'Assignment',
      dueDate: '2026-12-03', // Overdue pending assignment
      estimatedMinutes: 60,
      importance: 'High',
    },
    {
      id: 'k2',
      title: 'Greedy Homework',
      subjectId: 'sub-a',
      type: 'Assignment',
      dueDate: '2026-12-06',
      estimatedMinutes: 40,
      importance: 'Medium',
      completed: true,
      completedAt: `${today}T14:00:00.000Z`,
    },
  ];

  const postponed = postponeTaskByDays(tasks, 'k1', 1);
  assert.equal(postponed.ok, true);
  if (postponed.ok) tasks = postponed.tasks;
  assert.equal(tasks[0].dueDate, '2026-12-04');
  assert.equal(tasks[0].postponedCount, 1);

  const plan = generateDailyPlan({ subjects, tasks, availableMinutes: 90, todayIso: today });
  // Only pending task k1 should be scheduled cleanly
  assert.equal(plan.items.length, 1);
  assert.equal(plan.totalAllocatedMinutes, 60);

  const sessions: StudySessionRecord[] = [
    {
      id: 'sess-1',
      subjectId: 'sub-a',
      title: 'Greedy Session',
      minutes: 40,
      kind: 'assignment',
      completedAt: `${today}T14:00:00.000Z`,
      dateIso: today,
    },
  ];

  const studyTime = computeStudyTimeAnalytics(sessions, today);
  assert.equal(studyTime.totalMinutes, 40);
  assert.equal(studyTime.dailyMinutes, 40);
  assert.equal(studyTime.weeklyMinutes, 40);

  const subjectStats = computeSubjectAnalytics(subjects, tasks, sessions);
  assert.equal(subjectStats[0].minutesSpent, 40);
  assert.equal(subjectStats[0].completionPercent, 50);

  const prod = computeAssignmentAndProductivityAnalytics(tasks, plan, sessions, today);
  assert.equal(prod.plannedMinutes, 60);
  assert.equal(prod.actualCompletedMinutes, 40); // Never confused with plannedMinutes
  assert.equal(prod.tasksPostponed, 1);
  assert.equal(prod.completionRate, 50);

  const mastery = computeTopicMasteryAnalytics(subjects, today);
  assert.equal(mastery.needingRevision.length, 2); // ta1 Low + tb1 overdue revision date

  const revisions = computeRevisionAnalytics(subjects, sessions, today);
  assert.equal(revisions.overdueRevisions.length, 1);

  const goals: StudyGoal[] = [
    { id: 'g1', title: 'Finish Graphs', targetDate: today, status: 'completed', createdAt: today },
    { id: 'g2', title: 'Revise Organic', targetDate: today, status: 'partial', createdAt: today },
  ];
  const goalSummary = computeGoalAnalytics(goals);
  assert.equal(goalSummary.planned, 2);
  assert.equal(goalSummary.completed, 1);
  assert.equal(goalSummary.partial, 1);

  const report = generateWeeklyReport({
    subjects,
    tasks,
    sessions,
    goals,
    unlockedBadges: [],
    weeklyGoalMinutes: 180,
    todayIso: today,
  });
  assert.equal(report.hasSufficientData, true);
  assert.equal(report.mostStudiedSubject?.name, 'Algorithms');
  assert.equal(report.leastStudiedSubject?.name, 'Chemistry');
  assert.equal(report.assignmentsCompleted, 1);
  assert.equal(report.assignmentsPending, 1);

  // Empty week returns insufficient data cleanly instead of inventing stats
  const emptyWeek = generateWeeklyReport({
    weekKey: '2025-W01',
    subjects,
    tasks,
    sessions,
    goals,
    unlockedBadges: [],
    weeklyGoalMinutes: 180,
    todayIso: today,
  });
  assert.equal(emptyWeek.hasSufficientData, false);
  assert.ok(listReportWeekKeys(sessions, tasks, today).length >= 1);

  // Verify legacy subject/task data without new optional fields loads cleanly
  await withMockBrowserEnv(({ storage }) => {
    storage.set(
      STORAGE_KEYS.subjects,
      JSON.stringify([{ id: 's-old', name: 'History', topics: [{ id: 't-old', name: 'Modern', confidence: 'Medium' }] }]),
    );
    storage.set(
      STORAGE_KEYS.tasks,
      JSON.stringify([{ id: 'k-old', title: 'Essay', subjectId: 's-old', type: 'Assignment', dueDate: '2026-12-08', estimatedMinutes: 45, importance: 'High' }]),
    );
    const loadedSubjects = loadSubjects();
    const loadedTasks = loadTasks();
    assert.equal(loadedSubjects.length, 1);
    assert.equal(loadedTasks.length, 1);

    // Round-trip new persistence stores cleanly
    saveStudySessions(sessions);
    saveRewardsState({ ...INITIAL_REWARDS_STATE, totalXp: XP_VALUES.studySessionBase, level: 1 });
    saveStudyGoals(goals);
    saveSubjects(subjects);
    saveTasks(tasks);

    assert.equal(loadStudySessions().length, 1);
    assert.equal(loadRewardsState().totalXp, XP_VALUES.studySessionBase);
    assert.equal(loadStudyGoals().length, 2);

    // Topic revision helper preserves data & increments counter
    const revRes = recordTopicRevision(subjects, 'sub-b', 'tb1', `${today}T16:00:00.000Z`);
    assert.equal(revRes.ok, true);
    if (revRes.ok) {
      assert.equal(revRes.subjects[1].topics[0].revisionCount, 1);
    }
  });
});
