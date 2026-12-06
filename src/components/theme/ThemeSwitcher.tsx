import { Check, Palette } from 'lucide-react';
import { THEMES } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ThemeId } from '@/types/study';

interface ThemeSwitcherProps {
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  variant?: 'cards' | 'compact';
  className?: string;
}

export function ThemeSwitcher({
  theme,
  onSelectTheme,
  variant = 'cards',
  className,
}: ThemeSwitcherProps) {
  if (variant === 'compact') {
    return (
      <div
        role="group"
        aria-label="Theme colour selector"
        className={cn('inline-flex items-center gap-1.5', className)}
      >
        {THEMES.map((item) => {
          const isSelected = theme === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-sound-effect="theme-switch"
              data-btn-minimal="true"
              onClick={() => onSelectTheme(item.id)}
              aria-label={`Switch to ${item.label}`}
              aria-pressed={isSelected}
              title={item.label}
              className="group relative inline-flex size-8 cursor-pointer items-center justify-center rounded-full transition-transform duration-200 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] active:scale-95"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-5 rounded-full border transition-all duration-200',
                  isSelected
                    ? 'scale-110 ring-2 ring-[var(--ring)] ring-offset-2 ring-offset-[var(--surface-secondary)] shadow-sm'
                    : 'opacity-90 group-hover:opacity-100',
                )}
                style={{
                  backgroundColor: item.dot.fill,
                  borderColor: item.dot.border,
                }}
              />
              {/* Hover & focus tooltip */}
              <span
                role="tooltip"
                className="pointer-events-none absolute -top-8 left-1/2 z-50 -translate-x-1/2 rounded-md border border-border bg-popover px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                {item.name}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Website colour theme"
      className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', className)}
    >
      {THEMES.map((item) => {
        const isSelected = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            data-sound-effect="theme-switch"
            aria-checked={isSelected}
            onClick={() => onSelectTheme(item.id)}
            className={cn(
              'group relative flex cursor-pointer items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all duration-200',
              isSelected
                ? 'border-[var(--ring)] bg-card shadow-sm ring-2 ring-[var(--ring)]/35'
                : 'border-border bg-card/65 hover:border-[var(--ring)]/60 hover:bg-card',
            )}
          >
            {/* Mini theme colour preview */}
            <div
              aria-hidden="true"
              className="flex h-14 w-16 shrink-0 flex-col justify-between overflow-hidden rounded-xl border p-1.5 shadow-2xs"
              style={{
                backgroundColor: item.preview.background,
                borderColor: item.preview.border,
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className="h-1.5 w-6 rounded-full"
                  style={{ backgroundColor: item.preview.text }}
                />
                <span
                  className="size-2.5 rounded-full border"
                  style={{
                    backgroundColor: item.dot.fill,
                    borderColor: item.dot.border,
                  }}
                />
              </div>
              <div
                className="flex h-6 items-center justify-between rounded-md border px-1.5"
                style={{
                  backgroundColor: item.preview.card,
                  borderColor: item.preview.border,
                }}
              >
                <span
                  className="h-1.5 w-5 rounded-full"
                  style={{ backgroundColor: item.preview.mutedText }}
                />
                <span
                  className="h-2.5 w-3.5 rounded-sm"
                  style={{ backgroundColor: item.preview.secondaryAccent }}
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">
                  {item.label}
                </span>
                {isSelected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cta-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cta-fg)]">
                    <Check className="size-3" />
                    <span>Active</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                    Preview
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Palette className="size-3 shrink-0" />
                <span>{item.subtitle}</span>
              </div>

              <div className="flex items-center gap-1.5 pt-0.5">
                {[
                  item.preview.background,
                  item.preview.card,
                  item.preview.primaryAccent,
                  item.preview.secondaryAccent,
                ].map((swatch, idx) => (
                  <span
                    key={`${item.id}-${idx}`}
                    aria-hidden="true"
                    className="size-3 rounded-full border border-black/15"
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
