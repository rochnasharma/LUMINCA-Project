import type { SoundPreference } from '../types/study.ts';

export const DEFAULT_SOUND_PREFERENCE: SoundPreference = {
  enabled: true,
  welcomeDisabled: false,
};

export interface WelcomePlaybackResult {
  status: 'played' | 'skipped' | 'blocked' | 'unsupported';
}

let sharedAudioContext: AudioContext | null = null;
let playedThisEntry = false;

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

export function shouldPlayWelcomeSound(
  preference: SoundPreference,
  alreadyPlayed = playedThisEntry,
): boolean {
  return preference.enabled && !preference.welcomeDisabled && !alreadyPlayed;
}

export function resetWelcomeSoundSessionForTests(): void {
  playedThisEntry = false;
  sharedAudioContext = null;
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

  // Subtle airy crystalline tones (C5, E5, G5, B5, D6)
  const notes: ReadonlyArray<{ freq: number; start: number; duration: number; gain: number }> = [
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
    harmonicGain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.duration * 0.55);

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
  options?: { forceReplay?: boolean },
): Promise<WelcomePlaybackResult> {
  if (!preference.enabled) {
    return { status: 'skipped' };
  }
  if (!options?.forceReplay && !shouldPlayWelcomeSound(preference)) {
    return { status: 'skipped' };
  }

  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) {
    return { status: 'unsupported' };
  }

  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
    }

    if (sharedAudioContext.state === 'suspended') {
      await sharedAudioContext.resume();
    }

    if ((sharedAudioContext.state as string) !== 'running') {
      return { status: 'blocked' };
    }

    scheduleLiquidGlassChime(sharedAudioContext);
    playedThisEntry = true;
    return { status: 'played' };
  } catch {
    return { status: 'blocked' };
  }
}
