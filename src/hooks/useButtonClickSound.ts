import { useEffect, useRef } from 'react';
import { playClickSound } from '@/lib/sound';
import type { SoundPreference } from '@/types/study';

const CLICKABLE_SELECTOR = 'button, [role="button"], [data-click-sound="true"]';

/**
 * Attaches one lightweight delegated click handler across the entire app
 * so enabled buttons/interactive controls share one subtle glass tap sound
 * without duplicating per-button audio logic or firing on disabled/input elements.
 */
export function useGlobalButtonClickSound(soundPrefs: SoundPreference): void {
  const prefRef = useRef(soundPrefs);
  prefRef.current = soundPrefs;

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

      // Skip typing/form editing controls unless explicitly a clickable button inside them
      if (
        rawTarget instanceof HTMLInputElement ||
        rawTarget instanceof HTMLTextAreaElement ||
        rawTarget instanceof HTMLSelectElement ||
        rawTarget.closest('input, textarea, select, [contenteditable="true"]')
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

      void playClickSound(prefRef.current);
    }

    document.addEventListener('click', handleClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
    };
  }, []);
}
