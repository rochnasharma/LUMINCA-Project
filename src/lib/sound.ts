import type {
  AlarmSoundId,
  SoundPreference,
  SoundThemeId,
} from '../types/study.ts';

export type SoundEffectKind =
  | 'click'
  | 'tab'
  | 'modal-open'
  | 'modal-close'
  | 'dropdown-open'
  | 'select'
  | 'task-complete'
  | 'task-add'
  | 'delete'
  | 'theme-switch'
  | 'calendar-nav'
  | 'settings-save'
  | 'achievement';

export interface SoundThemeDefinition {
  id: SoundThemeId;
  name: string;
  description: string;
}

export const SOUND_THEMES: readonly SoundThemeDefinition[] = [
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Soft, subtle micro-clicks',
  },
  {
    id: 'soft-calm',
    name: 'Soft & Calm',
    description: 'Gentle, relaxing acoustic tones',
  },
  {
    id: 'premium',
    name: 'Premium',
    description: 'Refined, crystalline Liquid Glass taps',
  },
  {
    id: 'playful',
    name: 'Playful',
    description: 'Light, cheerful rising intervals',
  },
  {
    id: 'digital',
    name: 'Digital',
    description: 'Clean, modern futuristic synth tones',
  },
];

export const DEFAULT_SOUND_THEME: SoundThemeId = 'minimal';
export const DEFAULT_SOUND_VOLUME = 65;

export const DEFAULT_ALARM_SOUND: AlarmSoundId = 'gentle-bell';
export const DEFAULT_ALARM_VOLUME = 80;
export const MAX_ALARM_PLAYBACK_DURATION_MS = 60_000;

export interface AlarmSoundDefinition {
  id: AlarmSoundId;
  name: string;
  description: string;
}

export const ALARM_SOUNDS: readonly AlarmSoundDefinition[] = [
  {
    id: 'gentle-bell',
    name: 'Gentle Bell',
    description: 'Warm resonant harmonic bell shimmer',
  },
  {
    id: 'soft-chime',
    name: 'Soft Chime',
    description: 'Floating spa wind-chime arpeggio',
  },
  {
    id: 'digital-beep',
    name: 'Digital Beep',
    description: 'Crisp triple-pulse quartz wristwatch beep',
  },
  {
    id: 'classic-alarm',
    name: 'Classic Alarm',
    description: 'Energetic two-tone alternating alarm bell',
  },
  {
    id: 'glass-bell',
    name: 'Glass Bell',
    description: 'Frosted Liquid Glass crystalline overtones',
  },
  {
    id: 'piano-notes',
    name: 'Piano Notes',
    description: 'Warm acoustic felt-piano broken chord',
  },
  {
    id: 'notification-pulse',
    name: 'Notification Pulse',
    description: 'Modern rising sonar alert pulses',
  },
  {
    id: 'soft-morning-tone',
    name: 'Soft Morning Tone',
    description: 'Gradual sunrise major-pentatonic bloom',
  },
  {
    id: 'futuristic-alert',
    name: 'Futuristic Alert',
    description: 'Sci-fi frequency-swept telemetry beacon',
  },
  {
    id: 'calm-reminder',
    name: 'Calm Reminder',
    description: 'Meditative warm singing-bowl fifths',
  },
];

export const DEFAULT_SOUND_PREFERENCE: SoundPreference = {
  enabled: false,
  welcomeDisabled: false,
  theme: DEFAULT_SOUND_THEME,
  volume: DEFAULT_SOUND_VOLUME,
};

export const CLICK_SOUND_DURATION_SEC = 0.068; // ~68ms (within 40-100ms spec)
export const CLICK_SOUND_MIN_INTERVAL_MS = 55;
export const WELCOME_CLICK_SUPPRESSION_MS = 260;

export interface WelcomePlaybackResult {
  status: 'played' | 'skipped' | 'blocked' | 'unsupported';
}

export interface ClickPlaybackResult {
  status: 'played' | 'skipped' | 'throttled' | 'blocked' | 'unsupported';
}

interface SoundToneStep {
  wave: OscillatorType;
  freqStart: number;
  freqEnd: number;
  delaySec: number;
  durationSec: number;
  gainPeak: number;
  attackSec: number;
}

interface ActiveAudioHandle {
  osc: OscillatorNode;
  gain: GainNode;
}

let sharedAudioContext: AudioContext | null = null;
let playedThisEntry = false;
let lastWelcomePlayedMs = -Infinity;
let lastClickPlayedMs = -Infinity;
let activeEffectHandles: ActiveAudioHandle[] = [];
let activeAlarmHandles: ActiveAudioHandle[] = [];
let activeAlarmLoopTimer: number | null = null;
let activeAlarmMaxTimer: number | null = null;

export interface AlarmPlaybackState {
  mode: 'idle' | 'preview' | 'alarm';
  alarmId: AlarmSoundId | null;
  taskId: string | null;
}

let alarmPlaybackState: AlarmPlaybackState = {
  mode: 'idle',
  alarmId: null,
  taskId: null,
};
const alarmPlaybackListeners = new Set<() => void>();

function notifyAlarmPlaybackListeners(): void {
  for (const listener of alarmPlaybackListeners) {
    listener();
  }
}

function getAudioContextConstructor():
  | (new () => AudioContext)
  | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const win = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext;
}

function getOrCreateAudioContext(): AudioContext | null {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) {
    return null;
  }
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

export function resolveSoundTheme(theme?: SoundThemeId): SoundThemeId {
  if (theme && SOUND_THEMES.some((item) => item.id === theme)) {
    return theme;
  }
  return DEFAULT_SOUND_THEME;
}

export function resolveSoundVolume(volume?: number): number {
  if (typeof volume !== 'number' || !Number.isFinite(volume)) {
    return DEFAULT_SOUND_VOLUME;
  }
  return Math.max(0, Math.min(100, Math.round(volume)));
}

function volumeToGainScale(volume: number): number {
  if (volume <= 0) return 0;
  // Smooth perceptual curve with balanced safe ceiling
  return Math.pow(volume / 100, 1.3) * 1.15;
}

export function shouldPlayWelcomeSound(
  preference: SoundPreference,
  alreadyPlayed = playedThisEntry,
): boolean {
  return (
    preference.enabled &&
    resolveSoundVolume(preference.volume) > 0 &&
    !preference.welcomeDisabled &&
    !alreadyPlayed
  );
}

export function resetWelcomeSoundSessionForTests(): void {
  stopAllAlarmPlayback();
  playedThisEntry = false;
  sharedAudioContext = null;
  lastWelcomePlayedMs = -Infinity;
  lastClickPlayedMs = -Infinity;
  activeEffectHandles = [];
}

export function hasPlayedWelcomeSoundThisEntry(): boolean {
  return playedThisEntry;
}

/**
 * Computes a distinct acoustic tone recipe for every (SoundThemeId, SoundEffectKind) pair
 * so switching themes gives every interaction an unmistakable sonic personality.
 */
export function getSoundThemeProfile(
  themeId: SoundThemeId,
  effect: SoundEffectKind,
): readonly SoundToneStep[] {
  const theme = resolveSoundTheme(themeId);

  if (theme === 'minimal') {
    switch (effect) {
      case 'click':
        return [
          {
            wave: 'sine',
            freqStart: 420,
            freqEnd: 230,
            delaySec: 0,
            durationSec: 0.056,
            gainPeak: 0.036,
            attackSec: 0.006,
          },
        ];
      case 'tab':
        return [
          {
            wave: 'sine',
            freqStart: 480,
            freqEnd: 340,
            delaySec: 0,
            durationSec: 0.068,
            gainPeak: 0.04,
            attackSec: 0.008,
          },
        ];
      case 'modal-open':
        return [
          {
            wave: 'sine',
            freqStart: 360,
            freqEnd: 510,
            delaySec: 0,
            durationSec: 0.095,
            gainPeak: 0.042,
            attackSec: 0.012,
          },
        ];
      case 'modal-close':
        return [
          {
            wave: 'sine',
            freqStart: 470,
            freqEnd: 310,
            delaySec: 0,
            durationSec: 0.09,
            gainPeak: 0.036,
            attackSec: 0.01,
          },
        ];
      case 'dropdown-open':
        return [
          {
            wave: 'sine',
            freqStart: 540,
            freqEnd: 410,
            delaySec: 0,
            durationSec: 0.052,
            gainPeak: 0.034,
            attackSec: 0.005,
          },
        ];
      case 'select':
        return [
          {
            wave: 'sine',
            freqStart: 520,
            freqEnd: 620,
            delaySec: 0,
            durationSec: 0.065,
            gainPeak: 0.038,
            attackSec: 0.007,
          },
        ];
      case 'task-complete':
        return [
          {
            wave: 'sine',
            freqStart: 523.25,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.095,
            gainPeak: 0.044,
            attackSec: 0.008,
          },
          {
            wave: 'sine',
            freqStart: 783.99,
            freqEnd: 783.99,
            delaySec: 0.075,
            durationSec: 0.14,
            gainPeak: 0.048,
            attackSec: 0.01,
          },
        ];
      case 'task-add':
        return [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 587.33,
            delaySec: 0,
            durationSec: 0.1,
            gainPeak: 0.044,
            attackSec: 0.009,
          },
        ];
      case 'delete':
        return [
          {
            wave: 'sine',
            freqStart: 310,
            freqEnd: 175,
            delaySec: 0,
            durationSec: 0.095,
            gainPeak: 0.04,
            attackSec: 0.008,
          },
        ];
      case 'theme-switch':
        return [
          {
            wave: 'sine',
            freqStart: 400,
            freqEnd: 560,
            delaySec: 0,
            durationSec: 0.11,
            gainPeak: 0.04,
            attackSec: 0.012,
          },
        ];
      case 'calendar-nav':
        return [
          {
            wave: 'sine',
            freqStart: 500,
            freqEnd: 380,
            delaySec: 0,
            durationSec: 0.055,
            gainPeak: 0.035,
            attackSec: 0.006,
          },
        ];
      case 'settings-save':
        return [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 440,
            delaySec: 0,
            durationSec: 0.08,
            gainPeak: 0.038,
            attackSec: 0.008,
          },
          {
            wave: 'sine',
            freqStart: 659.25,
            freqEnd: 659.25,
            delaySec: 0.065,
            durationSec: 0.11,
            gainPeak: 0.042,
            attackSec: 0.008,
          },
        ];
      case 'achievement':
        return [
          {
            wave: 'sine',
            freqStart: 659.25,
            freqEnd: 659.25,
            delaySec: 0,
            durationSec: 0.18,
            gainPeak: 0.048,
            attackSec: 0.015,
          },
          {
            wave: 'sine',
            freqStart: 987.77,
            freqEnd: 987.77,
            delaySec: 0.09,
            durationSec: 0.28,
            gainPeak: 0.052,
            attackSec: 0.018,
          },
        ];
    }
  }

  if (theme === 'soft-calm') {
    switch (effect) {
      case 'click':
        return [
          {
            wave: 'sine',
            freqStart: 360,
            freqEnd: 260,
            delaySec: 0,
            durationSec: 0.082,
            gainPeak: 0.038,
            attackSec: 0.014,
          },
        ];
      case 'tab':
        return [
          {
            wave: 'sine',
            freqStart: 392,
            freqEnd: 440,
            delaySec: 0,
            durationSec: 0.095,
            gainPeak: 0.038,
            attackSec: 0.016,
          },
        ];
      case 'modal-open':
        return [
          {
            wave: 'sine',
            freqStart: 329.63,
            freqEnd: 440,
            delaySec: 0,
            durationSec: 0.135,
            gainPeak: 0.042,
            attackSec: 0.022,
          },
        ];
      case 'modal-close':
        return [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 329.63,
            delaySec: 0,
            durationSec: 0.125,
            gainPeak: 0.038,
            attackSec: 0.018,
          },
        ];
      case 'dropdown-open':
        return [
          {
            wave: 'sine',
            freqStart: 415,
            freqEnd: 470,
            delaySec: 0,
            durationSec: 0.075,
            gainPeak: 0.035,
            attackSec: 0.014,
          },
        ];
      case 'select':
        return [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.09,
            gainPeak: 0.04,
            attackSec: 0.014,
          },
        ];
      case 'task-complete':
        return [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 440,
            delaySec: 0,
            durationSec: 0.14,
            gainPeak: 0.042,
            attackSec: 0.018,
          },
          {
            wave: 'sine',
            freqStart: 659.25,
            freqEnd: 659.25,
            delaySec: 0.09,
            durationSec: 0.22,
            gainPeak: 0.046,
            attackSec: 0.02,
          },
        ];
      case 'task-add':
        return [
          {
            wave: 'sine',
            freqStart: 392,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.13,
            gainPeak: 0.042,
            attackSec: 0.018,
          },
        ];
      case 'delete':
        return [
          {
            wave: 'sine',
            freqStart: 280,
            freqEnd: 190,
            delaySec: 0,
            durationSec: 0.12,
            gainPeak: 0.036,
            attackSec: 0.016,
          },
        ];
      case 'theme-switch':
        return [
          {
            wave: 'sine',
            freqStart: 349.23,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.15,
            gainPeak: 0.04,
            attackSec: 0.022,
          },
        ];
      case 'calendar-nav':
        return [
          {
            wave: 'sine',
            freqStart: 392,
            freqEnd: 349.23,
            delaySec: 0,
            durationSec: 0.075,
            gainPeak: 0.036,
            attackSec: 0.014,
          },
        ];
      case 'settings-save':
        return [
          {
            wave: 'sine',
            freqStart: 392,
            freqEnd: 392,
            delaySec: 0,
            durationSec: 0.11,
            gainPeak: 0.04,
            attackSec: 0.016,
          },
          {
            wave: 'sine',
            freqStart: 587.33,
            freqEnd: 587.33,
            delaySec: 0.08,
            durationSec: 0.16,
            gainPeak: 0.044,
            attackSec: 0.018,
          },
        ];
      case 'achievement':
        return [
          {
            wave: 'sine',
            freqStart: 523.25,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.22,
            gainPeak: 0.046,
            attackSec: 0.022,
          },
          {
            wave: 'sine',
            freqStart: 783.99,
            freqEnd: 783.99,
            delaySec: 0.11,
            durationSec: 0.34,
            gainPeak: 0.05,
            attackSec: 0.024,
          },
        ];
    }
  }

  if (theme === 'premium') {
    switch (effect) {
      case 'click':
        return [
          {
            wave: 'sine',
            freqStart: 520,
            freqEnd: 280,
            delaySec: 0,
            durationSec: CLICK_SOUND_DURATION_SEC,
            gainPeak: 0.044,
            attackSec: 0.007,
          },
        ];
      case 'tab':
        return [
          {
            wave: 'sine',
            freqStart: 587.33,
            freqEnd: 440,
            delaySec: 0,
            durationSec: 0.075,
            gainPeak: 0.044,
            attackSec: 0.008,
          },
        ];
      case 'modal-open':
        return [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 659.25,
            delaySec: 0,
            durationSec: 0.11,
            gainPeak: 0.046,
            attackSec: 0.01,
          },
          {
            wave: 'triangle',
            freqStart: 880,
            freqEnd: 1318.5,
            delaySec: 0.01,
            durationSec: 0.08,
            gainPeak: 0.014,
            attackSec: 0.01,
          },
        ];
      case 'modal-close':
        return [
          {
            wave: 'sine',
            freqStart: 620,
            freqEnd: 390,
            delaySec: 0,
            durationSec: 0.1,
            gainPeak: 0.042,
            attackSec: 0.009,
          },
        ];
      case 'dropdown-open':
        return [
          {
            wave: 'sine',
            freqStart: 660,
            freqEnd: 520,
            delaySec: 0,
            durationSec: 0.056,
            gainPeak: 0.04,
            attackSec: 0.006,
          },
        ];
      case 'select':
        return [
          {
            wave: 'sine',
            freqStart: 587.33,
            freqEnd: 783.99,
            delaySec: 0,
            durationSec: 0.075,
            gainPeak: 0.044,
            attackSec: 0.007,
          },
        ];
      case 'task-complete':
        return [
          {
            wave: 'sine',
            freqStart: 587.33,
            freqEnd: 587.33,
            delaySec: 0,
            durationSec: 0.1,
            gainPeak: 0.046,
            attackSec: 0.01,
          },
          {
            wave: 'sine',
            freqStart: 880,
            freqEnd: 880,
            delaySec: 0.07,
            durationSec: 0.18,
            gainPeak: 0.052,
            attackSec: 0.012,
          },
          {
            wave: 'triangle',
            freqStart: 1760,
            freqEnd: 1760,
            delaySec: 0.08,
            durationSec: 0.12,
            gainPeak: 0.014,
            attackSec: 0.01,
          },
        ];
      case 'task-add':
        return [
          {
            wave: 'sine',
            freqStart: 523.25,
            freqEnd: 659.25,
            delaySec: 0,
            durationSec: 0.1,
            gainPeak: 0.046,
            attackSec: 0.009,
          },
        ];
      case 'delete':
        return [
          {
            wave: 'sine',
            freqStart: 370,
            freqEnd: 210,
            delaySec: 0,
            durationSec: 0.098,
            gainPeak: 0.042,
            attackSec: 0.008,
          },
        ];
      case 'theme-switch':
        return [
          {
            wave: 'sine',
            freqStart: 493.88,
            freqEnd: 739.99,
            delaySec: 0,
            durationSec: 0.13,
            gainPeak: 0.044,
            attackSec: 0.014,
          },
        ];
      case 'calendar-nav':
        return [
          {
            wave: 'sine',
            freqStart: 560,
            freqEnd: 430,
            delaySec: 0,
            durationSec: 0.06,
            gainPeak: 0.038,
            attackSec: 0.006,
          },
        ];
      case 'settings-save':
        return [
          {
            wave: 'sine',
            freqStart: 523.25,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.085,
            gainPeak: 0.044,
            attackSec: 0.01,
          },
          {
            wave: 'sine',
            freqStart: 783.99,
            freqEnd: 783.99,
            delaySec: 0.07,
            durationSec: 0.15,
            gainPeak: 0.048,
            attackSec: 0.012,
          },
        ];
      case 'achievement':
        return [
          {
            wave: 'sine',
            freqStart: 783.99,
            freqEnd: 783.99,
            delaySec: 0,
            durationSec: 0.24,
            gainPeak: 0.055,
            attackSec: 0.025,
          },
          {
            wave: 'sine',
            freqStart: 1174.66,
            freqEnd: 1174.66,
            delaySec: 0.11,
            durationSec: 0.34,
            gainPeak: 0.058,
            attackSec: 0.025,
          },
        ];
    }
  }

  if (theme === 'playful') {
    switch (effect) {
      case 'click':
        return [
          {
            wave: 'triangle',
            freqStart: 480,
            freqEnd: 720,
            delaySec: 0,
            durationSec: 0.064,
            gainPeak: 0.044,
            attackSec: 0.005,
          },
        ];
      case 'tab':
        return [
          {
            wave: 'triangle',
            freqStart: 523.25,
            freqEnd: 698.46,
            delaySec: 0,
            durationSec: 0.078,
            gainPeak: 0.045,
            attackSec: 0.006,
          },
        ];
      case 'modal-open':
        return [
          {
            wave: 'triangle',
            freqStart: 440,
            freqEnd: 659.25,
            delaySec: 0,
            durationSec: 0.08,
            gainPeak: 0.046,
            attackSec: 0.007,
          },
          {
            wave: 'sine',
            freqStart: 659.25,
            freqEnd: 880,
            delaySec: 0.055,
            durationSec: 0.09,
            gainPeak: 0.046,
            attackSec: 0.007,
          },
        ];
      case 'modal-close':
        return [
          {
            wave: 'triangle',
            freqStart: 720,
            freqEnd: 460,
            delaySec: 0,
            durationSec: 0.09,
            gainPeak: 0.042,
            attackSec: 0.007,
          },
        ];
      case 'dropdown-open':
        return [
          {
            wave: 'triangle',
            freqStart: 580,
            freqEnd: 790,
            delaySec: 0,
            durationSec: 0.058,
            gainPeak: 0.04,
            attackSec: 0.005,
          },
        ];
      case 'select':
        return [
          {
            wave: 'triangle',
            freqStart: 620,
            freqEnd: 930,
            delaySec: 0,
            durationSec: 0.07,
            gainPeak: 0.044,
            attackSec: 0.006,
          },
        ];
      case 'task-complete':
        return [
          {
            wave: 'triangle',
            freqStart: 523.25,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.08,
            gainPeak: 0.048,
            attackSec: 0.007,
          },
          {
            wave: 'triangle',
            freqStart: 659.25,
            freqEnd: 659.25,
            delaySec: 0.06,
            durationSec: 0.09,
            gainPeak: 0.05,
            attackSec: 0.007,
          },
          {
            wave: 'sine',
            freqStart: 1046.5,
            freqEnd: 1046.5,
            delaySec: 0.12,
            durationSec: 0.14,
            gainPeak: 0.052,
            attackSec: 0.008,
          },
        ];
      case 'task-add':
        return [
          {
            wave: 'triangle',
            freqStart: 493.88,
            freqEnd: 783.99,
            delaySec: 0,
            durationSec: 0.095,
            gainPeak: 0.048,
            attackSec: 0.006,
          },
        ];
      case 'delete':
        return [
          {
            wave: 'triangle',
            freqStart: 460,
            freqEnd: 230,
            delaySec: 0,
            durationSec: 0.095,
            gainPeak: 0.042,
            attackSec: 0.006,
          },
        ];
      case 'theme-switch':
        return [
          {
            wave: 'triangle',
            freqStart: 587.33,
            freqEnd: 880,
            delaySec: 0,
            durationSec: 0.11,
            gainPeak: 0.045,
            attackSec: 0.008,
          },
        ];
      case 'calendar-nav':
        return [
          {
            wave: 'triangle',
            freqStart: 550,
            freqEnd: 690,
            delaySec: 0,
            durationSec: 0.058,
            gainPeak: 0.04,
            attackSec: 0.005,
          },
        ];
      case 'settings-save':
        return [
          {
            wave: 'triangle',
            freqStart: 587.33,
            freqEnd: 587.33,
            delaySec: 0,
            durationSec: 0.075,
            gainPeak: 0.046,
            attackSec: 0.007,
          },
          {
            wave: 'sine',
            freqStart: 880,
            freqEnd: 880,
            delaySec: 0.06,
            durationSec: 0.12,
            gainPeak: 0.05,
            attackSec: 0.008,
          },
        ];
      case 'achievement':
        return [
          {
            wave: 'triangle',
            freqStart: 523.25,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.12,
            gainPeak: 0.052,
            attackSec: 0.01,
          },
          {
            wave: 'triangle',
            freqStart: 659.25,
            freqEnd: 659.25,
            delaySec: 0.08,
            durationSec: 0.14,
            gainPeak: 0.054,
            attackSec: 0.01,
          },
          {
            wave: 'sine',
            freqStart: 1046.5,
            freqEnd: 1046.5,
            delaySec: 0.16,
            durationSec: 0.28,
            gainPeak: 0.058,
            attackSec: 0.012,
          },
        ];
    }
  }

  // Digital — crisp futuristic electronic pulses
  switch (effect) {
    case 'click':
      return [
        {
          wave: 'triangle',
          freqStart: 980,
          freqEnd: 620,
          delaySec: 0,
          durationSec: 0.048,
          gainPeak: 0.04,
          attackSec: 0.003,
        },
      ];
    case 'tab':
      return [
        {
          wave: 'triangle',
          freqStart: 880,
          freqEnd: 1320,
          delaySec: 0,
          durationSec: 0.065,
          gainPeak: 0.042,
          attackSec: 0.004,
        },
      ];
    case 'modal-open':
      return [
        {
          wave: 'sine',
          freqStart: 660,
          freqEnd: 1320,
          delaySec: 0,
          durationSec: 0.095,
          gainPeak: 0.044,
          attackSec: 0.005,
        },
      ];
    case 'modal-close':
      return [
        {
          wave: 'sine',
          freqStart: 1180,
          freqEnd: 590,
          delaySec: 0,
          durationSec: 0.088,
          gainPeak: 0.04,
          attackSec: 0.004,
        },
      ];
    case 'dropdown-open':
      return [
        {
          wave: 'triangle',
          freqStart: 1100,
          freqEnd: 880,
          delaySec: 0,
          durationSec: 0.045,
          gainPeak: 0.036,
          attackSec: 0.003,
        },
      ];
    case 'select':
      return [
        {
          wave: 'triangle',
          freqStart: 960,
          freqEnd: 1440,
          delaySec: 0,
          durationSec: 0.06,
          gainPeak: 0.042,
          attackSec: 0.004,
        },
      ];
    case 'task-complete':
      return [
        {
          wave: 'triangle',
          freqStart: 880,
          freqEnd: 880,
          delaySec: 0,
          durationSec: 0.068,
          gainPeak: 0.046,
          attackSec: 0.004,
        },
        {
          wave: 'sine',
          freqStart: 1760,
          freqEnd: 1760,
          delaySec: 0.058,
          durationSec: 0.14,
          gainPeak: 0.048,
          attackSec: 0.005,
        },
      ];
    case 'task-add':
      return [
        {
          wave: 'triangle',
          freqStart: 740,
          freqEnd: 1480,
          delaySec: 0,
          durationSec: 0.085,
          gainPeak: 0.044,
          attackSec: 0.004,
        },
      ];
    case 'delete':
      return [
        {
          wave: 'triangle',
          freqStart: 540,
          freqEnd: 240,
          delaySec: 0,
          durationSec: 0.085,
          gainPeak: 0.042,
          attackSec: 0.004,
        },
      ];
    case 'theme-switch':
      return [
        {
          wave: 'sine',
          freqStart: 784,
          freqEnd: 1568,
          delaySec: 0,
          durationSec: 0.11,
          gainPeak: 0.042,
          attackSec: 0.006,
        },
      ];
    case 'calendar-nav':
      return [
        {
          wave: 'triangle',
          freqStart: 1046,
          freqEnd: 784,
          delaySec: 0,
          durationSec: 0.05,
          gainPeak: 0.038,
          attackSec: 0.003,
        },
      ];
    case 'settings-save':
      return [
        {
          wave: 'triangle',
          freqStart: 880,
          freqEnd: 880,
          delaySec: 0,
          durationSec: 0.065,
          gainPeak: 0.042,
          attackSec: 0.004,
        },
        {
          wave: 'sine',
          freqStart: 1318.5,
          freqEnd: 1318.5,
          delaySec: 0.055,
          durationSec: 0.12,
          gainPeak: 0.046,
          attackSec: 0.004,
        },
      ];
    case 'achievement':
      return [
        {
          wave: 'triangle',
          freqStart: 880,
          freqEnd: 880,
          delaySec: 0,
          durationSec: 0.12,
          gainPeak: 0.05,
          attackSec: 0.005,
        },
        {
          wave: 'sine',
          freqStart: 1318.5,
          freqEnd: 1318.5,
          delaySec: 0.08,
          durationSec: 0.24,
          gainPeak: 0.054,
          attackSec: 0.005,
        },
      ];
  }
}

/**
 * Synthesizes an original ~2.05s Liquid Glass chime using Web Audio API:
 * pure sine & soft shimmer partials with smooth exponential fade-in/out and volume scaling.
 */
function scheduleLiquidGlassChime(ctx: AudioContext, volumeScale: number): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, 0.11 * volumeScale),
    now + 0.08,
  );
  master.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, 0.075 * volumeScale),
    now + 0.85,
  );
  master.gain.exponentialRampToValueAtTime(0.0001, now + 2.08);
  master.connect(ctx.destination);

  const notes: ReadonlyArray<{
    freq: number;
    start: number;
    duration: number;
    gain: number;
  }> = [
    { freq: 523.25, start: 0.0, duration: 1.45, gain: 0.34 },
    { freq: 659.25, start: 0.14, duration: 1.5, gain: 0.28 },
    { freq: 783.99, start: 0.28, duration: 1.55, gain: 0.25 },
    { freq: 987.77, start: 0.44, duration: 1.5, gain: 0.2 },
    { freq: 1174.66, start: 0.62, duration: 1.42, gain: 0.16 },
  ];

  for (const note of notes) {
    const t0 = now + note.start;
    const tEnd = t0 + note.duration;

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(note.freq, t0);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(note.freq * 2, t0);

    const carrierGain = ctx.createGain();
    carrierGain.gain.setValueAtTime(0.0001, t0);
    carrierGain.gain.exponentialRampToValueAtTime(note.gain, t0 + 0.045);
    carrierGain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.0001, t0);
    harmonicGain.gain.exponentialRampToValueAtTime(note.gain * 0.12, t0 + 0.03);
    harmonicGain.gain.exponentialRampToValueAtTime(
      0.0001,
      t0 + note.duration * 0.55,
    );

    carrier.connect(carrierGain);
    harmonic.connect(harmonicGain);
    carrierGain.connect(master);
    harmonicGain.connect(master);

    carrier.start(t0);
    harmonic.start(t0);
    carrier.stop(tEnd + 0.02);
    harmonic.stop(t0 + note.duration * 0.6);
  }
}

export async function playWelcomeSound(
  preference: SoundPreference,
  options?: { forceReplay?: boolean; nowMs?: number },
): Promise<WelcomePlaybackResult> {
  const volumeScale = volumeToGainScale(resolveSoundVolume(preference.volume));
  if (!preference.enabled || volumeScale <= 0) {
    return { status: 'skipped' };
  }
  if (!options?.forceReplay && !shouldPlayWelcomeSound(preference)) {
    return { status: 'skipped' };
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    return { status: 'unsupported' };
  }

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if ((ctx.state as string) !== 'running') {
      return { status: 'blocked' };
    }

    scheduleLiquidGlassChime(ctx, volumeScale);
    playedThisEntry = true;
    lastWelcomePlayedMs = options?.nowMs ?? Date.now();
    return { status: 'played' };
  } catch {
    return { status: 'blocked' };
  }
}

function stopActiveInteractionHandles(ctx: AudioContext): void {
  for (const handle of activeEffectHandles) {
    try {
      handle.gain.gain.cancelScheduledValues(ctx.currentTime);
      handle.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    } catch {
      // Ignore cleanup errors on closed contexts
    }
    try {
      handle.osc.stop(ctx.currentTime + 0.005);
    } catch {
      // Ignore if already stopped
    }
  }
  activeEffectHandles = [];
}

function scheduleSoundProfile(
  ctx: AudioContext,
  steps: readonly SoundToneStep[],
  volumeScale: number,
): void {
  stopActiveInteractionHandles(ctx);
  const now = ctx.currentTime;
  const spawned: ActiveAudioHandle[] = [];

  for (const step of steps) {
    const t0 = now + step.delaySec;
    const tEnd = t0 + step.durationSec;

    const osc = ctx.createOscillator();
    osc.type = step.wave;
    osc.frequency.setValueAtTime(step.freqStart, t0);
    if (step.freqEnd !== step.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, step.freqEnd),
        tEnd,
      );
    }

    const peak = Math.max(0.0002, step.gainPeak * volumeScale);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + step.attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    osc.stop(tEnd + 0.006);
    spawned.push({ osc, gain });
  }

  activeEffectHandles = spawned;
}

/**
 * Core reusable interaction sound dispatcher used across all LUMINCA components:
 * supports 13 semantic interaction kinds, 5 themes, volume scaling, and overlap prevention.
 */
export async function playInteractionSound(
  preference: SoundPreference,
  effect: SoundEffectKind = 'click',
  options?: { nowMs?: number; bypassCooldown?: boolean; bypassEnabled?: boolean },
): Promise<ClickPlaybackResult> {
  const volumeScale = volumeToGainScale(resolveSoundVolume(preference.volume));
  if ((!options?.bypassEnabled && !preference.enabled) || volumeScale <= 0) {
    return { status: 'skipped' };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const isPriorityEvent =
    effect === 'achievement' ||
    effect === 'task-complete' ||
    effect === 'settings-save' ||
    Boolean(options?.bypassCooldown);

  // Do not fire low-priority clicks directly atop the startup welcome chime
  if (
    !isPriorityEvent &&
    nowMs - lastWelcomePlayedMs < WELCOME_CLICK_SUPPRESSION_MS
  ) {
    return { status: 'throttled' };
  }

  // Rate-limit rapid repetitive clicks to prevent overlapping audio noise
  if (
    !isPriorityEvent &&
    nowMs - lastClickPlayedMs < CLICK_SOUND_MIN_INTERVAL_MS
  ) {
    return { status: 'throttled' };
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    return { status: 'unsupported' };
  }

  lastClickPlayedMs = nowMs;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if ((ctx.state as string) !== 'running') {
      return { status: 'blocked' };
    }

    const theme = resolveSoundTheme(preference.theme);
    const steps = getSoundThemeProfile(theme, effect);
    scheduleSoundProfile(ctx, steps, volumeScale);
    return { status: 'played' };
  } catch {
    return { status: 'blocked' };
  }
}

export async function playClickSound(
  preference: SoundPreference,
  nowMs = Date.now(),
): Promise<ClickPlaybackResult> {
  return playInteractionSound(preference, 'click', { nowMs });
}

export async function playRewardUnlockSound(
  preference: SoundPreference,
): Promise<WelcomePlaybackResult> {
  const res = await playInteractionSound(preference, 'achievement', {
    bypassCooldown: true,
  });
  if (res.status === 'played') return { status: 'played' };
  if (res.status === 'unsupported') return { status: 'unsupported' };
  if (res.status === 'blocked') return { status: 'blocked' };
  return { status: 'skipped' };
}

/**
 * Plays a preview sound inside Settings even if interactive sound is still toggled OFF,
 * respecting slider volume and selected theme immediately.
 */
export async function playSoundPreview(
  themeId: SoundThemeId,
  volume: number,
  effect: SoundEffectKind = 'task-complete',
): Promise<ClickPlaybackResult> {
  const effectiveVolume = resolveSoundVolume(volume);
  return playInteractionSound(
    {
      enabled: true,
      welcomeDisabled: false,
      theme: themeId,
      volume: effectiveVolume > 0 ? effectiveVolume : DEFAULT_SOUND_VOLUME,
    },
    effect,
    { bypassCooldown: true, bypassEnabled: true },
  );
}

// ---------------------------------------------------------------------------
// 10 Custom Task Timer Alarm Sounds & Looping Playback Controller
// ---------------------------------------------------------------------------

export function resolveAlarmSound(alarmId?: string | null): AlarmSoundId {
  if (alarmId && ALARM_SOUNDS.some((item) => item.id === alarmId)) {
    return alarmId as AlarmSoundId;
  }
  return DEFAULT_ALARM_SOUND;
}

export function resolveAlarmVolume(volume?: number): number {
  if (typeof volume !== 'number' || !Number.isFinite(volume)) {
    return DEFAULT_ALARM_VOLUME;
  }
  return Math.max(0, Math.min(100, Math.round(volume)));
}

export function isTimerAlarmEnabled(preference: SoundPreference): boolean {
  return preference.alarmEnabled !== false;
}

export function shouldPlayTaskAlarm(preference: SoundPreference): boolean {
  return (
    isTimerAlarmEnabled(preference) &&
    resolveAlarmVolume(preference.alarmVolume) > 0
  );
}

export function getAlarmSoundDefinition(
  alarmId?: string | null,
): AlarmSoundDefinition {
  const resolved = resolveAlarmSound(alarmId);
  return (
    ALARM_SOUNDS.find((item) => item.id === resolved) ?? ALARM_SOUNDS[0]
  );
}

export interface AlarmSoundProfile {
  cycleDurationMs: number;
  steps: readonly SoundToneStep[];
}

export function getAlarmSoundProfile(alarmId: AlarmSoundId): AlarmSoundProfile {
  const resolved = resolveAlarmSound(alarmId);

  switch (resolved) {
    case 'gentle-bell':
      return {
        cycleDurationMs: 1950,
        steps: [
          {
            wave: 'sine',
            freqStart: 739.99, // F#5 fundamental
            freqEnd: 739.99,
            delaySec: 0,
            durationSec: 0.85,
            gainPeak: 0.16,
            attackSec: 0.014,
          },
          {
            wave: 'sine',
            freqStart: 1479.98, // octave bell shimmer
            freqEnd: 1479.98,
            delaySec: 0,
            durationSec: 0.55,
            gainPeak: 0.07,
            attackSec: 0.01,
          },
          {
            wave: 'sine',
            freqStart: 2217.46, // bright partial transient
            freqEnd: 2217.46,
            delaySec: 0,
            durationSec: 0.25,
            gainPeak: 0.03,
            attackSec: 0.008,
          },
          {
            wave: 'sine',
            freqStart: 987.77, // B5 second gentle ring
            freqEnd: 987.77,
            delaySec: 0.72,
            durationSec: 0.88,
            gainPeak: 0.13,
            attackSec: 0.015,
          },
        ],
      };

    case 'soft-chime':
      return {
        cycleDurationMs: 2100,
        steps: [
          {
            wave: 'sine',
            freqStart: 523.25, // C5
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.6,
            gainPeak: 0.12,
            attackSec: 0.025,
          },
          {
            wave: 'triangle',
            freqStart: 659.25, // E5
            freqEnd: 659.25,
            delaySec: 0.18,
            durationSec: 0.62,
            gainPeak: 0.11,
            attackSec: 0.025,
          },
          {
            wave: 'sine',
            freqStart: 783.99, // G5
            freqEnd: 783.99,
            delaySec: 0.36,
            durationSec: 0.65,
            gainPeak: 0.12,
            attackSec: 0.025,
          },
          {
            wave: 'sine',
            freqStart: 987.77, // B5
            freqEnd: 987.77,
            delaySec: 0.54,
            durationSec: 0.72,
            gainPeak: 0.11,
            attackSec: 0.03,
          },
          {
            wave: 'triangle',
            freqStart: 1174.66, // D6
            freqEnd: 1174.66,
            delaySec: 0.74,
            durationSec: 0.82,
            gainPeak: 0.08,
            attackSec: 0.03,
          },
        ],
      };

    case 'digital-beep':
      return {
        cycleDurationMs: 1450,
        steps: [0, 0.13, 0.26, 0.62, 0.75, 0.88].map((delaySec) => ({
          wave: 'square' as const,
          freqStart: 2350,
          freqEnd: 2350,
          delaySec,
          durationSec: 0.068,
          gainPeak: 0.08,
          attackSec: 0.004,
        })),
      };

    case 'classic-alarm':
      return {
        cycleDurationMs: 1350,
        steps: [
          {
            wave: 'sawtooth',
            freqStart: 980,
            freqEnd: 980,
            delaySec: 0,
            durationSec: 0.13,
            gainPeak: 0.095,
            attackSec: 0.006,
          },
          {
            wave: 'square',
            freqStart: 740,
            freqEnd: 740,
            delaySec: 0.14,
            durationSec: 0.13,
            gainPeak: 0.085,
            attackSec: 0.006,
          },
          {
            wave: 'sawtooth',
            freqStart: 980,
            freqEnd: 980,
            delaySec: 0.28,
            durationSec: 0.13,
            gainPeak: 0.095,
            attackSec: 0.006,
          },
          {
            wave: 'square',
            freqStart: 740,
            freqEnd: 740,
            delaySec: 0.42,
            durationSec: 0.13,
            gainPeak: 0.085,
            attackSec: 0.006,
          },
          {
            wave: 'sawtooth',
            freqStart: 980,
            freqEnd: 980,
            delaySec: 0.56,
            durationSec: 0.16,
            gainPeak: 0.095,
            attackSec: 0.006,
          },
        ],
      };

    case 'glass-bell':
      return {
        cycleDurationMs: 1900,
        steps: [
          {
            wave: 'sine',
            freqStart: 1760,
            freqEnd: 1760,
            delaySec: 0,
            durationSec: 0.95,
            gainPeak: 0.11,
            attackSec: 0.005,
          },
          {
            wave: 'sine',
            freqStart: 2637.02,
            freqEnd: 2637.02,
            delaySec: 0,
            durationSec: 0.68,
            gainPeak: 0.065,
            attackSec: 0.004,
          },
          {
            wave: 'sine',
            freqStart: 3951.07,
            freqEnd: 3951.07,
            delaySec: 0.01,
            durationSec: 0.4,
            gainPeak: 0.032,
            attackSec: 0.004,
          },
          {
            wave: 'sine',
            freqStart: 2093,
            freqEnd: 2093,
            delaySec: 0.52,
            durationSec: 0.9,
            gainPeak: 0.1,
            attackSec: 0.005,
          },
          {
            wave: 'sine',
            freqStart: 3135.96,
            freqEnd: 3135.96,
            delaySec: 0.52,
            durationSec: 0.55,
            gainPeak: 0.05,
            attackSec: 0.004,
          },
        ],
      };

    case 'piano-notes':
      return {
        cycleDurationMs: 2050,
        steps: [
          {
            wave: 'triangle',
            freqStart: 261.63, // C4
            freqEnd: 261.63,
            delaySec: 0,
            durationSec: 0.62,
            gainPeak: 0.15,
            attackSec: 0.009,
          },
          {
            wave: 'sine',
            freqStart: 523.25,
            freqEnd: 523.25,
            delaySec: 0,
            durationSec: 0.48,
            gainPeak: 0.07,
            attackSec: 0.008,
          },
          {
            wave: 'triangle',
            freqStart: 329.63, // E4
            freqEnd: 329.63,
            delaySec: 0.24,
            durationSec: 0.58,
            gainPeak: 0.14,
            attackSec: 0.009,
          },
          {
            wave: 'triangle',
            freqStart: 392.0, // G4
            freqEnd: 392.0,
            delaySec: 0.48,
            durationSec: 0.62,
            gainPeak: 0.14,
            attackSec: 0.009,
          },
          {
            wave: 'triangle',
            freqStart: 523.25, // C5 resolution
            freqEnd: 523.25,
            delaySec: 0.76,
            durationSec: 0.86,
            gainPeak: 0.15,
            attackSec: 0.01,
          },
          {
            wave: 'sine',
            freqStart: 659.25, // E5 warm octave bloom
            freqEnd: 659.25,
            delaySec: 0.76,
            durationSec: 0.75,
            gainPeak: 0.07,
            attackSec: 0.012,
          },
        ],
      };

    case 'notification-pulse':
      return {
        cycleDurationMs: 1650,
        steps: [
          {
            wave: 'sine',
            freqStart: 440,
            freqEnd: 659.25,
            delaySec: 0,
            durationSec: 0.24,
            gainPeak: 0.14,
            attackSec: 0.018,
          },
          {
            wave: 'sine',
            freqStart: 659.25,
            freqEnd: 880,
            delaySec: 0.34,
            durationSec: 0.22,
            gainPeak: 0.15,
            attackSec: 0.015,
          },
          {
            wave: 'triangle',
            freqStart: 880,
            freqEnd: 880,
            delaySec: 0.66,
            durationSec: 0.26,
            gainPeak: 0.11,
            attackSec: 0.016,
          },
        ],
      };

    case 'soft-morning-tone':
      return {
        cycleDurationMs: 2350,
        steps: [
          {
            wave: 'sine',
            freqStart: 293.66, // D4
            freqEnd: 293.66,
            delaySec: 0,
            durationSec: 0.78,
            gainPeak: 0.12,
            attackSec: 0.06,
          },
          {
            wave: 'sine',
            freqStart: 369.99, // F#4
            freqEnd: 369.99,
            delaySec: 0.24,
            durationSec: 0.78,
            gainPeak: 0.12,
            attackSec: 0.06,
          },
          {
            wave: 'sine',
            freqStart: 440.0, // A4
            freqEnd: 440.0,
            delaySec: 0.48,
            durationSec: 0.82,
            gainPeak: 0.13,
            attackSec: 0.06,
          },
          {
            wave: 'sine',
            freqStart: 587.33, // D5
            freqEnd: 587.33,
            delaySec: 0.74,
            durationSec: 0.92,
            gainPeak: 0.14,
            attackSec: 0.065,
          },
          {
            wave: 'triangle',
            freqStart: 739.99, // F#5 sunrise glow
            freqEnd: 739.99,
            delaySec: 1.02,
            durationSec: 0.95,
            gainPeak: 0.08,
            attackSec: 0.065,
          },
        ],
      };

    case 'futuristic-alert':
      return {
        cycleDurationMs: 1750,
        steps: [
          {
            wave: 'triangle',
            freqStart: 420,
            freqEnd: 1260,
            delaySec: 0,
            durationSec: 0.22,
            gainPeak: 0.13,
            attackSec: 0.01,
          },
          {
            wave: 'sine',
            freqStart: 1180,
            freqEnd: 1180,
            delaySec: 0.26,
            durationSec: 0.22,
            gainPeak: 0.12,
            attackSec: 0.008,
          },
          {
            wave: 'sine',
            freqStart: 1770,
            freqEnd: 1770,
            delaySec: 0.26,
            durationSec: 0.22,
            gainPeak: 0.06,
            attackSec: 0.008,
          },
          {
            wave: 'sawtooth',
            freqStart: 1020,
            freqEnd: 540,
            delaySec: 0.58,
            durationSec: 0.26,
            gainPeak: 0.075,
            attackSec: 0.01,
          },
        ],
      };

    case 'calm-reminder':
      return {
        cycleDurationMs: 2300,
        steps: [
          {
            wave: 'sine',
            freqStart: 392.0, // G4 singing bowl root
            freqEnd: 392.0,
            delaySec: 0,
            durationSec: 1.15,
            gainPeak: 0.13,
            attackSec: 0.08,
          },
          {
            wave: 'sine',
            freqStart: 587.33, // D5 warm fifth
            freqEnd: 587.33,
            delaySec: 0.04,
            durationSec: 1.05,
            gainPeak: 0.09,
            attackSec: 0.08,
          },
          {
            wave: 'sine',
            freqStart: 783.99, // G5 gentle breath overtone
            freqEnd: 783.99,
            delaySec: 0.85,
            durationSec: 1.05,
            gainPeak: 0.095,
            attackSec: 0.07,
          },
        ],
      };
  }
}

function clearAlarmTimers(): void {
  if (typeof window !== 'undefined') {
    if (activeAlarmLoopTimer !== null) {
      window.clearInterval(activeAlarmLoopTimer);
      activeAlarmLoopTimer = null;
    }
    if (activeAlarmMaxTimer !== null) {
      window.clearTimeout(activeAlarmMaxTimer);
      activeAlarmMaxTimer = null;
    }
  }
}

function stopActiveAlarmHandles(ctx: AudioContext | null): void {
  for (const handle of activeAlarmHandles) {
    try {
      if (ctx) {
        handle.gain.gain.cancelScheduledValues(ctx.currentTime);
        handle.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      }
    } catch {
      // Ignore cleanup errors
    }
    try {
      if (ctx) {
        handle.osc.stop(ctx.currentTime + 0.005);
      } else {
        handle.osc.stop();
      }
    } catch {
      // Ignore if already stopped
    }
  }
  activeAlarmHandles = [];
}

function scheduleAlarmPattern(
  ctx: AudioContext,
  steps: readonly SoundToneStep[],
  volumeScale: number,
): void {
  stopActiveAlarmHandles(ctx);
  const now = ctx.currentTime;
  const spawned: ActiveAudioHandle[] = [];

  for (const step of steps) {
    const t0 = now + step.delaySec;
    const tEnd = t0 + step.durationSec;

    const osc = ctx.createOscillator();
    osc.type = step.wave;
    osc.frequency.setValueAtTime(step.freqStart, t0);
    if (step.freqEnd !== step.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, step.freqEnd),
        tEnd,
      );
    }

    const peak = Math.max(0.0002, step.gainPeak * volumeScale);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + step.attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    osc.stop(tEnd + 0.01);
    spawned.push({ osc, gain });
  }

  activeAlarmHandles = spawned;
}

export function getAlarmPlaybackState(): AlarmPlaybackState {
  return alarmPlaybackState;
}

export function subscribeAlarmPlaybackState(
  listener: () => void,
): () => void {
  alarmPlaybackListeners.add(listener);
  return () => {
    alarmPlaybackListeners.delete(listener);
  };
}

export function stopAllAlarmPlayback(): void {
  clearAlarmTimers();
  stopActiveAlarmHandles(sharedAudioContext);
  if (
    alarmPlaybackState.mode !== 'idle' ||
    alarmPlaybackState.alarmId !== null ||
    alarmPlaybackState.taskId !== null
  ) {
    alarmPlaybackState = { mode: 'idle', alarmId: null, taskId: null };
    notifyAlarmPlaybackListeners();
  }
}

export function stopAlarmPreview(): void {
  if (alarmPlaybackState.mode === 'preview') {
    stopAllAlarmPlayback();
  }
}

export function stopTaskAlarm(): void {
  stopAllAlarmPlayback();
}

async function startLoopingAlarm(
  alarmId: AlarmSoundId,
  volume: number,
  mode: 'preview' | 'alarm',
  taskId: string | null,
  maxDurationMs: number,
): Promise<WelcomePlaybackResult> {
  const effectiveVolume = resolveAlarmVolume(volume);
  const volumeScale = volumeToGainScale(effectiveVolume);
  if (volumeScale <= 0) {
    return { status: 'skipped' };
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    return { status: 'unsupported' };
  }

  stopAllAlarmPlayback();

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if ((ctx.state as string) !== 'running') {
      return { status: 'blocked' };
    }

    const profile = getAlarmSoundProfile(alarmId);
    scheduleAlarmPattern(ctx, profile.steps, volumeScale);

    alarmPlaybackState = {
      mode,
      alarmId: resolveAlarmSound(alarmId),
      taskId,
    };
    notifyAlarmPlaybackListeners();

    if (typeof window !== 'undefined') {
      activeAlarmLoopTimer = window.setInterval(() => {
        if (!sharedAudioContext || (sharedAudioContext.state as string) !== 'running') {
          return;
        }
        scheduleAlarmPattern(sharedAudioContext, profile.steps, volumeScale);
      }, profile.cycleDurationMs);

      const safeCap = Math.max(1000, Math.min(MAX_ALARM_PLAYBACK_DURATION_MS, maxDurationMs));
      activeAlarmMaxTimer = window.setTimeout(() => {
        stopAllAlarmPlayback();
      }, safeCap);
    }

    return { status: 'played' };
  } catch {
    stopAllAlarmPlayback();
    return { status: 'blocked' };
  }
}

/**
 * Plays a live preview of one of the 10 alarm sounds (loops briefly up to 10s
 * or until the user clicks Stop Preview).
 */
export async function playAlarmPreview(
  alarmId: AlarmSoundId,
  volume = DEFAULT_ALARM_VOLUME,
  options?: { maxDurationMs?: number },
): Promise<WelcomePlaybackResult> {
  const effectiveVolume = resolveAlarmVolume(volume);
  return startLoopingAlarm(
    resolveAlarmSound(alarmId),
    effectiveVolume > 0 ? effectiveVolume : DEFAULT_ALARM_VOLUME,
    'preview',
    null,
    options?.maxDurationMs ?? 10_000,
  );
}

/**
 * Plays the selected alarm sound continuously until the user stops it or the
 * safety maximum duration (60s) is reached. Respects global alarm ON/OFF and
 * independent alarm volume, and is NOT disabled when ordinary UI click sounds are OFF.
 */
export async function playTaskAlarm(
  alarmId: AlarmSoundId,
  preference: SoundPreference,
  taskId?: string,
  options?: { maxDurationMs?: number },
): Promise<WelcomePlaybackResult> {
  if (!shouldPlayTaskAlarm(preference)) {
    return { status: 'skipped' };
  }
  const effectiveVolume = resolveAlarmVolume(preference.alarmVolume);
  return startLoopingAlarm(
    resolveAlarmSound(alarmId),
    effectiveVolume,
    'alarm',
    taskId ?? null,
    options?.maxDurationMs ?? MAX_ALARM_PLAYBACK_DURATION_MS,
  );
}
