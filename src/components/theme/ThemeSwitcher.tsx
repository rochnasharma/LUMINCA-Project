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
        aria-label="Theme selector"
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-border bg-card/85 p-1 backdrop-blur-md',
          className,
        )}
      >
        {THEMES.map((item) => {
          const isSelected = theme === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTheme(item.id)}
              aria-label={`Switch to ${item.label}`}
              aria-pressed={isSelected}
              title={`${item.label} — ${item.subtitle}`}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium transition-all duration-150',
                isSelected
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full border shadow-2xs"
                style={{
                  backgroundColor: item.preview.primaryAccent,
                  borderColor: item.isDark
                    ? 'rgba(125, 211, 252, 0.7)'
                    : item.preview.text,
                }}
              />
              <span className="hidden sm:inline">{item.name}</span>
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
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: item.preview.primaryAccent }}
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
                  {item.name} Mode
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
                    className="size-3 rounded-full border border-black/10"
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
