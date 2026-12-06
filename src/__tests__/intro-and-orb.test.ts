import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  hasSeenIntroInSession,
  INTRO_SESSION_KEY,
  markIntroSeenInSession,
  prefersReducedMotion,
  shouldShowIntroOnLaunch,
} from '../lib/intro.ts';
import {
  INITIAL_INTRO_PREFERENCE,
  loadIntroPreference,
  saveIntroPreference,
  STORAGE_KEYS,
} from '../lib/storage.ts';

test('Intro session tracking: first load shows intro, returning visits in same tab skip it', () => {
  const session = new Map<string, string>();
  const previousWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => {
        session.set(key, value);
      },
    },
  };

  try {
    assert.equal(hasSeenIntroInSession(), false);
    markIntroSeenInSession();
    assert.equal(session.get(INTRO_SESSION_KEY), '1');
    assert.equal(hasSeenIntroInSession(), true);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
});

test('Reduced motion helper reflects prefers-reduced-motion media query', () => {
  const previousWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    matchMedia: (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }),
  };

  try {
    assert.equal(prefersReducedMotion(), true);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
});

test('LUMINCA logo asset exists and application code requests zero microphone permissions', () => {
  const logoPath = path.resolve(process.cwd(), 'public/logo.svg');
  const logoSvg = fs.readFileSync(logoPath, 'utf8');
  assert.ok(logoSvg.includes('<svg'));
  assert.ok(!logoSvg.toLowerCase().includes('reactdrops'));

  const appFiles = [
    'src/App.tsx',
    'src/components/intro/LogoIntroOverlay.tsx',
    'src/components/views/DashboardView.tsx',
    'src/components/views/DailyPlanView.tsx',
  ];

  for (const relPath of appFiles) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    assert.equal(content.includes('getUserMedia'), false);
    assert.equal(content.includes('mediaDevices'), false);
  }
});

test('Opening intro launch modes, localStorage persistence, and same-tab guard', () => {
  const local = new Map<string, string>();
  const session = new Map<string, string>();
  const previousWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => local.get(key) ?? null,
      setItem: (key: string, value: string) => {
        local.set(key, value);
      },
    },
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => {
        session.set(key, value);
      },
    },
  };

  try {
    // First visit shows full 3-scene intro
    assert.deepEqual(loadIntroPreference(), INITIAL_INTRO_PREFERENCE);
    assert.equal(shouldShowIntroOnLaunch(loadIntroPreference()), 'full');

    // Persists completed first intro and returning mode preferences cleanly
    saveIntroPreference({
      hasCompletedFirstIntro: true,
      returningVisitMode: 'short',
    });
    assert.equal(shouldShowIntroOnLaunch(loadIntroPreference()), 'short');

    saveIntroPreference({
      hasCompletedFirstIntro: true,
      returningVisitMode: 'skip',
    });
    assert.equal(shouldShowIntroOnLaunch(loadIntroPreference()), 'none');

    // In-session flag always suppresses replay on page navigation
    saveIntroPreference({
      hasCompletedFirstIntro: false,
      returningVisitMode: 'short',
    });
    markIntroSeenInSession();
    assert.equal(shouldShowIntroOnLaunch(loadIntroPreference()), 'none');

    // Corrupt JSON recovers safely
    local.set(STORAGE_KEYS.intro, '{bad-json');
    assert.deepEqual(loadIntroPreference(), INITIAL_INTRO_PREFERENCE);
  } finally {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  }
});

test('PWA manifest, service worker, icons, and Vercel SPA exclusions are valid', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.name, 'LUMINCA');
  assert.equal(manifest.short_name, 'LUMINCA');
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  for (const icon of manifest.icons) {
    const iconDiskPath = path.resolve(process.cwd(), 'public', icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(iconDiskPath), `Missing PWA icon on disk: ${icon.src}`);
  }

  for (const requiredFile of [
    'public/sw.js',
    'public/offline.html',
    'public/icon.svg',
    'public/icons/apple-touch-icon.png',
  ]) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), requiredFile)), `Missing ${requiredFile}`);
  }

  const vercelRaw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  const vercelJson = JSON.parse(vercelRaw);
  const rewritePattern = new RegExp(`^${vercelJson.rewrites[0].source}$`);
  assert.equal(rewritePattern.test('/sw.js'), false);
  assert.equal(rewritePattern.test('/manifest.webmanifest'), false);
  assert.equal(rewritePattern.test('/offline.html'), false);
  assert.equal(rewritePattern.test('/icons/icon-192.png'), false);
  assert.equal(rewritePattern.test('/assets/app.js'), false);
  assert.equal(rewritePattern.test('/dashboard'), true);
});

test('Cinematic opening intro, LandingView copy, GlassSpheresBackdrop, and reduced motion rules are intact', () => {
  const overlaySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/intro/LogoIntroOverlay.tsx'),
    'utf8',
  );
  const landingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/LandingView.tsx'),
    'utf8',
  );
  const spheresSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/intro/GlassSpheresBackdrop.tsx'),
    'utf8',
  );
  const cssSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf8',
  );

  assert.ok(overlaySrc.includes('Make space for what matters.'));
  assert.ok(overlaySrc.includes('Get Started'));
  assert.ok(landingSrc.includes('Make space for what matters.'));
  assert.ok(landingSrc.includes('Explore LUMINCA'));
  assert.ok(spheresSrc.includes('translate3d'));
  assert.ok(spheresSrc.includes('prefersReducedMotion'));
  assert.ok(cssSrc.includes('luminca-sphere-drift'));
  assert.ok(cssSrc.includes('luminca-stagger-up'));
  assert.ok(cssSrc.includes('prefers-reduced-motion'));
});
