import type {
  BrandCustomAsset,
  BrandLogoConfig,
  BuiltInLogoId,
  ThemeId,
} from '../types/study.ts';
import { resolveThemeDefinition } from './theme.ts';

export const BRAND_ASSETS_BUCKET = 'luminca-brand-assets';
export const MAX_CUSTOM_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_LOGO_MIME_TYPES = [
  'image/svg+xml',
  'image/png',
  'image/webp',
  'image/jpeg',
] as const;

export interface BuiltInLogoOption {
  id: BuiltInLogoId;
  name: string;
  subtitle: string;
}

export const BUILTIN_LOGO_OPTIONS: readonly BuiltInLogoOption[] = [
  {
    id: 'moon-star',
    name: 'Moon & Star',
    subtitle: 'Celestial crescent & guiding star',
  },
  {
    id: 'l-monogram',
    name: 'L Monogram',
    subtitle: 'Architectural geometric monogram',
  },
  {
    id: 'orbit',
    name: 'Orbit',
    subtitle: 'Balanced orbital ring & beacon',
  },
  {
    id: 'bloom',
    name: 'Bloom',
    subtitle: 'Minimal botanical growth crest',
  },
  {
    id: 'guiding-star',
    name: 'Guiding Star',
    subtitle: 'Classic LUMINCA four-point star',
  },
  {
    id: 'wordmark',
    name: 'Wordmark',
    subtitle: 'Sculptural LUMINCA typography',
  },
  {
    id: 'classic-luxury',
    name: 'Classic Luxury',
    subtitle: 'Refined seal with heirloom filigree',
  },
];

export const VALID_BUILTIN_LOGO_IDS: readonly BuiltInLogoId[] =
  BUILTIN_LOGO_OPTIONS.map((item) => item.id);

export const DEFAULT_BRAND_LOGO_CONFIG: BrandLogoConfig = {
  mode: 'builtin',
  builtInId: 'guiding-star',
  brandText: 'LUMINCA',
  showWordmark: true,
  sizeScale: 1,
  iconSizePx: 32,
  wordmarkSizePx: 14,
  spacingPx: 10,
  arrangement: 'horizontal',
  alignment: 'default',
  backgroundStyle: 'glass',
  positionMode: 'default',
  introAnimationEnabled: true,
  customLight: null,
  customDark: null,
  customTintMode: 'original',
};

export interface BrandThemePalette {
  accentColor: string;
  secondaryAccent: string;
  inkColor: string;
  glassFill: string;
  solidFill: string;
  solidInk: string;
  borderColor: string;
  glowColor: string;
}

export function resolveBrandThemePalette(themeId?: ThemeId | string | null): BrandThemePalette {
  const def = resolveThemeDefinition(themeId);
  switch (def.id) {
    case 'dark':
      return {
        accentColor: '#D4B475',
        secondaryAccent: '#F3E7CE',
        inkColor: '#FFFFFF',
        glassFill: 'rgba(22, 24, 34, 0.84)',
        solidFill: '#1B1E29',
        solidInk: '#F3E7CE',
        borderColor: 'rgba(212, 180, 118, 0.44)',
        glowColor: 'rgba(212, 180, 118, 0.3)',
      };
    case 'yellow':
      return {
        accentColor: '#C4831D',
        secondaryAccent: '#9A6310',
        inkColor: '#3E2E14',
        glassFill: 'rgba(255, 246, 206, 0.88)',
        solidFill: '#FAE6AC',
        solidInk: '#3E2E14',
        borderColor: 'rgba(196, 131, 29, 0.48)',
        glowColor: 'rgba(214, 152, 42, 0.3)',
      };
    case 'blue':
      return {
        accentColor: '#2E5AA8',
        secondaryAccent: '#1C345E',
        inkColor: '#162A45',
        glassFill: 'rgba(232, 243, 255, 0.88)',
        solidFill: '#CBE0F8',
        solidInk: '#162A45',
        borderColor: 'rgba(46, 90, 168, 0.45)',
        glowColor: 'rgba(46, 90, 168, 0.28)',
      };
    case 'pink':
      return {
        accentColor: '#A85374',
        secondaryAccent: '#7C3552',
        inkColor: '#3D1F2C',
        glassFill: 'rgba(252, 232, 240, 0.88)',
        solidFill: '#F2CAD9',
        solidInk: '#3D1F2C',
        borderColor: 'rgba(168, 83, 116, 0.46)',
        glowColor: 'rgba(168, 83, 116, 0.28)',
      };
    case 'white':
    default:
      return {
        accentColor: '#9E7D42',
        secondaryAccent: '#705626',
        inkColor: '#1F2227',
        glassFill: 'rgba(252, 249, 242, 0.9)',
        solidFill: '#EAE2D3',
        solidInk: '#1F2227',
        borderColor: 'rgba(158, 125, 66, 0.45)',
        glowColor: 'rgba(158, 125, 66, 0.26)',
      };
  }
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeCustomAsset(raw: unknown): BrandCustomAsset | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const src = typeof r.src === 'string' ? r.src.trim() : '';
  const storagePath =
    typeof r.storagePath === 'string' && r.storagePath.trim()
      ? r.storagePath.trim()
      : undefined;
  if (!src && !storagePath) return null;
  if (
    src &&
    !src.startsWith('data:image/') &&
    !src.startsWith('https://') &&
    !src.startsWith('http://') &&
    !src.startsWith('/')
  ) {
    return null;
  }

  return {
    src,
    storagePath,
    mimeType:
      typeof r.mimeType === 'string' && r.mimeType.trim()
        ? r.mimeType.trim()
        : 'image/png',
    fileName: typeof r.fileName === 'string' ? r.fileName : undefined,
    sizeBytes:
      typeof r.sizeBytes === 'number' && Number.isFinite(r.sizeBytes)
        ? r.sizeBytes
        : undefined,
  };
}

export function normalizeBrandLogoConfig(raw?: unknown): BrandLogoConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BRAND_LOGO_CONFIG };
  }
  const r = raw as Record<string, unknown>;
  const builtInId = VALID_BUILTIN_LOGO_IDS.includes(r.builtInId as BuiltInLogoId)
    ? (r.builtInId as BuiltInLogoId)
    : DEFAULT_BRAND_LOGO_CONFIG.builtInId;

  const customLight = sanitizeCustomAsset(r.customLight);
  const customDark = sanitizeCustomAsset(r.customDark);
  const hasAnyCustom = Boolean(customLight || customDark);
  const mode =
    r.mode === 'custom' && hasAnyCustom ? 'custom' : 'builtin';

  const brandTextRaw =
    typeof r.brandText === 'string' ? r.brandText.trim().slice(0, 28) : '';

  return {
    mode,
    builtInId,
    brandText: brandTextRaw || DEFAULT_BRAND_LOGO_CONFIG.brandText,
    showWordmark:
      typeof r.showWordmark === 'boolean'
        ? r.showWordmark
        : DEFAULT_BRAND_LOGO_CONFIG.showWordmark,
    sizeScale: clampNumber(r.sizeScale, 0.75, 1.45, DEFAULT_BRAND_LOGO_CONFIG.sizeScale),
    iconSizePx: Math.round(clampNumber(r.iconSizePx, 20, 64, DEFAULT_BRAND_LOGO_CONFIG.iconSizePx)),
    wordmarkSizePx: Math.round(
      clampNumber(r.wordmarkSizePx, 11, 24, DEFAULT_BRAND_LOGO_CONFIG.wordmarkSizePx),
    ),
    spacingPx: Math.round(clampNumber(r.spacingPx, 2, 24, DEFAULT_BRAND_LOGO_CONFIG.spacingPx)),
    arrangement: r.arrangement === 'vertical' ? 'vertical' : 'horizontal',
    alignment:
      r.alignment === 'left' || r.alignment === 'center' ? r.alignment : 'default',
    backgroundStyle:
      r.backgroundStyle === 'solid' ||
      r.backgroundStyle === 'minimal' ||
      r.backgroundStyle === 'none'
        ? r.backgroundStyle
        : 'glass',
    positionMode:
      r.positionMode === 'flush' || r.positionMode === 'elevated'
        ? r.positionMode
        : 'default',
    introAnimationEnabled:
      typeof r.introAnimationEnabled === 'boolean'
        ? r.introAnimationEnabled
        : DEFAULT_BRAND_LOGO_CONFIG.introAnimationEnabled,
    customLight,
    customDark,
    customTintMode: r.customTintMode === 'theme' ? 'theme' : 'original',
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
  };
}

export function resolveActiveCustomAsset(
  config: BrandLogoConfig,
  isDark: boolean,
): BrandCustomAsset | null {
  if (config.mode !== 'custom') return null;
  if (isDark) {
    return config.customDark ?? config.customLight ?? null;
  }
  return config.customLight ?? config.customDark ?? null;
}

/**
 * Strips scripts and dangerous event/URI attributes from uploaded SVG text.
 */
export function sanitizeSvgContent(svgText: string): string | null {
  const trimmed = svgText.trim();
  if (!trimmed.toLowerCase().includes('<svg')) {
    return null;
  }
  const stripped = trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
  return stripped.toLowerCase().includes('<svg') ? stripped : null;
}

export function inferMimeFromFileName(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

export function validateLogoFileMetadata(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; mimeType: string } | { ok: false; error: string } {
  const detectedMime =
    (file.type && file.type.trim().toLowerCase()) ||
    inferMimeFromFileName(file.name);
  const normalizedMime = detectedMime === 'image/jpg' ? 'image/jpeg' : detectedMime;

  if (
    !ALLOWED_LOGO_MIME_TYPES.includes(
      normalizedMime as (typeof ALLOWED_LOGO_MIME_TYPES)[number],
    )
  ) {
    return {
      ok: false,
      error: 'Unsupported format. Please upload SVG, PNG, WebP, or JPG.',
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'Selected file is empty.',
    };
  }
  if (file.size > MAX_CUSTOM_LOGO_BYTES) {
    return {
      ok: false,
      error: 'Logo file exceeds 2 MB. Please upload a smaller image or optimized SVG.',
    };
  }
  return { ok: true, mimeType: normalizedMime };
}

export async function readAndValidateLogoFile(
  file: File,
): Promise<
  | { ok: true; asset: BrandCustomAsset; sanitizedFile: File }
  | { ok: false; error: string }
> {
  const validation = validateLogoFileMetadata({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!validation.ok) return validation;

  if (validation.mimeType === 'image/svg+xml') {
    const rawText = await file.text();
    const cleanSvg = sanitizeSvgContent(rawText);
    if (!cleanSvg) {
      return { ok: false, error: 'Invalid SVG file. Root <svg> element missing.' };
    }
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`;
    const cleanFile = new File([cleanSvg], file.name || 'logo.svg', {
      type: 'image/svg+xml',
    });
    return {
      ok: true,
      asset: {
        src: encoded,
        mimeType: 'image/svg+xml',
        fileName: file.name,
        sizeBytes: cleanFile.size,
      },
      sanitizedFile: cleanFile,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Could not read file.'));
    reader.onerror = () => reject(new Error('Failed to read selected image.'));
    reader.readAsDataURL(file);
  });

  return {
    ok: true,
    asset: {
      src: dataUrl,
      mimeType: validation.mimeType,
      fileName: file.name,
      sizeBytes: file.size,
    },
    sanitizedFile: file,
  };
}

/**
 * Generates an inline SVG markup string for a built-in emblem suitable for browser favicons.
 */
export function buildBuiltInLogoSvgMarkup(
  builtInId: BuiltInLogoId,
  palette: BrandThemePalette,
  isDark: boolean,
): string {
  const bg = isDark ? '#12141B' : palette.solidFill;
  const ring = palette.accentColor;
  const fg = palette.inkColor;

  let glyph = '';
  switch (builtInId) {
    case 'moon-star':
      glyph = `<path d="M72 34a28 28 0 1 0 28 36 22 22 0 1 1-28-36Z" fill="${fg}"/><path d="M84 30l3.5 9.5L97 43l-9.5 3.5L84 56l-3.5-9.5L71 43l9.5-3.5L84 30Z" fill="${ring}"/>`;
      break;
    case 'l-monogram':
      glyph = `<rect x="28" y="28" width="72" height="72" rx="16" stroke="${ring}" stroke-opacity="0.65" stroke-width="3" fill="none"/><path d="M46 40v48h38v-9H56V40H46Z" fill="${fg}"/><circle cx="84" cy="44" r="5" fill="${ring}"/>`;
      break;
    case 'orbit':
      glyph = `<ellipse cx="64" cy="64" rx="40" ry="18" transform="rotate(-24 64 64)" stroke="${ring}" stroke-width="4.5" fill="none"/><circle cx="64" cy="64" r="10" fill="${fg}"/><circle cx="96" cy="47" r="5.5" fill="${ring}"/>`;
      break;
    case 'bloom':
      glyph = `<path d="M64 26c12 16 14 34 0 54-14-20-12-38 0-54Z" fill="${fg}"/><path d="M64 78c-18-8-28-22-30-38 14 6 24 18 30 38Z" fill="${ring}" fill-opacity="0.88"/><path d="M64 78c18-8 28-22 30-38-14 6-24 18-30 38Z" fill="${ring}" fill-opacity="0.88"/><circle cx="64" cy="92" r="4.5" fill="${fg}"/>`;
      break;
    case 'wordmark':
      glyph = `<text x="64" y="72" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" font-size="38" letter-spacing="3" fill="${fg}">LM</text><rect x="38" y="84" width="52" height="4" rx="2" fill="${ring}"/>`;
      break;
    case 'classic-luxury':
      glyph = `<polygon points="64,22 94,38 102,70 82,98 46,98 26,70 34,38" stroke="${ring}" stroke-width="4" fill="none"/><path d="M52 44v40h26v-7H60V44h-8Z" fill="${fg}"/><path d="M84 42l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" fill="${ring}"/>`;
      break;
    case 'guiding-star':
    default:
      glyph = `<path fill="${fg}" fill-rule="evenodd" clip-rule="evenodd" d="M64 20L76 52L108 64L76 76L64 108L52 76L20 64L52 52L64 20ZM64 43L57 57L43 64L57 71L64 85L71 71L85 64L71 57L64 43Z"/><circle cx="64" cy="64" r="6" fill="${ring}"/>`;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none"><rect width="128" height="128" rx="28" fill="${bg}"/><rect x="3" y="3" width="122" height="122" rx="25" stroke="${ring}" stroke-opacity="0.45" stroke-width="3"/>${glyph}</svg>`;
}

export function buildFaviconHref(
  config: BrandLogoConfig,
  themeId: ThemeId,
): string {
  const themeDef = resolveThemeDefinition(themeId);
  const custom = resolveActiveCustomAsset(config, themeDef.isDark);
  if (custom?.src) {
    return custom.src;
  }
  const palette = resolveBrandThemePalette(themeDef.id);
  const svg = buildBuiltInLogoSvgMarkup(config.builtInId, palette, themeDef.isDark);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function applyBrandFavicon(
  config: BrandLogoConfig,
  themeId: ThemeId,
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): void {
  if (!doc || typeof doc.querySelector !== 'function') return;
  const href = buildFaviconHref(config, themeId);

  const iconLink = doc.querySelector('link[rel="icon"]');
  if (iconLink) {
    iconLink.setAttribute('href', href);
  }
  const appleIconLink = doc.querySelector('link[rel="apple-touch-icon"]');
  if (appleIconLink) {
    appleIconLink.setAttribute('href', href);
  }
}
