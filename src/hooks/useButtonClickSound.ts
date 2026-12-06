import { useEffect, useRef } from 'react';
import {
  DEFAULT_SOUND_PREFERENCE,
  playInteractionSound,
  type SoundEffectKind,
} from '@/lib/sound';
import type { SoundPreference } from '@/types/study';

const CLICKABLE_SELECTOR =
  'button, [role="button"], [role="tab"], [data-click-sound="true"]';

const VALID_SOUND_EFFECTS = new Set<SoundEffectKind>([
  'click',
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
]);

let currentGlobalSoundPrefs: SoundPreference = DEFAULT_SOUND_PREFERENCE;

/**
 * Triggers a semantic UI interaction sound using the user's current active preferences.
 * Respects mute state, volume, active sound theme, and anti-overlap rules automatically.
 */
export function triggerUiSound(
  effect: SoundEffectKind,
  options?: { bypassCooldown?: boolean },
): void {
  void playInteractionSound(currentGlobalSoundPrefs, effect, options);
}

function resolveEffectFromElement(element: Element): SoundEffectKind | null {
  const explicit = element.getAttribute('data-sound-effect');
  if (explicit === 'false' || explicit === 'none') {
    return null;
  }
  if (explicit && VALID_SOUND_EFFECTS.has(explicit as SoundEffectKind)) {
    return explicit as SoundEffectKind;
  }
  if (element.getAttribute('role') === 'tab' || element.closest('nav')) {
    return 'tab';
  }
  return 'click';
}

/**
 * Attaches global delegated interaction listeners across the entire application so
 * buttons, tabs, dropdown openings, option selections, and semantic actions share
 * consistent Web Audio sound effects without duplicating logic across pages.
 */
export function useGlobalButtonClickSound(soundPrefs: SoundPreference): void {
  const prefRef = useRef(soundPrefs);
  prefRef.current = soundPrefs;
  currentGlobalSoundPrefs = soundPrefs;

  useEffect(() => {
    currentGlobalSoundPrefs = soundPrefs;
  }, [soundPrefs]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    function handleClick(event: MouseEvent) {
      if (!prefRef.current.enabled) {
        return;
      }

      const rawTarget = event.target;
      if (!(rawTarget instanceof Element)) {
        return;
      }

      // Opening a dropdown menu emits a gentle popover tick; skip text typing inputs
      if (rawTarget instanceof HTMLSelectElement) {
        if (rawTarget.getAttribute('data-sound-effect') !== 'false') {
          void playInteractionSound(prefRef.current, 'dropdown-open');
        }
        return;
      }

      if (
        rawTarget instanceof HTMLInputElement ||
        rawTarget instanceof HTMLTextAreaElement ||
        rawTarget.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }

      const clickable = rawTarget.closest(CLICKABLE_SELECTOR);
      if (!(clickable instanceof HTMLElement)) {
        return;
      }

      if (clickable.getAttribute('data-click-sound') === 'false') {
        return;
      }

      if (
        (clickable instanceof HTMLButtonElement && clickable.disabled) ||
        clickable.getAttribute('aria-disabled') === 'true'
      ) {
        return;
      }

      const effect = resolveEffectFromElement(clickable);
      if (!effect) {
        return;
      }

      void playInteractionSound(prefRef.current, effect);
    }

    function handleChange(event: Event) {
      if (!prefRef.current.enabled) {
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (target.getAttribute('data-sound-effect') === 'false') {
        return;
      }
      if (
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLInputElement &&
          (target.type === 'checkbox' || target.type === 'radio'))
      ) {
        void playInteractionSound(prefRef.current, 'select', {
          bypassCooldown: true,
        });
      }
    }

    document.addEventListener('click', handleClick, { capture: true });
    document.addEventListener('change', handleChange, { capture: true });
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
      document.removeEventListener('change', handleChange, { capture: true });
    };
  }, []);
}
