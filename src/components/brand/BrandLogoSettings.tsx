import { useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Check,
  Columns2,
  Eye,
  ImagePlus,
  LayoutGrid,
  Palette,
  RefreshCw,
  RotateCcw,
  Rows2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { BrandLogoMark, BuiltInLogoEmblem } from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import {
  BUILTIN_LOGO_OPTIONS,
  buildFaviconHref,
  DEFAULT_BRAND_LOGO_CONFIG,
  readAndValidateLogoFile,
  resolveBrandThemePalette,
} from '@/lib/branding';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { BrandCustomAsset, BrandLogoConfig, ThemeId } from '@/types/study';

interface BrandLogoSettingsProps {
  brandConfig: BrandLogoConfig;
  theme: ThemeId;
  onUpdateBrandConfig: (next: BrandLogoConfig) => void;
  onUploadCustomAsset?: (
    variant: 'light' | 'dark',
    file: File,
    fallbackAsset: BrandCustomAsset,
  ) => Promise<BrandCustomAsset>;
  onRemoveCustomAsset?: (variant: 'light' | 'dark' | 'all') => Promise<void> | void;
  isSignedIn?: boolean;
}

type PreviewTabId = 'sidebar' | 'collapsed' | 'intro' | 'auth' | 'header' | 'favicon';

const PREVIEW_TABS: readonly { id: PreviewTabId; label: string }[] = [
  { id: 'sidebar', label: 'Sidebar' },
  { id: 'collapsed', label: 'Collapsed' },
  { id: 'header', label: 'Header' },
  { id: 'intro', label: 'Intro' },
  { id: 'auth', label: 'Login' },
  { id: 'favicon', label: 'Favicon' },
];

export function BrandLogoSettings({
  brandConfig,
  theme,
  onUpdateBrandConfig,
  onUploadCustomAsset,
  onRemoveCustomAsset,
  isSignedIn = false,
}: BrandLogoSettingsProps) {
  const [previewTab, setPreviewTab] = useState<PreviewTabId>('sidebar');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingVariant, setUploadingVariant] = useState<'light' | 'dark' | null>(null);
  const lightFileInputRef = useRef<HTMLInputElement>(null);
  const darkFileInputRef = useRef<HTMLInputElement>(null);

  const themeDef = useMemo(() => resolveThemeDefinition(theme), [theme]);
  const palette = useMemo(() => resolveBrandThemePalette(theme), [theme]);
  const faviconHref = useMemo(
    () => buildFaviconHref(brandConfig, theme),
    [brandConfig, theme],
  );

  function updateField<K extends keyof BrandLogoConfig>(
    key: K,
    value: BrandLogoConfig[K],
  ) {
    onUpdateBrandConfig({
      ...brandConfig,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleFileSelect(variant: 'light' | 'dark', fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingVariant(variant);

    try {
      const processed = await readAndValidateLogoFile(file);
      if (!processed.ok) {
        setUploadError(processed.error);
        return;
      }

      const finalAsset = onUploadCustomAsset
        ? await onUploadCustomAsset(variant, processed.sanitizedFile, processed.asset)
        : processed.asset;

      onUpdateBrandConfig({
        ...brandConfig,
        mode: 'custom',
        ...(variant === 'light'
          ? { customLight: finalAsset }
          : { customDark: finalAsset }),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not process uploaded logo file.',
      );
    } finally {
      setUploadingVariant(null);
      if (lightFileInputRef.current) lightFileInputRef.current.value = '';
      if (darkFileInputRef.current) darkFileInputRef.current.value = '';
    }
  }

  async function handleRestoreDefault() {
    setUploadError(null);
    await onRemoveCustomAsset?.('all');
    onUpdateBrandConfig({
      ...DEFAULT_BRAND_LOGO_CONFIG,
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <section
      aria-labelledby="brand-logo-section-heading"
      className="space-y-4 rounded-2xl border border-[var(--prominent-border,var(--border))] bg-muted/45 p-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3
            id="brand-logo-section-heading"
            className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
          >
            <Palette className="size-3.5 text-primary" />
            <span>Brand Identity &amp; Logo</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            Choose from 7 built-in emblems or upload your own logo (SVG, PNG, WebP, JPG).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-border bg-card/85 px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {isSignedIn ? 'Synced across devices' : 'Saved locally'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRestoreDefault()}
            className="h-8 gap-1 rounded-xl border-border bg-card px-2.5 text-[11px] font-medium text-foreground hover:bg-accent"
          >
            <RotateCcw className="size-3" />
            <span>Restore Default</span>
          </Button>
        </div>
      </div>

      {/* Live Multi-Context Preview */}
      <div className="space-y-2.5 rounded-2xl border border-border bg-card/65 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            <Eye className="size-3 text-primary" />
            <span>Live Preview ({themeDef.label})</span>
          </span>
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Logo preview contexts">
            {PREVIEW_TABS.map((tab) => {
              const active = previewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPreviewTab(tab.id)}
                  className={cn(
                    'cursor-pointer rounded-lg px-2 py-1 text-[10px] font-medium transition-colors',
                    active
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-2xs'
                      : 'bg-background/60 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="flex min-h-[112px] w-full items-center justify-center overflow-hidden rounded-xl border border-border p-3"
          style={{
            backgroundColor: themeDef.preview.background,
            backgroundImage: 'var(--workspace-bg-image)',
          }}
        >
          {previewTab === 'sidebar' && (
            <div className="luminca-glass-nav flex w-60 items-center rounded-xl border p-3">
              <BrandLogoMark
                config={brandConfig}
                themeId={theme}
                context="sidebar"
                className="w-full"
              />
            </div>
          )}

          {previewTab === 'collapsed' && (
            <div className="luminca-glass-nav flex w-16 flex-col items-center gap-2 rounded-xl border p-2.5">
              <BrandLogoMark
                config={brandConfig}
                themeId={theme}
                context="collapsed"
              />
              <div className="h-1 w-6 rounded-full bg-border" />
            </div>
          )}

          {previewTab === 'header' && (
            <div className="luminca-glass-nav flex w-full max-w-md items-center justify-between rounded-xl border px-3.5 py-2">
              <BrandLogoMark
                config={brandConfig}
                themeId={theme}
                context="header"
              />
              <div className="flex gap-1.5">
                <span className="h-2 w-8 rounded-full bg-muted-foreground/25" />
                <span className="h-2 w-8 rounded-full bg-muted-foreground/25" />
              </div>
            </div>
          )}

          {previewTab === 'intro' && (
            <div className="flex flex-col items-center gap-2 py-1 text-center">
              <BrandLogoMark
                key={`preview-intro-${brandConfig.builtInId}-${brandConfig.mode}-${theme}`}
                config={brandConfig}
                themeId={theme}
                context="intro"
                animateReveal={brandConfig.introAnimationEnabled}
              />
              <span
                className="text-[11px] font-semibold tracking-[0.26em] uppercase"
                style={{ color: themeDef.preview.mutedText }}
              >
                {brandConfig.brandText || 'LUMINCA'}
              </span>
            </div>
          )}

          {previewTab === 'auth' && (
            <div className="luminca-glass-card flex w-full max-w-sm flex-col items-center gap-2 rounded-xl border p-3.5 text-center">
              <BrandLogoMark
                config={brandConfig}
                themeId={theme}
                context="auth"
              />
              <span className="text-[11px] text-muted-foreground">
                Sign in to {brandConfig.brandText || 'LUMINCA'}
              </span>
            </div>
          )}

          {previewTab === 'favicon' && (
            <div className="flex flex-wrap items-center justify-center gap-4">
              {/* Browser Tab Mock */}
              <div className="flex items-center gap-2 rounded-t-xl border border-border bg-card px-3 py-1.5 shadow-2xs">
                <img
                  src={faviconHref}
                  alt="Browser favicon preview"
                  className="size-4 rounded-xs object-contain"
                />
                <span className="text-[11px] font-medium text-foreground">
                  {brandConfig.brandText || 'LUMINCA'}
                </span>
              </div>
              {/* App Icon Mock */}
              <div className="flex flex-col items-center gap-1">
                <div className="flex size-12 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-md">
                  <img
                    src={faviconHref}
                    alt="App icon preview"
                    className="size-full object-contain"
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">App Icon</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Built-in Logo Emblems (7 curated options) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">
            Built-In Brand Emblems (7)
          </span>
          {brandConfig.mode === 'builtin' && (
            <span className="text-[11px] font-medium text-[var(--tone-info-text)]">
              Active Built-in
            </span>
          )}
        </div>
        <div
          role="radiogroup"
          aria-label="Built-in LUMINCA emblems"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {BUILTIN_LOGO_OPTIONS.map((item) => {
            const isSelected =
              brandConfig.mode === 'builtin' && brandConfig.builtInId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() =>
                  onUpdateBrandConfig({
                    ...brandConfig,
                    mode: 'builtin',
                    builtInId: item.id,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={cn(
                  'group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all',
                  isSelected
                    ? 'border-[var(--ring)] bg-card ring-2 ring-[var(--ring)]/35 shadow-sm'
                    : 'border-border bg-card/60 hover:border-[var(--ring)]/55 hover:bg-card',
                )}
              >
                {isSelected && (
                  <span className="absolute top-1.5 right-1.5 inline-flex size-4 items-center justify-center rounded-full bg-[var(--cta-bg)] text-[var(--cta-fg)]">
                    <Check className="size-2.5" />
                  </span>
                )}
                <div
                  className="flex size-10 items-center justify-center rounded-xl border p-1.5"
                  style={{
                    backgroundColor: palette.glassFill,
                    borderColor: palette.borderColor,
                  }}
                >
                  <BuiltInLogoEmblem
                    builtInId={item.id}
                    accentColor={palette.accentColor}
                    inkColor={palette.inkColor}
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold text-foreground">
                    {item.name}
                  </div>
                  <div className="line-clamp-1 text-[9px] text-muted-foreground">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Logo Upload (Primary/Light + Optional Dark Variant) */}
      <div className="space-y-3 rounded-2xl border border-border bg-card/60 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-foreground">
              Custom Logo Upload
            </p>
            <p className="text-[11px] text-muted-foreground">
              Supports SVG, PNG, WebP, or JPG up to 2 MB with preserved proportions &amp; transparency.
            </p>
          </div>

          {(brandConfig.customLight || brandConfig.customDark) && (
            <button
              type="button"
              onClick={() =>
                updateField(
                  'mode',
                  brandConfig.mode === 'custom' ? 'builtin' : 'custom',
                )
              }
              className={cn(
                'cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                brandConfig.mode === 'custom'
                  ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {brandConfig.mode === 'custom'
                ? 'Using Uploaded Logo'
                : 'Switch to Uploaded'}
            </button>
          )}
        </div>

        <input
          ref={lightFileInputRef}
          type="file"
          accept=".svg,.png,.webp,.jpg,.jpeg,image/svg+xml,image/png,image/webp,image/jpeg"
          className="hidden"
          onChange={(e) => void handleFileSelect('light', e.target.files)}
        />
        <input
          ref={darkFileInputRef}
          type="file"
          accept=".svg,.png,.webp,.jpg,.jpeg,image/svg+xml,image/png,image/webp,image/jpeg"
          className="hidden"
          onChange={(e) => void handleFileSelect('dark', e.target.files)}
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {/* Primary / Light Logo Upload Card */}
          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-background/60 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-[#FAF8F4] p-1">
                {brandConfig.customLight?.src ? (
                  <img
                    src={brandConfig.customLight.src}
                    alt="Primary uploaded logo"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <ImagePlus className="size-4 text-[#5E626B]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-foreground">
                  Primary / Light Logo
                </div>
                <div className="truncate text-[10px] text-muted-foreground">
                  {brandConfig.customLight?.fileName || 'Used across all light themes'}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={uploadingVariant === 'light'}
                onClick={() => lightFileInputRef.current?.click()}
                className="h-8 gap-1 rounded-lg px-2.5 text-[11px]"
              >
                {brandConfig.customLight ? (
                  <>
                    <RefreshCw className="size-3" />
                    <span>Replace</span>
                  </>
                ) : (
                  <>
                    <Upload className="size-3" />
                    <span>Upload</span>
                  </>
                )}
              </Button>
              {brandConfig.customLight && (
                <button
                  type="button"
                  aria-label="Remove light logo"
                  onClick={() => {
                    void onRemoveCustomAsset?.('light');
                    const nextMode = brandConfig.customDark ? brandConfig.mode : 'builtin';
                    onUpdateBrandConfig({
                      ...brandConfig,
                      mode: nextMode,
                      customLight: null,
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-[var(--tone-danger-text)]"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Dark Mode Logo Variant Card */}
          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-background/60 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-[#0B0C10] p-1">
                {brandConfig.customDark?.src ? (
                  <img
                    src={brandConfig.customDark.src}
                    alt="Dark mode uploaded logo"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <ImagePlus className="size-4 text-[#D4B475]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-foreground">
                  Dark Mode Variant
                </div>
                <div className="truncate text-[10px] text-muted-foreground">
                  {brandConfig.customDark?.fileName || 'Optional for Dark Workspace'}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={uploadingVariant === 'dark'}
                onClick={() => darkFileInputRef.current?.click()}
                className="h-8 gap-1 rounded-lg px-2.5 text-[11px]"
              >
                {brandConfig.customDark ? (
                  <>
                    <RefreshCw className="size-3" />
                    <span>Replace</span>
                  </>
                ) : (
                  <>
                    <Upload className="size-3" />
                    <span>Upload</span>
                  </>
                )}
              </Button>
              {brandConfig.customDark && (
                <button
                  type="button"
                  aria-label="Remove dark variant logo"
                  onClick={() => {
                    void onRemoveCustomAsset?.('dark');
                    const nextMode = brandConfig.customLight ? brandConfig.mode : 'builtin';
                    onUpdateBrandConfig({
                      ...brandConfig,
                      mode: nextMode,
                      customDark: null,
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-[var(--tone-danger-text)]"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {brandConfig.mode === 'custom' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
            <span className="text-muted-foreground">Custom Logo Colours</span>
            <div className="inline-flex rounded-lg border border-border bg-background/70 p-0.5">
              {(
                [
                  { id: 'original', label: 'Preserve Original' },
                  { id: 'theme', label: 'Adapt to Theme' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('customTintMode', opt.id)}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-1 text-[10px] font-medium transition-colors',
                    brandConfig.customTintMode === opt.id
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {uploadError && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--tone-danger-text)]"
          >
            {uploadError}
          </p>
        )}
      </div>

      {/* Customization Controls: Sizing, Layout, Position & Surface */}
      <div className="space-y-3 rounded-2xl border border-border bg-card/60 p-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Overall Scale */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-muted-foreground">Logo Display Size</span>
              <span className="font-mono font-semibold text-foreground">
                {Math.round(brandConfig.sizeScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={75}
              max={145}
              step={5}
              aria-label="Logo display size"
              value={Math.round(brandConfig.sizeScale * 100)}
              onChange={(e) => updateField('sizeScale', Number(e.target.value) / 100)}
              className="h-1.5 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Icon Size */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-muted-foreground">Icon Size</span>
              <span className="font-mono font-semibold text-foreground">
                {brandConfig.iconSizePx}px
              </span>
            </div>
            <input
              type="range"
              min={22}
              max={56}
              step={2}
              aria-label="Icon size"
              value={brandConfig.iconSizePx}
              onChange={(e) => updateField('iconSizePx', Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Wordmark Size */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-muted-foreground">Wordmark Size</span>
              <span className="font-mono font-semibold text-foreground">
                {brandConfig.wordmarkSizePx}px
              </span>
            </div>
            <input
              type="range"
              min={11}
              max={22}
              step={1}
              aria-label="Wordmark size"
              value={brandConfig.wordmarkSizePx}
              onChange={(e) => updateField('wordmarkSizePx', Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Icon-to-text Spacing */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-muted-foreground">Icon-to-Text Spacing</span>
              <span className="font-mono font-semibold text-foreground">
                {brandConfig.spacingPx}px
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={22}
              step={2}
              aria-label="Icon to text spacing"
              value={brandConfig.spacingPx}
              onChange={(e) => updateField('spacingPx', Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-primary"
            />
          </div>
        </div>

        {/* Arrangement, Alignment, Backdrop, Position */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-border pt-3 sm:grid-cols-2">
          {/* Arrangement */}
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">
              Arrangement
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background/70 p-1">
              <button
                type="button"
                onClick={() => updateField('arrangement', 'horizontal')}
                className={cn(
                  'inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium transition-colors',
                  brandConfig.arrangement === 'horizontal'
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Columns2 className="size-3" />
                <span>Horizontal</span>
              </button>
              <button
                type="button"
                onClick={() => updateField('arrangement', 'vertical')}
                className={cn(
                  'inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium transition-colors',
                  brandConfig.arrangement === 'vertical'
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Rows2 className="size-3" />
                <span>Vertical</span>
              </button>
            </div>
          </div>

          {/* Alignment */}
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">
              Alignment
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-background/70 p-1">
              {(
                [
                  { id: 'default', label: 'Default', icon: LayoutGrid },
                  { id: 'left', label: 'Left', icon: AlignLeft },
                  { id: 'center', label: 'Center', icon: AlignCenter },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateField('alignment', opt.id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium transition-colors',
                      brandConfig.alignment === opt.id
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="size-3" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Logo Container Surface */}
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">
              Logo Background Style
            </span>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-background/70 p-1">
              {(
                [
                  { id: 'glass', label: 'Glass' },
                  { id: 'solid', label: 'Solid' },
                  { id: 'minimal', label: 'Outline' },
                  { id: 'none', label: 'None' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('backgroundStyle', opt.id)}
                  className={cn(
                    'cursor-pointer rounded-lg py-1 text-[10px] font-medium transition-colors',
                    brandConfig.backgroundStyle === opt.id
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Placement / Positioning */}
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">
              Logo Position Style
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-background/70 p-1">
              {(
                [
                  { id: 'default', label: 'Balanced' },
                  { id: 'flush', label: 'Flush' },
                  { id: 'elevated', label: 'Elevated' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('positionMode', opt.id)}
                  className={cn(
                    'cursor-pointer rounded-lg py-1 text-[10px] font-medium transition-colors',
                    brandConfig.positionMode === opt.id
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Wordmark Label & Intro Animation Toggle */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-border pt-3 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-muted-foreground">Wordmark Label</span>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-foreground">
                <input
                  type="checkbox"
                  checked={brandConfig.showWordmark}
                  onChange={(e) => updateField('showWordmark', e.target.checked)}
                  className="size-3.5 rounded accent-[var(--cta-bg)]"
                />
                <span>Show text</span>
              </label>
            </div>
            <input
              type="text"
              maxLength={24}
              value={brandConfig.brandText}
              onChange={(e) => updateField('brandText', e.target.value)}
              placeholder="LUMINCA"
              aria-label="Brand wordmark text"
              className="luminca-input h-8 w-full rounded-lg px-2.5 text-xs font-medium tracking-wider"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2">
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-1 text-xs font-medium text-foreground">
                <Sparkles className="size-3 text-primary" />
                <span>Logo Intro Reveal</span>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Fade + light pass across emblem on launch
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={brandConfig.introAnimationEnabled}
              onClick={() =>
                updateField(
                  'introAnimationEnabled',
                  !brandConfig.introAnimationEnabled,
                )
              }
              className={cn(
                'inline-flex h-7 shrink-0 cursor-pointer items-center rounded-lg border px-2.5 text-[11px] font-semibold transition-colors',
                brandConfig.introAnimationEnabled
                  ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                  : 'border-border bg-card text-muted-foreground',
              )}
            >
              {brandConfig.introAnimationEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
