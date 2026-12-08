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
    ['yellow', 'pink', 'blue', 'lavender', 'dark'],
  );

  const yellow = resolveThemeDefinition('yellow');
  assert.equal(yellow.isDark, false);
  assert.equal(yellow.bubbleMode, 'light');
  assert.equal(yellow.preview.background, '#FCF9F2');
  assert.equal(yellow.preview.card, '#FFFCF5');
  assert.equal(yellow.preview.primaryAccent, '#B68C4A');
  assert.equal(yellow.preview.text, '#3B3126');

  const pink = resolveThemeDefinition('pink');
  assert.equal(pink.isDark, false);
  assert.equal(pink.bubbleMode, 'light');
  assert.equal(pink.preview.background, '#FCF6F8');
  assert.equal(pink.preview.card, '#FFFAFC');
  assert.equal(pink.preview.primaryAccent, '#B8768C');
  assert.equal(pink.preview.text, '#422B35');

  const blue = resolveThemeDefinition('blue');
  assert.equal(blue.isDark, false);
  assert.equal(blue.bubbleMode, 'light');
  assert.equal(blue.preview.background, '#F2F7FD');
  assert.equal(blue.preview.card, '#F7FBFF');
  assert.equal(blue.preview.primaryAccent, '#4C77A6');
  assert.equal(blue.preview.text, '#1E324B');

  const lavender = resolveThemeDefinition('lavender');
  assert.equal(lavender.isDark, false);
  assert.equal(lavender.bubbleMode, 'light');
  assert.equal(lavender.preview.background, '#F6F3FA');
  assert.equal(lavender.preview.secondary, '#EDE7F6');
  assert.equal(lavender.preview.card, '#FAF7FE');
  assert.equal(lavender.preview.primaryAccent, '#7C629E');
  assert.equal(lavender.preview.text, '#2F253E');
  assert.equal(lavender.dot.fill, '#C4B3DF');

  // Legacy 'white' preference migrates cleanly to 'lavender'
  assert.equal(resolveThemeDefinition('white').id, 'lavender');

  const dark = resolveThemeDefinition('dark');
  assert.equal(dark.isDark, true);
  assert.equal(dark.bubbleMode, 'dark');
  assert.equal(dark.preview.background, '#0F1116');
  assert.equal(dark.preview.card, '#181B23');
  assert.equal(dark.preview.primaryAccent, '#D6B884');
  assert.equal(dark.topographic.backgroundColor, '#0f1116');
});

test('Theme validation, localStorage persistence, and preservation of user data', () => {
  assert.equal(isValidThemeId('yellow'), true);
  assert.equal(isValidThemeId('pink'), true);
  assert.equal(isValidThemeId('blue'), true);
  assert.equal(isValidThemeId('lavender'), true);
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

    for (const themeId of ['yellow', 'pink', 'blue', 'lavender', 'dark'] as ThemeId[]) {
      assert.equal(saveThemePreference(themeId), true);
      assert.equal(loadThemePreference(), themeId);
    }

    // Handles JSON-quoted values & legacy 'white' defensively
    storage.set(STORAGE_KEYS.theme, '"lavender"');
    assert.equal(loadThemePreference(), 'lavender');
    storage.set(STORAGE_KEYS.theme, '"white"');
    assert.equal(loadThemePreference(), 'lavender');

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

  for (const themeId of ['yellow', 'pink', 'blue', 'lavender', 'dark'] as ThemeId[]) {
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
