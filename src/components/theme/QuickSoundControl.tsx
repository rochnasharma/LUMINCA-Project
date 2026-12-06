import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  Check,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AlarmSoundSelector } from '@/components/tasks/AlarmSoundSelector';
import { triggerUiSound } from '@/hooks/useButtonClickSound';
import {
  DEFAULT_SOUND_VOLUME,
  isTimerAlarmEnabled,
  playSoundPreview,
  resolveAlarmSound,
  resolveAlarmVolume,
  resolveSoundTheme,
  resolveSoundVolume,
  SOUND_THEMES,
} from '@/lib/sound';
import { cn } from '@/lib/utils';
import type { AlarmSoundId, SoundPreference, SoundThemeId } from '@/types/study';

interface SoundSettingsControlsProps {
  soundPrefs: SoundPreference;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  compact?: boolean;
  onOpenSoundSettings?: () => void;
  onAfterNavigateToSettings?: () => void;
}

const QUICK_POPOVER_WIDTH = 292;
const QUICK_POPOVER_VIEWPORT_MARGIN = 12;

export function SoundSettingsControls({
  soundPrefs,
  onUpdateSoundPrefs,
  compact = false,
  onOpenSoundSettings,
  onAfterNavigateToSettings,
}: SoundSettingsControlsProps) {
  const activeTheme = resolveSoundTheme(soundPrefs.theme);
  const activeVolume = resolveSoundVolume(soundPrefs.volume);
  const activeAlarmEnabled = isTimerAlarmEnabled(soundPrefs);
  const activeAlarmSound = resolveAlarmSound(soundPrefs.alarmSound);
  const activeAlarmVolume = resolveAlarmVolume(soundPrefs.alarmVolume);
  const [savedNotice, setSavedNotice] = useState(false);
  const [previewingTheme, setPreviewingTheme] = useState<SoundThemeId | null>(
    null,
  );

  useEffect(() => {
    if (!savedNotice) return;
    const t = window.setTimeout(() => setSavedNotice(false), 1600);
    return () => window.clearTimeout(t);
  }, [savedNotice]);

  useEffect(() => {
    if (!previewingTheme) return;
    const t = window.setTimeout(() => setPreviewingTheme(null), 700);
    return () => window.clearTimeout(t);
  }, [previewingTheme]);

  function getPreviewVolume(): number {
    return activeVolume > 0 ? activeVolume : DEFAULT_SOUND_VOLUME;
  }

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
    setPreviewingTheme(themeId);
    void playSoundPreview(themeId, getPreviewVolume(), 'theme-switch');
  }

  function handlePreviewTheme(themeId: SoundThemeId) {
    setPreviewingTheme(themeId);
    void playSoundPreview(themeId, getPreviewVolume(), 'task-complete');
  }

  function handleVolumeChange(nextVol: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
    onUpdateSoundPrefs({
      ...soundPrefs,
      theme: activeTheme,
      volume: clamped,
    });
  }

  function handleToggleAlarmEnabled() {
    onUpdateSoundPrefs({
      ...soundPrefs,
      alarmEnabled: !activeAlarmEnabled,
      alarmSound: activeAlarmSound,
      alarmVolume: activeAlarmVolume,
    });
    setSavedNotice(true);
  }

  function handleSelectAlarmSound(nextAlarm: AlarmSoundId) {
    onUpdateSoundPrefs({
      ...soundPrefs,
      alarmEnabled: activeAlarmEnabled,
      alarmSound: nextAlarm,
      alarmVolume: activeAlarmVolume,
    });
    setSavedNotice(true);
  }

  function handleAlarmVolumeChange(nextVol: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
    onUpdateSoundPrefs({
      ...soundPrefs,
      alarmEnabled: activeAlarmEnabled,
      alarmSound: activeAlarmSound,
      alarmVolume: clamped,
    });
  }

  const selectId = compact
    ? 'quick-sound-theme-select'
    : 'settings-sound-theme-select';
  const sliderId = compact
    ? 'quick-sound-volume'
    : 'settings-sound-volume';

  return (
    <div className={cn('space-y-3', compact ? 'text-xs' : 'text-sm')}>
      {/* Enable / Disable Toggle + Current Theme Preview */}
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
              <span>Sound Effects ON</span>
            </>
          ) : (
            <>
              <VolumeX className="size-3.5" />
              <span>Sound Effects OFF</span>
            </>
          )}
        </button>

        <button
          type="button"
          data-sound-effect="false"
          onClick={() => handlePreviewTheme(activeTheme)}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
        >
          <Play className="size-3 fill-current" />
          <span>Preview Sound</span>
        </button>
      </div>

      {/* Sound Theme Dropdown */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={selectId}
            className="text-[11px] font-medium text-muted-foreground"
          >
            Sound Theme
          </label>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--tone-success-text)]">
              <Check className="size-3" />
              Saved
            </span>
          )}
        </div>
        <select
          id={selectId}
          aria-label="Sound Theme"
          data-sound-effect="false"
          value={activeTheme}
          onChange={(e) => handleSelectTheme(e.target.value as SoundThemeId)}
          className="h-9 w-full cursor-pointer rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors focus:border-[var(--ring)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/40"
        >
          {SOUND_THEMES.map((themeItem) => (
            <option
              key={themeItem.id}
              value={themeItem.id}
              className="bg-card text-foreground"
            >
              {themeItem.name} — {themeItem.description}
            </option>
          ))}
        </select>
      </div>

      {/* Per-Theme Cards with Dedicated Sound Preview Buttons (Settings view) */}
      {!compact && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="font-medium">Preview &amp; Compare All Themes</span>
            <span>5 themes available</span>
          </div>
          <div
            role="radiogroup"
            aria-label="Available sound themes"
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
          >
            {SOUND_THEMES.map((themeItem) => {
              const isSelected = activeTheme === themeItem.id;
              const isPreviewing = previewingTheme === themeItem.id;
              return (
                <div
                  key={themeItem.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-all',
                    isSelected
                      ? 'border-[var(--ring)] bg-card text-foreground ring-1 ring-[var(--ring)]/40'
                      : 'border-border bg-card/65 text-muted-foreground hover:bg-card hover:text-foreground',
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    data-sound-effect="false"
                    aria-checked={isSelected}
                    onClick={() => handleSelectTheme(themeItem.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  >
                    <span
                      className={cn(
                        'inline-flex size-4 shrink-0 items-center justify-center rounded-full border',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background',
                      )}
                    >
                      {isSelected && <Check className="size-2.5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">
                        {themeItem.name}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {themeItem.description}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-sound-effect="false"
                    onClick={() => handlePreviewTheme(themeItem.id)}
                    aria-label={`Preview ${themeItem.name} sound theme`}
                    title={`Preview ${themeItem.name}`}
                    className={cn(
                      'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors',
                      isPreviewing
                        ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                        : 'border-border bg-background/80 text-foreground hover:bg-accent',
                    )}
                  >
                    <Play className="size-2.5 fill-current" />
                    <span>{isPreviewing ? 'Playing' : 'Preview'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sound Volume Slider (0-100%) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <label
            htmlFor={sliderId}
            className="font-medium text-muted-foreground"
          >
            Volume
          </label>
          <span className="font-mono font-medium text-foreground tabular-nums">
            {activeVolume}%
          </span>
        </div>
        <input
          id={sliderId}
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

      {/* Task Timer Alarm Integration */}
      <div className="space-y-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-foreground">
              Task Timer Alarms
            </p>
            {!compact && (
              <p className="text-[11px] text-muted-foreground">
                Enabled task timers ring independently of UI click sounds; turn off here to mute alarms globally.
              </p>
            )}
          </div>
          <button
            type="button"
            data-sound-effect="false"
            onClick={handleToggleAlarmEnabled}
            aria-pressed={activeAlarmEnabled}
            className={cn(
              'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors',
              activeAlarmEnabled
                ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {activeAlarmEnabled ? (
              <>
                <Bell className="size-3.5" />
                <span>Alarms ON</span>
              </>
            ) : (
              <>
                <BellOff className="size-3.5" />
                <span>Alarms OFF</span>
              </>
            )}
          </button>
        </div>

        {/* Independent Alarm Volume Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <label
              htmlFor={
                compact ? 'quick-alarm-volume' : 'settings-alarm-volume'
              }
              className="font-medium text-muted-foreground"
            >
              Alarm Volume
            </label>
            <span className="font-mono font-medium text-foreground tabular-nums">
              {activeAlarmVolume}%
            </span>
          </div>
          <input
            id={compact ? 'quick-alarm-volume' : 'settings-alarm-volume'}
            type="range"
            min={0}
            max={100}
            step={5}
            data-sound-effect="false"
            value={activeAlarmVolume}
            onChange={(e) => handleAlarmVolumeChange(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-primary"
          />
        </div>

        <AlarmSoundSelector
          id={compact ? 'quick-alarm-sound-select' : 'settings-alarm-sound-select'}
          label="Default Alarm Sound"
          value={activeAlarmSound}
          onChange={handleSelectAlarmSound}
          volume={activeAlarmVolume}
          compact={compact}
        />
      </div>

      {/* Link to Full Sound Settings when inside Quick Control Popup */}
      {compact && onOpenSoundSettings && (
        <div className="border-t border-border pt-2.5">
          <button
            type="button"
            data-sound-effect="modal-open"
            onClick={() => {
              onAfterNavigateToSettings?.();
              onOpenSoundSettings();
            }}
            className="inline-flex w-full cursor-pointer items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            <span>Open Complete Sound Settings</span>
            <ArrowUpRight className="size-3.5 text-muted-foreground" />
          </button>
        </div>
      )}
    </div>
  );
}

interface QuickSoundPopoverButtonProps {
  soundPrefs: SoundPreference;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  onOpenSoundSettings?: () => void;
  align?: 'sidebar-up' | 'header-down';
  buttonClassName?: string;
}

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
}

export function QuickSoundPopoverButton({
  soundPrefs,
  onUpdateSoundPrefs,
  onOpenSoundSettings,
  align = 'header-down',
  buttonClassName,
}: QuickSoundPopoverButtonProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords>({ left: 16, top: 56 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const maxLeft = Math.max(
      QUICK_POPOVER_VIEWPORT_MARGIN,
      window.innerWidth - QUICK_POPOVER_WIDTH - QUICK_POPOVER_VIEWPORT_MARGIN,
    );

    if (align === 'sidebar-up') {
      const clampedLeft = Math.min(
        Math.max(QUICK_POPOVER_VIEWPORT_MARGIN, rect.left),
        maxLeft,
      );
      setCoords({
        left: clampedLeft,
        bottom: Math.max(
          QUICK_POPOVER_VIEWPORT_MARGIN,
          window.innerHeight - rect.top + 8,
        ),
      });
    } else {
      const desiredLeft = rect.right - QUICK_POPOVER_WIDTH;
      const clampedLeft = Math.min(
        Math.max(QUICK_POPOVER_VIEWPORT_MARGIN, desiredLeft),
        maxLeft,
      );
      setCoords({
        left: clampedLeft,
        top: Math.min(rect.bottom + 8, window.innerHeight - 280),
      });
    }
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, updatePosition]);

  const activeThemeDef =
    SOUND_THEMES.find((t) => t.id === resolveSoundTheme(soundPrefs.theme)) ??
    SOUND_THEMES[0];

  const popoverPanel =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Quick sound settings"
            style={{
              position: 'fixed',
              width: `${QUICK_POPOVER_WIDTH}px`,
              left: `${coords.left}px`,
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              ...(coords.bottom !== undefined
                ? { bottom: `${coords.bottom}px` }
                : {}),
            }}
            className="luminca-glass-card luminca-reveal z-[70] max-h-[min(80dvh,560px)] overflow-y-auto rounded-2xl border bg-popover p-3.5 text-popover-foreground shadow-2xl"
          >
            <div className="mb-2.5 flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-semibold text-foreground">
                Quick Sound Control
              </span>
              <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {activeThemeDef.name}
              </span>
            </div>
            <SoundSettingsControls
              soundPrefs={soundPrefs}
              onUpdateSoundPrefs={onUpdateSoundPrefs}
              compact
              onOpenSoundSettings={onOpenSoundSettings}
              onAfterNavigateToSettings={() => setOpen(false)}
            />
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-sound-effect={open ? 'modal-close' : 'dropdown-open'}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Sound effects quick control"
        aria-expanded={open}
        title={
          soundPrefs.enabled
            ? `Sound Effects ON (${activeThemeDef.name}, ${resolveSoundVolume(soundPrefs.volume)}%)`
            : `Sound Effects OFF (${activeThemeDef.name}) — Click for Quick Sound Control`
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

      {popoverPanel}
    </div>
  );
}
