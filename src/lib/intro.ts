import type { IntroPreference } from '../types/study.ts';

export const INTRO_SESSION_KEY = 'luminca.v1.introSeen';

export type IntroPlaybackMode = 'full' | 'short' | 'none';

export function hasSeenIntroInSession(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }

  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeenInSession(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
  } catch {
    // Ignore sessionStorage restrictions in private contexts
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function shouldShowIntroOnLaunch(
  preference: IntroPreference,
): IntroPlaybackMode {
  if (hasSeenIntroInSession()) {
    return 'none';
  }
  if (!preference.hasCompletedFirstIntro) {
    return 'full';
  }
  return preference.returningVisitMode === 'skip' ? 'none' : 'short';
}
