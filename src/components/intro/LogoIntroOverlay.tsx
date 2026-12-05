import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { LiquidGlassLogo } from '@/components/liquid-glass-logo';
import {
  markIntroSeenInSession,
  prefersReducedMotion,
  type IntroPlaybackMode,
} from '@/lib/intro';
import { playWelcomeSound, shouldPlayWelcomeSound } from '@/lib/sound';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { SoundPreference, ThemeId } from '@/types/study';

interface LogoIntroOverlayProps {
  themeId: ThemeId;
  soundPrefs: SoundPreference;
  mode?: Exclude<IntroPlaybackMode, 'none'>;
  forceWelcomeAudio?: boolean;
  onComplete: () => void;
  onSoundBlocked?: () => void;
}

interface FloatingBubbleSpec {
  id: number;
  sizePx: number;
  leftPct: number;
  topPct: number;
  delaySec: number;
  durationSec: number;
  driftX: string;
  usePrimary: boolean;
}

const FLOATING_BUBBLES: readonly FloatingBubbleSpec[] = [
  { id: 1, sizePx: 74, leftPct: 12, topPct: 70, delaySec: 0, durationSec: 5.4, driftX: '14px', usePrimary: true },
  { id: 2, sizePx: 42, leftPct: 82, topPct: 24, delaySec: 0.5, durationSec: 4.8, driftX: '-12px', usePrimary: false },
  { id: 3, sizePx: 58, leftPct: 22, topPct: 22, delaySec: 0.9, durationSec: 5.8, driftX: '10px', usePrimary: false },
  { id: 4, sizePx: 88, leftPct: 76, topPct: 68, delaySec: 0.3, durationSec: 6.1, driftX: '-16px', usePrimary: true },
  { id: 5, sizePx: 26, leftPct: 48, topPct: 82, delaySec: 1.1, durationSec: 4.5, driftX: '8px', usePrimary: true },
  { id: 6, sizePx: 32, leftPct: 64, topPct: 16, delaySec: 0.7, durationSec: 4.9, driftX: '-8px', usePrimary: false },
];

const PARTICLES = [
  { id: 'p1', left: '18%', top: '34%', size: 5, delay: '0.2s' },
  { id: 'p2', left: '34%', top: '18%', size: 4, delay: '0.8s' },
  { id: 'p3', left: '72%', top: '32%', size: 5, delay: '0.4s' },
  { id: 'p4', left: '84%', top: '52%', size: 4, delay: '1.1s' },
  { id: 'p5', left: '26%', top: '76%', size: 4, delay: '0.6s' },
  { id: 'p6', left: '66%', top: '78%', size: 6, delay: '1.3s' },
] as const;

const FADE_DURATION_MS = 380;
const FULL_AUTO_COMPLETE_MS = 4400;
const SHORT_AUTO_COMPLETE_MS = 1550;

export function LogoIntroOverlay({
  themeId,
  soundPrefs,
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
          }, 950)
        : undefined;

    const scene3Timer =
      mode === 'full' && !reducedMotion
        ? window.setTimeout(() => {
            setScene(3);
          }, 1950)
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
  const backdropStyle: CSSProperties = isDark
    ? {
        background:
          'radial-gradient(circle at 50% 24%, rgba(56, 189, 248, 0.16), transparent 52%), radial-gradient(circle at 80% 78%, rgba(59, 130, 246, 0.14), transparent 50%), linear-gradient(160deg, #030712 0%, #050a18 55%, #0c162e 100%)',
      }
    : {
        background: `radial-gradient(circle at 50% 24%, ${themeDef.preview.secondaryAccent}66, transparent 54%), radial-gradient(circle at 82% 80%, ${themeDef.preview.primaryAccent}33, transparent 52%), linear-gradient(160deg, ${themeDef.preview.background} 0%, ${themeDef.preview.secondary} 100%)`,
      };

  const progressDurationMs =
    mode === 'short' ? SHORT_AUTO_COMPLETE_MS : FULL_AUTO_COMPLETE_MS;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LUMINCA opening welcome"
      data-theme={isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      style={backdropStyle}
      className={cn(
        'fixed inset-0 z-50 flex min-h-dvh flex-col justify-between overflow-y-auto px-4 py-5 text-foreground sm:px-8 sm:py-7',
        !reducedMotion && 'transition-opacity duration-300 ease-out',
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
    >
      {/* Floating ambient Liquid Glass bubbles & subtle starlight particles */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        {FLOATING_BUBBLES.map((bubble) => {
          const tintColor = bubble.usePrimary
            ? themeDef.preview.primaryAccent
            : themeDef.preview.secondaryAccent;
          return (
            <span
              key={bubble.id}
              className="luminca-intro-bubble absolute rounded-full backdrop-blur-md"
              style={
                {
                  width: bubble.sizePx,
                  height: bubble.sizePx,
                  left: `${bubble.leftPct}%`,
                  top: `${bubble.topPct}%`,
                  background: isDark
                    ? `radial-gradient(circle at 30% 30%, rgba(186, 230, 253, 0.25), rgba(14, 30, 62, 0.08))`
                    : `radial-gradient(circle at 30% 30%, #ffffffcc, ${tintColor}3a)`,
                  border: `1px solid ${isDark ? 'rgba(125, 211, 252, 0.24)' : themeDef.preview.border}`,
                  boxShadow: isDark
                    ? '0 8px 32px rgba(56, 189, 248, 0.14)'
                    : `0 10px 28px ${tintColor}28`,
                  animationDelay: `${bubble.delaySec}s`,
                  '--bubble-duration': `${bubble.durationSec}s`,
                  '--bubble-drift-x': bubble.driftX,
                } as CSSProperties
              }
            />
          );
        })}

        {PARTICLES.map((particle) => (
          <span
            key={particle.id}
            className="luminca-sparkle-dot absolute rounded-full"
            style={{
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              backgroundColor: themeDef.preview.primaryAccent,
              animationDelay: particle.delay,
              animationIterationCount: 'infinite',
              animationDuration: '3.2s',
            }}
          />
        ))}
      </div>

      {/* Top Bar: Theme badge & Skip Intro */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium backdrop-blur-md"
          style={{
            backgroundColor: isDark
              ? 'rgba(12, 22, 46, 0.72)'
              : `${themeDef.preview.card}d9`,
            borderColor: themeDef.preview.border,
            color: themeDef.preview.mutedText,
          }}
        >
          <Sparkles
            className="size-3"
            style={{ color: themeDef.preview.primaryAccent }}
          />
          <span>{themeDef.label}</span>
        </span>

        <button
          type="button"
          onClick={finishIntro}
          className="min-h-[40px] cursor-pointer rounded-full border px-4 py-1.5 text-xs font-medium backdrop-blur-md transition-all duration-200 hover:scale-[1.02]"
          style={{
            backgroundColor: isDark
              ? 'rgba(12, 22, 46, 0.72)'
              : `${themeDef.preview.card}e6`,
            borderColor: themeDef.preview.border,
            color: themeDef.preview.mutedText,
          }}
        >
          Skip Intro
        </button>
      </div>

      {/* Center Stage: Scenes 1 -> 2 -> 3 */}
      <div className="relative z-10 mx-auto my-auto flex w-full max-w-xl flex-col items-center py-4 text-center">
        {/* Scene 1: Centered Liquid Glass Logo + Tagline */}
        <div className="luminca-intro-logo-stage relative flex flex-col items-center">
          <div
            className="relative flex size-[170px] items-center justify-center overflow-hidden rounded-[36px] border p-3 shadow-xl backdrop-blur-xl sm:size-[220px] sm:rounded-[44px]"
            style={{
              backgroundColor: isDark
                ? 'rgba(10, 19, 40, 0.78)'
                : `${themeDef.preview.card}e8`,
              borderColor: isDark
                ? 'rgba(56, 189, 248, 0.28)'
                : themeDef.preview.border,
              boxShadow: isDark
                ? 'inset 0 1px 0 rgba(186, 230, 253, 0.14), 0 24px 64px rgba(2, 6, 23, 0.65)'
                : `inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 22px 54px ${themeDef.preview.primaryAccent}33`,
            }}
          >
            <LiquidGlassLogo
              key={themeDef.id}
              logo={isDark ? '/logo.svg' : '/logo-mark.svg'}
              theme={isDark ? 'dark' : 'light'}
              background={isDark ? '#071127' : themeDef.preview.secondary}
              tileColor={isDark ? '#0c162e' : themeDef.preview.card}
              logoColor={isDark ? '#ffffff' : themeDef.preview.text}
              ending="logo"
              style={{ height: 185 }}
              aria-label="LUMINCA Liquid Glass Brand Mark"
            />
          </div>

          <p
            className="luminca-intro-scene mt-5 text-xs font-medium tracking-wide sm:text-sm"
            style={{
              color: themeDef.preview.mutedText,
              animationDelay: '180ms',
            }}
          >
            Your Goals. Your Growth. Your LUMINCA.
          </p>
        </div>

        {/* Scene 2: LUMINCA Name + Welcome Message + Progress Indicator */}
        <div
          className={cn(
            'mt-4 space-y-2 transition-all duration-500 ease-out sm:mt-5',
            scene >= 2
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-2 opacity-0',
          )}
        >
          <h1
            className="text-3xl font-semibold tracking-[0.18em] sm:text-4xl"
            style={{ color: themeDef.preview.text }}
          >
            LUMINCA
          </h1>
          <p
            className="text-sm font-medium sm:text-base"
            style={{ color: themeDef.preview.mutedText }}
          >
            Make every moment count.
          </p>

          {/* Subtle shimmer progress track */}
          <div
            aria-hidden="true"
            className="mx-auto mt-3 h-1 w-44 overflow-hidden rounded-full sm:w-56"
            style={{
              backgroundColor: isDark
                ? 'rgba(148, 163, 184, 0.2)'
                : themeDef.preview.border,
            }}
          >
            <div
              className="luminca-intro-progress-bar h-full rounded-full"
              style={
                {
                  backgroundColor: themeDef.preview.primaryAccent,
                  '--intro-duration': `${progressDurationMs}ms`,
                } as CSSProperties
              }
            />
          </div>
        </div>

        {/* Scene 3: Enter LUMINCA Liquid Glass Button (clickable anytime, emphasized on reveal) */}
        <div
          className={cn(
            'mt-6 transition-all duration-500 ease-out sm:mt-7',
            scene >= 3
              ? 'translate-y-0 opacity-100'
              : 'translate-y-1 opacity-85',
          )}
        >
          <button
            type="button"
            onClick={finishIntro}
            className="group relative inline-flex min-h-[46px] cursor-pointer items-center gap-2.5 overflow-hidden rounded-2xl border px-7 py-3 text-sm font-semibold shadow-lg backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.985]"
            style={{
              background: isDark
                ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(14, 116, 144, 0.35))'
                : `linear-gradient(135deg, ${themeDef.preview.card}, ${themeDef.preview.secondaryAccent})`,
              borderColor: isDark
                ? 'rgba(125, 211, 252, 0.5)'
                : themeDef.preview.primaryAccent,
              color: isDark ? '#f0f9ff' : themeDef.preview.text,
              boxShadow: isDark
                ? 'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 12px 30px rgba(56, 189, 248, 0.2)'
                : `inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 12px 28px ${themeDef.preview.primaryAccent}38`,
            }}
          >
            <span>Enter LUMINCA</span>
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>

      {/* Subtle footer space */}
      <div
        className="relative z-10 text-center text-[11px]"
        style={{ color: themeDef.preview.mutedText }}
      >
        Personalised Study Prioritisation · Local-First &amp; Offline Ready
      </div>
    </div>
  );
}
