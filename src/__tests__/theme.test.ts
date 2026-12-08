import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyThemeToDocument,
  DEFAULT_THEME_ID,
  isValidThemeId,
  resolveThemeDefinition,
  THEMES,
} from '../lib/theme.ts';
import {
  loadSubjects,
  loadTasks,
  loadThemePreference,
  saveSubjects,
  saveTasks,
  saveThemePreference,
  STORAGE_KEYS,
} from '../lib/storage.ts';
import type { ThemeId } from '../types/study.ts';

function withMockStorage(
  fn: (storage: Map<string, string>) => void,
): void {
  const storage = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    },
  };

  try {
    fn(storage);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
}

test('Five aesthetic themes exist with exact approved palettes and dark preservation', () => {
  assert.deepEqual(
    THEMES.map((t) => t.id),
    ['yellow', 'pink', 'blue', 'white', 'dark'],
  );

  const yellow = resolveThemeDefinition('yellow');
  assert.equal(yellow.isDark, false);
  assert.equal(yellow.bubbleMode, 'light');
  assert.equal(yellow.preview.background, '#FDF2CC');
  assert.equal(yellow.preview.card, '#FFF7DC');
  assert.equal(yellow.preview.primaryAccent, '#C4831D');
  assert.equal(yellow.preview.text, '#3E2E14');

  const pink = resolveThemeDefinition('pink');
  assert.equal(pink.isDark, false);
  assert.equal(pink.bubbleMode, 'light');
  assert.equal(pink.preview.background, '#F8DDE7');
  assert.equal(pink.preview.card, '#FDF0F5');
  assert.equal(pink.preview.primaryAccent, '#A85374');
  assert.equal(pink.preview.text, '#3D1F2C');

  const blue = resolveThemeDefinition('blue');
  assert.equal(blue.isDark, false);
  assert.equal(blue.bubbleMode, 'light');
  assert.equal(blue.preview.background, '#DCEBFC');
  assert.equal(blue.preview.card, '#EDF5FE');
  assert.equal(blue.preview.primaryAccent, '#2E5AA8');
  assert.equal(blue.preview.text, '#162A45');

  const white = resolveThemeDefinition('white');
  assert.equal(white.isDark, false);
  assert.equal(white.bubbleMode, 'light');
  assert.equal(white.preview.background, '#F4EFE6');
  assert.equal(white.preview.secondary, '#EAE2D3');
  assert.equal(white.preview.card, '#FAF7F0');
  assert.equal(white.preview.primaryAccent, '#9E7D42');
  assert.equal(white.preview.text, '#1F2227');
  assert.equal(white.dot.fill, '#F4EFE6');

  // Legacy 'lavender' preference migrates cleanly to 'white'
  assert.equal(resolveThemeDefinition('lavender').id, 'white');

  const dark = resolveThemeDefinition('dark');
  assert.equal(dark.isDark, true);
  assert.equal(dark.bubbleMode, 'dark');
  assert.equal(dark.preview.background, '#0B0C10');
  assert.equal(dark.preview.card, '#161822');
  assert.equal(dark.preview.primaryAccent, '#D4B475');
  assert.equal(dark.topographic.backgroundColor, '#0b0c10');
});

test('Theme validation, localStorage persistence, and preservation of user data', () => {
  assert.equal(isValidThemeId('yellow'), true);
  assert.equal(isValidThemeId('pink'), true);
  assert.equal(isValidThemeId('blue'), true);
  assert.equal(isValidThemeId('white'), true);
  assert.equal(isValidThemeId('dark'), true);
  assert.equal(isValidThemeId('neon'), false);
  assert.equal(isValidThemeId(null), false);

  withMockStorage((storage) => {
    // Missing or invalid storage safely falls back to default
    assert.equal(loadThemePreference(), DEFAULT_THEME_ID);
    storage.set(STORAGE_KEYS.theme, 'invalid-theme');
    assert.equal(loadThemePreference(), DEFAULT_THEME_ID);

    // Seed real study data alongside themes
    saveSubjects([{ id: 's1', name: 'Calculus', topics: [] }]);
    saveTasks([
      {
        id: 't1',
        title: 'Limits set',
        subjectId: 's1',
        type: 'Assignment',
        dueDate: '2026-12-10',
        estimatedMinutes: 30,
        importance: 'High',
      },
    ]);

    for (const themeId of ['yellow', 'pink', 'blue', 'white', 'dark'] as ThemeId[]) {
      assert.equal(saveThemePreference(themeId), true);
      assert.equal(loadThemePreference(), themeId);
    }

    // Handles JSON-quoted values & legacy 'lavender' defensively
    storage.set(STORAGE_KEYS.theme, '"white"');
    assert.equal(loadThemePreference(), 'white');
    storage.set(STORAGE_KEYS.theme, '"lavender"');
    assert.equal(loadThemePreference(), 'white');

    // Study data remains untouched across repeated theme switching
    assert.equal(loadSubjects().length, 1);
    assert.equal(loadTasks().length, 1);
  });
});

test('applyThemeToDocument updates root attributes, colorScheme, and dark class immediately', () => {
  const classes = new Set<string>();
  const mockDoc = {
    documentElement: {
      dataset: {} as Record<string, string>,
      style: { colorScheme: '' },
      classList: {
        toggle: (token: string, force?: boolean) => {
          if (force) classes.add(token);
          else classes.delete(token);
          return classes.has(token);
        },
      },
    },
  } as unknown as Document;

  for (const themeId of ['yellow', 'pink', 'blue', 'white', 'dark'] as ThemeId[]) {
    applyThemeToDocument(themeId, mockDoc);
    assert.equal(mockDoc.documentElement.dataset.lumincaTheme, themeId);
    const expectDark = themeId === 'dark';
    assert.equal(mockDoc.documentElement.dataset.theme, expectDark ? 'dark' : 'light');
    assert.equal(mockDoc.documentElement.style.colorScheme, expectDark ? 'dark' : 'light');
    assert.equal(classes.has('dark'), expectDark);
  }
});

test('index.html includes FOUC-prevention bootstrap for luminca.v1.theme', () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(html.includes(STORAGE_KEYS.theme));
  assert.ok(html.includes('dataset.lumincaTheme'));
});

test('All five themes define button glow, sweep, hover/active shadows, loading, success, and reduced-motion rules', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const buttonSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ui/button.tsx'),
    'utf8',
  );

  for (const token of [
    '--btn-glow:',
    '--btn-hover-border:',
    '--btn-sweep:',
    '--btn-shadow:',
    '--btn-shadow-hover:',
    '--btn-shadow-active:',
    '--btn-success-glow:',
  ]) {
    const matches = css.match(new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? [];
    assert.ok(
      matches.length >= 5,
      `Expected ${token} in all 5 themes, found ${matches.length}`,
    );
  }

  assert.ok(css.includes('lumincaBtnLoadingPulse'));
  assert.ok(css.includes('.luminca-btn-success'));
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(buttonSrc.includes('loading'));
  assert.ok(buttonSrc.includes('success'));
});
