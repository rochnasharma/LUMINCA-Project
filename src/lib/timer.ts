import type {
  AcademicTask,
  AlarmSoundId,
  PomodoroSettings,
  StudySessionRecord,
  StudyTimerMode,
  StudyTimerPhase,
  StudyTimerRuntimeState,
} from '../types/study.ts';
import { getIsoWeekKey } from './rewards.ts';
import { DEFAULT_ALARM_SOUND, resolveAlarmSound } from './sound.ts';
import { getTodayIsoDate } from './tasks.ts';

export const STUDY_DURATION_PRESETS: readonly number[] = [
  5, 10, 15, 20, 25, 30, 45, 50, 60, 90,
];

export const BREAK_DURATION_PRESETS: readonly number[] = [5, 10, 15];

export const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  studyMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

export const DEFAULT_STUDY_TIMER_STATE: StudyTimerRuntimeState = {
  mode: 'countdown',
  phase: 'study',
  status: 'idle',
  durationSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  startedAt: null,
  completedAt: null,
  completedDurationSeconds: 0,
  linkedTaskId: null,
  alarmSound: DEFAULT_ALARM_SOUND,
  pomodoroCompletedSessions: 0,
  pomodoroSettings: { ...DEFAULT_POMODORO_SETTINGS },
  customHours: 0,
  customMinutes: 25,
  customBreakMinutes: 5,
};

export function createInitialStudyTimerState(
  defaultAlarmSound?: AlarmSoundId,
): StudyTimerRuntimeState {
  return {
    ...DEFAULT_STUDY_TIMER_STATE,
    alarmSound: resolveAlarmSound(defaultAlarmSound),
    pomodoroSettings: { ...DEFAULT_POMODORO_SETTINGS },
  };
}

export function normalizePomodoroSettings(
  input: Partial<PomodoroSettings>,
): PomodoroSettings {
  const studyMinutes =
    typeof input.studyMinutes === 'number' && Number.isFinite(input.studyMinutes)
      ? Math.max(1, Math.min(180, Math.round(input.studyMinutes)))
      : DEFAULT_POMODORO_SETTINGS.studyMinutes;
  const shortBreakMinutes =
    typeof input.shortBreakMinutes === 'number' &&
    Number.isFinite(input.shortBreakMinutes)
      ? Math.max(1, Math.min(60, Math.round(input.shortBreakMinutes)))
      : DEFAULT_POMODORO_SETTINGS.shortBreakMinutes;
  const longBreakMinutes =
    typeof input.longBreakMinutes === 'number' &&
    Number.isFinite(input.longBreakMinutes)
      ? Math.max(1, Math.min(90, Math.round(input.longBreakMinutes)))
      : DEFAULT_POMODORO_SETTINGS.longBreakMinutes;
  const sessionsBeforeLongBreak =
    typeof input.sessionsBeforeLongBreak === 'number' &&
    Number.isFinite(input.sessionsBeforeLongBreak)
      ? Math.max(1, Math.min(10, Math.round(input.sessionsBeforeLongBreak)))
      : DEFAULT_POMODORO_SETTINGS.sessionsBeforeLongBreak;

  return {
    studyMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    sessionsBeforeLongBreak,
  };
}

/**
 * Timestamp-based calculation guarantees drift-free remaining seconds across
 * navigation, background browser throttling, and page refreshes.
 */
export function computeStudyTimerRemainingSeconds(
  state: StudyTimerRuntimeState,
  nowMs = Date.now(),
): number {
  const duration = Math.max(1, Math.round(state.durationSeconds));

  if (state.status === 'completed') {
    return 0;
  }

  const baseRemaining = Math.max(
    0,
    Math.min(duration, Math.round(state.remainingSeconds)),
  );

  if (
    state.status === 'running' &&
    typeof state.startedAt === 'number' &&
    Number.isFinite(state.startedAt)
  ) {
    const deadlineMs = state.startedAt + baseRemaining * 1000;
    const msLeft = deadlineMs - nowMs;
    if (msLeft <= 0) {
      return 0;
    }
    return Math.min(duration, Math.ceil(msLeft / 1000));
  }

  return baseRemaining;
}

export function getStudyTimerProgress(
  state: StudyTimerRuntimeState,
  nowMs = Date.now(),
): number {
  const duration = Math.max(1, state.durationSeconds);
  const remaining = computeStudyTimerRemainingSeconds(state, nowMs);
  return Math.max(0, Math.min(1, (duration - remaining) / duration));
}

export function startOrResumeStudyTimer(
  state: StudyTimerRuntimeState,
  nowMs = Date.now(),
): StudyTimerRuntimeState {
  if (state.status === 'running') {
    return state;
  }

  const duration = Math.max(1, Math.round(state.durationSeconds));
  const baseRemaining =
    state.status === 'paused'
      ? Math.max(1, computeStudyTimerRemainingSeconds(state, nowMs))
      : state.status === 'completed' || state.remainingSeconds <= 0
        ? duration
        : Math.min(duration, Math.max(1, state.remainingSeconds));

  return {
    ...state,
    status: 'running',
    durationSeconds: duration,
    remainingSeconds: baseRemaining,
    startedAt: nowMs,
    completedAt: null,
  };
}

export function pauseStudyTimer(
  state: StudyTimerRuntimeState,
  nowMs = Date.now(),
): StudyTimerRuntimeState {
  if (state.status !== 'running') {
    return state;
  }
  const remaining = computeStudyTimerRemainingSeconds(state, nowMs);
  if (remaining <= 0) {
    return {
      ...state,
      status: 'completed',
      remainingSeconds: 0,
      startedAt: null,
      completedAt: new Date(nowMs).toISOString(),
      completedDurationSeconds: state.durationSeconds,
    };
  }
  return {
    ...state,
    status: 'paused',
    remainingSeconds: remaining,
    startedAt: null,
  };
}

export function resetStudyTimer(
  state: StudyTimerRuntimeState,
): StudyTimerRuntimeState {
  const duration = Math.max(1, Math.round(state.durationSeconds));
  return {
    ...state,
    status: 'idle',
    remainingSeconds: duration,
    startedAt: null,
    completedAt: null,
    completedDurationSeconds: 0,
  };
}

export function stopStudyTimer(
  state: StudyTimerRuntimeState,
): StudyTimerRuntimeState {
  if (state.mode === 'pomodoro') {
    const duration = state.pomodoroSettings.studyMinutes * 60;
    return {
      ...state,
      phase: 'study',
      status: 'idle',
      durationSeconds: duration,
      remainingSeconds: duration,
      startedAt: null,
      completedAt: null,
      completedDurationSeconds: 0,
      pomodoroCompletedSessions: 0,
    };
  }
  return resetStudyTimer(state);
}

export function selectStudyDurationMinutes(
  state: StudyTimerRuntimeState,
  minutes: number,
): StudyTimerRuntimeState {
  const clampedMin = Math.max(1, Math.min(720, Math.round(minutes)));
  const durationSeconds = clampedMin * 60;
  return {
    ...state,
    mode: state.mode === 'break' ? 'countdown' : state.mode,
    phase: 'study',
    status: 'idle',
    durationSeconds,
    remainingSeconds: durationSeconds,
    startedAt: null,
    completedAt: null,
    completedDurationSeconds: 0,
    customHours: Math.floor(clampedMin / 60),
    customMinutes: clampedMin % 60,
  };
}

export function setCustomStudyDuration(
  state: StudyTimerRuntimeState,
  hours: number,
  minutes: number,
): { ok: true; state: StudyTimerRuntimeState } | { ok: false; error: string } {
  if (
    !Number.isFinite(hours) ||
    !Number.isInteger(hours) ||
    hours < 0 ||
    hours > 12
  ) {
    return { ok: false, error: 'Hours must be between 0 and 12.' };
  }
  if (
    !Number.isFinite(minutes) ||
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes > 59
  ) {
    return { ok: false, error: 'Minutes must be between 0 and 59.' };
  }
  const totalMinutes = hours * 60 + minutes;
  if (totalMinutes < 1) {
    return {
      ok: false,
      error: 'Custom duration must be at least 1 minute.',
    };
  }
  if (totalMinutes > 720) {
    return {
      ok: false,
      error: 'Maximum timer duration is 12 hours (720 minutes).',
    };
  }

  const durationSeconds = totalMinutes * 60;
  return {
    ok: true,
    state: {
      ...state,
      mode: 'countdown',
      phase: 'study',
      status: 'idle',
      durationSeconds,
      remainingSeconds: durationSeconds,
      startedAt: null,
      completedAt: null,
      completedDurationSeconds: 0,
      customHours: hours,
      customMinutes: minutes,
    },
  };
}

export function switchStudyTimerMode(
  state: StudyTimerRuntimeState,
  mode: StudyTimerMode,
): StudyTimerRuntimeState {
  if (mode === 'pomodoro') {
    const duration = state.pomodoroSettings.studyMinutes * 60;
    return {
      ...state,
      mode: 'pomodoro',
      phase: 'study',
      status: 'idle',
      durationSeconds: duration,
      remainingSeconds: duration,
      startedAt: null,
      completedAt: null,
      completedDurationSeconds: 0,
    };
  }

  if (mode === 'break') {
    const breakMin = Math.max(1, Math.min(90, Math.round(state.customBreakMinutes || 5)));
    const duration = breakMin * 60;
    return {
      ...state,
      mode: 'break',
      phase: breakMin >= 15 ? 'long-break' : 'short-break',
      status: 'idle',
      durationSeconds: duration,
      remainingSeconds: duration,
      startedAt: null,
      completedAt: null,
      completedDurationSeconds: 0,
    };
  }

  const totalMin = Math.max(1, state.customHours * 60 + state.customMinutes || 25);
  const duration = totalMin * 60;
  return {
    ...state,
    mode: 'countdown',
    phase: 'study',
    status: 'idle',
    durationSeconds: duration,
    remainingSeconds: duration,
    startedAt: null,
    completedAt: null,
    completedDurationSeconds: 0,
  };
}

export function startBreakSession(
  state: StudyTimerRuntimeState,
  breakMinutes: number,
  nowMs = Date.now(),
  preservePomodoro = false,
): StudyTimerRuntimeState {
  const safeMin = Math.max(1, Math.min(90, Math.round(breakMinutes)));
  const durationSeconds = safeMin * 60;
  const phase: StudyTimerPhase =
    safeMin >= 15 ? 'long-break' : 'short-break';

  return {
    ...state,
    mode: preservePomodoro ? 'pomodoro' : 'break',
    phase,
    status: 'running',
    durationSeconds,
    remainingSeconds: durationSeconds,
    startedAt: nowMs,
    completedAt: null,
    completedDurationSeconds: 0,
    customBreakMinutes: safeMin,
  };
}

export function startNextStudyFromCompletion(
  state: StudyTimerRuntimeState,
  nowMs = Date.now(),
): StudyTimerRuntimeState {
  const targetDuration =
    state.mode === 'pomodoro'
      ? state.pomodoroSettings.studyMinutes * 60
      : state.mode === 'break'
        ? Math.max(1, (state.customHours * 60 + state.customMinutes) || 25) * 60
        : state.durationSeconds;

  return {
    ...state,
    mode: state.mode === 'break' ? 'countdown' : state.mode,
    phase: 'study',
    status: 'running',
    durationSeconds: targetDuration,
    remainingSeconds: targetDuration,
    startedAt: nowMs,
    completedAt: null,
    completedDurationSeconds: 0,
  };
}

export function updatePomodoroConfig(
  state: StudyTimerRuntimeState,
  partial: Partial<PomodoroSettings>,
): StudyTimerRuntimeState {
  const nextSettings = normalizePomodoroSettings({
    ...state.pomodoroSettings,
    ...partial,
  });

  if (state.mode !== 'pomodoro' || state.status === 'running') {
    return {
      ...state,
      pomodoroSettings: nextSettings,
    };
  }

  const nextDuration =
    state.phase === 'study'
      ? nextSettings.studyMinutes * 60
      : state.phase === 'short-break'
        ? nextSettings.shortBreakMinutes * 60
        : nextSettings.longBreakMinutes * 60;

  return {
    ...state,
    pomodoroSettings: nextSettings,
    durationSeconds: nextDuration,
    remainingSeconds: nextDuration,
    startedAt: null,
    status: 'idle',
  };
}

export interface StudyTimerCompletionTransition {
  phase: StudyTimerPhase;
  completedMinutes: number;
  linkedTaskId: string | null;
  completedAtIso: string;
  shouldLogStudySession: boolean;
  suggestedBreakMinutes: number;
  isLongBreakNext: boolean;
}

/**
 * Atomically transitions an expired running Study Timer to 'completed' without
 * auto-starting breaks or next cycles without user permission.
 */
export function reconcileStudyTimerCompletion(
  state: StudyTimerRuntimeState,
  nowMs = Date.now(),
): {
  nextState: StudyTimerRuntimeState;
  completion: StudyTimerCompletionTransition | null;
} {
  if (state.status !== 'running') {
    return { nextState: state, completion: null };
  }

  const remaining = computeStudyTimerRemainingSeconds(state, nowMs);
  if (remaining > 0) {
    return { nextState: state, completion: null };
  }

  const completedAtIso = new Date(nowMs).toISOString();
  const completedMinutes = Math.max(1, Math.round(state.durationSeconds / 60));
  const wasStudyPhase = state.phase === 'study';

  const nextPomodoroCount =
    state.mode === 'pomodoro' && wasStudyPhase
      ? state.pomodoroCompletedSessions + 1
      : state.pomodoroCompletedSessions;

  const isLongBreakNext =
    state.mode === 'pomodoro' &&
    wasStudyPhase &&
    nextPomodoroCount > 0 &&
    nextPomodoroCount % state.pomodoroSettings.sessionsBeforeLongBreak === 0;

  const suggestedBreakMinutes =
    state.mode === 'pomodoro'
      ? isLongBreakNext
        ? state.pomodoroSettings.longBreakMinutes
        : state.pomodoroSettings.shortBreakMinutes
      : state.customBreakMinutes || 5;

  const nextState: StudyTimerRuntimeState = {
    ...state,
    status: 'completed',
    remainingSeconds: 0,
    startedAt: null,
    completedAt: completedAtIso,
    completedDurationSeconds: state.durationSeconds,
    pomodoroCompletedSessions: nextPomodoroCount,
  };

  return {
    nextState,
    completion: {
      phase: state.phase,
      completedMinutes,
      linkedTaskId: state.linkedTaskId,
      completedAtIso,
      shouldLogStudySession: wasStudyPhase,
      suggestedBreakMinutes,
      isLongBreakNext,
    },
  };
}

export interface StudyHistorySummary {
  todayMinutes: number;
  weekMinutes: number;
  completedSessionsCount: number;
  averageSessionMinutes: number;
  recentSessions: StudySessionRecord[];
  timeSpentByTaskId: ReadonlyMap<string, number>;
}

export function computeStudyHistoryStats(
  sessions: StudySessionRecord[],
  _tasks: AcademicTask[] = [],
  todayIso = getTodayIsoDate(),
): StudyHistorySummary {
  const completedSessions = sessions.filter((s) => s.completed !== false);
  const currentWeek = getIsoWeekKey(todayIso);

  let todayMinutes = 0;
  let weekMinutes = 0;
  let totalMinutes = 0;
  const byTask = new Map<string, number>();

  for (const sess of completedSessions) {
    const mins = Math.max(0, Math.round(sess.minutes));
    totalMinutes += mins;
    if (sess.dateIso === todayIso) {
      todayMinutes += mins;
    }
    if (sess.dateIso && getIsoWeekKey(sess.dateIso) === currentWeek) {
      weekMinutes += mins;
    }
    if (sess.taskId) {
      byTask.set(sess.taskId, (byTask.get(sess.taskId) ?? 0) + mins);
    }
  }

  const count = completedSessions.length;
  const averageSessionMinutes = count > 0 ? Math.round(totalMinutes / count) : 0;
  const recentSessions = [...completedSessions].sort((a, b) =>
    (b.completedAt || b.dateIso).localeCompare(a.completedAt || a.dateIso),
  );

  return {
    todayMinutes,
    weekMinutes,
    completedSessionsCount: count,
    averageSessionMinutes,
    recentSessions,
    timeSpentByTaskId: byTask,
  };
}

export type BrowserNotificationState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export function getBrowserNotificationStatus(): BrowserNotificationState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission as BrowserNotificationState;
}

export async function requestBrowserNotificationAccess(): Promise<BrowserNotificationState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const res = await Notification.requestPermission();
    return res as BrowserNotificationState;
  } catch {
    return getBrowserNotificationStatus();
  }
}

export function dispatchTimerBrowserNotification(
  title: string,
  body: string,
): boolean {
  if (
    typeof window === 'undefined' ||
    typeof Notification === 'undefined' ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    new Notification(title, {
      body,
      tag: 'luminca-study-timer',
    });
    return true;
  } catch {
    return false;
  }
}
