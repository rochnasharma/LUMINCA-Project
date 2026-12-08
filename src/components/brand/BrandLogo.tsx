import type { CSSProperties } from 'react';
import {
  DEFAULT_BRAND_LOGO_CONFIG,
  resolveActiveCustomAsset,
  resolveBrandThemePalette,
} from '@/lib/branding';
import { prefersReducedMotion } from '@/lib/intro';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type {
  BrandLogoConfig,
  BuiltInLogoId,
  ThemeId,
} from '@/types/study';

export function BuiltInLogoEmblem({
  builtInId,
  accentColor,
  inkColor,
  className = 'size-full',
}: {
  builtInId: BuiltInLogoId;
  accentColor: string;
  inkColor: string;
  className?: string;
}) {
  switch (builtInId) {
    case 'moon-star':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M36.5 14a16.5 16.5 0 1 0 15.2 22.8 13 13 0 1 1-15.2-22.8Z"
            fill={inkColor}
          />
          <path
            d="M44.5 14.5l2 5.4 5.5 2-5.5 2-2 5.4-2-5.4-5.4-2 5.4-2 2-5.4Z"
            fill={accentColor}
          />
        </svg>
      );

    case 'l-monogram':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="11"
            stroke={accentColor}
            strokeOpacity="0.7"
            strokeWidth="2.2"
          />
          <path d="M22 18v28h22v-5.5H28V18h-6Z" fill={inkColor} />
          <circle cx="42" cy="21" r="3" fill={accentColor} />
        </svg>
      );

    case 'orbit':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <ellipse
            cx="32"
            cy="32"
            rx="23"
            ry="10.5"
            transform="rotate(-24 32 32)"
            stroke={accentColor}
            strokeWidth="2.8"
          />
          <circle
            cx="32"
            cy="32"
            r="6.2"
            fill={inkColor}
          />
          <path
            d="M49 17.5l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6 1.6-4.2Z"
            fill={accentColor}
          />
        </svg>
      );

    case 'bloom':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M32 11c7.2 9.4 8.2 20.5 0 32-8.2-11.5-7.2-22.6 0-32Z"
            fill={inkColor}
          />
          <path
            d="M32 42c-10.5-4.4-16.8-12.5-18-22.2 8.4 3.5 14.4 10.6 18 22.2Z"
            fill={accentColor}
            fillOpacity="0.9"
          />
          <path
            d="M32 42c10.5-4.4 16.8-12.5 18-22.2-8.4 3.5-14.4 10.6-18 22.2Z"
            fill={accentColor}
            fillOpacity="0.9"
          />
          <circle cx="32" cy="50" r="2.8" fill={inkColor} />
        </svg>
      );

    case 'wordmark':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <text
            x="32"
            y="38"
            textAnchor="middle"
            fill={inkColor}
            fontSize="21"
            fontWeight="700"
            letterSpacing="1.6"
            fontFamily="Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
          >
            LM
          </text>
          <rect x="16" y="44" width="32" height="2.6" rx="1.3" fill={accentColor} />
        </svg>
      );

    case 'classic-luxury':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon
            points="32,8 50,18 54,36 42,52 22,52 10,36 14,18"
            stroke={accentColor}
            strokeWidth="2.4"
          />
          <path d="M25 22v22h15v-4.2H29.6V22H25Z" fill={inkColor} />
          <path
            d="M42.5 19l1.5 3.8 3.8 1.5-3.8 1.5-1.5 3.8-1.5-3.8-3.8-1.5 3.8-1.5 1.5-3.8Z"
            fill={accentColor}
          />
        </svg>
      );

    case 'guiding-star':
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            fill={inkColor}
            fillRule="evenodd"
            clipRule="evenodd"
            d="M32 8L38.4 25.6L56 32L38.4 38.4L32 56L25.6 38.4L8 32L25.6 25.6L32 8ZM32 21L28.2 28.2L21 32L28.2 35.8L32 43L35.8 35.8L43 32L35.8 28.2L32 21Z"
          />
          <circle cx="32" cy="32" r="3.4" fill={accentColor} />
        </svg>
      );
  }
}

export type BrandLogoContext =
  | 'sidebar'
  | 'collapsed'
  | 'header'
  | 'intro'
  | 'hero'
  | 'auth'
  | 'footer'
  | 'icon-only';

interface BrandLogoMarkProps {
  config?: BrandLogoConfig | null;
  themeId: ThemeId;
  context?: BrandLogoContext;
  showText?: boolean;
  subtitle?: string;
  animateReveal?: boolean;
  className?: string;
}

export function BrandLogoMark({
  config,
  themeId,
  context = 'header',
  showText,
  subtitle,
  animateReveal = false,
  className,
}: BrandLogoMarkProps) {
  const cfg = config ?? DEFAULT_BRAND_LOGO_CONFIG;
  const themeDef = resolveThemeDefinition(themeId);
  const palette = resolveBrandThemePalette(themeDef.id);
  const customAsset = resolveActiveCustomAsset(cfg, themeDef.isDark);
  const reducedMotion = prefersReducedMotion();

  const isShowcase = context === 'intro' || context === 'hero';
  const contextMultiplier =
    context === 'intro'
      ? 2.65
      : context === 'hero'
        ? 2.15
        : context === 'footer'
          ? 0.78
          : 1;

  const baseIconSize = Math.round(cfg.iconSizePx * cfg.sizeScale * contextMultiplier);
  const iconBoxSize =
    context === 'intro'
      ? Math.min(124, Math.max(56, baseIconSize))
      : context === 'hero'
        ? Math.min(96, Math.max(48, baseIconSize))
        : context === 'collapsed'
          ? Math.min(40, Math.max(26, Math.round(cfg.iconSizePx * cfg.sizeScale)))
          : Math.min(54, Math.max(22, baseIconSize));

  const effectiveWordmarkSize = Math.round(
    cfg.wordmarkSizePx * cfg.sizeScale * (context === 'footer' ? 0.85 : 1),
  );

  const shouldRenderText =
    showText ??
    (cfg.showWordmark &&
      context !== 'collapsed' &&
      context !== 'icon-only' &&
      context !== 'intro' &&
      context !== 'hero');

  const isVertical = cfg.arrangement === 'vertical' && shouldRenderText;
  const shouldReveal = animateReveal && cfg.introAnimationEnabled && !reducedMotion;

  const boxBackground =
    cfg.backgroundStyle === 'glass'
      ? palette.glassFill
      : cfg.backgroundStyle === 'solid'
        ? palette.solidFill
        : cfg.backgroundStyle === 'minimal'
          ? 'transparent'
          : 'transparent';

  const boxBorder =
    cfg.backgroundStyle === 'none'
      ? 'transparent'
      : cfg.backgroundStyle === 'minimal'
        ? palette.borderColor
        : palette.borderColor;

  const boxShadow =
    cfg.backgroundStyle === 'none' || cfg.backgroundStyle === 'minimal'
      ? undefined
      : cfg.positionMode === 'elevated'
        ? `0 8px 20px ${palette.glowColor}, inset 0 1px 0 rgba(255,255,255,0.22)`
        : `0 3px 12px ${palette.glowColor}, inset 0 1px 0 rgba(255,255,255,0.18)`;

  const alignClass =
    cfg.alignment === 'center'
      ? 'justify-center text-center'
      : cfg.alignment === 'left'
        ? 'justify-start text-left'
        : isVertical
          ? 'justify-center text-center'
          : 'justify-start text-left';

  const positionClass =
    cfg.positionMode === 'elevated'
      ? '-translate-y-0.5'
      : cfg.positionMode === 'flush'
        ? 'p-0'
        : '';

  const plateStyle: CSSProperties = {
    width: customAsset ? undefined : iconBoxSize,
    minWidth: iconBoxSize,
    maxWidth: isShowcase ? 140 : 120,
    height: iconBoxSize,
    padding: cfg.backgroundStyle === 'none' ? 0 : Math.max(4, Math.round(iconBoxSize * 0.16)),
    backgroundColor: boxBackground,
    borderColor: boxBorder,
    borderWidth: cfg.backgroundStyle === 'none' ? 0 : 1,
    boxShadow,
    backdropFilter: cfg.backgroundStyle === 'glass' ? 'blur(12px)' : undefined,
    WebkitBackdropFilter: cfg.backgroundStyle === 'glass' ? 'blur(12px)' : undefined,
  };

  return (
    <div
      className={cn(
        'relative inline-flex max-w-full min-w-0 items-center transition-all duration-200',
        isVertical ? 'flex-col' : 'flex-row',
        alignClass,
        positionClass,
        shouldReveal && 'luminca-brand-reveal',
        className,
      )}
      style={{ gap: `${cfg.spacingPx}px` }}
    >
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl transition-all duration-200',
          isShowcase && 'rounded-[22px]',
          shouldReveal && 'luminca-brand-sheen',
        )}
        style={plateStyle}
      >
        {customAsset?.src ? (
          <img
            src={customAsset.src}
            alt={cfg.brandText || 'Custom Brand Logo'}
            className="max-h-full max-w-full select-none"
            style={{
              height: '100%',
              width: 'auto',
              maxWidth: '100%',
              objectFit: 'contain',
              filter:
                cfg.customTintMode === 'theme'
                  ? themeDef.isDark
                    ? 'brightness(1.08) saturate(1.15)'
                    : 'contrast(1.06)'
                  : undefined,
            }}
          />
        ) : (
          <BuiltInLogoEmblem
            builtInId={cfg.builtInId}
            accentColor={palette.accentColor}
            inkColor={palette.inkColor}
            className="size-full"
          />
        )}
      </div>

      {shouldRenderText && (
        <div className="min-w-0">
          <div
            className={cn(
              'min-w-0 truncate font-semibold tracking-[0.2em] uppercase transition-all duration-200',
              shouldReveal && 'luminca-brand-wordmark-enter',
            )}
            style={{
              fontSize: `${effectiveWordmarkSize}px`,
              lineHeight: 1.2,
              color: palette.inkColor,
            }}
          >
            {cfg.brandText || 'LUMINCA'}
          </div>
          {subtitle && context === 'sidebar' && !isVertical && (
            <div className="truncate text-[11px] text-muted-foreground">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
