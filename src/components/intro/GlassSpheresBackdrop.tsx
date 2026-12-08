import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/intro';
import { resolveThemeDefinition } from '@/lib/theme';
import type { ThemeId } from '@/types/study';

interface GlassSphereSpec {
  id: string;
  size: number;
  mobileScale: number;
  leftPct: number;
  topPct: number;
  depth: number; // controls parallax travel (positive/negative for dimensionality)
  driftX: string;
  driftY: string;
  durationSec: number;
  delaySec: number;
  blurPx: number;
  zOrder: 'back' | 'mid' | 'front';
  tintPrimary: boolean;
}

const SPHERES: readonly GlassSphereSpec[] = [
  {
    id: 'sphere-xl-left',
    size: 270,
    mobileScale: 0.62,
    leftPct: -4,
    topPct: 58,
    depth: 26,
    driftX: '18px',
    driftY: '-22px',
    durationSec: 16,
    delaySec: 0,
    blurPx: 1,
    zOrder: 'back',
    tintPrimary: true,
  },
  {
    id: 'sphere-xl-right',
    size: 230,
    mobileScale: 0.58,
    leftPct: 78,
    topPct: 8,
    depth: -22,
    driftX: '-16px',
    driftY: '18px',
    durationSec: 18,
    delaySec: 0.8,
    blurPx: 1.5,
    zOrder: 'back',
    tintPrimary: false,
  },
  {
    id: 'sphere-md-top-left',
    size: 118,
    mobileScale: 0.72,
    leftPct: 14,
    topPct: 14,
    depth: 18,
    driftX: '12px',
    driftY: '14px',
    durationSec: 13,
    delaySec: 0.4,
    blurPx: 0,
    zOrder: 'mid',
    tintPrimary: false,
  },
  {
    id: 'sphere-md-bottom-right',
    size: 136,
    mobileScale: 0.7,
    leftPct: 74,
    topPct: 68,
    depth: 30,
    driftX: '-14px',
    driftY: '-16px',
    durationSec: 14,
    delaySec: 1.2,
    blurPx: 0,
    zOrder: 'front',
    tintPrimary: true,
  },
  {
    id: 'sphere-sm-center-left',
    size: 64,
    mobileScale: 0.82,
    leftPct: 24,
    topPct: 54,
    depth: -15,
    driftX: '10px',
    driftY: '-12px',
    durationSec: 11,
    delaySec: 0.6,
    blurPx: 0,
    zOrder: 'front',
    tintPrimary: true,
  },
  {
    id: 'sphere-sm-upper-right',
    size: 52,
    mobileScale: 0.85,
    leftPct: 64,
    topPct: 24,
    depth: 20,
    driftX: '-10px',
    driftY: '12px',
    durationSec: 10.5,
    delaySec: 1.5,
    blurPx: 0,
    zOrder: 'front',
    tintPrimary: false,
  },
  {
    id: 'sphere-xs-lower-center',
    size: 38,
    mobileScale: 0.9,
    leftPct: 48,
    topPct: 82,
    depth: 12,
    driftX: '8px',
    driftY: '-10px',
    durationSec: 12,
    delaySec: 0.3,
    blurPx: 0,
    zOrder: 'mid',
    tintPrimary: true,
  },
];

interface GlassSpheresBackdropProps {
  themeId: ThemeId;
  interactive?: boolean;
  variant?: 'hero' | 'workspace' | 'auth';
  className?: string;
}

export function GlassSpheresBackdrop({
  themeId,
  interactive = true,
  variant = 'hero',
  className = '',
}: GlassSpheresBackdropProps) {
  const themeDef = resolveThemeDefinition(themeId);
  const isDark = themeDef.isDark;
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!interactive || reducedMotion || typeof window === 'undefined') return;
    const targetEl = containerRef.current;
    if (!targetEl) return;

    let rafId = 0;
    let nextX = 0;
    let nextY = 0;

    function applyCoords() {
      rafId = 0;
      if (!targetEl) return;
      targetEl.style.setProperty('--parallax-x', `${nextX.toFixed(3)}`);
      targetEl.style.setProperty('--parallax-y', `${nextY.toFixed(3)}`);
    }

    function handlePointerMove(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      nextX = (event.clientX / w - 0.5) * 2; // -1 .. 1
      nextY = (event.clientY / h - 0.5) * 2;
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyCoords);
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [interactive, reducedMotion]);

  const accentHex = isDark ? '#38bdf8' : themeDef.preview.primaryAccent;
  const secondaryHex = isDark ? '#60a5fa' : themeDef.preview.secondaryAccent;
  const variantOpacity =
    variant === 'workspace'
      ? isDark
        ? 'opacity-70'
        : 'opacity-65'
      : variant === 'auth'
        ? 'opacity-85'
        : '';

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${variantOpacity} ${className}`}
      style={
        {
          '--parallax-x': '0',
          '--parallax-y': '0',
        } as CSSProperties
      }
    >
      {/* Subtle drifting ambient light washes */}
      <div
        className="luminca-aura-float absolute -top-[18%] left-[14%] h-[62vw] max-h-[580px] w-[62vw] max-w-[580px] rounded-full opacity-55 will-change-transform"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(56, 189, 248, 0.14) 0%, rgba(17, 18, 21, 0) 70%)'
            : `radial-gradient(circle, ${secondaryHex}4d 0%, rgba(255, 255, 255, 0) 72%)`,
        }}
      />
      <div
        className="luminca-aura-float absolute right-[6%] -bottom-[16%] h-[54vw] max-h-[520px] w-[54vw] max-w-[520px] rounded-full opacity-50 will-change-transform"
        style={{
          animationDelay: '-6s',
          background: isDark
            ? 'radial-gradient(circle, rgba(167, 139, 250, 0.11) 0%, rgba(17, 18, 21, 0) 72%)'
            : `radial-gradient(circle, ${accentHex}30 0%, rgba(255, 255, 255, 0) 72%)`,
        }}
      />

      {/* Optical Glass Spheres */}
      {SPHERES.map((sphere) => {
        const tint = sphere.tintPrimary ? accentHex : secondaryHex;
        return (
          <div
            key={sphere.id}
            className="absolute will-change-transform"
            style={{
              left: `${sphere.leftPct}%`,
              top: `${sphere.topPct}%`,
              width: `clamp(${Math.round(sphere.size * sphere.mobileScale)}px, ${Math.round(sphere.size * 0.18)}vw, ${sphere.size}px)`,
              height: `clamp(${Math.round(sphere.size * sphere.mobileScale)}px, ${Math.round(sphere.size * 0.18)}vw, ${sphere.size}px)`,
              transform: `translate3d(calc(var(--parallax-x, 0) * ${sphere.depth}px), calc(var(--parallax-y, 0) * ${sphere.depth}px), 0)`,
              transition: reducedMotion
                ? undefined
                : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              zIndex:
                sphere.zOrder === 'front'
                  ? 3
                  : sphere.zOrder === 'mid'
                    ? 2
                    : 1,
            }}
          >
            <div
              className={
                reducedMotion
                  ? 'relative size-full rounded-full'
                  : 'luminca-sphere-drift relative size-full rounded-full'
              }
              style={
                {
                  '--drift-x': sphere.driftX,
                  '--drift-y': sphere.driftY,
                  '--drift-duration': `${sphere.durationSec}s`,
                  animationDelay: `${sphere.delaySec}s`,
                  filter:
                    variant !== 'workspace' && sphere.blurPx > 0
                      ? `blur(${sphere.blurPx}px)`
                      : undefined,
                  background: isDark
                    ? `radial-gradient(120% 120% at 28% 24%, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.08) 26%, rgba(24, 28, 38, 0.42) 64%, rgba(12, 14, 18, 0.72) 100%)`
                    : `radial-gradient(120% 120% at 28% 24%, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.58) 34%, ${tint}22 70%, rgba(255, 255, 255, 0.42) 100%)`,
                  border: isDark
                    ? '1px solid rgba(255, 255, 255, 0.14)'
                    : '1px solid rgba(255, 255, 255, 0.85)',
                  boxShadow: isDark
                    ? `inset 0 1px 2px rgba(255, 255, 255, 0.22), inset 0 -10px 24px rgba(56, 189, 248, 0.08), 0 24px 60px rgba(0, 0, 0, 0.48)`
                    : `inset 0 2px 4px rgba(255, 255, 255, 0.95), inset 0 -12px 28px ${tint}26, 0 20px 54px rgba(15, 23, 42, 0.07)`,
                } as CSSProperties
              }
            >
              {/* Crisp upper-left optical specular glare */}
              <span
                className="absolute top-[14%] left-[18%] h-[22%] w-[36%] -rotate-25 rounded-full"
                style={{
                  background: isDark
                    ? 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 100%)'
                    : 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 100%)',
                }}
              />
              {/* Bottom rim refraction arc */}
              <span
                className="absolute right-[16%] bottom-[12%] h-[10%] w-[44%] rounded-full"
                style={{
                  background: isDark
                    ? `linear-gradient(90deg, transparent, ${accentHex}44, transparent)`
                    : `linear-gradient(90deg, transparent, rgba(255,255,255,0.75), transparent)`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
