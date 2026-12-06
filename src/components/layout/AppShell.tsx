import { type ReactNode, useMemo, useRef } from 'react';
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
  Trophy,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SoapBubbleMaterial } from '@/components/soap-bubble';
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
  soundPrefs: SoundPreference;
  soundBlocked?: boolean;
  onToggleSoundEnabled: () => void;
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

export function AppShell({
  activeView,
  onNavigate,
  authSession,
  onOpenAuth,
  onSignOut,
  themeId,
  onSelectTheme,
  onOpenSettings,
  soundPrefs,
  soundBlocked = false,
  onToggleSoundEnabled,
  onEnableSoundPrompt,
  counts,
  children,
}: AppShellProps) {
  const pageRef = useRef<HTMLDivElement>(null);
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
      className="relative min-h-dvh overflow-x-clip bg-background text-foreground"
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

      <SoapBubbleMaterial
        key={themeDef.bubbleMode}
        {...sharedBubbleMaterial}
        backdrop={pageRef}
      >
        <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
          {/* Desktop Sidebar (>=1024px) */}
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto lg:border-r lg:border-border lg:bg-[var(--surface-secondary)] lg:px-3.5 lg:py-5">
            <div className="space-y-6">
              {/* Minimal Brand Lockup */}
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card shadow-2xs">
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

              {/* Grouped Linear-style Navigation */}
              <nav aria-label="Primary navigation" className="space-y-5">
                {NAV_GROUPS.map((group) => {
                  const groupItems = NAV_ITEMS.filter(
                    (item) => item.group === group,
                  );
                  return (
                    <div key={group} className="space-y-1">
                      <div className="px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                        {group}
                      </div>
                      {groupItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeView === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onNavigate(item.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                              'group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[var(--ring)]',
                              isActive
                                ? 'bg-card font-semibold text-foreground shadow-2xs ring-1 ring-border'
                                : 'font-medium text-muted-foreground hover:bg-accent/65 hover:text-foreground',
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
            <div className="mt-6 space-y-2 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-1 rounded-xl border border-border bg-card/85 px-2.5 py-2">
                <ThemeSwitcher
                  theme={themeId}
                  onSelectTheme={onSelectTheme}
                  variant="compact"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    aria-label="Open settings"
                    title="Settings"
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <Settings className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSoundEnabled}
                    aria-label={soundPrefs.enabled ? 'Mute sound' : 'Unmute sound'}
                    aria-pressed={soundPrefs.enabled}
                    title={soundPrefs.enabled ? 'Sound On' : 'Muted'}
                    className={cn(
                      'inline-flex size-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-accent',
                      soundPrefs.enabled
                        ? 'text-primary'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {soundPrefs.enabled ? (
                      <Volume2 className="size-3.5" />
                    ) : (
                      <VolumeX className="size-3.5" />
                    )}
                  </button>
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
          <header className="sticky top-0 z-30 border-b border-border bg-[var(--surface-secondary)]/95 backdrop-blur-md lg:hidden">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left text-foreground hover:bg-accent/60"
              >
                <div className="flex size-7 items-center justify-center rounded-lg border border-border bg-card">
                  <Compass className="size-4 text-primary" />
                </div>
                <span className="text-sm font-semibold tracking-wider text-foreground">
                  LUMINCA
                </span>
              </button>

              {/* Tablet Horizontal Navigation (768px - 1023px) */}
              <nav
                aria-label="Tablet navigation"
                className="hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-1 md:flex"
              >
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-colors',
                        isActive
                          ? 'bg-card font-semibold text-foreground ring-1 ring-border'
                          : 'font-medium text-muted-foreground hover:bg-accent/60 hover:text-foreground',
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
                  onClick={onOpenSettings}
                  aria-label="Open theme and sound settings"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  <Settings className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleSoundEnabled}
                  aria-label={soundPrefs.enabled ? 'Mute sound' : 'Unmute sound'}
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  {soundPrefs.enabled ? (
                    <Volume2 className="size-4 text-primary" />
                  ) : (
                    <VolumeX className="size-4" />
                  )}
                </button>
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
              />
            </div>
          </header>

          {/* Main Workspace Container */}
          <main className="min-w-0 flex-1 pb-24 md:pb-12">
            <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 md:px-8 md:py-8">
              {children}
            </div>
          </main>

          {/* Mobile Bottom Tab Bar (<768px) */}
          <nav
            aria-label="Mobile navigation"
            className="luminca-no-scrollbar fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 overflow-x-auto border-t border-border bg-[var(--surface-secondary)]/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[46px] min-w-[60px] flex-1 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[10px] leading-tight transition-colors',
                    isActive
                      ? 'bg-card font-semibold text-foreground ring-1 ring-border'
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
