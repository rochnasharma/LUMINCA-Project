import type { SoundPreference } from '../types/study.ts';

export const DEFAULT_SOUND_PREFERENCE: SoundPreference = {
  enabled: true,
  welcomeDisabled: false,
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

let sharedAudioContext: AudioContext | null = null;
let playedThisEntry = false;
let lastWelcomePlayedMs = -Infinity;
let lastClickPlayedMs = -Infinity;
let activeClickOscillator: OscillatorNode | null = null;
let activeClickGain: GainNode | null = null;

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

export function shouldPlayWelcomeSound(
  preference: SoundPreference,
  alreadyPlayed = playedThisEntry,
): boolean {
  return preference.enabled && !preference.welcomeDisabled && !alreadyPlayed;
}

export function resetWelcomeSoundSessionForTests(): void {
  playedThisEntry = false;
  sharedAudioContext = null;
  lastWelcomePlayedMs = -Infinity;
  lastClickPlayedMs = -Infinity;
  activeClickOscillator = null;
  activeClickGain = null;
}

export function hasPlayedWelcomeSoundThisEntry(): boolean {
  return playedThisEntry;
}

/**
 * Synthesizes an original ~2.05s Liquid Glass chime using Web Audio API:
 * pure sine & soft shimmer partials with smooth exponential fade-in/out and no harsh peaks.
 */
function scheduleLiquidGlassChime(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
  master.gain.exponentialRampToValueAtTime(0.075, now + 0.85);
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
  if (!preference.enabled) {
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

    scheduleLiquidGlassChime(ctx);
    playedThisEntry = true;
    lastWelcomePlayedMs = options?.nowMs ?? Date.now();
    return { status: 'played' };
  } catch {
    return { status: 'blocked' };
  }
}

function stopActiveClickTone(ctx: AudioContext): void {
  if (activeClickGain) {
    try {
      activeClickGain.gain.cancelScheduledValues(ctx.currentTime);
      activeClickGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    } catch {
      // Ignore cleanup errors on closed contexts
    }
    activeClickGain = null;
  }
  if (activeClickOscillator) {
    try {
      activeClickOscillator.stop(ctx.currentTime + 0.005);
    } catch {
      // Ignore if already stopped
    }
    activeClickOscillator = null;
  }
}

/**
 * Synthesizes a subtle ~68ms damped glass tap (warm, low amplitude, smooth attack/release)
 * with rate limiting and prior-tone cancellation to prevent rapid-click overlap.
 */
export async function playClickSound(
  preference: SoundPreference,
  nowMs = Date.now(),
): Promise<ClickPlaybackResult> {
  if (!preference.enabled) {
    return { status: 'skipped' };
  }

  // Do not fire immediately atop the ~2s welcome entrance gesture
  if (nowMs - lastWelcomePlayedMs < WELCOME_CLICK_SUPPRESSION_MS) {
    return { status: 'throttled' };
  }

  // Prevent overlapping clicks on rapid clicking
  if (nowMs - lastClickPlayedMs < CLICK_SOUND_MIN_INTERVAL_MS) {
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

    stopActiveClickTone(ctx);

    const t0 = ctx.currentTime;
    const tEnd = t0 + CLICK_SOUND_DURATION_SEC;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t0);
    osc.frequency.exponentialRampToValueAtTime(280, tEnd);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.042, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    osc.stop(tEnd + 0.004);

    activeClickOscillator = osc;
    activeClickGain = gain;

    return { status: 'played' };
  } catch {
    return { status: 'blocked' };
  }
}

/**
 * Gentle ~450ms two-note upward glass interval played when a new achievement unlocks.
 */
export async function playRewardUnlockSound(
  preference: SoundPreference,
): Promise<WelcomePlaybackResult> {
  if (!preference.enabled) {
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

    const now = ctx.currentTime;
    const tones: ReadonlyArray<{ freq: number; start: number; duration: number }> = [
      { freq: 783.99, start: 0, duration: 0.24 }, // G5
      { freq: 1174.66, start: 0.11, duration: 0.34 }, // D6
    ];

    for (const tone of tones) {
      const t0 = now + tone.start;
      const tEnd = t0 + tone.duration;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tone.freq, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.055, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(tEnd + 0.01);
    }

    return { status: 'played' };
  } catch {
    return { status: 'blocked' };
  }
}
