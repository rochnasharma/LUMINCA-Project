import type { ThemeId } from '../types/study.ts';
import type { BubbleThemeMode } from './bubble-material.ts';

export const DEFAULT_THEME_ID: ThemeId = 'dark';

export interface ThemePalettePreview {
  background: string;
  secondary: string;
  card: string;
  primaryAccent: string;
  secondaryAccent: string;
  text: string;
  mutedText: string;
  border: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  label: string;
  subtitle: string;
  isDark: boolean;
  bubbleMode: BubbleThemeMode;
  dot: {
    fill: string;
    border: string;
  };
  preview: ThemePalettePreview;
  topographic: {
    preset?: 'paper' | 'midnight';
    backgroundColor: string;
    lineColor: string;
    accentColor: string;
    opacity: number;
  };
  bubble: {
    shellTint: string;
    activeNavTint: string;
    inactiveNavTint: string;
    activeNavSoap: string;
    surfaceTint: string;
    surfaceSoap: string;
    logoTint: string;
    logoSoap: string;
  };
  orb: {
    baseColor?: string;
    colorA?: string;
    colorB?: string;
    colorC?: string;
  };
  charts: {
    series: [string, string, string, string];
  };
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'yellow',
    name: 'Soft Cream',
    label: 'Soft Cream',
    subtitle: 'Warm Ivory & Antique Gold',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#E6CFA0',
      border: '#B68C4A',
    },
    preview: {
      background: '#FCF9F2',
      secondary: '#F5EFE2',
      card: '#FFFCF5',
      primaryAccent: '#B68C4A',
      secondaryAccent: '#D9C298',
      text: '#3B3126',
      mutedText: '#736452',
      border: '#E8DEC9',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#fcf9f2',
      lineColor: '#e2d4b7',
      accentColor: '#b68c4a',
      opacity: 0.24,
    },
    bubble: {
      shellTint: 'rgba(255, 251, 242, 0.64)',
      activeNavTint: 'rgba(217, 194, 152, 0.36)',
      inactiveNavTint: 'rgba(255, 252, 245, 0.48)',
      activeNavSoap: 'rgba(182, 140, 74, 0.28)',
      surfaceTint: 'rgba(255, 252, 245, 0.78)',
      surfaceSoap: 'rgba(182, 140, 74, 0.2)',
      logoTint: 'rgba(255, 252, 245, 0.8)',
      logoSoap: 'rgba(182, 140, 74, 0.24)',
    },
    orb: {
      baseColor: '#f7f0e2',
      colorA: '#b68c4a',
      colorB: '#d9c298',
      colorC: '#9c7e5e',
    },
    charts: {
      series: ['#B68C4A', '#6D8C6A', '#567896', '#B87A52'],
    },
  },
  {
    id: 'pink',
    name: 'Baby Pink',
    label: 'Baby Pink',
    subtitle: 'Dusty Blush & Rose Ivory',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#E8BFCF',
      border: '#B8768C',
    },
    preview: {
      background: '#FCF6F8',
      secondary: '#F7EBF0',
      card: '#FFFAFC',
      primaryAccent: '#B8768C',
      secondaryAccent: '#E4C2CE',
      text: '#422B35',
      mutedText: '#7D616C',
      border: '#ECD9E0',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#fcf6f8',
      lineColor: '#e6ced7',
      accentColor: '#b8768c',
      opacity: 0.24,
    },
    bubble: {
      shellTint: 'rgba(255, 248, 250, 0.62)',
      activeNavTint: 'rgba(228, 194, 206, 0.4)',
      inactiveNavTint: 'rgba(255, 250, 252, 0.48)',
      activeNavSoap: 'rgba(184, 118, 140, 0.3)',
      surfaceTint: 'rgba(255, 250, 252, 0.78)',
      surfaceSoap: 'rgba(184, 118, 140, 0.22)',
      logoTint: 'rgba(255, 250, 252, 0.8)',
      logoSoap: 'rgba(184, 118, 140, 0.24)',
    },
    orb: {
      baseColor: '#f9edf1',
      colorA: '#b8768c',
      colorB: '#e4c2ce',
      colorC: '#9e84a8',
    },
    charts: {
      series: ['#B8768C', '#8B79A8', '#5E8CA0', '#C48A6C'],
    },
  },
  {
    id: 'blue',
    name: 'Powder Blue',
    label: 'Powder Blue',
    subtitle: 'Sky Frosted Glass & Slate',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#A6C7E8',
      border: '#4C77A6',
    },
    preview: {
      background: '#F2F7FD',
      secondary: '#E6EFFB',
      card: '#F7FBFF',
      primaryAccent: '#4C77A6',
      secondaryAccent: '#B8D4F0',
      text: '#1E324B',
      mutedText: '#596F88',
      border: '#D6E4F4',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#f2f7fd',
      lineColor: '#c7daef',
      accentColor: '#4c77a6',
      opacity: 0.26,
    },
    bubble: {
      shellTint: 'rgba(242, 247, 253, 0.62)',
      activeNavTint: 'rgba(184, 212, 240, 0.44)',
      inactiveNavTint: 'rgba(247, 251, 255, 0.48)',
      activeNavSoap: 'rgba(76, 119, 166, 0.3)',
      surfaceTint: 'rgba(247, 251, 255, 0.76)',
      surfaceSoap: 'rgba(76, 119, 166, 0.22)',
      logoTint: 'rgba(247, 251, 255, 0.8)',
      logoSoap: 'rgba(76, 119, 166, 0.25)',
    },
    orb: {
      baseColor: '#e8f1fb',
      colorA: '#4c77a6',
      colorB: '#b8d4f0',
      colorC: '#6c9ab2',
    },
    charts: {
      series: ['#4C77A6', '#4A8E89', '#6F72B3', '#B88452'],
    },
  },
  {
    id: 'lavender',
    name: 'Lavender',
    label: 'Lavender',
    subtitle: 'Muted Lilac & Soft Plum',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#C4B3DF',
      border: '#7C629E',
    },
    preview: {
      background: '#F6F3FA',
      secondary: '#EDE7F6',
      card: '#FAF7FE',
      primaryAccent: '#7C629E',
      secondaryAccent: '#CFC1E6',
      text: '#2F253E',
      mutedText: '#6B5D7C',
      border: '#E1D8EE',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#f6f3fa',
      lineColor: '#d5cae7',
      accentColor: '#7c629e',
      opacity: 0.25,
    },
    bubble: {
      shellTint: 'rgba(246, 243, 250, 0.64)',
      activeNavTint: 'rgba(207, 193, 230, 0.44)',
      inactiveNavTint: 'rgba(250, 247, 254, 0.5)',
      activeNavSoap: 'rgba(124, 98, 158, 0.28)',
      surfaceTint: 'rgba(250, 247, 254, 0.78)',
      surfaceSoap: 'rgba(124, 98, 158, 0.2)',
      logoTint: 'rgba(250, 247, 254, 0.82)',
      logoSoap: 'rgba(124, 98, 158, 0.24)',
    },
    orb: {
      baseColor: '#eee8f7',
      colorA: '#7c629e',
      colorB: '#cfc1e6',
      colorC: '#9a7cb0',
    },
    charts: {
      series: ['#7C629E', '#5E8E88', '#5E7AA8', '#B88766'],
    },
  },
  {
    id: 'dark',
    name: 'Dark Workspace',
    label: 'Dark Workspace',
    subtitle: 'Midnight Graphite & Champagne',
    isDark: true,
    bubbleMode: 'dark',
    dot: {
      fill: '#181B22',
      border: '#D6B884',
    },
    preview: {
      background: '#0F1116',
      secondary: '#151820',
      card: '#181B23',
      primaryAccent: '#D6B884',
      secondaryAccent: '#8EA5BE',
      text: '#F7F5F0',
      mutedText: '#A8AAB4',
      border: 'rgba(235, 224, 200, 0.12)',
    },
    topographic: {
      preset: undefined,
      backgroundColor: '#0f1116',
      lineColor: '#363b47',
      accentColor: '#d6b884',
      opacity: 0.22,
    },
    bubble: {
      shellTint: 'rgba(17, 19, 25, 0.48)',
      activeNavTint: 'rgba(214, 184, 132, 0.18)',
      inactiveNavTint: 'rgba(21, 24, 32, 0.28)',
      activeNavSoap: 'rgba(214, 184, 132, 0.34)',
      surfaceTint: 'rgba(24, 27, 35, 0.62)',
      surfaceSoap: 'rgba(142, 165, 190, 0.22)',
      logoTint: 'rgba(24, 27, 35, 0.56)',
      logoSoap: 'rgba(214, 184, 132, 0.24)',
    },
    orb: {
      baseColor: '#1d2028',
      colorA: '#d6b884',
      colorB: '#8ea5be',
      colorC: '#5f6778',
    },
    charts: {
      series: ['#D6B884', '#6BB09B', '#8EA5BE', '#C98F70'],
    },
  },
];

export const VALID_THEME_IDS: readonly ThemeId[] = [
  'yellow',
  'pink',
  'blue',
  'lavender',
  'dark',
];

export function isValidThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === 'string' &&
    VALID_THEME_IDS.includes(value as ThemeId)
  );
}

/**
 * Normalizes both canonical ThemeIds and legacy saved values (such as `'white'`).
 */
export function normalizeThemeId(value: unknown): ThemeId {
  if (value === 'white') return 'lavender';
  return isValidThemeId(value) ? value : DEFAULT_THEME_ID;
}

export function resolveThemeDefinition(
  themeId?: ThemeId | string | null,
): ThemeDefinition {
  const normalized = normalizeThemeId(themeId);
  return THEMES.find((t) => t.id === normalized) ?? THEMES[4];
}

let themeSwitchTimer: number | null = null;

export function applyThemeToDocument(
  themeId: ThemeId | string,
  doc: Document | undefined = typeof document !== 'undefined'
    ? document
    : undefined,
): void {
  if (!doc) return;
  const def = resolveThemeDefinition(themeId);
  const root = doc.documentElement;
  const prevTheme = root.dataset.lumincaTheme;

  if (prevTheme && prevTheme !== def.id && typeof window !== 'undefined') {
    root.dataset.themeSwitching = 'true';
    if (themeSwitchTimer !== null) {
      window.clearTimeout(themeSwitchTimer);
    }
    themeSwitchTimer = window.setTimeout(() => {
      delete root.dataset.themeSwitching;
      themeSwitchTimer = null;
    }, 380);
  }

  root.dataset.lumincaTheme = def.id;
  root.dataset.theme = def.isDark ? 'dark' : 'light';
  root.style.colorScheme = def.isDark ? 'dark' : 'light';
  root.classList.toggle('dark', def.isDark);

  const metaThemeColor =
    typeof doc.querySelector === 'function'
      ? doc.querySelector('meta[name="theme-color"]')
      : null;
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', def.preview.background);
  }
}
