import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  hasSeenIntroInSession,
  INTRO_SESSION_KEY,
  markIntroSeenInSession,
  prefersReducedMotion,
} from '../lib/intro.ts';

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
