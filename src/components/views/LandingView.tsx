import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock,
  Compass,
  HardDrive,
  ListOrdered,
  LogIn,
  Settings,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { LiquidGlassLogo } from '@/components/liquid-glass-logo';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { TopographicFlow } from '@/components/topographic-flow';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { prefersReducedMotion } from '@/lib/intro';
import { resolveThemeDefinition } from '@/lib/theme';
import type { ThemeId } from '@/types/study';

interface LandingViewProps {
  onSignIn: () => void;
  onCreateAccount: () => void;
  onContinueGuest: () => void;
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onOpenSettings: () => void;
  counts: {
    subjects: number;
    tasks: number;
  };
}

const HIGHLIGHTS = [
  {
    step: 'Must-Have 01',
    title: 'Subjects, Topics & Confidence',
    description:
      'Organise every course into topics and rate Low, Medium, or High confidence so weak areas stay visible.',
    icon: BookOpen,
    surfaceClass: 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)]',
    iconClass:
      'border-[var(--tone-success-border)] bg-card/80 text-[var(--tone-success-text)]',
  },
  {
    step: 'Must-Have 02',
    title: 'Academic Tasks & Deadlines',
    description:
      'Track assignments, quizzes, and study tasks with due dates, estimated durations, and importance levels.',
    icon: ClipboardList,
    surfaceClass: 'border-[var(--tone-violet-border)] bg-[var(--tone-violet-bg)]',
    iconClass:
      'border-[var(--tone-violet-border)] bg-card/80 text-[var(--tone-violet-text)]',
  },
  {
    step: 'Must-Have 03',
    title: 'Prioritised Daily Plan',
    description:
      'Enter the minutes you have today and generate an ordered sequence that never exceeds your available time.',
    icon: ListOrdered,
    surfaceClass: 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]',
    iconClass:
      'border-[var(--tone-info-border)] bg-card/80 text-[var(--tone-info-text)]',
  },
] as const;

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Add subjects and topic confidence',
    detail:
      'Group topics under each course and mark Low, Medium, or High confidence.',
  },
  {
    number: '02',
    title: 'Capture assignments, quizzes & tasks',
    detail:
      'Link each task to a subject with its due date, duration in minutes, and importance.',
  },
  {
    number: '03',
    title: 'Enter available minutes today',
    detail:
      'Use quick time presets or enter your exact study window for the day.',
  },
  {
    number: '04',
    title: 'Follow your time-capped study plan',
    detail:
      'Deterministic scoring puts urgent, high-importance, and low-confidence work first.',
  },
] as const;

const AMBIENT_BUBBLES = [
  { id: 1, size: 84, left: '6%', top: '16%', delay: '0s', duration: '6.2s' },
  { id: 2, size: 52, left: '88%', top: '22%', delay: '0.7s', duration: '5.5s' },
  { id: 3, size: 66, left: '78%', top: '68%', delay: '1.1s', duration: '6.8s' },
] as const;

export function LandingView({
  onSignIn,
  onCreateAccount,
  onContinueGuest,
  themeId,
  onSelectTheme,
  onOpenSettings,
  counts,
}: LandingViewProps) {
  const themeDef = resolveThemeDefinition(themeId);

  function handleExplore() {
    const target = document.getElementById('how-luminca-works');
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  return (
    <div
      data-theme={themeDef.isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      className="relative min-h-dvh overflow-x-clip bg-background text-foreground"
    >
      {/* Topographic backdrop + subtle floating bubbles */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[480px] overflow-hidden opacity-45"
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
          height={480}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/70 to-background" />

        {AMBIENT_BUBBLES.map((b) => (
          <span
            key={b.id}
            className="luminca-intro-bubble absolute rounded-full backdrop-blur-md"
            style={{
              width: b.size,
              height: b.size,
              left: b.left,
              top: b.top,
              backgroundColor: `${themeDef.preview.secondaryAccent}44`,
              border: `1px solid ${themeDef.preview.border}`,
              animationDelay: b.delay,
              animationDuration: b.duration,
            }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]">
              <Compass className="size-4 text-[var(--tone-info-text)]" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-wider text-foreground">
                LUMINCA
              </span>
              <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">
                Personalised Study Planner
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeSwitcher
              theme={themeId}
              onSelectTheme={onSelectTheme}
              variant="compact"
            />
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open theme and sound settings"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <Settings className="size-4" />
            </button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleExplore}
              className="hidden h-9 text-xs text-muted-foreground hover:bg-muted hover:text-foreground md:inline-flex"
            >
              Explore Features
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSignIn}
              className="h-9 bg-[var(--cta-bg)] px-3.5 text-xs font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
            >
              <span>Sign In</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-14 px-4 py-8 sm:px-6 md:py-12 lg:px-8">
        {/* Hero Authentication Welcome Card */}
        <section className="luminca-hero-surface luminca-reveal rounded-3xl p-5 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-3">
                <Badge
                  variant="outline"
                  className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-3 py-1 text-xs font-medium text-[var(--tone-info-text)]"
                >
                  <Sparkles className="size-3" />
                  <span>Your Goals. Your Growth. Your LUMINCA.</span>
                </Badge>

                <h1 className="text-3xl leading-[1.12] font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem]">
                  LUMINCA
                </h1>

                <p className="max-w-xl text-base leading-relaxed font-medium text-foreground/90 sm:text-lg">
                  Your personal space to plan, focus, learn and grow.
                </p>

                <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                  Organise courses and topic confidence, stay ahead of assignments
                  and deadlines, and follow a prioritised daily queue tailored to
                  your exact available minutes.
                </p>
              </div>

              {/* Primary Auth Actions + Continue as Guest */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    onClick={onSignIn}
                    className="h-11 min-h-[44px] flex-1 rounded-xl bg-[var(--cta-bg)] px-6 text-sm font-medium text-[var(--cta-fg)] shadow-sm hover:bg-[var(--cta-hover-bg)] sm:flex-none"
                  >
                    <LogIn className="size-4" />
                    <span>Sign In</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onCreateAccount}
                    className="h-11 min-h-[44px] flex-1 rounded-xl border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] px-6 text-sm font-medium text-[var(--tone-info-text)] hover:opacity-90 sm:flex-none"
                  >
                    <UserPlus className="size-4" />
                    <span>Create Account</span>
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={onContinueGuest}
                    data-click-sound="false"
                    className="h-10 rounded-xl border border-border bg-card/75 px-4 text-xs font-medium text-foreground hover:bg-muted sm:text-sm"
                  >
                    <span>Continue as Guest</span>
                    <ArrowRight className="size-3.5" />
                  </Button>

                  {(counts.subjects > 0 || counts.tasks > 0) && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <HardDrive className="size-3.5 text-[var(--tone-info-text)]" />
                      <span>
                        <strong className="font-mono text-foreground tabular-nums">
                          {counts.subjects}
                        </strong>{' '}
                        subjects,{' '}
                        <strong className="font-mono text-foreground tabular-nums">
                          {counts.tasks}
                        </strong>{' '}
                        tasks saved locally
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-border bg-[var(--surface-secondary)] p-4 shadow-xs">
                <LiquidGlassLogo
                  key={themeDef.id}
                  logo={themeDef.isDark ? '/logo.svg' : '/logo-mark.svg'}
                  theme={themeDef.isDark ? 'dark' : 'light'}
                  background={themeDef.preview.secondary}
                  tileColor={themeDef.preview.card}
                  logoColor={themeDef.preview.text}
                  ending="logo"
                  style={{ height: 260 }}
                  aria-label="LUMINCA Liquid Glass Brand Mark"
                />
                <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>Guest-ready &amp; Supabase account sync</span>
                  <span className="font-mono text-foreground">v1.0</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Must-Have Highlights */}
        <section aria-labelledby="features-heading" className="space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <h2
              id="features-heading"
              className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
            >
              Built around three focused essentials
            </h2>
            <p className="text-sm text-muted-foreground">
              No cluttered feeds or synthetic AI scores — just subjects,
              deadlines, topic confidence, and a transparent daily study queue.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.step}
                  className={`luminca-glass-card-interactive border ${item.surfaceClass}`}
                >
                  <CardHeader className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex size-10 items-center justify-center rounded-xl border ${item.iconClass}`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="font-mono text-[11px] font-medium text-muted-foreground">
                        {item.step}
                      </span>
                    </div>
                    <CardTitle className="text-base text-foreground">
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How LUMINCA Works */}
        <section
          id="how-luminca-works"
          aria-labelledby="how-works-heading"
          className="scroll-mt-20 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1.5">
              <h2
                id="how-works-heading"
                className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
              >
                How LUMINCA works
              </h2>
              <p className="text-sm text-muted-foreground">
                Move from scattered coursework to an ordered daily session in
                four straightforward steps.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] px-3 py-1 font-mono text-xs text-[var(--tone-gold-text)]">
              <Clock className="size-3.5" />
              <span>40% Urgency · 25% Importance · 25% Confidence · 10% Fit</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.number}
                className="luminca-glass-card luminca-glass-card-interactive rounded-2xl border p-5"
              >
                <span className="inline-flex rounded-lg border border-border bg-muted px-2.5 py-1 font-mono text-xs font-semibold text-[var(--tone-info-text)]">
                  Step {step.number}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border bg-[var(--surface-secondary)]/70">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Compass className="size-3.5 text-[var(--tone-info-text)]" />
            <span>LUMINCA · Your Goals. Your Growth.</span>
          </div>
          <span>Guest mode preserves all data in localStorage safely.</span>
        </div>
      </footer>
    </div>
  );
}
