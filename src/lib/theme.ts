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
    name: 'Butter Yellow',
    label: 'Butter Yellow',
    subtitle: 'Warm Honey & Amber Gold',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#F6D880',
      border: '#C4831D',
    },
    preview: {
      background: '#FDF2CC',
      secondary: '#FAE6AC',
      card: '#FFF7DC',
      primaryAccent: '#C4831D',
      secondaryAccent: '#E6B94E',
      text: '#3E2E14',
      mutedText: '#6E5730',
      border: '#E6C574',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#fdf2cc',
      lineColor: '#e2c26e',
      accentColor: '#c4831d',
      opacity: 0.25,
    },
    bubble: {
      shellTint: 'rgba(255, 244, 200, 0.66)',
      activeNavTint: 'rgba(246, 216, 128, 0.56)',
      inactiveNavTint: 'rgba(255, 247, 220, 0.52)',
      activeNavSoap: 'rgba(196, 131, 29, 0.34)',
      surfaceTint: 'rgba(255, 246, 212, 0.8)',
      surfaceSoap: 'rgba(196, 131, 29, 0.24)',
      logoTint: 'rgba(255, 247, 220, 0.84)',
      logoSoap: 'rgba(196, 131, 29, 0.28)',
    },
    orb: {
      baseColor: '#fae8b0',
      colorA: '#c4831d',
      colorB: '#f3d27a',
      colorC: '#b87634',
    },
    charts: {
      series: ['#C4831D', '#5D8C5A', '#4B7496', '#C67242'],
    },
  },
  {
    id: 'pink',
    name: 'Blush Rose',
    label: 'Blush Rose',
    subtitle: 'Dusty Pink & Antique Rose',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#ECC0D2',
      border: '#A85374',
    },
    preview: {
      background: '#F8DDE7',
      secondary: '#F2CAD9',
      card: '#FDF0F5',
      primaryAccent: '#A85374',
      secondaryAccent: '#DDA6BC',
      text: '#3D1F2C',
      mutedText: '#6F4858',
      border: '#DDA6BC',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#f8dde7',
      lineColor: '#dfb1c4',
      accentColor: '#a85374',
      opacity: 0.25,
    },
    bubble: {
      shellTint: 'rgba(252, 226, 236, 0.64)',
      activeNavTint: 'rgba(235, 192, 209, 0.56)',
      inactiveNavTint: 'rgba(253, 240, 245, 0.5)',
      activeNavSoap: 'rgba(168, 83, 116, 0.34)',
      surfaceTint: 'rgba(252, 232, 240, 0.8)',
      surfaceSoap: 'rgba(168, 83, 116, 0.24)',
      logoTint: 'rgba(253, 240, 245, 0.84)',
      logoSoap: 'rgba(168, 83, 116, 0.28)',
    },
    orb: {
      baseColor: '#f5d2df',
      colorA: '#a85374',
      colorB: '#ebc0d1',
      colorC: '#8b6a96',
    },
    charts: {
      series: ['#A85374', '#7E6B9E', '#4F8096', '#BD7C5E'],
    },
  },
  {
    id: 'blue',
    name: 'Powder Blue',
    label: 'Powder Blue',
    subtitle: 'Cornflower & Classic Cobalt',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#9FC2EB',
      border: '#2E5AA8',
    },
    preview: {
      background: '#DCEBFC',
      secondary: '#CBE0F8',
      card: '#EDF5FE',
      primaryAccent: '#2E5AA8',
      secondaryAccent: '#8AB3E4',
      text: '#162A45',
      mutedText: '#415C7E',
      border: '#9FC2EB',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#dcebfc',
      lineColor: '#b3cff0',
      accentColor: '#2e5aa8',
      opacity: 0.26,
    },
    bubble: {
      shellTint: 'rgba(220, 235, 252, 0.64)',
      activeNavTint: 'rgba(185, 213, 244, 0.56)',
      inactiveNavTint: 'rgba(237, 245, 254, 0.5)',
      activeNavSoap: 'rgba(46, 90, 168, 0.34)',
      surfaceTint: 'rgba(232, 243, 255, 0.8)',
      surfaceSoap: 'rgba(46, 90, 168, 0.24)',
      logoTint: 'rgba(237, 245, 254, 0.84)',
      logoSoap: 'rgba(46, 90, 168, 0.28)',
    },
    orb: {
      baseColor: '#d0e4fa',
      colorA: '#2e5aa8',
      colorB: '#9fc2eb',
      colorC: '#498296',
    },
    charts: {
      series: ['#2E5AA8', '#3B827D', '#5B62B0', '#B57B46'],
    },
  },
  {
    id: 'white',
    name: 'Classical White',
    label: 'Classical White',
    subtitle: 'Pearl Ivory & Antique Gold',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#F4EFE6',
      border: '#9E7D42',
    },
    preview: {
      background: '#F4EFE6',
      secondary: '#EAE2D3',
      card: '#FAF7F0',
      primaryAccent: '#9E7D42',
      secondaryAccent: '#D5C9B2',
      text: '#1F2227',
      mutedText: '#565A63',
      border: '#D5C9B2',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#f4efe6',
      lineColor: '#d4c8b0',
      accentColor: '#9e7d42',
      opacity: 0.24,
    },
    bubble: {
      shellTint: 'rgba(244, 239, 230, 0.72)',
      activeNavTint: 'rgba(223, 212, 192, 0.64)',
      inactiveNavTint: 'rgba(250, 247, 240, 0.56)',
      activeNavSoap: 'rgba(158, 125, 66, 0.3)',
      surfaceTint: 'rgba(252, 249, 242, 0.84)',
      surfaceSoap: 'rgba(158, 125, 66, 0.22)',
      logoTint: 'rgba(250, 247, 240, 0.86)',
      logoSoap: 'rgba(158, 125, 66, 0.26)',
    },
    orb: {
      baseColor: '#efe9dc',
      colorA: '#9e7d42',
      colorB: '#dfd4c0',
      colorC: '#7b828e',
    },
    charts: {
      series: ['#9E7D42', '#488576', '#465A78', '#B5804D'],
    },
  },
  {
    id: 'dark',
    name: 'Dark Workspace',
    label: 'Dark Workspace',
    subtitle: 'Black & Champagne Gold',
    isDark: true,
    bubbleMode: 'dark',
    dot: {
      fill: '#0B0C10',
      border: '#D4B475',
    },
    preview: {
      background: '#0B0C10',
      secondary: '#12141B',
      card: '#161822',
      primaryAccent: '#D4B475',
      secondaryAccent: '#38BDF8',
      text: '#FFFFFF',
      mutedText: '#B8B8B8',
      border: 'rgba(212, 180, 118, 0.28)',
    },
    topographic: {
      preset: undefined,
      backgroundColor: '#0b0c10',
      lineColor: '#262b38',
      accentColor: '#d4b475',
      opacity: 0.22,
    },
    bubble: {
      shellTint: 'rgba(15, 17, 23, 0.48)',
      activeNavTint: 'rgba(212, 180, 118, 0.2)',
      inactiveNavTint: 'rgba(16, 18, 25, 0.24)',
      activeNavSoap: 'rgba(212, 180, 118, 0.38)',
      surfaceTint: 'rgba(20, 22, 30, 0.62)',
      surfaceSoap: 'rgba(212, 180, 118, 0.24)',
      logoTint: 'rgba(22, 24, 34, 0.56)',
      logoSoap: 'rgba(212, 180, 118, 0.26)',
    },
    orb: {
      baseColor: '#161822',
      colorA: '#d4b475',
      colorB: '#38bdf8',
      colorC: '#6b7280',
    },
    charts: {
      series: ['#D4B475', '#34D399', '#8EA5BE', '#FBBF24'],
    },
  },
];

export const VALID_THEME_IDS: readonly ThemeId[] = [
  'yellow',
  'pink',
  'blue',
  'white',
  'dark',
];

export function isValidThemeId(value: unknown): value is ThemeId {
  return (
    typeof value === 'string' &&
    VALID_THEME_IDS.includes(value as ThemeId)
  );
}

/**
 * Normalizes canonical ThemeIds and maps legacy `'lavender'` cleanly to `'white'`.
 */
export function normalizeThemeId(value: unknown): ThemeId {
  if (value === 'lavender') return 'white';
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
