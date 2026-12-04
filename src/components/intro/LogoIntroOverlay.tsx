import { useEffect, useState } from 'react';
import { LiquidGlassLogo } from '@/components/liquid-glass-logo';
import { liquidGlassLogoFinishTime } from '@/components/liquid-glass-logo-renderer';
import { markIntroSeenInSession, prefersReducedMotion } from '@/lib/intro';
import { cn } from '@/lib/utils';

interface LogoIntroOverlayProps {
  onComplete: () => void;
}

// Hold briefly after LiquidGlassLogo settles onto the final LUMINCA mark (1.75s on #000000).
const LOGO_HOLD_MS = 450;
const FADE_DURATION_MS = 420;
const REDUCED_MOTION_HOLD_MS = 250;

export function LogoIntroOverlay({ onComplete }: LogoIntroOverlayProps) {
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const [fading, setFading] = useState(false);

  useEffect(() => {
    markIntroSeenInSession();

    const finishMs =
      liquidGlassLogoFinishTime({ ending: 'logo', background: '#000000' }) *
      1000;
    const holdUntilFadeMs = reducedMotion
      ? REDUCED_MOTION_HOLD_MS
      : finishMs + LOGO_HOLD_MS;
    const fadeMs = reducedMotion ? 0 : FADE_DURATION_MS;

    const fadeTimer = window.setTimeout(() => {
      if (fadeMs === 0) {
        onComplete();
        return;
      }
      setFading(true);
    }, holdUntilFadeMs);

    const completeTimer =
      fadeMs > 0
        ? window.setTimeout(() => {
            onComplete();
          }, holdUntilFadeMs + fadeMs)
        : undefined;

    return () => {
      window.clearTimeout(fadeTimer);
      if (completeTimer !== undefined) {
        window.clearTimeout(completeTimer);
      }
    };
  }, [onComplete, reducedMotion]);

  return (
    <div
      role="presentation"
      aria-label="LUMINCA introduction"
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center bg-black',
        !reducedMotion && 'transition-opacity duration-400 ease-out',
        fading ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
    >
      <div className="w-full max-w-[480px] px-6">
        <LiquidGlassLogo
          logo="/logo.svg"
          ending="logo"
          style={{ height: 480 }}
          aria-label="LUMINCA"
        />
      </div>
    </div>
  );
}
