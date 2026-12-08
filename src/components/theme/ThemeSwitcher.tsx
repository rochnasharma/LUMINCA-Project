import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Palette } from 'lucide-react';
import { resolveThemeDefinition, THEMES } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ThemeId } from '@/types/study';

interface ThemeSwitcherProps {
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  variant?: 'cards' | 'compact';
  menuPlacement?: 'auto' | 'up' | 'down';
  className?: string;
}

const COMPACT_THEME_OPTIONS: readonly {
  id: ThemeId;
  compactLabel: string;
}[] = [
  { id: 'dark', compactLabel: 'Dark Workspace' },
  { id: 'yellow', compactLabel: 'Soft Cream' },
  { id: 'blue', compactLabel: 'Powder Blue' },
  { id: 'white', compactLabel: 'Classical White' },
  { id: 'pink', compactLabel: 'Baby Pink' },
];

const DROPDOWN_MENU_WIDTH = 192;
const VIEWPORT_MARGIN = 8;

function CompactThemeDropdown({
  theme,
  onSelectTheme,
  menuPlacement = 'auto',
  className,
}: Omit<ThemeSwitcherProps, 'variant'>) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    left: number;
    top?: number;
    bottom?: number;
  }>({ left: VIEWPORT_MARGIN, top: 0 });

  const activeThemeDef = useMemo(() => resolveThemeDefinition(theme), [theme]);
  const activeOption = useMemo(
    () =>
      COMPACT_THEME_OPTIONS.find((item) => item.id === activeThemeDef.id) ??
      COMPACT_THEME_OPTIONS[0],
    [activeThemeDef.id],
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const maxLeft = Math.max(
      VIEWPORT_MARGIN,
      window.innerWidth - DROPDOWN_MENU_WIDTH - VIEWPORT_MARGIN,
    );
    const clampedLeft = Math.min(Math.max(VIEWPORT_MARGIN, rect.left), maxLeft);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp =
      menuPlacement === 'up' ||
      (menuPlacement === 'auto' && spaceBelow < 230 && spaceAbove > 200);

    if (openUp) {
      setCoords({
        left: clampedLeft,
        bottom: Math.max(VIEWPORT_MARGIN, window.innerHeight - rect.top + 6),
      });
    } else {
      setCoords({
        left: clampedLeft,
        top: Math.min(rect.bottom + 6, Math.max(VIEWPORT_MARGIN, window.innerHeight - 220)),
      });
    }
  }, [menuPlacement]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updatePosition]);

  const dropdownMenu =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Theme options"
            data-theme={activeThemeDef.isDark ? 'dark' : 'light'}
            data-luminca-theme={activeThemeDef.id}
            style={{
              position: 'fixed',
              width: `${DROPDOWN_MENU_WIDTH}px`,
              left: `${coords.left}px`,
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              ...(coords.bottom !== undefined
                ? { bottom: `${coords.bottom}px` }
                : {}),
            }}
            className="luminca-glass-card luminca-reveal z-[70] rounded-2xl border p-1.5 text-foreground shadow-2xl"
          >
            <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Appearance
            </div>
            <div className="space-y-0.5">
              {COMPACT_THEME_OPTIONS.map((option) => {
                const def = resolveThemeDefinition(option.id);
                const isSelected = activeThemeDef.id === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-sound-effect="theme-switch"
                    data-btn-minimal="true"
                    onClick={() => {
                      onSelectTheme(option.id);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)]',
                      isSelected
                        ? 'border border-[var(--glass-pill-border)] bg-[var(--glass-pill-bg)] font-semibold text-foreground'
                        : 'border border-transparent font-medium text-foreground/85 hover:bg-accent/65 hover:text-foreground',
                    )}
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-3 shrink-0 rounded-full border shadow-2xs"
                        style={{
                          backgroundColor: def.dot.fill,
                          borderColor: def.dot.border,
                        }}
                      />
                      <span className="truncate">{option.compactLabel}</span>
                    </span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-[var(--tone-info-text)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={cn('relative min-w-0 max-w-full', className)}>
      <button
        ref={triggerRef}
        type="button"
        data-sound-effect="modal-open"
        data-btn-minimal="true"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Theme: ${activeOption.compactLabel}`}
        title={`Theme: ${activeOption.compactLabel}`}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 w-full min-w-0 max-w-full cursor-pointer items-center justify-between gap-1.5 rounded-xl border border-border bg-[var(--surface-tint-bg)] px-2.5 text-xs font-medium text-foreground shadow-2xs backdrop-blur-md transition-colors hover:border-[var(--ring)]/60 hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full border"
            style={{
              backgroundColor: activeThemeDef.dot.fill,
              borderColor: activeThemeDef.dot.border,
            }}
          />
          <span className="truncate">Theme</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150',
            open && 'rotate-180 text-foreground',
          )}
        />
      </button>
      {dropdownMenu}
    </div>
  );
}

export function ThemeSwitcher({
  theme,
  onSelectTheme,
  variant = 'cards',
  menuPlacement = 'auto',
  className,
}: ThemeSwitcherProps) {
  if (variant === 'compact') {
    return (
      <CompactThemeDropdown
        theme={theme}
        onSelectTheme={onSelectTheme}
        menuPlacement={menuPlacement}
        className={className}
      />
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
