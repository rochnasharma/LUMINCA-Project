import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BrandLogoMark } from '@/components/brand/BrandLogo';
import { GlassSpheresBackdrop } from '@/components/intro/GlassSpheresBackdrop';
import { LiquidGlassLogo } from '@/components/liquid-glass-logo';
import { DEFAULT_BRAND_LOGO_CONFIG } from '@/lib/branding';
import {
  markIntroSeenInSession,
  prefersReducedMotion,
  type IntroPlaybackMode,
} from '@/lib/intro';
import { playWelcomeSound, shouldPlayWelcomeSound } from '@/lib/sound';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { BrandLogoConfig, SoundPreference, ThemeId } from '@/types/study';

interface LogoIntroOverlayProps {
  themeId: ThemeId;
  soundPrefs: SoundPreference;
  brandConfig?: BrandLogoConfig;
  mode?: Exclude<IntroPlaybackMode, 'none'>;
  forceWelcomeAudio?: boolean;
  onComplete: () => void;
  onSoundBlocked?: () => void;
}

const FADE_DURATION_MS = 420;
const FULL_AUTO_COMPLETE_MS = 4500;
const SHORT_AUTO_COMPLETE_MS = 1550;

export function LogoIntroOverlay({
  themeId,
  soundPrefs,
  brandConfig = DEFAULT_BRAND_LOGO_CONFIG,
  mode = 'full',
  forceWelcomeAudio = false,
  onComplete,
  onSoundBlocked,
}: LogoIntroOverlayProps) {
  const themeDef = resolveThemeDefinition(themeId);
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const [scene, setScene] = useState<1 | 2 | 3>(() =>
    mode === 'short' || reducedMotion ? 3 : 1,
  );
  const [exiting, setExiting] = useState(false);
  const completedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    markIntroSeenInSession();

    if (reducedMotion) {
      onComplete();
      return;
    }

    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, FADE_DURATION_MS);
  }, [onComplete, reducedMotion]);

  useEffect(() => {
    markIntroSeenInSession();

    const totalAutoMs = reducedMotion
      ? mode === 'short'
        ? 400
        : 1200
      : mode === 'short'
        ? SHORT_AUTO_COMPLETE_MS
        : FULL_AUTO_COMPLETE_MS;

    const scene2Timer =
      mode === 'full' && !reducedMotion
        ? window.setTimeout(() => {
            setScene(2);
            if (forceWelcomeAudio || shouldPlayWelcomeSound(soundPrefs)) {
              void playWelcomeSound(soundPrefs, {
                forceReplay: forceWelcomeAudio,
              }).then((result) => {
                if (result.status === 'blocked') {
                  onSoundBlocked?.();
                }
              });
            }
          }, 720)
        : undefined;

    const scene3Timer =
      mode === 'full' && !reducedMotion
        ? window.setTimeout(() => {
            setScene(3);
          }, 1580)
        : undefined;

    const autoCloseTimer = window.setTimeout(() => {
      finishIntro();
    }, totalAutoMs);

    return () => {
      if (scene2Timer !== undefined) window.clearTimeout(scene2Timer);
      if (scene3Timer !== undefined) window.clearTimeout(scene3Timer);
      window.clearTimeout(autoCloseTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, [
    finishIntro,
    forceWelcomeAudio,
    mode,
    onSoundBlocked,
    reducedMotion,
    soundPrefs,
  ]);

  const isDark = themeDef.isDark;
  const primaryAccent = isDark ? '#38bdf8' : themeDef.preview.primaryAccent;
  const textColor = isDark ? '#ffffff' : themeDef.preview.text;
  const mutedTextColor = isDark ? '#b8b8b8' : themeDef.preview.mutedText;
  const progressDurationMs =
    mode === 'short' ? SHORT_AUTO_COMPLETE_MS : FULL_AUTO_COMPLETE_MS;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LUMINCA opening welcome"
      data-theme={isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      style={{
        backgroundColor: isDark ? '#0e1015' : themeDef.preview.background,
      }}
      className={cn(
        'fixed inset-0 z-50 flex min-h-dvh flex-col justify-between overflow-hidden px-5 py-6 text-foreground sm:px-8 sm:py-8',
        !reducedMotion && 'transition-all duration-400 ease-out',
        exiting
          ? 'pointer-events-none scale-[1.015] opacity-0'
          : 'scale-100 opacity-100',
      )}
    >
      {/* Layered optical glass spheres & atmospheric depth */}
      <GlassSpheresBackdrop themeId={themeId} interactive />

      {/* Quiet Top Control Row */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <span
          className="text-[11px] font-semibold tracking-[0.26em] uppercase"
          style={{ color: mutedTextColor }}
        >
          {brandConfig.brandText || 'LUMINCA'}
        </span>

        <button
          type="button"
          onClick={finishIntro}
          className="min-h-[36px] cursor-pointer rounded-full border px-4 py-1 text-xs font-medium backdrop-blur-md transition-all duration-200 hover:scale-[1.02]"
          style={{
            backgroundColor: isDark
              ? 'rgba(27, 29, 34, 0.72)'
              : 'rgba(255, 255, 255, 0.78)',
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.12)'
              : themeDef.preview.border,
            color: mutedTextColor,
          }}
        >
          Skip
        </button>
      </div>

      {/* Choreographed Centerpiece */}
      <div className="relative z-10 mx-auto my-auto flex w-full max-w-2xl flex-col items-center text-center">
        {/* Beat 1: Refractive Logo Vessel */}
        <div className="luminca-intro-logo-stage relative flex flex-col items-center">
          {brandConfig.mode === 'custom' ||
          brandConfig.builtInId !== 'guiding-star' ? (
            <div
              className={cn(
                'relative flex min-h-[156px] min-w-[156px] items-center justify-center overflow-hidden rounded-[36px] border p-4 shadow-2xl backdrop-blur-xl sm:min-h-[188px] sm:min-w-[188px] sm:rounded-[42px]',
                brandConfig.introAnimationEnabled &&
                  !reducedMotion &&
                  'luminca-brand-reveal luminca-brand-sheen',
              )}
              style={{
                backgroundColor: isDark
                  ? 'rgba(24, 27, 34, 0.76)'
                  : 'rgba(255, 255, 255, 0.84)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.92)',
                boxShadow: isDark
                  ? 'inset 0 1px 1px rgba(255, 255, 255, 0.22), 0 28px 70px rgba(0, 0, 0, 0.55)'
                  : `inset 0 2px 3px rgba(255, 255, 255, 0.95), 0 24px 60px rgba(15, 23, 42, 0.08)`,
              }}
            >
              <BrandLogoMark
                config={brandConfig}
                themeId={themeId}
                context="intro"
                showText={false}
                animateReveal={brandConfig.introAnimationEnabled}
              />
            </div>
          ) : (
            <div
              className={cn(
                'relative flex size-[156px] items-center justify-center overflow-hidden rounded-[36px] border p-3 shadow-2xl backdrop-blur-xl sm:size-[188px] sm:rounded-[42px]',
                brandConfig.introAnimationEnabled &&
                  !reducedMotion &&
                  'luminca-brand-sheen',
              )}
              style={{
                backgroundColor: isDark
                  ? 'rgba(24, 27, 34, 0.76)'
                  : 'rgba(255, 255, 255, 0.84)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.92)',
                boxShadow: isDark
                  ? 'inset 0 1px 1px rgba(255, 255, 255, 0.22), 0 28px 70px rgba(0, 0, 0, 0.55)'
                  : `inset 0 2px 3px rgba(255, 255, 255, 0.95), 0 24px 60px rgba(15, 23, 42, 0.08)`,
              }}
            >
              <LiquidGlassLogo
                key={themeDef.id}
                logo={isDark ? '/logo.svg' : '/logo-mark.svg'}
                theme={isDark ? 'dark' : 'light'}
                background={isDark ? '#14171f' : themeDef.preview.secondary}
                tileColor={isDark ? '#1b1d22' : themeDef.preview.card}
                logoColor={textColor}
                ending="logo"
                style={{ height: 156 }}
                aria-label={`${brandConfig.brandText || 'LUMINCA'} Liquid Glass Brand Mark`}
              />
            </div>
          )}
        </div>

        {/* Beat 2: Brand Wordmark + Signature Tagline */}
        <div
          className={cn(
            'mt-7 space-y-2.5 transition-all duration-700 ease-out sm:mt-8',
            scene >= 2
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-3 opacity-0',
          )}
        >
          {brandConfig.showWordmark !== false && (
            <p
              className={cn(
                'text-xs font-semibold tracking-[0.34em] uppercase',
                brandConfig.introAnimationEnabled &&
                  !reducedMotion &&
                  scene >= 2 &&
                  'luminca-brand-wordmark-enter',
              )}
              style={{ color: mutedTextColor }}
            >
              {brandConfig.brandText || 'LUMINCA'}
            </p>
          )}
          <h1
            className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-[2.75rem]"
            style={{ color: textColor }}
          >
            Make space for what matters.
          </h1>
        </div>

        {/* Beat 3: Supporting Copy + Illuminated Glass Button + Progress Line */}
        <div
          className={cn(
            'mt-3.5 flex flex-col items-center space-y-6 transition-all duration-700 ease-out',
            scene >= 3
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-3 opacity-0',
          )}
        >
          <p
            className="max-w-md text-sm leading-relaxed sm:text-base"
            style={{ color: mutedTextColor }}
          >
            Your studies, your goals, your time — beautifully organized in one
            place.
          </p>

          <button
            type="button"
            onClick={finishIntro}
            className="luminca-btn luminca-btn-sweep group relative inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full border px-8 py-3 text-sm font-semibold shadow-lg backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98]"
            style={{
              background: isDark
                ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.16), rgba(56, 189, 248, 0.22))'
                : 'linear-gradient(135deg, rgba(24, 24, 27, 0.94), rgba(39, 39, 42, 0.92))',
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.28)'
                : 'rgba(24, 24, 27, 0.18)',
              color: '#ffffff',
              boxShadow: isDark
                ? 'inset 0 1px 1px rgba(255, 255, 255, 0.28), 0 14px 36px rgba(56, 189, 248, 0.18)'
                : 'inset 0 1px 1px rgba(255, 255, 255, 0.2), 0 14px 32px rgba(24, 24, 27, 0.18)',
            }}
          >
            <span>Get Started</span>
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>

          {/* Whisper-thin progress line */}
          <div
            aria-hidden="true"
            className="h-0.5 w-36 overflow-hidden rounded-full sm:w-44"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.12)'
                : 'rgba(0, 0, 0, 0.08)',
            }}
          >
            <div
              className="luminca-intro-progress-bar h-full rounded-full"
              style={
                {
                  backgroundColor: primaryAccent,
                  '--intro-duration': `${progressDurationMs}ms`,
                } as CSSProperties
              }
            />
          </div>
        </div>
      </div>

      {/* Minimal Architectural Footer */}
      <div
        className="relative z-10 text-center text-[11px] tracking-wide"
        style={{ color: mutedTextColor }}
      >
        Student Productivity Platform
      </div>
    </div>
  );
}
