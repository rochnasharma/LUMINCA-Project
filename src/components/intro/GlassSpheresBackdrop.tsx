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

interface ParticleSpec {
  id: string;
  leftPct: number;
  topPct: number;
  sizePx: number;
  driftX: string;
  driftY: string;
  durationSec: number;
  delaySec: number;
  isStar?: boolean;
}

const AMBIENT_PARTICLES: readonly ParticleSpec[] = [
  { id: 'p1', leftPct: 9, topPct: 72, sizePx: 4, driftX: '14px', driftY: '-42px', durationSec: 8.5, delaySec: -1 },
  { id: 'p2', leftPct: 18, topPct: 28, sizePx: 7, driftX: '10px', driftY: '-28px', durationSec: 5.4, delaySec: -2.2, isStar: true },
  { id: 'p3', leftPct: 29, topPct: 84, sizePx: 3.5, driftX: '-12px', driftY: '-46px', durationSec: 10.5, delaySec: -4 },
  { id: 'p4', leftPct: 37, topPct: 19, sizePx: 6, driftX: '8px', driftY: '-24px', durationSec: 4.8, delaySec: -0.7, isStar: true },
  { id: 'p5', leftPct: 45, topPct: 62, sizePx: 4, driftX: '16px', driftY: '-38px', durationSec: 9.2, delaySec: -3.5 },
  { id: 'p6', leftPct: 58, topPct: 14, sizePx: 7.5, driftX: '-10px', driftY: '-30px', durationSec: 6.1, delaySec: -1.8, isStar: true },
  { id: 'p7', leftPct: 67, topPct: 78, sizePx: 3.5, driftX: '12px', driftY: '-44px', durationSec: 11, delaySec: -5.2 },
  { id: 'p8', leftPct: 76, topPct: 38, sizePx: 6.5, driftX: '-14px', driftY: '-34px', durationSec: 5.1, delaySec: -3.1, isStar: true },
  { id: 'p9', leftPct: 84, topPct: 64, sizePx: 4.5, driftX: '-10px', driftY: '-40px', durationSec: 9.8, delaySec: -2.6 },
  { id: 'p10', leftPct: 91, topPct: 22, sizePx: 6, driftX: '-16px', driftY: '-28px', durationSec: 5.9, delaySec: -4.4, isStar: true },
  { id: 'p11', leftPct: 22, topPct: 48, sizePx: 3, driftX: '12px', driftY: '-36px', durationSec: 12, delaySec: -6.1 },
  { id: 'p12', leftPct: 53, topPct: 88, sizePx: 3.5, driftX: '10px', driftY: '-42px', durationSec: 10.2, delaySec: -1.3 },
];

interface CloudSpec {
  id: string;
  leftPct: number;
  topPct: number;
  widthPx: number;
  heightPx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
}

const SKY_CLOUDS: readonly CloudSpec[] = [
  { id: 'cloud-1', leftPct: -8, topPct: 8, widthPx: 440, heightPx: 150, durationSec: 44, delaySec: -8, opacity: 0.72 },
  { id: 'cloud-2', leftPct: 54, topPct: 14, widthPx: 380, heightPx: 130, durationSec: 54, delaySec: -21, opacity: 0.65 },
  { id: 'cloud-3', leftPct: 22, topPct: 44, widthPx: 480, heightPx: 165, durationSec: 62, delaySec: -14, opacity: 0.56 },
  { id: 'cloud-4', leftPct: 68, topPct: 68, widthPx: 420, heightPx: 145, durationSec: 48, delaySec: -30, opacity: 0.62 },
  { id: 'cloud-5', leftPct: 4, topPct: 76, widthPx: 360, heightPx: 125, durationSec: 58, delaySec: -5, opacity: 0.58 },
];

function SparkleGlyph({
  color,
  sizePx,
}: {
  color: string;
  sizePx: number;
}) {
  return (
    <span
      className="relative block"
      style={{
        width: sizePx,
        height: sizePx,
      }}
    >
      <span
        className="absolute top-1/2 left-0 h-[1.5px] w-full -translate-y-1/2 rounded-full"
        style={{ background: color, boxShadow: `0 0 6px ${color}` }}
      />
      <span
        className="absolute top-0 left-1/2 h-full w-[1.5px] -translate-x-1/2 rounded-full"
        style={{ background: color, boxShadow: `0 0 6px ${color}` }}
      />
    </span>
  );
}

function ThemeEnvironmentAtmosphere({
  themeId,
  reducedMotion,
}: {
  themeId: ThemeId;
  reducedMotion: boolean;
}) {
  if (themeId === 'dark') {
    // Preserved classic Dark Mode ambient lighting
    return (
      <>
        <div
          className="luminca-aura-float absolute -top-[18%] left-[14%] h-[62vw] max-h-[580px] w-[62vw] max-w-[580px] rounded-full opacity-55 will-change-transform"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.14) 0%, rgba(17, 18, 21, 0) 70%)',
          }}
        />
        <div
          className="luminca-aura-float absolute right-[6%] -bottom-[16%] h-[54vw] max-h-[520px] w-[54vw] max-w-[520px] rounded-full opacity-50 will-change-transform"
          style={{
            animationDelay: '-6s',
            background:
              'radial-gradient(circle, rgba(167, 139, 250, 0.11) 0%, rgba(17, 18, 21, 0) 72%)',
          }}
        />
      </>
    );
  }

  if (themeId === 'yellow') {
    // Warm Sunshine Morning: soft golden rays, warm amber ambient blooms & drifting sparkles
    return (
      <>
        <div
          className="luminca-aura-float absolute -top-[22%] -left-[8%] h-[68vw] max-h-[640px] w-[68vw] max-w-[640px] rounded-full opacity-70"
          style={{
            background:
              'radial-gradient(circle, rgba(251, 211, 108, 0.34) 0%, rgba(255, 243, 196, 0.12) 48%, rgba(255, 253, 242, 0) 72%)',
          }}
        />
        <div
          className="luminca-aura-float absolute right-[2%] -bottom-[18%] h-[56vw] max-h-[540px] w-[56vw] max-w-[540px] rounded-full opacity-60"
          style={{
            animationDelay: '-7s',
            background:
              'radial-gradient(circle, rgba(242, 192, 92, 0.24) 0%, rgba(255, 248, 223, 0) 72%)',
          }}
        />

        {/* Delicate drifting sunshine rays */}
        {[
          { left: '8%', width: '28%', duration: '24s', delay: '-4s' },
          { left: '34%', width: '24%', duration: '29s', delay: '-14s' },
          { left: '62%', width: '26%', duration: '21s', delay: '-9s' },
        ].map((ray, idx) => (
          <div
            key={`sunray-${idx}`}
            className={reducedMotion ? 'absolute -top-[25%] h-[145%]' : 'luminca-sunray absolute -top-[25%] h-[145%]'}
            style={
              {
                left: ray.left,
                width: ray.width,
                '--ray-duration': ray.duration,
                animationDelay: ray.delay,
                background:
                  'linear-gradient(108deg, rgba(255, 236, 179, 0) 15%, rgba(255, 222, 125, 0.24) 50%, rgba(255, 236, 179, 0) 85%)',
              } as CSSProperties
            }
          />
        ))}

        {/* Golden floating particles & subtle 4-point sparkles */}
        {AMBIENT_PARTICLES.map((p) => (
          <div
            key={`yellow-${p.id}`}
            className={
              reducedMotion
                ? 'absolute'
                : p.isStar
                  ? 'luminca-sparkle-twinkle absolute'
                  : 'luminca-particle-float absolute'
            }
            style={
              {
                left: `${p.leftPct}%`,
                top: `${p.topPct}%`,
                '--p-drift-x': p.driftX,
                '--p-drift-y': p.driftY,
                '--p-duration': `${p.durationSec}s`,
                '--twinkle-duration': `${p.durationSec}s`,
                animationDelay: `${p.delaySec}s`,
              } as CSSProperties
            }
          >
            {p.isStar ? (
              <SparkleGlyph color="rgba(218, 165, 58, 0.82)" sizePx={p.sizePx + 2} />
            ) : (
              <span
                className="block rounded-full"
                style={{
                  width: p.sizePx,
                  height: p.sizePx,
                  background:
                    'radial-gradient(circle, rgba(255, 234, 158, 0.95) 0%, rgba(226, 176, 62, 0.5) 65%, transparent 100%)',
                  boxShadow: '0 0 8px rgba(229, 185, 79, 0.45)',
                }}
              />
            )}
          </div>
        ))}
      </>
    );
  }

  if (themeId === 'blue') {
    // Peaceful Floating Sky: drifting translucent clouds, powder-blue wash & airy sky motes
    return (
      <>
        <div
          className="luminca-aura-float absolute -top-[20%] left-[12%] h-[62vw] max-h-[580px] w-[66vw] max-w-[640px] rounded-full opacity-65"
          style={{
            background:
              'radial-gradient(circle, rgba(186, 220, 252, 0.42) 0%, rgba(230, 243, 255, 0) 72%)',
          }}
        />
        <div
          className="luminca-aura-float absolute right-[4%] -bottom-[16%] h-[54vw] max-h-[520px] w-[54vw] max-w-[520px] rounded-full opacity-55"
          style={{
            animationDelay: '-8s',
            background:
              'radial-gradient(circle, rgba(134, 182, 232, 0.28) 0%, rgba(242, 247, 253, 0) 72%)',
          }}
        />

        {/* Soft translucent sky clouds drifting continuously */}
        {SKY_CLOUDS.map((cloud) => (
          <div
            key={cloud.id}
            className={
              reducedMotion
                ? 'absolute rounded-full'
                : 'luminca-cloud-drift absolute rounded-full'
            }
            style={
              {
                left: `${cloud.leftPct}%`,
                top: `${cloud.topPct}%`,
                width: `clamp(${Math.round(cloud.widthPx * 0.55)}px, 34vw, ${cloud.widthPx}px)`,
                height: `clamp(${Math.round(cloud.heightPx * 0.58)}px, 12vw, ${cloud.heightPx}px)`,
                '--cloud-duration': `${cloud.durationSec}s`,
                animationDelay: `${cloud.delaySec}s`,
                opacity: cloud.opacity,
                background:
                  'radial-gradient(ellipse 68% 62% at 50% 58%, rgba(255, 255, 255, 0.92) 0%, rgba(235, 245, 255, 0.62) 48%, rgba(214, 233, 252, 0.18) 76%, rgba(242, 247, 253, 0) 100%)',
                boxShadow:
                  'inset 0 8px 24px rgba(255, 255, 255, 0.85), 0 18px 42px rgba(105, 160, 219, 0.08)',
              } as CSSProperties
            }
          />
        ))}

        {/* Airy drifting sky glow particles */}
        {AMBIENT_PARTICLES.map((p) => (
          <div
            key={`blue-${p.id}`}
            className={reducedMotion ? 'absolute' : 'luminca-particle-float absolute'}
            style={
              {
                left: `${p.leftPct}%`,
                top: `${p.topPct}%`,
                '--p-drift-x': p.driftX,
                '--p-drift-y': p.driftY,
                '--p-duration': `${p.durationSec + 2}s`,
                animationDelay: `${p.delaySec}s`,
              } as CSSProperties
            }
          >
            <span
              className="block rounded-full"
              style={{
                width: p.isStar ? p.sizePx - 1 : p.sizePx + 0.5,
                height: p.isStar ? p.sizePx - 1 : p.sizePx + 0.5,
                background:
                  'radial-gradient(circle, rgba(255, 255, 255, 0.96) 0%, rgba(154, 198, 242, 0.6) 65%, transparent 100%)',
                boxShadow: '0 0 8px rgba(134, 182, 232, 0.5)',
              }}
            />
          </div>
        ))}
      </>
    );
  }

  if (themeId === 'pink') {
    // Dreamy Whimsical Blush: delicate floating blush orbs, rose ambient wash & subtle sparkles
    return (
      <>
        <div
          className="luminca-aura-float absolute -top-[18%] left-[10%] h-[62vw] max-h-[580px] w-[62vw] max-w-[580px] rounded-full opacity-65"
          style={{
            background:
              'radial-gradient(circle, rgba(244, 199, 215, 0.44) 0%, rgba(252, 246, 248, 0) 72%)',
          }}
        />
        <div
          className="luminca-aura-float absolute right-[6%] -bottom-[16%] h-[54vw] max-h-[520px] w-[54vw] max-w-[520px] rounded-full opacity-55"
          style={{
            animationDelay: '-6s',
            background:
              'radial-gradient(circle, rgba(219, 178, 206, 0.3) 0%, rgba(252, 246, 248, 0) 72%)',
          }}
        />

        {/* Delicate floating blush bokeh orbs */}
        {[
          { left: '12%', top: '26%', size: 150, dx: '16px', dy: '-18px', dur: '17s', delay: '-2s' },
          { left: '72%', top: '16%', size: 190, dx: '-18px', dy: '14px', dur: '21s', delay: '-8s' },
          { left: '42%', top: '66%', size: 165, dx: '14px', dy: '-14px', dur: '19s', delay: '-5s' },
          { left: '84%', top: '70%', size: 130, dx: '-12px', dy: '-20px', dur: '16s', delay: '-11s' },
        ].map((orb, idx) => (
          <div
            key={`blush-orb-${idx}`}
            className={
              reducedMotion
                ? 'absolute rounded-full'
                : 'luminca-blush-orb absolute rounded-full'
            }
            style={
              {
                left: orb.left,
                top: orb.top,
                width: `clamp(${Math.round(orb.size * 0.6)}px, 14vw, ${orb.size}px)`,
                height: `clamp(${Math.round(orb.size * 0.6)}px, 14vw, ${orb.size}px)`,
                '--p-drift-x': orb.dx,
                '--p-drift-y': orb.dy,
                '--orb-duration': orb.dur,
                animationDelay: orb.delay,
                background:
                  'radial-gradient(circle at 32% 28%, rgba(255, 255, 255, 0.9) 0%, rgba(242, 198, 214, 0.42) 55%, rgba(252, 246, 248, 0) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.7)',
              } as CSSProperties
            }
          />
        ))}

        {/* Tiny floating sparkles & soft rose glimmers */}
        {AMBIENT_PARTICLES.map((p) => (
          <div
            key={`pink-${p.id}`}
            className={
              reducedMotion
                ? 'absolute'
                : p.isStar
                  ? 'luminca-sparkle-twinkle absolute'
                  : 'luminca-particle-float absolute'
            }
            style={
              {
                left: `${p.leftPct}%`,
                top: `${p.topPct}%`,
                '--p-drift-x': p.driftX,
                '--p-drift-y': p.driftY,
                '--p-duration': `${p.durationSec + 1}s`,
                '--twinkle-duration': `${p.durationSec - 0.4}s`,
                animationDelay: `${p.delaySec}s`,
              } as CSSProperties
            }
          >
            {p.isStar ? (
              <SparkleGlyph color="rgba(206, 134, 162, 0.78)" sizePx={p.sizePx + 1.5} />
            ) : (
              <span
                className="block rounded-full"
                style={{
                  width: p.sizePx,
                  height: p.sizePx,
                  background:
                    'radial-gradient(circle, rgba(255, 250, 252, 0.95) 0%, rgba(226, 168, 190, 0.55) 70%, transparent 100%)',
                  boxShadow: '0 0 8px rgba(214, 133, 163, 0.42)',
                }}
              />
            )}
          </div>
        ))}
      </>
    );
  }

  // Heroic Classical White: Pearl & Alabaster atmosphere + subtle champagne-gold sunlit rays + floating dust motes
  return (
    <>
      <div
        className="luminca-aura-float absolute -top-[22%] left-[14%] h-[68vw] max-h-[640px] w-[68vw] max-w-[640px] rounded-full opacity-75"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 253, 246, 0.95) 0%, rgba(235, 223, 192, 0.24) 48%, rgba(250, 248, 244, 0) 74%)',
        }}
      />
      <div
        className="luminca-aura-float absolute right-[6%] -bottom-[18%] h-[56vw] max-h-[540px] w-[56vw] max-w-[540px] rounded-full opacity-60"
        style={{
          animationDelay: '-8s',
          background:
            'radial-gradient(circle, rgba(214, 184, 120, 0.2) 0%, rgba(250, 248, 244, 0) 72%)',
        }}
      />

      {/* Classical architectural morning sunbeams */}
      {[
        { left: '12%', width: '26%', duration: '26s', delay: '-5s' },
        { left: '44%', width: '30%', duration: '31s', delay: '-16s' },
      ].map((ray, idx) => (
        <div
          key={`palace-ray-${idx}`}
          className={
            reducedMotion
              ? 'absolute -top-[28%] h-[155%]'
              : 'luminca-palace-ray absolute -top-[28%] h-[155%]'
          }
          style={
            {
              left: ray.left,
              width: ray.width,
              '--ray-duration': ray.duration,
              animationDelay: ray.delay,
              background:
                'linear-gradient(116deg, rgba(255, 252, 242, 0) 14%, rgba(255, 251, 238, 0.65) 45%, rgba(210, 180, 118, 0.14) 58%, rgba(255, 252, 242, 0) 86%)',
            } as CSSProperties
          }
        />
      ))}

      {/* Fine sunlit champagne & pearl dust motes floating inside sunbeams */}
      {AMBIENT_PARTICLES.map((p) => (
        <div
          key={`white-dust-${p.id}`}
          className={reducedMotion ? 'absolute' : 'luminca-dust-mote absolute'}
          style={
            {
              left: `${p.leftPct}%`,
              top: `${p.topPct}%`,
              '--p-drift-x': p.driftX,
              '--p-drift-y': p.driftY,
              '--p-duration': `${p.durationSec + 6}s`,
              animationDelay: `${p.delaySec}s`,
            } as CSSProperties
          }
        >
          <span
            className="block rounded-full"
            style={{
              width: p.isStar ? 3.5 : p.sizePx - 0.5,
              height: p.isStar ? 3.5 : p.sizePx - 0.5,
              background:
                'radial-gradient(circle, rgba(255, 252, 244, 0.98) 0%, rgba(196, 164, 98, 0.52) 70%, transparent 100%)',
              boxShadow: '0 0 6px rgba(184, 155, 94, 0.36)',
            }}
          />
        </div>
      ))}
    </>
  );
}

function ThemeBackdropScene({
  themeId,
  variant,
  reducedMotion,
  className = '',
}: {
  themeId: ThemeId;
  variant: 'hero' | 'workspace' | 'auth';
  reducedMotion: boolean;
  className?: string;
}) {
  const themeDef = resolveThemeDefinition(themeId);
  const isDark = themeDef.isDark;
  const accentHex = isDark ? '#38bdf8' : themeDef.preview.primaryAccent;
  const secondaryHex = isDark ? '#60a5fa' : themeDef.preview.secondaryAccent;

  return (
    <div className={`absolute inset-0 ${className}`}>
      {/* Per-theme animated atmosphere layer */}
      <ThemeEnvironmentAtmosphere
        themeId={themeDef.id}
        reducedMotion={reducedMotion}
      />

      {/* Optical Glass Spheres */}
      {SPHERES.map((sphere) => {
        const tint = sphere.tintPrimary ? accentHex : secondaryHex;
        return (
          <div
            key={`${themeDef.id}-${sphere.id}`}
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
                    ? 'radial-gradient(circle, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 75%)'
                    : 'radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0) 78%)',
                }}
              />
              {/* Subtle lower-right rim reflection */}
              <span
                className="absolute right-[14%] bottom-[12%] h-[14%] w-[24%] -rotate-20 rounded-full"
                style={{
                  background: isDark
                    ? 'radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, rgba(56, 189, 248, 0) 78%)'
                    : `radial-gradient(circle, ${tint}40 0%, rgba(255, 255, 255, 0) 80%)`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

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
  const [leavingTheme, setLeavingTheme] = useState<ThemeId | null>(null);
  const prevThemeRef = useRef<ThemeId>(themeDef.id);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prevThemeRef.current === themeDef.id) return;
    const oldTheme = prevThemeRef.current;
    prevThemeRef.current = themeDef.id;
    if (reducedMotion || typeof window === 'undefined') return;
    setLeavingTheme(oldTheme);
    const timerId = window.setTimeout(() => {
      setLeavingTheme(null);
    }, 460);
    return () => window.clearTimeout(timerId);
  }, [themeDef.id, reducedMotion]);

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
        rafId = window.requestAnimationFrame(commitCoords);
      }
    }

    function commitCoords() {
      applyCoords();
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [interactive, reducedMotion]);

  const variantOpacity =
    variant === 'workspace'
      ? isDark
        ? 'opacity-70'
        : 'opacity-72'
      : variant === 'auth'
        ? 'opacity-85'
        : '';

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden select-none transition-opacity duration-300 ${variantOpacity} ${className}`}
      style={
        {
          '--parallax-x': '0',
          '--parallax-y': '0',
        } as CSSProperties
      }
    >
      {leavingTheme && leavingTheme !== themeDef.id && (
        <ThemeBackdropScene
          key={`leaving-${leavingTheme}`}
          themeId={leavingTheme}
          variant={variant}
          reducedMotion={reducedMotion}
          className="opacity-0 transition-opacity duration-500"
        />
      )}
      <ThemeBackdropScene
        key={`active-${themeDef.id}`}
        themeId={themeDef.id}
        variant={variant}
        reducedMotion={reducedMotion}
        className={reducedMotion ? '' : 'luminca-backdrop-enter'}
      />
    </div>
  );
}
