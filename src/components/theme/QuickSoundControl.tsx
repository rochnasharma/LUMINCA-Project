import { useEffect, useRef, useState } from 'react';
import { Check, Play, Volume2, VolumeX } from 'lucide-react';
import { triggerUiSound } from '@/hooks/useButtonClickSound';
import {
  DEFAULT_SOUND_VOLUME,
  playSoundPreview,
  resolveSoundTheme,
  resolveSoundVolume,
  SOUND_THEMES,
} from '@/lib/sound';
import { cn } from '@/lib/utils';
import type { SoundPreference, SoundThemeId } from '@/types/study';

interface SoundSettingsControlsProps {
  soundPrefs: SoundPreference;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  compact?: boolean;
}

export function SoundSettingsControls({
  soundPrefs,
  onUpdateSoundPrefs,
  compact = false,
}: SoundSettingsControlsProps) {
  const activeTheme = resolveSoundTheme(soundPrefs.theme);
  const activeVolume = resolveSoundVolume(soundPrefs.volume);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!savedNotice) return;
    const t = window.setTimeout(() => setSavedNotice(false), 1600);
    return () => window.clearTimeout(t);
  }, [savedNotice]);

  function commitPrefs(next: SoundPreference, emitSaveTone = true) {
    onUpdateSoundPrefs(next);
    setSavedNotice(true);
    if (emitSaveTone && next.enabled) {
      void playSoundPreview(
        resolveSoundTheme(next.theme),
        resolveSoundVolume(next.volume),
        'settings-save',
      );
    }
  }

  function handleToggleEnabled() {
    const nextEnabled = !soundPrefs.enabled;
    const next: SoundPreference = {
      ...soundPrefs,
      enabled: nextEnabled,
      theme: activeTheme,
      volume: activeVolume,
    };
    commitPrefs(next, nextEnabled);
  }

  function handleSelectTheme(themeId: SoundThemeId) {
    const next: SoundPreference = {
      ...soundPrefs,
      theme: themeId,
      volume: activeVolume,
    };
    onUpdateSoundPrefs(next);
    setSavedNotice(true);
    void playSoundPreview(
      themeId,
      activeVolume > 0 ? activeVolume : DEFAULT_SOUND_VOLUME,
      'theme-switch',
    );
  }

  function handleVolumeChange(nextVol: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
    onUpdateSoundPrefs({
      ...soundPrefs,
      theme: activeTheme,
      volume: clamped,
    });
  }

  return (
    <div className={cn('space-y-3', compact ? 'text-xs' : 'text-sm')}>
      {/* Enable / Disable + Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-sound-effect="false"
          onClick={handleToggleEnabled}
          aria-pressed={soundPrefs.enabled}
          className={cn(
            'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors',
            soundPrefs.enabled
              ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
              : 'border-border bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          {soundPrefs.enabled ? (
            <>
              <Volume2 className="size-3.5" />
              <span>Sound Effects On</span>
            </>
          ) : (
            <>
              <VolumeX className="size-3.5" />
              <span>Sound Effects Off</span>
            </>
          )}
        </button>

        <button
          type="button"
          data-sound-effect="false"
          onClick={() => {
            void playSoundPreview(
              activeTheme,
              activeVolume > 0 ? activeVolume : DEFAULT_SOUND_VOLUME,
              'task-complete',
            );
          }}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
        >
          <Play className="size-3 fill-current" />
          <span>Preview Sound</span>
        </button>
      </div>

      {/* Sound Theme Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-muted-foreground">
            Sound Theme
          </span>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--tone-success-text)]">
              <Check className="size-3" />
              Saved
            </span>
          )}
        </div>
        <div
          role="radiogroup"
          aria-label="Sound effects theme"
          className={cn(
            'grid gap-1.5',
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2',
          )}
        >
          {SOUND_THEMES.map((themeItem) => {
            const isSelected = activeTheme === themeItem.id;
            return (
              <button
                key={themeItem.id}
                type="button"
                role="radio"
                data-sound-effect="false"
                aria-checked={isSelected}
                onClick={() => handleSelectTheme(themeItem.id)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all',
                  isSelected
                    ? 'border-[var(--ring)] bg-card text-foreground ring-1 ring-[var(--ring)]/40'
                    : 'border-border bg-card/60 text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground">
                    {themeItem.name}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {themeItem.description}
                  </div>
                </div>
                {isSelected && (
                  <Check className="size-3.5 shrink-0 text-primary" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound Volume Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <label
            htmlFor={compact ? 'quick-sound-volume' : 'settings-sound-volume'}
            className="font-medium text-muted-foreground"
          >
            Sound Volume
          </label>
          <span className="font-mono font-medium text-foreground tabular-nums">
            {activeVolume}%
          </span>
        </div>
        <input
          id={compact ? 'quick-sound-volume' : 'settings-sound-volume'}
          type="range"
          min={0}
          max={100}
          step={5}
          data-sound-effect="false"
          value={activeVolume}
          onChange={(e) => handleVolumeChange(Number(e.target.value))}
          onMouseUp={() => {
            if (soundPrefs.enabled) {
              triggerUiSound('click', { bypassCooldown: true });
            }
          }}
          onTouchEnd={() => {
            if (soundPrefs.enabled) {
              triggerUiSound('click', { bypassCooldown: true });
            }
          }}
          className="h-1.5 w-full cursor-pointer accent-primary"
        />
      </div>
    </div>
  );
}

interface QuickSoundPopoverButtonProps {
  soundPrefs: SoundPreference;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  align?: 'sidebar-up' | 'header-down';
  buttonClassName?: string;
}

export function QuickSoundPopoverButton({
  soundPrefs,
  onUpdateSoundPrefs,
  align = 'header-down',
  buttonClassName,
}: QuickSoundPopoverButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-sound-effect={open ? 'modal-close' : 'dropdown-open'}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Sound effects quick settings"
        aria-expanded={open}
        title={
          soundPrefs.enabled
            ? `Sound Effects On (${resolveSoundTheme(soundPrefs.theme)})`
            : 'Sound Effects Off — Click to configure'
        }
        className={cn(
          'inline-flex cursor-pointer items-center justify-center rounded-lg border transition-colors',
          soundPrefs.enabled
            ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-primary'
            : 'border-border bg-card text-muted-foreground hover:text-foreground',
          buttonClassName,
        )}
      >
        {soundPrefs.enabled ? (
          <Volume2 className="size-3.5" />
        ) : (
          <VolumeX className="size-3.5" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Quick sound settings"
          className={cn(
            'luminca-glass-card luminca-reveal absolute z-50 w-72 rounded-2xl border bg-popover p-3.5 text-popover-foreground shadow-xl',
            align === 'sidebar-up'
              ? 'bottom-10 left-0'
              : 'top-10 right-0',
          )}
        >
          <SoundSettingsControls
            soundPrefs={soundPrefs}
            onUpdateSoundPrefs={onUpdateSoundPrefs}
            compact
          />
        </div>
      )}
    </div>
  );
}
