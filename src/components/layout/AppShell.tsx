import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Compass,
  GraduationCap,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  Settings,
  Timer,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { GlassSpheresBackdrop } from '@/components/intro/GlassSpheresBackdrop';
import { SoapBubbleMaterial } from '@/components/soap-bubble';
import { QuickSoundPopoverButton } from '@/components/theme/QuickSoundControl';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { TopographicFlow } from '@/components/topographic-flow';
import { resolveBubbleMaterial } from '@/lib/bubble-material';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type {
  AppView,
  AuthSession,
  SoundPreference,
  ThemeId,
} from '@/types/study';

interface NavItem {
  id: AppView;
  label: string;
  shortLabel: string;
  group: 'Workspace' | 'Academics' | 'Progress';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    group: 'Workspace',
    icon: LayoutDashboard,
  },
  {
    id: 'tasks',
    label: 'Tasks & Assignments',
    shortLabel: 'Tasks',
    group: 'Workspace',
    icon: ClipboardList,
  },
  {
    id: 'timer',
    label: 'Timer',
    shortLabel: 'Timer',
    group: 'Workspace',
    icon: Timer,
  },
  {
    id: 'plan',
    label: 'Daily Plan',
    shortLabel: 'Plan',
    group: 'Workspace',
    icon: ListOrdered,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    shortLabel: 'Calendar',
    group: 'Workspace',
    icon: CalendarDays,
  },
  {
    id: 'subjects',
    label: 'Subjects',
    shortLabel: 'Subjects',
    group: 'Academics',
    icon: BookOpen,
  },
  {
    id: 'exams',
    label: 'Exams',
    shortLabel: 'Exams',
    group: 'Academics',
    icon: GraduationCap,
  },
  {
    id: 'grades',
    label: 'Grades & CGPA',
    shortLabel: 'CGPA',
    group: 'Academics',
    icon: Award,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    shortLabel: 'Stats',
    group: 'Progress',
    icon: BarChart3,
  },
  {
    id: 'rewards',
    label: 'Rewards',
    shortLabel: 'Rewards',
    group: 'Progress',
    icon: Trophy,
  },
];

const NAV_GROUPS: readonly NavItem['group'][] = [
  'Workspace',
  'Academics',
  'Progress',
];

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  authSession: AuthSession | null;
  onOpenAuth: (mode?: 'landing' | 'signin' | 'register') => void;
  onSignOut: () => void;
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onOpenSettings: () => void;
  onOpenSoundSettings?: () => void;
  soundPrefs: SoundPreference;
  soundBlocked?: boolean;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  onEnableSoundPrompt?: () => void;
  counts: {
    subjects: number;
    topics: number;
    tasks: number;
    allocatedMinutes: number;
    level: number;
    totalXp: number;
  };
  children: ReactNode;
}

interface BubbleRect {
  left: number;
  top: number;
  width: number;
  height: number;
  ready: boolean;
}

const EMPTY_BUBBLE: BubbleRect = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  ready: false,
};

function measureBubbleRect(
  container: HTMLElement | null,
  target: HTMLElement | null,
): BubbleRect {
  if (!container || !target) return EMPTY_BUBBLE;
  const cRect = container.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  if (tRect.width === 0 || tRect.height === 0) return EMPTY_BUBBLE;
  return {
    left: tRect.left - cRect.left + container.scrollLeft,
    top: tRect.top - cRect.top + container.scrollTop,
    width: tRect.width,
    height: tRect.height,
    ready: true,
  };
}

export function AppShell({
  activeView,
  onNavigate,
  authSession,
  onOpenAuth,
  onSignOut,
  themeId,
  onSelectTheme,
  onOpenSettings,
  onOpenSoundSettings,
  soundPrefs,
  soundBlocked = false,
  onUpdateSoundPrefs,
  onEnableSoundPrompt,
  counts,
  children,
}: AppShellProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const tabletNavRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const desktopBtnRefs = useRef<Partial<Record<AppView, HTMLButtonElement | null>>>(
    {},
  );
  const tabletBtnRefs = useRef<Partial<Record<AppView, HTMLButtonElement | null>>>(
    {},
  );
  const mobileBtnRefs = useRef<Partial<Record<AppView, HTMLButtonElement | null>>>(
    {},
  );
  const [desktopBubble, setDesktopBubble] = useState<BubbleRect>(EMPTY_BUBBLE);
  const [tabletBubble, setTabletBubble] = useState<BubbleRect>(EMPTY_BUBBLE);
  const [mobileBubble, setMobileBubble] = useState<BubbleRect>(EMPTY_BUBBLE);

  const syncNavBubbles = useCallback(() => {
    setDesktopBubble(
      measureBubbleRect(
        desktopNavRef.current,
        desktopBtnRefs.current[activeView] ?? null,
      ),
    );
    setTabletBubble(
      measureBubbleRect(
        tabletNavRef.current,
        tabletBtnRefs.current[activeView] ?? null,
      ),
    );
    setMobileBubble(
      measureBubbleRect(
        mobileNavRef.current,
        mobileBtnRefs.current[activeView] ?? null,
      ),
    );
  }, [activeView]);

  useLayoutEffect(() => {
    syncNavBubbles();
    const mobileBtn = mobileBtnRefs.current[activeView];
    if (mobileBtn && typeof mobileBtn.scrollIntoView === 'function') {
      mobileBtn.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }

    if (typeof window === 'undefined') return;
    window.addEventListener('resize', syncNavBubbles, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncNavBubbles);
      if (desktopNavRef.current) ro.observe(desktopNavRef.current);
      if (tabletNavRef.current) ro.observe(tabletNavRef.current);
      if (mobileNavRef.current) ro.observe(mobileNavRef.current);
    }
    return () => {
      window.removeEventListener('resize', syncNavBubbles);
      ro?.disconnect();
    };
  }, [activeView, syncNavBubbles]);

  const themeDef = useMemo(() => resolveThemeDefinition(themeId), [themeId]);

  const sharedBubbleMaterial = useMemo(
    () =>
      resolveBubbleMaterial(themeDef.bubbleMode, {
        tint: themeDef.bubble.shellTint,
      }),
    [themeDef.bubbleMode, themeDef.bubble.shellTint],
  );

  const userInitial =
    authSession?.user.fullName?.trim().charAt(0).toUpperCase() ||
    authSession?.user.email?.charAt(0).toUpperCase() ||
    'G';

  return (
    <div
      ref={pageRef}
      data-theme={themeDef.isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      className="luminca-theme-canvas relative min-h-dvh overflow-x-clip text-foreground"
    >
      {/* Subtle studio topographic ambience synced cleanly to theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[340px] overflow-hidden opacity-20"
      >
        <TopographicFlow
          key={themeDef.id}
          animateEntrance={false}
          preset={themeDef.topographic.preset}
          backgroundColor={themeDef.topographic.backgroundColor}
          lineColor={themeDef.topographic.lineColor}
          accentColor={themeDef.topographic.accentColor}
          lineStyle="mixed"
          density={4}
          scale={420}
          speed={0.28}
          lineWidth={1}
          opacity={themeDef.topographic.opacity}
          grain={0}
          hover={0}
          height={340}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background" />
      </div>

      {/* Persistent Lightweight Liquid Glass Spheres Across All Workspace Tabs */}
      <GlassSpheresBackdrop themeId={themeId} variant="workspace" interactive />

      <SoapBubbleMaterial
        key={themeDef.bubbleMode}
        {...sharedBubbleMaterial}
        backdrop={pageRef}
      >
        <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
          {/* Desktop Sidebar (>=1024px) */}
          <aside className="luminca-glass-nav box-border hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto lg:border-r lg:px-3 lg:py-5">
            <div className="space-y-6">
              {/* Minimal Brand Lockup */}
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--prominent-border,var(--border))] bg-[var(--glass-card-bg)] shadow-2xs">
                  <Compass className="size-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold tracking-wider text-foreground">
                    LUMINCA
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    Study Workspace
                  </div>
                </div>
              </button>

              {/* Grouped Liquid Glass Navigation with Sliding Active Bubble */}
              <nav
                ref={desktopNavRef}
                aria-label="Primary navigation"
                className="relative space-y-5"
              >
                <div
                  aria-hidden="true"
                  className="luminca-nav-active-bubble pointer-events-none absolute top-0 left-0 z-0 rounded-xl"
                  style={{
                    width: desktopBubble.width,
                    height: desktopBubble.height,
                    opacity: desktopBubble.ready ? 1 : 0,
                    transform: `translate3d(${desktopBubble.left}px, ${desktopBubble.top}px, 0)`,
                  }}
                />
                {NAV_GROUPS.map((group) => {
                  const groupItems = NAV_ITEMS.filter(
                    (item) => item.group === group,
                  );
                  return (
                    <div key={group} className="relative z-10 space-y-1">
                      <div className="px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                        {group}
                      </div>
                      {groupItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeView === item.id;
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              desktopBtnRefs.current[item.id] = el;
                            }}
                            type="button"
                            onClick={() => onNavigate(item.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                              'group relative flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--ring)]',
                              isActive
                                ? desktopBubble.ready
                                  ? 'font-semibold text-foreground'
                                  : 'bg-[var(--glass-pill-bg)] font-semibold text-foreground ring-1 ring-[var(--glass-pill-border)]'
                                : 'font-medium text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                            )}
                          >
                            <Icon
                              className={cn(
                                'size-4 shrink-0 transition-colors',
                                isActive
                                  ? 'text-primary'
                                  : 'text-muted-foreground group-hover:text-foreground',
                              )}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              {item.label}
                            </span>
                            {item.id === 'tasks' && counts.tasks > 0 && (
                              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                {counts.tasks}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>
            </div>

            {/* Clean Footer Dock */}
            <div className="mt-6 box-border w-full max-w-full min-w-0 space-y-2 overflow-visible border-t border-[var(--gold-separator,var(--border))] pt-4">
              <div className="luminca-sidebar-footer rounded-xl border border-[var(--prominent-border,var(--border))] bg-[var(--glass-card-bg)]">
                <ThemeSwitcher
                  theme={themeId}
                  onSelectTheme={onSelectTheme}
                  variant="compact"
                  menuPlacement="up"
                  className="min-w-0 flex-1"
                />
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-sound-effect="modal-open"
                    onClick={onOpenSettings}
                    aria-label="Open settings"
                    title="Settings"
                    className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border/70 bg-background/60 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
                  >
                    <Settings className="size-4" />
                  </button>
                  <QuickSoundPopoverButton
                    soundPrefs={soundPrefs}
                    onUpdateSoundPrefs={onUpdateSoundPrefs}
                    onOpenSoundSettings={onOpenSoundSettings ?? onOpenSettings}
                    align="sidebar-up"
                    buttonClassName="size-8 shrink-0 rounded-xl border-border/70 bg-background/60 hover:bg-accent"
                  />
                </div>
              </div>

              {soundBlocked && soundPrefs.enabled && onEnableSoundPrompt && (
                <button
                  type="button"
                  onClick={onEnableSoundPrompt}
                  className="w-full cursor-pointer rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--tone-info-text)]"
                >
                  Enable Sound
                </button>
              )}

              {authSession ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card/85 px-2.5 py-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                      {userInitial}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {authSession.user.fullName}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        Synced
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    aria-label="Sign out"
                    title="Sign Out"
                    className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-[var(--tone-danger-text)]"
                  >
                    <LogOut className="size-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card/85 px-2.5 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <UserCheck className="size-3.5" />
                    </span>
                    <div>
                      <div className="font-medium text-foreground">Guest</div>
                      <div className="text-[10px] text-muted-foreground">
                        Local session
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--cta-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <LogIn className="size-3" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Tablet & Mobile Top Header (<1024px) */}
          <header className="luminca-glass-nav sticky top-0 z-30 border-b lg:hidden">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left text-foreground hover:bg-accent/60"
              >
                <div className="flex size-7 items-center justify-center rounded-lg border border-border bg-[var(--glass-card-bg)]">
                  <Compass className="size-4 text-primary" />
                </div>
                <span className="text-sm font-semibold tracking-wider text-foreground">
                  LUMINCA
                </span>
              </button>

              {/* Tablet Horizontal Navigation (768px - 1023px) */}
              <nav
                ref={tabletNavRef}
                aria-label="Tablet navigation"
                className="relative hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-1 md:flex"
              >
                <div
                  aria-hidden="true"
                  className="luminca-nav-active-bubble pointer-events-none absolute top-0 left-0 z-0 rounded-xl"
                  style={{
                    width: tabletBubble.width,
                    height: tabletBubble.height,
                    opacity: tabletBubble.ready ? 1 : 0,
                    transform: `translate3d(${tabletBubble.left}px, ${tabletBubble.top}px, 0)`,
                  }}
                />
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        tabletBtnRefs.current[item.id] = el;
                      }}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'relative z-10 inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs transition-colors',
                        isActive
                          ? tabletBubble.ready
                            ? 'font-semibold text-foreground'
                            : 'bg-[var(--glass-pill-bg)] font-semibold text-foreground ring-1 ring-[var(--glass-pill-border)]'
                          : 'font-medium text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                      )}
                    >
                      <Icon
                        className={cn(
                          'size-3.5',
                          isActive ? 'text-primary' : 'text-muted-foreground',
                        )}
                      />
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-1.5">
                {soundBlocked && soundPrefs.enabled && onEnableSoundPrompt && (
                  <button
                    type="button"
                    onClick={onEnableSoundPrompt}
                    className="min-h-[34px] cursor-pointer rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tone-info-text)]"
                  >
                    Sound
                  </button>
                )}
                {authSession ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    aria-label="Sign out"
                    title={`Signed in as ${authSession.user.fullName} — Sign Out`}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[11px] font-medium text-foreground hover:bg-accent"
                  >
                    <LogOut className="size-3.5" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    aria-label="Sign in or create account"
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-[11px] font-medium text-foreground hover:bg-accent"
                  >
                    <LogIn className="size-3.5 text-primary" />
                    <span className="hidden sm:inline">Sign In</span>
                  </button>
                )}
                <button
                  type="button"
                  data-sound-effect="modal-open"
                  onClick={onOpenSettings}
                  aria-label="Open theme and sound settings"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  <Settings className="size-4" />
                </button>
                <QuickSoundPopoverButton
                  soundPrefs={soundPrefs}
                  onUpdateSoundPrefs={onUpdateSoundPrefs}
                  onOpenSoundSettings={onOpenSoundSettings ?? onOpenSettings}
                  align="header-down"
                  buttonClassName="size-8"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border/60 px-4 py-1.5 sm:px-6">
              <span className="text-[11px] font-medium text-muted-foreground">
                {authSession ? authSession.user.fullName : 'Guest Mode'}
              </span>
              <ThemeSwitcher
                theme={themeId}
                onSelectTheme={onSelectTheme}
                variant="compact"
                menuPlacement="down"
                className="w-auto shrink-0"
              />
            </div>
          </header>

          {/* Main Workspace Container */}
          <main className="min-w-0 flex-1 pb-24 md:pb-12">
            <div className="mx-auto box-border w-full max-w-5xl min-w-0 px-4 py-6 sm:px-6 md:px-8 md:py-8">
              {children}
            </div>
          </main>

          {/* Mobile Bottom Tab Bar (<768px) */}
          <nav
            ref={mobileNavRef}
            aria-label="Mobile navigation"
            className="luminca-glass-nav luminca-no-scrollbar fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 overflow-x-auto border-t px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
          >
            <div
              aria-hidden="true"
              className="luminca-nav-active-bubble pointer-events-none absolute top-0 left-0 z-0 rounded-xl"
              style={{
                width: mobileBubble.width,
                height: mobileBubble.height,
                opacity: mobileBubble.ready ? 1 : 0,
                transform: `translate3d(${mobileBubble.left}px, ${mobileBubble.top}px, 0)`,
              }}
            />
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    mobileBtnRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative z-10 flex min-h-[46px] min-w-[60px] flex-1 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[10px] leading-tight transition-colors',
                    isActive
                      ? mobileBubble.ready
                        ? 'font-semibold text-foreground'
                        : 'bg-[var(--glass-pill-bg)] font-semibold text-foreground ring-1 ring-[var(--glass-pill-border)]'
                      : 'font-medium text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-4',
                      isActive ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <span className="truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </SoapBubbleMaterial>
    </div>
  );
}
