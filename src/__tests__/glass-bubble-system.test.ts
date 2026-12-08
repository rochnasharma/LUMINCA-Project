import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const THEME_TOKENS = [
  '--glass-card-bg:',
  '--glass-nav-bg:',
  '--glass-nav-border:',
  '--glass-pill-bg:',
  '--glass-pill-border:',
  '--glass-pill-glow:',
  '--glass-blur:',
] as const;

test('All 5 themes in src/index.css define complete Liquid Glass tokens', () => {
  const css = readRel('src/index.css');
  const expectedCount = 5;

  for (const token of THEME_TOKENS) {
    const matches = css.split(token).length - 1;
    assert.ok(
      matches >= expectedCount,
      `Expected ${token} in all ${expectedCount} theme blocks, found ${matches}`,
    );
  }
});

test('Global Liquid Glass surface classes, fallbacks, and reduced-motion rules exist', () => {
  const css = readRel('src/index.css');

  for (const className of [
    '.luminca-glass-card',
    '.luminca-glass-surface',
    '.luminca-hero-surface',
    '.luminca-glass-nav',
    '.luminca-nav-active-bubble',
    '.luminca-glass-cell',
    '.luminca-view-enter',
  ]) {
    assert.ok(css.includes(className), `Missing CSS class ${className}`);
  }

  assert.ok(
    css.includes('@supports not ((backdrop-filter: blur(1px))'),
    'Missing progressive enhancement @supports fallback for backdrop-filter',
  );
  assert.ok(
    css.includes('.luminca-nav-active-bubble') &&
      css.includes('@media (prefers-reduced-motion: reduce)'),
    'Missing reduced-motion coverage for sliding nav bubble',
  );
  assert.ok(
    css.includes('scale(0.992)'),
    'Expected subtle micro-scale settle in lumincaViewEnter transition',
  );
});

test('GlassSpheresBackdrop supports workspace/auth variants cleanly without pointer blocking', () => {
  const src = readRel('src/components/intro/GlassSpheresBackdrop.tsx');
  assert.ok(src.includes("variant?: 'hero' | 'workspace' | 'auth'"));
  assert.ok(src.includes('pointer-events-none fixed inset-0'));
  assert.ok(src.includes("variant !== 'workspace' && sphere.blurPx > 0"));
});

test('GlassSpheresBackdrop is rendered across workspace AppShell and all Auth + Landing views', () => {
  const targets = [
    'src/components/layout/AppShell.tsx',
    'src/components/views/LandingView.tsx',
    'src/components/views/SignInView.tsx',
    'src/components/views/RegisterView.tsx',
    'src/components/views/ForgotPasswordView.tsx',
    'src/components/views/ResetPasswordView.tsx',
  ];

  for (const rel of targets) {
    const src = readRel(rel);
    assert.ok(
      src.includes('GlassSpheresBackdrop'),
      `Expected GlassSpheresBackdrop in ${rel}`,
    );
  }
});

test('AppShell uses frosted nav surfaces and sliding active navigation bubbles across viewports', () => {
  const shell = readRel('src/components/layout/AppShell.tsx');

  const navMatches = shell.split('luminca-glass-nav').length - 1;
  assert.ok(
    navMatches >= 3,
    `Expected luminca-glass-nav on desktop sidebar, tablet header, and mobile bar, found ${navMatches}`,
  );

  const bubbleMatches = shell.split('luminca-nav-active-bubble').length - 1;
  assert.ok(
    bubbleMatches >= 3,
    `Expected sliding luminca-nav-active-bubble on desktop, tablet, and mobile navs, found ${bubbleMatches}`,
  );

  assert.ok(shell.includes('translate3d('));
  assert.ok(shell.includes('ResizeObserver'));
});

test('Calendar cells apply translucent glass cell styling and modal scrims avoid nested backdrop blur', () => {
  const calendar = readRel('src/components/views/CalendarView.tsx');
  assert.ok(calendar.includes('luminca-glass-cell'));

  const modalFiles = [
    'src/components/theme/SettingsModal.tsx',
    'src/components/tasks/TaskFormModal.tsx',
    'src/components/tasks/TimerCompletionModal.tsx',
    'src/components/views/DashboardView.tsx',
    'src/components/views/CalendarView.tsx',
  ];

  for (const rel of modalFiles) {
    const src = readRel(rel);
    const hasNestedScrimBlur =
      /fixed inset-0[^"]*bg-black\/\d+[^"]*backdrop-blur-/.test(src);
    assert.equal(
      hasNestedScrimBlur,
      false,
      `Detected nested backdrop-blur on dark modal overlay scrim in ${rel}`,
    );
  }
});

test('App preserves per-tab scroll position during view transitions', () => {
  const appSrc = readRel('src/App.tsx');
  assert.ok(appSrc.includes('viewScrollPositionsRef'));
  assert.ok(appSrc.includes('luminca-view-enter'));
  assert.ok(appSrc.includes('--view-shift-x'));
});
