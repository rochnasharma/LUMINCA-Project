import { useEffect, useState } from 'react';
import { Bell, Check, Play, Square, Volume2 } from 'lucide-react';
import {
  ALARM_SOUNDS,
  DEFAULT_ALARM_VOLUME,
  getAlarmPlaybackState,
  getAlarmSoundDefinition,
  playAlarmPreview,
  resolveAlarmSound,
  resolveAlarmVolume,
  stopAlarmPreview,
  subscribeAlarmPlaybackState,
} from '@/lib/sound';
import { cn } from '@/lib/utils';
import type { AlarmSoundId } from '@/types/study';

interface AlarmSoundSelectorProps {
  id?: string;
  label?: string;
  value?: AlarmSoundId;
  onChange: (next: AlarmSoundId) => void;
  volume?: number;
  compact?: boolean;
}

export function AlarmSoundSelector({
  id = 'alarm-sound-select',
  label = 'Alarm Sound',
  value,
  onChange,
  volume = DEFAULT_ALARM_VOLUME,
  compact = false,
}: AlarmSoundSelectorProps) {
  const activeAlarmId = resolveAlarmSound(value);
  const activeDef = getAlarmSoundDefinition(activeAlarmId);
  const effectiveVol = resolveAlarmVolume(volume);
  const [playback, setPlayback] = useState(getAlarmPlaybackState);

  useEffect(() => {
    return subscribeAlarmPlaybackState(() => {
      setPlayback(getAlarmPlaybackState());
    });
  }, []);

  const isPreviewingActive = playback.mode === 'preview';
  const previewingAlarmDef = playback.alarmId
    ? getAlarmSoundDefinition(playback.alarmId)
    : null;

  function handlePreview(alarmId: AlarmSoundId) {
    void playAlarmPreview(
      alarmId,
      effectiveVol > 0 ? effectiveVol : DEFAULT_ALARM_VOLUME,
    );
  }

  return (
    <div className="@container box-border w-full max-w-full min-w-0 space-y-2">
      <div className="flex w-full max-w-full min-w-0 flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground"
        >
          <Bell className="size-3.5 shrink-0 text-[var(--tone-info-text)]" />
          <span className="break-words">{label}</span>
        </label>
        <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--tone-info-text)]">
          <Check className="size-2.5 shrink-0" />
          <span className="truncate">Selected: {activeDef.name}</span>
        </span>
      </div>

      {/* Alarm Dropdown + Play/Stop Preview Controls */}
      <div className="luminca-alarm-preview-row">
        <select
          id={id}
          aria-label={label}
          data-sound-effect="false"
          value={activeAlarmId}
          onChange={(e) => {
            const nextId = resolveAlarmSound(e.target.value);
            onChange(nextId);
          }}
          className="luminca-input luminca-sound-selector h-9 cursor-pointer rounded-xl px-3 text-xs font-medium"
        >
          {ALARM_SOUNDS.map((alarm) => (
            <option
              key={alarm.id}
              value={alarm.id}
              className="bg-card text-foreground"
            >
              {alarm.name} — {alarm.description}
            </option>
          ))}
        </select>

        <div className="luminca-alarm-preview-actions">
          <button
            type="button"
            data-sound-effect="false"
            onClick={() => handlePreview(activeAlarmId)}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors hover:bg-accent sm:px-3"
          >
            <Play className="size-3 shrink-0 fill-current text-[var(--tone-info-text)]" />
            <span>Play Preview</span>
          </button>

          <button
            type="button"
            data-sound-effect="false"
            disabled={!isPreviewingActive}
            onClick={() => stopAlarmPreview()}
            aria-label="Stop alarm preview"
            className={cn(
              'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap transition-colors sm:px-3',
              isPreviewingActive
                ? 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)] hover:opacity-90'
                : 'cursor-not-allowed border-border bg-muted/50 text-muted-foreground opacity-60',
            )}
          >
            <Square className="size-3 shrink-0 fill-current" />
            <span>Stop Preview</span>
          </button>
        </div>
      </div>

      {isPreviewingActive && previewingAlarmDef && (
        <p
          role="status"
          className="flex items-center gap-1.5 rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]/70 px-2.5 py-1.5 text-[11px] font-medium text-[var(--tone-info-text)]"
        >
          <Volume2 className="size-3.5 animate-pulse" />
          <span>Previewing: {previewingAlarmDef.name}</span>
        </p>
      )}

      {/* Full Selectable 10-Alarm Grid (shown in expanded mode inside Settings & Task config) */}
      {!compact && (
        <div
          role="radiogroup"
          aria-label="Available alarm sounds"
          className="grid w-full max-w-full min-w-0 grid-cols-1 gap-1.5 pt-1 @[430px]:grid-cols-2"
        >
          {ALARM_SOUNDS.map((alarm, idx) => {
            const isSelected = activeAlarmId === alarm.id;
            const isPlayingThis =
              playback.mode === 'preview' && playback.alarmId === alarm.id;
            return (
              <div
                key={alarm.id}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-all',
                  isSelected
                    ? 'border-[var(--ring)] bg-card text-foreground ring-1 ring-[var(--ring)]/40'
                    : 'border-border bg-card/60 text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                <button
                  type="button"
                  role="radio"
                  data-sound-effect="false"
                  aria-checked={isSelected}
                  onClick={() => {
                    onChange(alarm.id);
                    handlePreview(alarm.id);
                  }}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <span
                    className={cn(
                      'inline-flex size-4 shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground',
                    )}
                  >
                    {isSelected ? <Check className="size-2.5" /> : idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-foreground">
                      {alarm.name}
                    </div>
                    <div className="truncate text-[10px] text-muted-foreground">
                      {alarm.description}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-sound-effect="false"
                  onClick={() =>
                    isPlayingThis
                      ? stopAlarmPreview()
                      : handlePreview(alarm.id)
                  }
                  aria-label={
                    isPlayingThis
                      ? `Stop preview of ${alarm.name}`
                      : `Preview ${alarm.name} alarm sound`
                  }
                  className={cn(
                    'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors',
                    isPlayingThis
                      ? 'border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] text-[var(--tone-danger-text)]'
                      : 'border-border bg-background/80 text-foreground hover:bg-accent',
                  )}
                >
                  {isPlayingThis ? (
                    <>
                      <Square className="size-2.5 fill-current" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="size-2.5 fill-current" />
                      <span>Preview</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
