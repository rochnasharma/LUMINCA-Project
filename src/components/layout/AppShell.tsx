import { type ReactNode, useMemo, useRef } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Compass,
  GraduationCap,
  HardDrive,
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
import {
  SoapBubbleButton,
  SoapBubbleMaterial,
  SoapBubbleSurface,
} from '@/components/soap-bubble';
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
  description: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    description: 'Overview & workflow',
    icon: LayoutDashboard,
  },
  {
    id: 'subjects',
    label: 'Subjects & Topics',
    shortLabel: 'Subjects',
    description: 'Topics & confidence',
    icon: BookOpen,
  },
  {
    id: 'tasks',
    label: 'Academic Tasks',
    shortLabel: 'Tasks',
    description: 'Due dates & duration',
    icon: ClipboardList,
  },
  {
    id: 'plan',
    label: 'Daily Plan',
    shortLabel: 'Plan',
    description: 'Time-capped order',
    icon: ListOrdered,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    shortLabel: 'Calendar',
    description: 'Schedule & deadlines',
    icon: CalendarDays,
  },
  {
    id: 'exams',
    label: 'Exam Countdown',
    shortLabel: 'Exams',
    description: 'Dates & syllabus',
    icon: GraduationCap,
  },
  {
    id: 'grades',
    label: 'CGPA & Grades',
    shortLabel: 'CGPA',
    description: 'Semesters & GPA',
    icon: Award,
  },
  {
    id: 'rewards',
    label: 'Rewards',
    shortLabel: 'Rewards',
    description: 'XP, badges & streaks',
    icon: Trophy,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    shortLabel: 'Stats',
    description: 'Insights & weekly report',
    icon: BarChart3,
  },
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
      {/* Subtle ambient topographic backdrop synced to active theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[420px] overflow-hidden opacity-45"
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
          speed={0.35}
          lineWidth={1}
          opacity={themeDef.topographic.opacity}
          grain={0}
          hover={0}
          height={420}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/65 to-background" />
      </div>

      <SoapBubbleMaterial
        key={themeDef.bubbleMode}
        {...sharedBubbleMaterial}
        backdrop={pageRef}
      >
        <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
          {/* Desktop Sidebar (1440px / >=1024px) */}
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto lg:border-r lg:border-border lg:bg-[var(--surface-secondary)]/92 lg:px-5 lg:py-6 lg:backdrop-blur-xl">
            <div className="space-y-6">
              <SoapBubbleSurface
                as="button"
                type="button"
                interactive={0.45}
                radius={16}
                tint={themeDef.bubble.logoTint}
                soapColor={themeDef.bubble.logoSoap}
                onClick={() => onNavigate('dashboard')}
                className="group flex w-full items-center gap-3 px-3 py-2.5 text-left text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)] [&>.soap-bubble-button-content]:w-full [&>.soap-bubble-button-content]:!justify-start"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] shadow-xs">
                  <Compass className="size-5 text-[var(--tone-info-text)]" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-semibold tracking-wider text-foreground">
                    LUMINCA
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Study Priority Planner
                  </div>
                </div>
              </SoapBubbleSurface>

              <nav aria-label="Primary navigation" className="space-y-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <SoapBubbleButton
                      key={item.id}
                      type="button"
                      radius={14}
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      tint={
                        isActive
                          ? themeDef.bubble.activeNavTint
                          : themeDef.bubble.inactiveNavTint
                      }
                      soapColor={
                        isActive ? themeDef.bubble.activeNavSoap : 'auto'
                      }
                      iridescence={
                        themeDef.isDark
                          ? isActive
                            ? 2
                            : 0.7
                          : isActive
                            ? 1.1
                            : 0.45
                      }
                      oilOpacity={isActive ? 1 : 0.45}
                      reflectivity={isActive ? 1.35 : 0.9}
                      className={cn(
                        'w-full !min-h-[50px] !justify-start !px-3.5 !py-2 text-left transition-all duration-200 [&>.soap-bubble-button-content]:w-full [&>.soap-bubble-button-content]:!justify-start',
                        isActive
                          ? 'text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-5 w-0.5 shrink-0 rounded-full transition-all duration-200',
                          isActive
                            ? 'scale-y-100 bg-primary opacity-100'
                            : 'scale-y-50 bg-transparent opacity-0',
                        )}
                      />
                      <Icon
                        className={cn(
                          'size-4 shrink-0 transition-colors duration-200',
                          isActive
                            ? 'text-[var(--tone-info-text)]'
                            : 'text-muted-foreground',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {item.label}
                        </div>
                        <div className="truncate text-xs font-normal text-muted-foreground">
                          {item.description}
                        </div>
                      </div>
                    </SoapBubbleButton>
                  );
                })}
              </nav>
            </div>

            <div className="mt-5 space-y-2.5">
              {/* Compact Theme Dots + Settings + Sound Bar */}
              <div className="rounded-2xl border border-border bg-card/85 px-3 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <ThemeSwitcher
                    theme={themeId}
                    onSelectTheme={onSelectTheme}
                    variant="compact"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      aria-label="Open theme and intro settings"
                      title="Settings & Themes"
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-muted/65 text-muted-foreground transition-colors hover:border-[var(--ring)] hover:text-foreground"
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
                        'inline-flex size-8 cursor-pointer items-center justify-center rounded-full border transition-colors',
                        soundPrefs.enabled
                          ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                          : 'border-border bg-muted/65 text-muted-foreground hover:text-foreground',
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
                    className="mt-2 w-full cursor-pointer rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tone-info-text)]"
                  >
                    Enable Sound &amp; Play Chime
                  </button>
                )}
              </div>

              {/* Compact XP / Local Storage readout */}
              <SoapBubbleSurface
                as="div"
                radius={16}
                tint={themeDef.bubble.surfaceTint}
                soapColor={themeDef.bubble.surfaceSoap}
                oilOpacity={0.75}
                className="px-3 py-2.5 text-foreground"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--tone-info-text)]">
                    <HardDrive className="size-3.5" />
                    <span>
                      {counts.subjects} Sub · {counts.tasks} Tasks
                    </span>
                  </div>
                  <span className="rounded-full border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--tone-gold-text)] tabular-nums">
                    Lv.{counts.level} · {counts.totalXp} XP
                  </span>
                </div>
              </SoapBubbleSurface>

              {/* Account Profile / Guest Indicator */}
              {authSession ? (
                <div className="rounded-2xl border border-border bg-card/85 p-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] font-semibold text-[var(--tone-success-text)]">
                      {userInitial}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-foreground">
                        {authSession.user.fullName}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {authSession.user.email}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/70 px-3 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-[var(--tone-danger-border)] hover:bg-[var(--tone-danger-bg)] hover:text-[var(--tone-danger-text)]"
                  >
                    <LogOut className="size-3" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-border bg-card/85 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex size-7 items-center justify-center rounded-full border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]">
                        <UserCheck className="size-3.5" />
                      </span>
                      <div>
                        <div className="font-medium text-foreground">
                          Guest Mode
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Saved in browser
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
                </div>
              )}
            </div>
          </aside>

          {/* Tablet & Mobile Top Header (<1024px) */}
          <header className="sticky top-0 z-30 border-b border-border bg-[var(--surface-secondary)]/92 backdrop-blur-xl lg:hidden">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
              <SoapBubbleSurface
                as="button"
                type="button"
                interactive={0.4}
                radius={12}
                tint={themeDef.bubble.logoTint}
                onClick={() => onNavigate('dashboard')}
                className="flex shrink-0 items-center gap-2 px-2.5 py-1.5 text-left text-foreground"
              >
                <div className="flex size-7 items-center justify-center rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]">
                  <Compass className="size-4 text-[var(--tone-info-text)]" />
                </div>
                <span className="text-sm font-semibold tracking-wider text-foreground">
                  LUMINCA
                </span>
              </SoapBubbleSurface>

              {/* Tablet Horizontal Navigation (768px / md to lg) */}
              <nav
                aria-label="Tablet navigation"
                className="hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-1 md:flex"
              >
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <SoapBubbleButton
                      key={item.id}
                      type="button"
                      radius={12}
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      tint={
                        isActive
                          ? themeDef.bubble.activeNavTint
                          : themeDef.bubble.inactiveNavTint
                      }
                      soapColor={
                        isActive ? themeDef.bubble.activeNavSoap : 'auto'
                      }
                      iridescence={
                        themeDef.isDark
                          ? isActive
                            ? 2
                            : 0.7
                          : isActive
                            ? 1.1
                            : 0.45
                      }
                      oilOpacity={isActive ? 1 : 0.45}
                      className={cn(
                        '!min-h-[36px] !px-2.5 !py-1 text-xs font-medium transition-all duration-200',
                        isActive
                          ? 'text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon className="size-3.5" />
                      <span>{item.shortLabel}</span>
                    </SoapBubbleButton>
                  );
                })}
              </nav>

              <div className="flex items-center gap-1.5">
                {soundBlocked && soundPrefs.enabled && onEnableSoundPrompt && (
                  <button
                    type="button"
                    onClick={onEnableSoundPrompt}
                    className="min-h-[36px] cursor-pointer rounded-full border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--tone-info-text)]"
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
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
                  >
                    <LogOut className="size-3.5" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    aria-label="Sign in or create account"
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-border bg-card px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
                  >
                    <LogIn className="size-3.5 text-[var(--tone-info-text)]" />
                    <span className="hidden sm:inline">Sign In</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Open theme and sound settings"
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  <Settings className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleSoundEnabled}
                  aria-label={soundPrefs.enabled ? 'Mute sound' : 'Unmute sound'}
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  {soundPrefs.enabled ? (
                    <Volume2 className="size-4 text-[var(--tone-info-text)]" />
                  ) : (
                    <VolumeX className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Mobile & Tablet compact colour dot strip */}
            <div className="flex items-center justify-between border-t border-border/60 px-4 py-1.5 sm:px-6">
              <span className="text-[11px] font-medium text-muted-foreground">
                {authSession
                  ? `${authSession.user.fullName}`
                  : 'Guest Mode'}
              </span>
              <ThemeSwitcher
                theme={themeId}
                onSelectTheme={onSelectTheme}
                variant="compact"
              />
            </div>
          </header>

          {/* Main Workspace Container */}
          <main className="min-w-0 flex-1 pb-28 md:pb-12">
            <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 md:px-8 md:py-8 lg:px-10 lg:py-10">
              {children}
            </div>
          </main>

          {/* Mobile Bottom Tab Bar (<768px / 390px) */}
          <nav
            aria-label="Mobile navigation"
            className="luminca-no-scrollbar fixed inset-x-0 bottom-0 z-40 flex items-center gap-1 overflow-x-auto border-t border-border bg-[var(--surface-secondary)]/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <SoapBubbleButton
                  key={item.id}
                  type="button"
                  radius={10}
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  tint={
                    isActive
                      ? themeDef.bubble.activeNavTint
                      : themeDef.bubble.inactiveNavTint
                  }
                  soapColor={isActive ? themeDef.bubble.activeNavSoap : 'auto'}
                  iridescence={
                    themeDef.isDark
                      ? isActive
                        ? 2
                        : 0.65
                      : isActive
                        ? 1.1
                        : 0.4
                  }
                  oilOpacity={isActive ? 1 : 0.4}
                  className={cn(
                    'min-w-[58px] flex-1 shrink-0 !min-h-[48px] !px-1 !py-1 text-[10px] leading-tight font-medium transition-all duration-200 [&>.soap-bubble-button-content]:flex-col [&>.soap-bubble-button-content]:gap-0.5',
                    isActive ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  <Icon className="size-3.5" />
                  <span className="truncate">{item.shortLabel}</span>
                </SoapBubbleButton>
              );
            })}
          </nav>
        </div>
      </SoapBubbleMaterial>
    </div>
  );
}
