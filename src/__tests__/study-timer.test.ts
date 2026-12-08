import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ALARM_SOUNDS,
  getAlarmPlaybackState,
  playTaskAlarm,
  resetWelcomeSoundSessionForTests,
  stopTaskAlarm,
} from '../lib/sound.ts';
import {
  loadStudyTimerState,
  saveStudyTimerState,
} from '../lib/storage.ts';
import {
  BREAK_DURATION_PRESETS,
  computeStudyHistoryStats,
  computeStudyTimerRemainingSeconds,
  createInitialStudyTimerState,
  DEFAULT_POMODORO_SETTINGS,
  getStudyTimerProgress,
  pauseStudyTimer,
  reconcileStudyTimerCompletion,
  resetStudyTimer,
  selectStudyDurationMinutes,
  setCustomStudyDuration,
  startBreakSession,
  startNextStudyFromCompletion,
  startOrResumeStudyTimer,
  stopStudyTimer,
  STUDY_DURATION_PRESETS,
  switchStudyTimerMode,
  updatePomodoroConfig,
} from '../lib/timer.ts';
import type { SoundPreference, StudySessionRecord } from '../types/study.ts';

function withMockBrowserStorage<T>(
  fn: (opts: {
    storage: Map<string, string>;
    setAudioState: (s: 'running' | 'suspended') => void;
  }) => Promise<T> | T,
): Promise<T> | T {
  const storage = new Map<string, string>();
  let audioState: 'running' | 'suspended' = 'running';

  class FakeGainNode {
    gain = {
      value: 0,
      setValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
      cancelScheduledValues: () => undefined,
    };
    connect = () => undefined;
  }

  class FakeOscillatorNode {
    type: OscillatorType = 'sine';
    frequency = {
      value: 440,
      setValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
    };
    connect = () => undefined;
    start = () => undefined;
    stop = () => undefined;
  }

  class FakeAudioContext {
    get state() {
      return audioState;
    }
    currentTime = 0;
    destination = {};
    resume = async () => undefined;
    createOscillator = () =>
      new FakeOscillatorNode() as unknown as OscillatorNode;
    createGain = () => new FakeGainNode() as unknown as GainNode;
  }

  const prevWindow = (globalThis as { window?: unknown }).window;
  let timerId = 1;
  (globalThis as { window: unknown }).window = {
    AudioContext: FakeAudioContext,
    setInterval: () => timerId++,
    clearInterval: () => undefined,
    setTimeout: () => timerId++,
    clearTimeout: () => undefined,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, val: string) => {
        storage.set(key, val);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    },
  };

  const cleanup = () => {
    resetWelcomeSoundSessionForTests();
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  };

  try {
    const out = fn({
      storage,
      setAudioState: (s) => {
        audioState = s;
      },
    });
    if (out instanceof Promise) {
      return out.finally(cleanup);
    }
    cleanup();
    return out;
  } catch (err) {
    cleanup();
    throw err;
  }
}

test('K1-K6. Quick presets, custom hours/minutes, timestamp start/pause/resume/reset/stop, and reload persistence', () => {
  assert.deepEqual(
    [...STUDY_DURATION_PRESETS],
    [5, 10, 15, 20, 25, 30, 45, 50, 60, 90],
  );
  assert.deepEqual([...BREAK_DURATION_PRESETS], [5, 10, 15]);

  let state = createInitialStudyTimerState('gentle-bell');
  assert.equal(state.durationSeconds, 25 * 60);

  // K1: Select 5-minute preset & start
  state = selectStudyDurationMinutes(state, 5);
  assert.equal(state.durationSeconds, 300);
  state = startOrResumeStudyTimer(state, 100_000);
  assert.equal(state.status, 'running');
  assert.equal(computeStudyTimerRemainingSeconds(state, 100_000 + 60_000), 240);
  assert.ok(
    Math.abs(getStudyTimerProgress(state, 100_000 + 60_000) - 0.2) < 1e-6,
  );

  // K3: Pause & Resume accurately
  state = pauseStudyTimer(state, 160_000);
  assert.equal(state.status, 'paused');
  assert.equal(state.remainingSeconds, 240);
  // Wall clock advances 5 minutes while paused -> still frozen at 240s
  assert.equal(computeStudyTimerRemainingSeconds(state, 460_000), 240);
  state = startOrResumeStudyTimer(state, 460_000);
  assert.equal(computeStudyTimerRemainingSeconds(state, 460_000 + 30_000), 210);

  // K4: Reset
  state = resetStudyTimer(state);
  assert.equal(state.status, 'idle');
  assert.equal(state.remainingSeconds, 300);

  // K2: Custom duration with hours & minutes (1h 15m = 75m = 4500s) + validation
  const invalidCustom = setCustomStudyDuration(state, 0, 0);
  assert.equal(invalidCustom.ok, false);
  const badMins = setCustomStudyDuration(state, 1, 75);
  assert.equal(badMins.ok, false);

  const customRes = setCustomStudyDuration(state, 1, 15);
  assert.equal(customRes.ok, true);
  if (!customRes.ok) return;
  state = customRes.state;
  assert.equal(state.durationSeconds, 4500);
  assert.equal(state.customHours, 1);
  assert.equal(state.customMinutes, 15);

  // K6: Running state persists per-user cleanly and resumes accurately after reload
  state = startOrResumeStudyTimer(state, 1_000_000);
  withMockBrowserStorage(() => {
    saveStudyTimerState(state, 'user-1');
    const restored = loadStudyTimerState('user-1');
    assert.equal(restored.status, 'running');
    assert.equal(restored.durationSeconds, 4500);
    assert.equal(
      computeStudyTimerRemainingSeconds(restored, 1_000_000 + 500_000),
      4000,
    );

    const stopped = stopStudyTimer(restored);
    assert.equal(stopped.status, 'idle');
    assert.equal(stopped.remainingSeconds, 4500);
  });
});

test('K7-K12. Break timer, full Pomodoro cycle (4 sessions -> long break), non-auto-start, and blocked audio detection', async () => {
  assert.deepEqual(DEFAULT_POMODORO_SETTINGS, {
    studyMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
  });

  // 1. Switch to Pomodoro, customize to 20 / 5 / 15 x 4, and simulate 4 study cycles
  let pomo = createInitialStudyTimerState('piano-notes');
  pomo = switchStudyTimerMode(pomo, 'pomodoro');
  pomo = updatePomodoroConfig(pomo, {
    studyMinutes: 20,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
  });
  assert.equal(pomo.durationSeconds, 20 * 60);

  let now = 10_000;
  for (let cycle = 1; cycle <= 4; cycle += 1) {
    pomo = startNextStudyFromCompletion(pomo, now);
    assert.equal(pomo.phase, 'study');
    assert.equal(pomo.status, 'running');

    now += 20 * 60 * 1000;
    const done = reconcileStudyTimerCompletion(pomo, now);
    assert.ok(done.completion);
    pomo = done.nextState;
    assert.equal(pomo.status, 'completed'); // Never auto-starts break without permission!
    assert.equal(done.completion.shouldLogStudySession, true);
    assert.equal(done.completion.completedMinutes, 20);

    if (cycle < 4) {
      assert.equal(done.completion.isLongBreakNext, false);
      assert.equal(done.completion.suggestedBreakMinutes, 5);
    } else {
      assert.equal(done.completion.isLongBreakNext, true);
      assert.equal(done.completion.suggestedBreakMinutes, 15);
    }
  }

  // User explicitly approves Long Break on completion
  pomo = startBreakSession(pomo, 15, now + 2000, true);
  assert.equal(pomo.phase, 'long-break');
  assert.equal(pomo.durationSeconds, 15 * 60);
  assert.equal(pomo.status, 'running');

  // Completing break does NOT log as focus study session
  const breakDone = reconcileStudyTimerCompletion(pomo, now + 2000 + 15 * 60 * 1000);
  assert.ok(breakDone.completion);
  assert.equal(breakDone.completion.shouldLogStudySession, false);
  assert.equal(breakDone.nextState.status, 'completed');

  // Check audio permission fallback detection (blocked audio returns 'blocked' honestly)
  assert.equal(ALARM_SOUNDS.length, 10);
  await withMockBrowserStorage(async ({ setAudioState }) => {
    const prefs: SoundPreference = {
      enabled: false,
      welcomeDisabled: false,
      alarmEnabled: true,
      alarmSound: 'glass-bell',
      alarmVolume: 85,
    };

    setAudioState('suspended');
    const blockedRes = await playTaskAlarm('glass-bell', prefs, 'study-timer-main');
    assert.equal(blockedRes.status, 'blocked');
    assert.equal(getAlarmPlaybackState().mode, 'idle');

    setAudioState('running');
    const okRes = await playTaskAlarm('glass-bell', prefs, 'study-timer-main');
    assert.equal(okRes.status, 'played');
    assert.equal(getAlarmPlaybackState().mode, 'alarm');
    stopTaskAlarm();
    assert.equal(getAlarmPlaybackState().mode, 'idle');
  });
});

test('K13-K15. Study session history aggregation, weekly metrics, per-task focus tracking', () => {
  const today = '2026-12-08'; // Tuesday
  const sessions: StudySessionRecord[] = [
    {
      id: 's1',
      subjectId: 'sub-chem',
      taskId: 'task-mol',
      title: 'Molecular Structure',
      minutes: 25,
      kind: 'study',
      completedAt: '2026-12-08T10:00:00.000Z',
      dateIso: '2026-12-08',
      completed: true,
    },
    {
      id: 's2',
      subjectId: 'sub-chem',
      taskId: 'task-mol',
      title: 'Molecular Structure',
      minutes: 35,
      kind: 'study',
      completedAt: '2026-12-07T16:00:00.000Z',
      dateIso: '2026-12-07', // Same week (Monday)
      completed: true,
    },
    {
      id: 's3',
      subjectId: 'sub-math',
      taskId: null,
      title: 'Free Study Session',
      minutes: 60,
      kind: 'revision',
      completedAt: '2026-11-29T11:00:00.000Z',
      dateIso: '2026-11-29', // Previous week
      completed: true,
    },
  ];

  const summary = computeStudyHistoryStats(sessions, [], today);
  assert.equal(summary.todayMinutes, 25);
  assert.equal(summary.weekMinutes, 60);
  assert.equal(summary.completedSessionsCount, 3);
  assert.equal(summary.averageSessionMinutes, 40);
  assert.equal(summary.timeSpentByTaskId.get('task-mol'), 60);
  assert.equal(summary.recentSessions[0].id, 's1');
});

test('A-J UI Integration Contracts: Navigation tab, Dashboard CTA, Task launch, and TimerView features', () => {
  const appShellSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/layout/AppShell.tsx'),
    'utf8',
  );
  const dashboardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/DashboardView.tsx'),
    'utf8',
  );
  const tasksViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/TasksView.tsx'),
    'utf8',
  );
  const timerViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/TimerView.tsx'),
    'utf8',
  );
  const appSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/App.tsx'),
    'utf8',
  );

  // Navigation tab
  assert.ok(appShellSrc.includes("id: 'timer'"));
  assert.ok(appShellSrc.includes("label: 'Timer'"));

  // Dashboard & Task Card entry points
  assert.ok(dashboardSrc.includes('Open Study Timer'));
  assert.ok(tasksViewSrc.includes('Focus Timer'));
  assert.ok(tasksViewSrc.includes('onFocusInStudyTimer'));

  // Dedicated TimerView complete controls & sections
  assert.ok(timerViewSrc.includes('Study Timer &amp; Alarms'));
  assert.ok(timerViewSrc.includes('Study session completed!'));
  assert.ok(timerViewSrc.includes('Start Again'));
  assert.ok(timerViewSrc.includes('Take a Break'));
  assert.ok(timerViewSrc.includes('Stop Alarm'));
  assert.ok(timerViewSrc.includes('Test Alarm'));
  assert.ok(timerViewSrc.includes('Study Session History'));
  assert.ok(timerViewSrc.includes('Currently Studying'));
  assert.ok(timerViewSrc.includes('Browser blocked automatic alarm audio playback'));

  // App orchestrates TimerView route + single active timer guarantee + non-auto-completing session logs
  assert.ok(appSrc.includes("activeView === 'timer'"));
  assert.ok(appSrc.includes('<TimerView'));
  assert.ok(appSrc.includes('markTaskDone: false'));
  assert.ok(appSrc.includes('pauseAnyRunningTaskTimers'));
});
