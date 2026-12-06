import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
  ACHIEVEMENT_DEFINITIONS,
  REWARD_CATEGORIES,
  buildSessionRewardEvent,
  buildTaskCompletionEvent,
  buildTopicCompletionEvent,
  computeLevelProgress,
  computeStudyStreaks,
  evaluateRewardsUpdate,
  evaluateWeeklyChallenges,
  getBadgeGallery,
  thresholdForLevel,
  XP_VALUES,
} from '../lib/rewards.ts';
import {
  CLICK_SOUND_DURATION_SEC,
  getSoundThemeProfile,
  hasPlayedWelcomeSoundThisEntry,
  playClickSound,
  playInteractionSound,
  playRewardUnlockSound,
  playSoundPreview,
  playWelcomeSound,
  resetWelcomeSoundSessionForTests,
  shouldPlayWelcomeSound,
  SOUND_THEMES,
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
          cancelScheduledValues: () => undefined,
        },
        connect: () => undefined,
      };
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: {
          setValueAtTime: () => undefined,
          exponentialRampToValueAtTime: () => undefined,
        },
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

test('1-3. Welcome sound playback, OFF default, autoplay restriction, mute/disable & preference persistence', async () => {
  assert.equal(INITIAL_SOUND_PREFERENCE.enabled, false);

  await withMockBrowserEnv(async ({ startedOscillators }) => {
    resetWelcomeSoundSessionForTests();

    const enabledPrefs = {
      ...INITIAL_SOUND_PREFERENCE,
      enabled: true,
    };

    // Respects mute & permanent disable flags
    assert.equal(shouldPlayWelcomeSound({ enabled: false, welcomeDisabled: false }, false), false);
    assert.equal(shouldPlayWelcomeSound({ enabled: true, welcomeDisabled: true }, false), false);
    assert.equal(shouldPlayWelcomeSound({ enabled: true, welcomeDisabled: false }, true), false);
    assert.equal(shouldPlayWelcomeSound(enabledPrefs, false), true);

    // Plays cleanly once per entry when user explicitly enabled sounds
    const first = await playWelcomeSound(enabledPrefs);
    assert.equal(first.status, 'played');
    assert.ok(startedOscillators.length > 0);
    assert.equal(hasPlayedWelcomeSoundThisEntry(), true);

    // Does not replay on subsequent renders/triggers without forceReplay
    const countBefore = startedOscillators.length;
    const second = await playWelcomeSound(enabledPrefs);
    assert.equal(second.status, 'skipped');
    assert.equal(startedOscillators.length, countBefore);

    // Theme, volume & mute preference persistence
    saveSoundPreference({
      enabled: false,
      welcomeDisabled: true,
      theme: 'digital',
      volume: 85,
    });
    assert.deepEqual(loadSoundPreference(), {
      enabled: false,
      welcomeDisabled: true,
      theme: 'digital',
      volume: 85,
    });
  });

  // Blocked autoplay detection without retry loop
  await withMockBrowserEnv(async () => {
    resetWelcomeSoundSessionForTests();
    const res = await playWelcomeSound({
      ...INITIAL_SOUND_PREFERENCE,
      enabled: true,
    });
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

  // Original 8 + tier-1 milestones + perfect-week (13 unlocked on this single-subject streak fixture)
  assert.ok(eval1.nextState.unlockedBadges.length >= 8);
  assert.ok(
    [
      'first-steps',
      'consistency-champion',
      'consistency-star',
      'deadline-guardian',
      'deadline-champion',
      'knowledge-builder',
      'knowledge-explorer',
      'revision-starter',
      'revision-master',
      'focus-achiever',
      'weekly-warrior',
      'subject-finisher',
      'perfect-week',
    ].every((id) =>
      eval1.nextState.unlockedBadges.some((entry) => entry.badgeId === id),
    ),
  );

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

test('17-20. Soft click sound, 5 sound themes, volume control, preview, debounce & non-interference', async () => {
  assert.deepEqual(
    SOUND_THEMES.map((t) => t.id),
    ['minimal', 'soft-calm', 'premium', 'playful', 'digital'],
  );

  // Every theme must produce a distinct frequency/wave signature for identical interactions
  const clickSignatures = new Set(
    SOUND_THEMES.map((t) => JSON.stringify(getSoundThemeProfile(t.id, 'click'))),
  );
  const taskCompleteSignatures = new Set(
    SOUND_THEMES.map((t) =>
      JSON.stringify(getSoundThemeProfile(t.id, 'task-complete')),
    ),
  );
  assert.equal(clickSignatures.size, 5);
  assert.equal(taskCompleteSignatures.size, 5);

  await withMockBrowserEnv(async ({ startedOscillators }) => {
    resetWelcomeSoundSessionForTests();

    const enabledPrefs = {
      ...INITIAL_SOUND_PREFERENCE,
      enabled: true,
      theme: 'premium' as const,
      volume: 70,
    };

    assert.ok(CLICK_SOUND_DURATION_SEC >= 0.04 && CLICK_SOUND_DURATION_SEC <= 0.1);

    // Muted setting or 0 volume blocks normal UI click & unlock sounds completely
    const mutedClick = await playClickSound({ enabled: false, welcomeDisabled: false });
    assert.equal(mutedClick.status, 'skipped');
    const zeroVolClick = await playClickSound({
      ...enabledPrefs,
      volume: 0,
    });
    assert.equal(zeroVolClick.status, 'skipped');
    const mutedUnlock = await playRewardUnlockSound({ enabled: false, welcomeDisabled: false });
    assert.equal(mutedUnlock.status, 'skipped');
    assert.equal(startedOscillators.length, 0);

    // Preview button plays even while sound toggle is OFF
    const previewRes = await playSoundPreview('playful', 60, 'task-complete');
    assert.equal(previewRes.status, 'played');
    assert.ok(startedOscillators.length >= 1);

    // Enabled setting plays semantic interactions across categories cleanly
    await new Promise((resolve) => setTimeout(resolve, 65));
    const firstClick = await playClickSound(enabledPrefs);
    assert.equal(firstClick.status, 'played');
    const oscAfterFirst = startedOscillators.length;

    // Rapid follow-up within 55ms is throttled cleanly without overlapping noise
    const rapidClick = await playClickSound(enabledPrefs);
    assert.equal(rapidClick.status, 'throttled');
    assert.equal(startedOscillators.length, oscAfterFirst);

    // All key semantic interaction cues succeed
    for (const kind of [
      'tab',
      'modal-open',
      'modal-close',
      'dropdown-open',
      'select',
      'task-complete',
      'task-add',
      'delete',
      'theme-switch',
      'calendar-nav',
      'settings-save',
      'achievement',
    ] as const) {
      const res = await playInteractionSound(enabledPrefs, kind, {
        bypassCooldown: true,
      });
      assert.equal(res.status, 'played', `Failed interaction sound: ${kind}`);
    }

    // Celebrate sound plays cleanly
    const unlockPlay = await playRewardUnlockSound(enabledPrefs);
    assert.equal(unlockPlay.status, 'played');

    // Immediately after welcome sound plays, click sound is throttled to avoid interference
    const welcomeRes = await playWelcomeSound(enabledPrefs);
    assert.equal(welcomeRes.status, 'played');
    await new Promise((resolve) => setTimeout(resolve, 65));
    const suppressedClick = await playClickSound(enabledPrefs);
    assert.equal(suppressedClick.status, 'throttled');
  });
});

test('21-24. All 8 categories, 17 achievements, partial progress & daily-plan finisher reward', () => {
  assert.equal(REWARD_CATEGORIES.length, 8);
  assert.equal(ACHIEVEMENT_DEFINITIONS.length, 17);

  const categoryIds = new Set(ACHIEVEMENT_DEFINITIONS.map((def) => def.category));
  for (const cat of REWARD_CATEGORIES) {
    assert.ok(categoryIds.has(cat.id), `Expected category ${cat.id} to have achievements`);
  }

  const today = '2026-12-04';
  const twoSubjects: Subject[] = [
    {
      id: 'sub-1',
      name: 'Math',
      topics: [{ id: 'm1', name: 'Calculus', confidence: 'Medium', completed: true }],
    },
    {
      id: 'sub-2',
      name: 'Physics',
      topics: [{ id: 'p1', name: 'Optics', confidence: 'Low', revisionCount: 1 }],
    },
  ];

  const sessionsWithGap: StudySessionRecord[] = [
    {
      id: 's-early',
      subjectId: 'sub-1',
      title: 'Early block',
      minutes: 55, // deep-focus (>= 50m)
      kind: 'study',
      completedAt: '2026-12-01T09:00:00.000Z',
      dateIso: '2026-12-01',
    },
    {
      id: 's-return',
      subjectId: 'sub-2',
      title: 'Comeback block',
      minutes: 30,
      kind: 'study',
      completedAt: `${today}T09:00:00.000Z`,
      dateIso: today, // 3-day gap -> unlocks the-comeback & the-explorer
    },
  ];

  // Partial gallery progress before unlock
  const beforeGallery = getBadgeGallery(INITIAL_REWARDS_STATE, {
    subjects: twoSubjects,
    tasks: [],
    sessions: [sessionsWithGap[0]],
    todayIso: today,
  });
  const explorerBefore = beforeGallery.find((b) => b.id === 'the-explorer');
  assert.equal(explorerBefore?.unlocked, false);
  assert.equal(explorerBefore?.progressCurrent, 2); // Math topic completed + Math session + Physics topic revised => wait Math completed(sub-1), Physics revised(sub-2) => 2/2 progress even before unlock if we check live!
  const finisherBefore = beforeGallery.find((b) => b.id === 'the-finisher');
  assert.equal(finisherBefore?.unlocked, false);
  assert.equal(finisherBefore?.progressCurrent, 0);

  // Evaluate with comeback, explorer, deep-focus & finished Daily Plan key
  const planKey = 'daily-plan-finished:2026-12-04T08:00:00.000Z';
  const evalAll = evaluateRewardsUpdate({
    currentState: INITIAL_REWARDS_STATE,
    completedPlanKey: planKey,
    subjects: twoSubjects,
    tasks: [],
    sessions: sessionsWithGap,
    todayIso: today,
  });

  for (const id of ['first-steps', 'deep-focus', 'the-comeback', 'the-explorer', 'the-finisher']) {
    assert.ok(
      evalAll.nextState.unlockedBadges.some((b) => b.badgeId === id),
      `Expected ${id} to unlock`,
    );
  }
  assert.equal(evalAll.nextState.completedDailyPlansCount, 1);

  // Re-evaluating the same completedPlanKey does not double-count or double-grant XP
  const evalRepeat = evaluateRewardsUpdate({
    currentState: evalAll.nextState,
    completedPlanKey: planKey,
    subjects: twoSubjects,
    tasks: [],
    sessions: sessionsWithGap,
    todayIso: today,
  });
  assert.equal(evalRepeat.xpGained, 0);
  assert.equal(evalRepeat.nextState.completedDailyPlansCount, 1);
});

test('25. Sound Effects UI visibility, dropdown, per-theme previews, and unclipped portal Quick Control', () => {
  const quickSoundSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/theme/QuickSoundControl.tsx'),
    'utf8',
  );
  const settingsModalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/theme/SettingsModal.tsx'),
    'utf8',
  );
  const appShellSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/layout/AppShell.tsx'),
    'utf8',
  );
  const landingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/LandingView.tsx'),
    'utf8',
  );

  // QuickSoundControl exports full Settings controls + unclipped Portal Quick Popup
  assert.ok(quickSoundSrc.includes('Sound Effects ON'));
  assert.ok(quickSoundSrc.includes('Sound Effects OFF'));
  assert.ok(quickSoundSrc.includes('<select'));
  assert.ok(quickSoundSrc.includes('Preview Sound'));
  assert.ok(quickSoundSrc.includes('Preview ${themeItem.name} sound theme'));
  assert.ok(quickSoundSrc.includes('type="range"'));
  assert.ok(quickSoundSrc.includes('min={0}'));
  assert.ok(quickSoundSrc.includes('max={100}'));
  assert.ok(quickSoundSrc.includes('Open Complete Sound Settings'));
  assert.ok(quickSoundSrc.includes('createPortal'));
  assert.ok(quickSoundSrc.includes("position: 'fixed'"));

  // SettingsModal displays "Sound Effects" visibly above Account & Sync and supports deep focus
  const soundHeadingIdx = settingsModalSrc.indexOf('id="audio-section-heading"');
  const accountHeadingIdx = settingsModalSrc.indexOf('id="account-section-heading"');
  assert.ok(soundHeadingIdx > 0);
  assert.ok(accountHeadingIdx > 0);
  assert.ok(
    soundHeadingIdx < accountHeadingIdx,
    'Sound Effects section must appear prominently before Account & Sync in SettingsModal',
  );
  assert.ok(settingsModalSrc.includes('<span>Sound Effects</span>'));
  assert.ok(settingsModalSrc.includes("focusSection !== 'sound'"));

  // Both AppShell and LandingView wire QuickSoundPopoverButton and onOpenSoundSettings
  assert.ok(appShellSrc.includes('<QuickSoundPopoverButton'));
  assert.ok(appShellSrc.includes('onOpenSoundSettings'));
  assert.ok(landingSrc.includes('<QuickSoundPopoverButton'));
  assert.ok(landingSrc.includes('onOpenSoundSettings'));
});
