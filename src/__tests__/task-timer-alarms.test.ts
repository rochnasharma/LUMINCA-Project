import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ALARM_SOUNDS,
  DEFAULT_ALARM_SOUND,
  DEFAULT_ALARM_VOLUME,
  getAlarmPlaybackState,
  getAlarmSoundProfile,
  MAX_ALARM_PLAYBACK_DURATION_MS,
  playAlarmPreview,
  playTaskAlarm,
  resetWelcomeSoundSessionForTests,
  shouldPlayTaskAlarm,
  stopAlarmPreview,
  stopTaskAlarm,
} from '../lib/sound.ts';
import {
  INITIAL_SOUND_PREFERENCE,
  loadSoundPreference,
  loadTasks,
  saveSoundPreference,
  saveTasks,
} from '../lib/storage.ts';
import {
  addTask,
  computeTaskTimerRemainingSeconds,
  formatCountdown,
  getTaskTimerProgress,
  pauseTaskTimer,
  reconcileExpiredRunningTimers,
  resetTaskTimer,
  restartTaskTimer,
  startOrResumeTaskTimer,
  TASK_TIMER_PRESETS,
  updateTask,
} from '../lib/tasks.ts';
import type { SoundPreference, Subject } from '../types/study.ts';

function withMockBrowserEnv<T>(
  fn: (ctx: {
    startedOscillators: number[];
    stoppedOscillators: number[];
    storage: Map<string, string>;
  }) => Promise<T> | T,
): Promise<T> | T {
  const storage = new Map<string, string>();
  const startedOscillators: number[] = [];
  const stoppedOscillators: number[] = [];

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
    start = () => {
      startedOscillators.push(Date.now());
    };
    stop = () => {
      stoppedOscillators.push(Date.now());
    };
  }

  class FakeAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;
    destination = {};
    resume = async () => {
      this.state = 'running';
    };
    createOscillator = () =>
      new FakeOscillatorNode() as unknown as OscillatorNode;
    createGain = () => new FakeGainNode() as unknown as GainNode;
  }

  const prevWindow = (globalThis as { window?: unknown }).window;
  let nextTimerId = 1;
  (globalThis as { window: unknown }).window = {
    AudioContext: FakeAudioContext,
    setInterval: () => nextTimerId++,
    clearInterval: () => undefined,
    setTimeout: () => nextTimerId++,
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
    const out = fn({ startedOscillators, stoppedOscillators, storage });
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

const SAMPLE_SUBJECTS: Subject[] = [
  {
    id: 'sub-cs',
    name: 'Computer Science',
    topics: [{ id: 't1', name: 'Algorithms', confidence: 'Medium' }],
  },
];

test('1. Creating & editing tasks with description, start time, timer presets, custom duration, and alarm', () => {
  assert.deepEqual([...TASK_TIMER_PRESETS], [5, 10, 15, 25, 30, 45, 60]);

  const created = addTask([], SAMPLE_SUBJECTS, {
    title: 'Implement Dijkstra Algorithm',
    description: 'Review priority queue relaxation and trace graph examples',
    subjectId: 'sub-cs',
    type: 'Study Task',
    category: 'Coursework',
    dueDate: '2026-12-10',
    startTime: '18:30',
    estimatedMinutes: '45',
    importance: 'High',
    timerEnabled: true,
    timerDurationMinutes: '25',
    timerAlarmSound: 'piano-notes',
  });

  assert.equal(created.ok, true);
  if (!created.ok) return;
  const task = created.tasks[0];
  assert.equal(task.description, 'Review priority queue relaxation and trace graph examples');
  assert.equal(task.startTime, '18:30');
  assert.equal(task.timerEnabled, true);
  assert.equal(task.timerDurationSeconds, 25 * 60);
  assert.equal(task.timerRemainingSeconds, 25 * 60);
  assert.equal(task.timerStatus, 'idle');
  assert.equal(task.timerAlarmSound, 'piano-notes');

  // Supports custom duration (e.g. 90 min) via update
  const edited = updateTask(created.tasks, SAMPLE_SUBJECTS, task.id, {
    title: task.title,
    description: task.description,
    subjectId: task.subjectId,
    type: task.type,
    dueDate: task.dueDate,
    startTime: '19:00',
    estimatedMinutes: 90,
    importance: task.importance,
    timerEnabled: true,
    timerDurationMinutes: '90',
    timerAlarmSound: 'futuristic-alert',
  });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  assert.equal(edited.tasks[0].startTime, '19:00');
  assert.equal(edited.tasks[0].timerDurationSeconds, 5400);
  assert.equal(edited.tasks[0].timerAlarmSound, 'futuristic-alert');

  // Rejects invalid custom timer duration & malformed startTime
  const badTimer = addTask([], SAMPLE_SUBJECTS, {
    title: 'Invalid Timer Task',
    subjectId: 'sub-cs',
    type: 'Study Task',
    dueDate: '2026-12-10',
    estimatedMinutes: '15',
    importance: 'Medium',
    timerEnabled: true,
    timerDurationMinutes: '0',
  });
  assert.equal(badTimer.ok, false);

  const badTime = addTask([], SAMPLE_SUBJECTS, {
    title: 'Bad Start Time Task',
    subjectId: 'sub-cs',
    type: 'Study Task',
    dueDate: '2026-12-10',
    startTime: '25-99',
    estimatedMinutes: '15',
    importance: 'Medium',
  });
  assert.equal(badTime.ok, false);
});

test('2-3 & 5 & 7. Reliable time-based countdown (start, pause, resume, reset, refresh recovery, no duplicate alarms, no auto-complete)', () => {
  const created = addTask([], SAMPLE_SUBJECTS, {
    title: 'Solve Calculus Integrals',
    subjectId: 'sub-cs',
    type: 'Assignment',
    dueDate: '2026-12-12',
    estimatedMinutes: 25,
    importance: 'High',
    timerEnabled: true,
    timerDurationMinutes: '25',
    timerAlarmSound: 'glass-bell',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const taskId = created.tasks[0].id;
  assert.equal(formatCountdown(24 * 60 + 59), '24:59');
  assert.equal(formatCountdown(3661), '1:01:01');

  // Start at t = 1_000_000ms
  const t0 = 1_000_000;
  let tasks = startOrResumeTaskTimer(created.tasks, taskId, t0);
  assert.equal(tasks[0].timerStatus, 'running');
  assert.equal(computeTaskTimerRemainingSeconds(tasks[0], t0), 1500);

  // Elapsed 125 seconds while navigating or refreshing -> accurate to the second
  const t1 = t0 + 125_000;
  assert.equal(computeTaskTimerRemainingSeconds(tasks[0], t1), 1375);
  assert.equal(formatCountdown(computeTaskTimerRemainingSeconds(tasks[0], t1)), '22:55');
  assert.ok(Math.abs(getTaskTimerProgress(tasks[0], t1) - 125 / 1500) < 1e-6);

  // Pause freezes remaining time accurately even as wall-clock keeps moving
  tasks = pauseTaskTimer(tasks, taskId, t1);
  assert.equal(tasks[0].timerStatus, 'paused');
  assert.equal(tasks[0].timerRemainingSeconds, 1375);
  assert.equal(computeTaskTimerRemainingSeconds(tasks[0], t1 + 90_000), 1375);

  // Resume continues cleanly from 1375s
  const t2 = t1 + 90_000;
  tasks = startOrResumeTaskTimer(tasks, taskId, t2);
  assert.equal(tasks[0].timerStatus, 'running');
  assert.equal(computeTaskTimerRemainingSeconds(tasks[0], t2 + 15_000), 1360);

  // Reload/storage round-trip preserves running state without resetting timer
  withMockBrowserEnv(() => {
    saveTasks(tasks, 'user-alpha');
    const reloaded = loadTasks('user-alpha');
    assert.equal(reloaded.length, 1);
    assert.equal(reloaded[0].timerStatus, 'running');
    assert.equal(reloaded[0].timerAlarmSound, 'glass-bell');
    assert.equal(computeTaskTimerRemainingSeconds(reloaded[0], t2 + 30_000), 1345);
  });

  // Reset restores full duration & idle status
  tasks = resetTaskTimer(tasks, taskId);
  assert.equal(tasks[0].timerStatus, 'idle');
  assert.equal(tasks[0].timerRemainingSeconds, 1500);

  // Create a 2-minute second task and run both to test independent completion
  const secondCreated = addTask(tasks, SAMPLE_SUBJECTS, {
    title: 'Short Revision Drill',
    subjectId: 'sub-cs',
    type: 'Quiz',
    dueDate: '2026-12-12',
    estimatedMinutes: 2,
    importance: 'Medium',
    timerEnabled: true,
    timerDurationMinutes: '2',
    timerAlarmSound: 'digital-beep',
  });
  assert.equal(secondCreated.ok, true);
  if (!secondCreated.ok) return;
  const secondId = secondCreated.tasks[1].id;

  let multi = startOrResumeTaskTimer(secondCreated.tasks, taskId, 10_000);
  multi = startOrResumeTaskTimer(multi, secondId, 10_000);

  // At +120_000ms (2 min), ONLY secondId expires; taskId still has 23m left!
  const check1 = reconcileExpiredRunningTimers(multi, 130_000);
  assert.deepEqual(check1.expiredTaskIds, [secondId]);
  const finishedSecond = check1.tasks.find((t) => t.id === secondId)!;
  const runningFirst = check1.tasks.find((t) => t.id === taskId)!;
  assert.equal(finishedSecond.timerStatus, 'completed');
  assert.equal(computeTaskTimerRemainingSeconds(runningFirst, 130_000), 1380);

  // CRITICAL: Completing the timer must NOT automatically mark the task completed!
  assert.notEqual(finishedSecond.completed, true);

  // Re-running reconcile on completed timer never triggers duplicate completion
  const check2 = reconcileExpiredRunningTimers(check1.tasks, 135_000);
  assert.deepEqual(check2.expiredTaskIds, []);

  // Restart resets & starts immediately from full duration
  const restarted = restartTaskTimer(check2.tasks, secondId, 140_000);
  assert.equal(restarted[1].timerStatus, 'running');
  assert.equal(restarted[1].timerRemainingSeconds, 120);
});

test('3-4 & 6. All 10 genuinely distinct alarm sounds, preview play/stop, independent alarm volume & mute rules', async () => {
  assert.equal(ALARM_SOUNDS.length, 10);
  assert.deepEqual(
    ALARM_SOUNDS.map((a) => a.name),
    [
      'Gentle Bell',
      'Soft Chime',
      'Digital Beep',
      'Classic Alarm',
      'Glass Bell',
      'Piano Notes',
      'Notification Pulse',
      'Soft Morning Tone',
      'Futuristic Alert',
      'Calm Reminder',
    ],
  );

  // Verify every single one of the 10 alarm profiles produces distinct Web Audio steps/timings
  const uniqueSignatures = new Set(
    ALARM_SOUNDS.map((a) => JSON.stringify(getAlarmSoundProfile(a.id))),
  );
  assert.equal(uniqueSignatures.size, 10);
  assert.equal(MAX_ALARM_PLAYBACK_DURATION_MS, 60_000);

  await withMockBrowserEnv(async ({ startedOscillators, stoppedOscillators }) => {
    // 1. Play Preview + Stop Preview works for all 10 alarms
    for (const alarm of ALARM_SOUNDS) {
      const previewRes = await playAlarmPreview(alarm.id, 75);
      assert.equal(previewRes.status, 'played');
      assert.equal(getAlarmPlaybackState().mode, 'preview');
      assert.equal(getAlarmPlaybackState().alarmId, alarm.id);
    }
    stopAlarmPreview();
    assert.equal(getAlarmPlaybackState().mode, 'idle');
    assert.ok(startedOscillators.length > 0);
    assert.ok(stoppedOscillators.length > 0);

    // 2. Turning OFF ordinary UI click sounds (`enabled: false`) does NOT disable an enabled timer alarm
    const clicksOffPrefs: SoundPreference = {
      enabled: false,
      welcomeDisabled: false,
      theme: 'minimal',
      volume: 65,
      alarmEnabled: true,
      alarmSound: 'soft-morning-tone',
      alarmVolume: 90,
    };
    assert.equal(shouldPlayTaskAlarm(clicksOffPrefs), true);
    const alarmRes = await playTaskAlarm('calm-reminder', clicksOffPrefs, 'task-99');
    assert.equal(alarmRes.status, 'played');
    assert.equal(getAlarmPlaybackState().mode, 'alarm');
    assert.equal(getAlarmPlaybackState().alarmId, 'calm-reminder');
    assert.equal(getAlarmPlaybackState().taskId, 'task-99');

    stopTaskAlarm();
    assert.equal(getAlarmPlaybackState().mode, 'idle');

    // 3. Disabling Timer Alarms globally (`alarmEnabled: false`) OR 0% alarm volume silences alarm
    const mutedAlarmPrefs: SoundPreference = {
      ...clicksOffPrefs,
      alarmEnabled: false,
    };
    assert.equal(shouldPlayTaskAlarm(mutedAlarmPrefs), false);
    const skippedMute = await playTaskAlarm('gentle-bell', mutedAlarmPrefs, 'task-100');
    assert.equal(skippedMute.status, 'skipped');

    const zeroVolPrefs: SoundPreference = {
      ...clicksOffPrefs,
      alarmEnabled: true,
      alarmVolume: 0,
    };
    const skippedVol = await playTaskAlarm('gentle-bell', zeroVolPrefs, 'task-101');
    assert.equal(skippedVol.status, 'skipped');

    // 4. Independent alarm settings persist cleanly across reloads without disturbing UI click volume
    saveSoundPreference(clicksOffPrefs);
    const loadedPrefs = loadSoundPreference();
    assert.equal(loadedPrefs.enabled, false);
    assert.equal(loadedPrefs.volume, 65);
    assert.equal(loadedPrefs.alarmEnabled, true);
    assert.equal(loadedPrefs.alarmSound, 'soft-morning-tone');
    assert.equal(loadedPrefs.alarmVolume, 90);
    assert.equal(DEFAULT_ALARM_SOUND, 'gentle-bell');
    assert.equal(DEFAULT_ALARM_VOLUME, 80);
    assert.equal(INITIAL_SOUND_PREFERENCE.enabled, false);
  });
});

test('8-10. UI integration & component contracts for Task Timer, Completion Notification, and Settings', () => {
  const tasksViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/TasksView.tsx'),
    'utf8',
  );
  const taskModalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/TaskFormModal.tsx'),
    'utf8',
  );
  const separatePickerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/SeparateDateTimePicker.tsx'),
    'utf8',
  );
  const timerControlsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/TaskTimerControls.tsx'),
    'utf8',
  );
  const alarmSelectorSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/AlarmSoundSelector.tsx'),
    'utf8',
  );
  const completionModalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/tasks/TimerCompletionModal.tsx'),
    'utf8',
  );
  const quickSoundSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/theme/QuickSoundControl.tsx'),
    'utf8',
  );
  const appSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/App.tsx'),
    'utf8',
  );

  // TasksView + TaskFormModal + SeparateDateTimePicker form inputs, presets & timer cards
  assert.ok(taskModalSrc.includes('Task title'));
  assert.ok(taskModalSrc.includes('Task description'));
  assert.ok(separatePickerSrc.includes('Due Date'));
  assert.ok(separatePickerSrc.includes('Due Time'));
  assert.ok(taskModalSrc.includes('Expected duration (minutes)'));
  assert.ok(taskModalSrc.includes('Priority'));
  assert.ok(taskModalSrc.includes('Enable Task Timer'));
  assert.ok(taskModalSrc.includes('TASK_TIMER_PRESETS'));
  assert.ok(taskModalSrc.includes('Custom minutes:'));
  assert.ok(tasksViewSrc.includes('<TaskFormModal'));
  assert.ok(tasksViewSrc.includes('<TaskTimerControls'));

  // TaskTimerControls includes animated SVG ring + Start/Pause/Resume/Reset
  assert.ok(timerControlsSrc.includes('Start Timer'));
  assert.ok(timerControlsSrc.includes('Pause Timer'));
  assert.ok(timerControlsSrc.includes('Resume Timer'));
  assert.ok(timerControlsSrc.includes('Reset Timer'));
  assert.ok(timerControlsSrc.includes('luminca-timer-ring-running'));

  // AlarmSoundSelector includes Play Preview, Stop Preview & Selected indicator
  assert.ok(alarmSelectorSrc.includes('Play Preview'));
  assert.ok(alarmSelectorSrc.includes('Stop Preview'));
  assert.ok(alarmSelectorSrc.includes('Selected:'));

  // TimerCompletionModal has Stop Alarm, Restart Timer, Mark Task Complete buttons
  assert.ok(completionModalSrc.includes('Timer Completed'));
  assert.ok(completionModalSrc.includes('Stop Alarm'));
  assert.ok(completionModalSrc.includes('Restart Timer'));
  assert.ok(completionModalSrc.includes('Mark Task Complete'));
  assert.ok(completionModalSrc.includes('FloatingTaskTimerPill'));

  // QuickSoundControl connects Task Timer Alarms ON/OFF, independent Alarm Volume & Default Alarm Sound
  assert.ok(quickSoundSrc.includes('Task Timer Alarms'));
  assert.ok(quickSoundSrc.includes('Alarm Volume'));
  assert.ok(quickSoundSrc.includes('Default Alarm Sound'));

  // App orchestrates timer reconciliation across page navigation & modals cleanly
  assert.ok(appSrc.includes('reconcileExpiredRunningTimers'));
  assert.ok(appSrc.includes('<FloatingTaskTimerPill'));
  assert.ok(appSrc.includes('<TimerCompletionModal'));
});
