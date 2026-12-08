import { type CSSProperties } from 'react';
import {
  ArrowRight,
  CalendarDays,
  GraduationCap,
  ListOrdered,
  LogIn,
  Settings,
  UserPlus,
} from 'lucide-react';
import { BrandLogoMark } from '@/components/brand/BrandLogo';
import { GlassSpheresBackdrop } from '@/components/intro/GlassSpheresBackdrop';
import { LiquidGlassLogo } from '@/components/liquid-glass-logo';
import { QuickSoundPopoverButton } from '@/components/theme/QuickSoundControl';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { DEFAULT_BRAND_LOGO_CONFIG } from '@/lib/branding';
import { prefersReducedMotion } from '@/lib/intro';
import { resolveThemeDefinition } from '@/lib/theme';
import type { BrandLogoConfig, SoundPreference, ThemeId } from '@/types/study';

interface LandingViewProps {
  onSignIn: () => void;
  onCreateAccount: () => void;
  onContinueGuest: () => void;
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  brandConfig?: BrandLogoConfig;
  onOpenSettings: () => void;
  onOpenSoundSettings?: () => void;
  soundPrefs: SoundPreference;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  counts: {
    subjects: number;
    tasks: number;
  };
}

const EXPERIENCE_PILLARS = [
  {
    eyebrow: '01 · Clarity',
    title: 'Prioritized Daily Queue',
    description:
      'Focus strictly on what fits your study window today — ranked transparently by deadline, priority, and topic confidence.',
    icon: ListOrdered,
  },
  {
    eyebrow: '02 · Rhythm',
    title: 'Unified Academic Calendar',
    description:
      'Every task, assignment deadline, exam date, and study block lives together across Monthly, Weekly, and Daily timelines.',
    icon: CalendarDays,
  },
  {
    eyebrow: '03 · Momentum',
    title: 'Exam Countdown & CGPA',
    description:
      'Monitor exam readiness checklists alongside weighted GPA and cumulative CGPA targets without spreadsheet clutter.',
    icon: GraduationCap,
  },
] as const;

export function LandingView({
  onSignIn,
  onCreateAccount,
  onContinueGuest,
  themeId,
  onSelectTheme,
  brandConfig = DEFAULT_BRAND_LOGO_CONFIG,
  onOpenSettings,
  onOpenSoundSettings,
  soundPrefs,
  onUpdateSoundPrefs,
  counts,
}: LandingViewProps) {
  const themeDef = resolveThemeDefinition(themeId);
  const isDark = themeDef.isDark;

  function handleExplore() {
    const target = document.getElementById('explore-luminca');
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  return (
    <div
      data-theme={isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      className="luminca-theme-canvas relative min-h-dvh overflow-x-clip text-foreground"
    >
      {/* Interactive layered glass spheres & ambient atmospheric wash */}
      <GlassSpheresBackdrop themeId={themeId} interactive />

      {/* Minimal Floating Header */}
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <BrandLogoMark
            config={brandConfig}
            themeId={themeId}
            context="header"
          />

          <div className="flex items-center gap-2">
            <ThemeSwitcher
              theme={themeId}
              onSelectTheme={onSelectTheme}
              variant="compact"
            />
            <QuickSoundPopoverButton
              soundPrefs={soundPrefs}
              onUpdateSoundPrefs={onUpdateSoundPrefs}
              onOpenSoundSettings={onOpenSoundSettings ?? onOpenSettings}
              align="header-down"
              buttonClassName="size-8"
            />
            <button
              type="button"
              data-sound-effect="modal-open"
              onClick={onOpenSettings}
              aria-label="Open theme and sound settings"
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card/85 text-muted-foreground transition-colors hover:text-foreground"
            >
              <Settings className="size-4" />
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent sm:inline-flex"
            >
              <LogIn className="size-3.5" />
              <span>Sign In</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Cinematic Hero Introduction Stage */}
      <main className="relative z-10">
        <section className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-4xl flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
          {/* Optical Liquid Glass Emblem */}
          {brandConfig.mode === 'custom' ||
          brandConfig.builtInId !== 'guiding-star' ? (
            <div
              className="luminca-stagger-up mb-8 flex min-h-32 min-w-32 items-center justify-center overflow-hidden rounded-[32px] border p-3.5 shadow-xl backdrop-blur-xl sm:min-h-36 sm:min-w-36 sm:rounded-[36px]"
              style={{
                animationDelay: '60ms',
                backgroundColor: isDark
                  ? 'rgba(27, 29, 34, 0.78)'
                  : 'rgba(255, 255, 255, 0.85)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.94)',
                boxShadow: isDark
                  ? 'inset 0 1px 1px rgba(255,255,255,0.2), 0 24px 60px rgba(0,0,0,0.48)'
                  : 'inset 0 2px 3px rgba(255,255,255,0.95), 0 20px 54px rgba(15,23,42,0.06)',
              }}
            >
              <BrandLogoMark
                config={brandConfig}
                themeId={themeId}
                context="hero"
                showText={false}
                animateReveal={brandConfig.introAnimationEnabled}
              />
            </div>
          ) : (
            <div
              className="luminca-stagger-up mb-8 flex size-32 items-center justify-center overflow-hidden rounded-[32px] border p-2.5 shadow-xl backdrop-blur-xl sm:size-36 sm:rounded-[36px]"
              style={{
                animationDelay: '60ms',
                backgroundColor: isDark
                  ? 'rgba(27, 29, 34, 0.78)'
                  : 'rgba(255, 255, 255, 0.85)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.94)',
                boxShadow: isDark
                  ? 'inset 0 1px 1px rgba(255,255,255,0.2), 0 24px 60px rgba(0,0,0,0.48)'
                  : 'inset 0 2px 3px rgba(255,255,255,0.95), 0 20px 54px rgba(15,23,42,0.06)',
              }}
            >
              <LiquidGlassLogo
                key={themeDef.id}
                logo={isDark ? '/logo.svg' : '/logo-mark.svg'}
                theme={isDark ? 'dark' : 'light'}
                background={isDark ? '#14171f' : themeDef.preview.secondary}
                tileColor={isDark ? '#1b1d22' : themeDef.preview.card}
                logoColor={isDark ? '#ffffff' : themeDef.preview.text}
                ending="logo"
                style={{ height: 118 }}
                aria-label={`${brandConfig.brandText || 'LUMINCA'} Liquid Glass Brand Mark`}
              />
            </div>
          )}

          {/* Distinctive Brand Wordmark */}
          {brandConfig.showWordmark !== false && (
            <p
              className="luminca-stagger-up text-xs font-semibold tracking-[0.34em] text-muted-foreground uppercase sm:text-sm"
              style={{ animationDelay: '180ms' } as CSSProperties}
            >
              {brandConfig.brandText || 'LUMINCA'}
            </p>
          )}

          {/* Editorial Display Tagline */}
          <h1
            className="luminca-stagger-up mt-3 max-w-3xl text-4xl font-semibold tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.65rem] lg:leading-[1.08]"
            style={{ animationDelay: '280ms' } as CSSProperties}
          >
            Make space for what matters.
          </h1>

          {/* Refined Supporting Statement */}
          <p
            className="luminca-stagger-up mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
            style={{ animationDelay: '380ms' } as CSSProperties}
          >
            Your studies, your goals, your time — beautifully organized in one
            place.
          </p>

          {/* Sculpted Primary & Secondary Action Bar */}
          <div
            className="luminca-stagger-up mt-9 flex flex-wrap items-center justify-center gap-3.5"
            style={{ animationDelay: '480ms' } as CSSProperties}
          >
            <button
              type="button"
              onClick={onContinueGuest}
              data-sound-effect="modal-open"
              className="luminca-btn luminca-btn-sweep group relative inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full border px-8 py-3 text-sm font-semibold shadow-lg backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98]"
              style={{
                background: isDark
                  ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(226, 232, 240, 0.9))'
                  : 'linear-gradient(135deg, #18181b, #27272a)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.45)'
                  : 'rgba(24, 24, 27, 0.16)',
                color: isDark ? '#121215' : '#ffffff',
                boxShadow: isDark
                  ? 'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 12px 36px rgba(56, 189, 248, 0.22)'
                  : 'inset 0 1px 1px rgba(255, 255, 255, 0.22), 0 14px 32px rgba(24, 24, 27, 0.16)',
              }}
            >
              <span>Get Started</span>
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={handleExplore}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-border bg-card/75 px-7 py-3 text-sm font-medium text-foreground backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:bg-card"
            >
              <span>Explore LUMINCA</span>
            </button>
          </div>

          {/* Account Sync Quick Links */}
          <div
            className="luminca-stagger-up mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground"
            style={{ animationDelay: '580ms' } as CSSProperties}
          >
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary"
            >
              <LogIn className="size-3.5" />
              <span>Sign In to Cloud Account</span>
            </button>
            <span aria-hidden="true" className="opacity-35">
              ·
            </span>
            <button
              type="button"
              onClick={onCreateAccount}
              className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary"
            >
              <UserPlus className="size-3.5" />
              <span>Create Account</span>
            </button>
            {(counts.subjects > 0 || counts.tasks > 0) && (
              <>
                <span aria-hidden="true" className="opacity-35">
                  ·
                </span>
                <span className="font-mono tabular-nums">
                  {counts.subjects} subjects · {counts.tasks} tasks ready locally
                </span>
              </>
            )}
          </div>
        </section>

        {/* Quiet Editorial Overview Section */}
        <section
          id="explore-luminca"
          aria-labelledby="explore-luminca-heading"
          className="mx-auto max-w-5xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-semibold tracking-[0.26em] text-muted-foreground uppercase">
              Designed for Calm Focus
            </p>
            <h2
              id="explore-luminca-heading"
              className="mt-2.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              Everything a student needs. Nothing in your way.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {EXPERIENCE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.eyebrow}
                  className="luminca-glass-card luminca-glass-card-interactive flex flex-col justify-between rounded-2xl border p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-muted text-primary">
                        <Icon className="size-4.5" />
                      </span>
                      <span className="font-mono text-[11px] font-medium text-muted-foreground">
                        {pillar.eyebrow}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-semibold text-foreground">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border/60 bg-background/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <BrandLogoMark
            config={brandConfig}
            themeId={themeId}
            context="footer"
          />
          <span>Make space for what matters.</span>
        </div>
      </footer>
    </div>
  );
}
