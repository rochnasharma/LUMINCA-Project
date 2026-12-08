import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyBrandFavicon,
  BUILTIN_LOGO_OPTIONS,
  buildBuiltInLogoSvgMarkup,
  buildFaviconHref,
  DEFAULT_BRAND_LOGO_CONFIG,
  MAX_CUSTOM_LOGO_BYTES,
  normalizeBrandLogoConfig,
  resolveActiveCustomAsset,
  resolveBrandThemePalette,
  sanitizeSvgContent,
  validateLogoFileMetadata,
} from '../lib/branding.ts';
import {
  mapUserSettingsRowToModel,
  upsertUserSettingsInDb,
} from '../lib/database.ts';
import { mergeGuestWorkspaceIntoAccount } from '../lib/auth.ts';
import {
  loadBrandLogoConfig,
  saveBrandLogoConfig,
  STORAGE_KEYS,
} from '../lib/storage.ts';
import type { BrandLogoConfig, BuiltInLogoId, ThemeId } from '../types/study.ts';

function withMockStorage(run: (store: Map<string, string>) => void) {
  const store = new Map<string, string>();
  const previousWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };
  try {
    run(store);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
}

test('Built-in logo catalog defines all 7 emblems and generates visible SVG + palette contrast for all 5 themes', () => {
  const expectedIds: BuiltInLogoId[] = [
    'moon-star',
    'l-monogram',
    'orbit',
    'bloom',
    'guiding-star',
    'wordmark',
    'classic-luxury',
  ];
  assert.deepEqual(
    BUILTIN_LOGO_OPTIONS.map((o) => o.id),
    expectedIds,
  );

  const themes: ThemeId[] = ['dark', 'yellow', 'blue', 'pink', 'white'];
  for (const themeId of themes) {
    const palette = resolveBrandThemePalette(themeId);
    assert.ok(palette.accentColor.startsWith('#'));
    assert.ok(palette.inkColor.startsWith('#'));
    assert.ok(palette.solidFill.startsWith('#'));
    assert.notEqual(palette.inkColor.toLowerCase(), palette.solidFill.toLowerCase());

    for (const id of expectedIds) {
      const svg = buildBuiltInLogoSvgMarkup(id, palette, themeId === 'dark');
      assert.ok(svg.startsWith('<svg '), `Expected valid SVG for ${id}`);
      assert.ok(svg.includes(palette.inkColor));
      assert.ok(svg.includes(palette.accentColor));
    }
  }
});

test('Upload validation rejects unsupported types, empty files, >2MB files, and strips malicious SVG payloads', () => {
  assert.equal(
    validateLogoFileMetadata({
      name: 'brand.svg',
      type: 'image/svg+xml',
      size: 4096,
    }).ok,
    true,
  );
  assert.equal(
    validateLogoFileMetadata({
      name: 'mark.png',
      type: 'image/png',
      size: 120_000,
    }).ok,
    true,
  );
  assert.equal(
    validateLogoFileMetadata({
      name: 'mark.webp',
      type: 'image/webp',
      size: 80_000,
    }).ok,
    true,
  );
  assert.equal(
    validateLogoFileMetadata({
      name: 'photo.jpg',
      type: 'image/jpeg',
      size: 90_000,
    }).ok,
    true,
  );

  const unsupported = validateLogoFileMetadata({
    name: 'malware.exe',
    type: 'application/x-msdownload',
    size: 500,
  });
  assert.equal(unsupported.ok, false);

  const empty = validateLogoFileMetadata({
    name: 'empty.png',
    type: 'image/png',
    size: 0,
  });
  assert.equal(empty.ok, false);

  const oversized = validateLogoFileMetadata({
    name: 'huge.png',
    type: 'image/png',
    size: MAX_CUSTOM_LOGO_BYTES + 1,
  });
  assert.equal(oversized.ok, false);

  const unsafeSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>fetch("x")</script><foreignObject>bad</foreignObject><a href="javascript:alert(2)"><circle cx="10" cy="10" r="8"/></a></svg>';
  const cleaned = sanitizeSvgContent(unsafeSvg);
  assert.ok(cleaned);
  assert.ok(!cleaned.toLowerCase().includes('<script'));
  assert.ok(!cleaned.toLowerCase().includes('<foreignobject'));
  assert.ok(!cleaned.toLowerCase().includes('onload='));
  assert.ok(!cleaned.toLowerCase().includes('javascript:'));
  assert.ok(cleaned.includes('<circle'));
  assert.equal(sanitizeSvgContent('<div>not an svg</div>'), null);
});

test('normalizeBrandLogoConfig clamps customization controls and resolveActiveCustomAsset respects light/dark variants', () => {
  const normalized = normalizeBrandLogoConfig({
    mode: 'custom',
    builtInId: 'orbit',
    brandText: '   LUMINA LAB   ',
    showWordmark: false,
    sizeScale: 9,
    iconSizePx: 2,
    wordmarkSizePx: 88,
    spacingPx: 1,
    arrangement: 'vertical',
    alignment: 'center',
    backgroundStyle: 'solid',
    positionMode: 'elevated',
    introAnimationEnabled: false,
    customLight: { src: 'data:image/png;base64,LIGHT', mimeType: 'image/png' },
    customDark: { src: 'data:image/png;base64,DARK', mimeType: 'image/png' },
    customTintMode: 'theme',
  });

  assert.equal(normalized.mode, 'custom');
  assert.equal(normalized.builtInId, 'orbit');
  assert.equal(normalized.brandText, 'LUMINA LAB');
  assert.equal(normalized.showWordmark, false);
  assert.equal(normalized.sizeScale, 1.45);
  assert.equal(normalized.iconSizePx, 20);
  assert.equal(normalized.wordmarkSizePx, 24);
  assert.equal(normalized.spacingPx, 2);
  assert.equal(normalized.arrangement, 'vertical');
  assert.equal(normalized.alignment, 'center');
  assert.equal(normalized.backgroundStyle, 'solid');
  assert.equal(normalized.positionMode, 'elevated');
  assert.equal(normalized.introAnimationEnabled, false);
  assert.equal(normalized.customTintMode, 'theme');

  assert.equal(resolveActiveCustomAsset(normalized, false)?.src, 'data:image/png;base64,LIGHT');
  assert.equal(resolveActiveCustomAsset(normalized, true)?.src, 'data:image/png;base64,DARK');

  // If custom mode is requested with zero valid assets, automatically falls back to builtin
  const reverted = normalizeBrandLogoConfig({ mode: 'custom', customLight: null, customDark: null });
  assert.equal(reverted.mode, 'builtin');
  assert.equal(reverted.builtInId, DEFAULT_BRAND_LOGO_CONFIG.builtInId);
});

test('Brand config persists locally with per-user isolation and updates favicons cleanly', () => {
  withMockStorage(() => {
    const customUserConfig: BrandLogoConfig = {
      ...DEFAULT_BRAND_LOGO_CONFIG,
      builtInId: 'classic-luxury',
      brandText: 'ATELIER',
      backgroundStyle: 'solid',
      sizeScale: 1.2,
    };

    assert.equal(STORAGE_KEYS.brandLogo, 'luminca.v1.brandLogo');
    saveBrandLogoConfig(customUserConfig, 'user-alpha');
    assert.equal(loadBrandLogoConfig('user-alpha').builtInId, 'classic-luxury');
    assert.equal(loadBrandLogoConfig('user-alpha').brandText, 'ATELIER');
    // Different user / guest keeps isolated default config
    assert.equal(loadBrandLogoConfig('user-beta').builtInId, 'guiding-star');
    assert.equal(loadBrandLogoConfig(null).builtInId, 'guiding-star');
  });

  const attrUpdates: Record<string, string> = {};
  const mockDoc = {
    querySelector: (selector: string) => ({
      setAttribute: (attr: string, value: string) => {
        attrUpdates[`${selector}:${attr}`] = value;
      },
    }),
  } as unknown as Document;

  const builtInCfg: BrandLogoConfig = {
    ...DEFAULT_BRAND_LOGO_CONFIG,
    builtInId: 'moon-star',
  };
  applyBrandFavicon(builtInCfg, 'dark', mockDoc);
  assert.ok(attrUpdates['link[rel="icon"]:href']?.startsWith('data:image/svg+xml'));
  assert.equal(
    attrUpdates['link[rel="apple-touch-icon"]:href'],
    attrUpdates['link[rel="icon"]:href'],
  );

  const customCfg: BrandLogoConfig = {
    ...DEFAULT_BRAND_LOGO_CONFIG,
    mode: 'custom',
    customLight: { src: 'data:image/png;base64,FAVICON_LIGHT', mimeType: 'image/png' },
    customDark: { src: 'data:image/png;base64,FAVICON_DARK', mimeType: 'image/png' },
  };
  assert.equal(buildFaviconHref(customCfg, 'yellow'), 'data:image/png;base64,FAVICON_LIGHT');
  assert.equal(buildFaviconHref(customCfg, 'dark'), 'data:image/png;base64,FAVICON_DARK');
});

test('Supabase settings mapper, schema fallback upsert, guest merge, and migration 005 RLS preserve logo_config cleanly', async () => {
  const mapped = mapUserSettingsRowToModel({
    theme: 'pink',
    sound_enabled: true,
    welcome_disabled: false,
    returning_visit_mode: 'short',
    notification_enabled: true,
    weekly_goal_minutes: 240,
    logo_config: {
      mode: 'builtin',
      builtInId: 'bloom',
      brandText: 'ROSEWOOD',
      sizeScale: 1.15,
    },
  });
  assert.equal(mapped.theme, 'pink');
  assert.equal(mapped.logoConfig?.builtInId, 'bloom');
  assert.equal(mapped.logoConfig?.brandText, 'ROSEWOOD');

  const upsertPayloads: Array<Record<string, unknown>> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
    upsertPayloads.push(body);
    if ('logo_config' in body) {
      return new Response(
        JSON.stringify({ code: '42703', message: 'column "logo_config" does not exist' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify([body]), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const res = await upsertUserSettingsInDb(
      '11111111-1111-4111-8111-111111111111',
      {
        theme: 'dark',
        soundEnabled: true,
        welcomeDisabled: false,
        returningVisitMode: 'short',
        notificationEnabled: true,
        weeklyGoalMinutes: 180,
        logoConfig: { ...DEFAULT_BRAND_LOGO_CONFIG, builtInId: 'orbit' },
      },
      { url: 'https://demo.supabase.co', anonKey: 'anon-key' },
    );
    assert.equal(res.ok, true);
    assert.equal(upsertPayloads.length, 2);
    assert.ok('logo_config' in upsertPayloads[0]);
    assert.ok(!('logo_config' in upsertPayloads[1]));
  } finally {
    globalThis.fetch = originalFetch;
  }

  const merged = mergeGuestWorkspaceIntoAccount({
    guest: {
      subjects: [],
      tasks: [],
      sessions: [],
      rewards: {
        totalXp: 0,
        level: 1,
        rewardedEventIds: [],
        unlockedBadges: [],
        weeklyGoalMinutes: 180,
      },
      goals: [],
      brandConfig: { ...DEFAULT_BRAND_LOGO_CONFIG, builtInId: 'moon-star' },
      updatedAt: '2026-12-08T10:00:00.000Z',
    },
    account: {
      subjects: [],
      tasks: [],
      sessions: [],
      rewards: {
        totalXp: 100,
        level: 2,
        rewardedEventIds: [],
        unlockedBadges: [],
        weeklyGoalMinutes: 200,
      },
      goals: [],
      brandConfig: { ...DEFAULT_BRAND_LOGO_CONFIG, builtInId: 'classic-luxury' },
      updatedAt: '2026-12-08T11:00:00.000Z',
    },
  });
  assert.equal(merged.brandConfig?.builtInId, 'classic-luxury');

  const migrationSql = fs.readFileSync(
    path.resolve('supabase/migrations/20261208_005_brand_logo_customization.sql'),
    'utf8',
  );
  assert.ok(migrationSql.includes('add column if not exists logo_config jsonb'));
  assert.ok(migrationSql.includes("'luminca-brand-assets'"));
  assert.ok(migrationSql.includes("(storage.foldername(name))[1] = auth.uid()::text"));
});

test('Global UI surfaces, settings modal, reveal animations, and uncropped contain layout are wired consistently', () => {
  const brandLogoSrc = fs.readFileSync(path.resolve('src/components/brand/BrandLogo.tsx'), 'utf8');
  const brandSettingsSrc = fs.readFileSync(
    path.resolve('src/components/brand/BrandLogoSettings.tsx'),
    'utf8',
  );
  const settingsModalSrc = fs.readFileSync(
    path.resolve('src/components/theme/SettingsModal.tsx'),
    'utf8',
  );
  const appShellSrc = fs.readFileSync(path.resolve('src/components/layout/AppShell.tsx'), 'utf8');
  const introSrc = fs.readFileSync(
    path.resolve('src/components/intro/LogoIntroOverlay.tsx'),
    'utf8',
  );
  const landingSrc = fs.readFileSync(
    path.resolve('src/components/views/LandingView.tsx'),
    'utf8',
  );
  const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');

  assert.ok(brandLogoSrc.includes("objectFit: 'contain'"));
  assert.ok(brandSettingsSrc.includes('Brand Identity &amp; Logo'));
  assert.ok(brandSettingsSrc.includes('Restore Default'));
  assert.ok(settingsModalSrc.includes('<BrandLogoSettings'));
  assert.ok(appShellSrc.includes('<BrandLogoMark'));
  assert.ok(introSrc.includes('<BrandLogoMark'));
  assert.ok(landingSrc.includes('<BrandLogoMark'));
  assert.ok(cssSrc.includes('.luminca-brand-reveal'));
  assert.ok(cssSrc.includes('.luminca-brand-sheen::after'));

  for (const authFile of [
    'src/components/views/SignInView.tsx',
    'src/components/views/RegisterView.tsx',
    'src/components/views/ForgotPasswordView.tsx',
    'src/components/views/ResetPasswordView.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(authFile), 'utf8');
    assert.ok(src.includes('<BrandLogoMark'), `Expected BrandLogoMark in ${authFile}`);
  }
});
