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
    name: 'Yellow',
    label: 'Yellow Mode',
    subtitle: 'Soft Buttercream',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#F2CC66',
      border: '#D6A83A',
    },
    preview: {
      background: '#FFFDF2',
      secondary: '#FFF8DF',
      card: '#FFF9E9',
      primaryAccent: '#E5B94F',
      secondaryAccent: '#F3D98B',
      text: '#51452F',
      mutedText: '#96876B',
      border: '#F0E4C4',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#fffdf2',
      lineColor: '#e6d8ad',
      accentColor: '#d9aa3c',
      opacity: 0.28,
    },
    bubble: {
      shellTint: 'rgba(255, 250, 232, 0.58)',
      activeNavTint: 'rgba(243, 217, 139, 0.45)',
      inactiveNavTint: 'rgba(255, 253, 244, 0.46)',
      activeNavSoap: 'rgba(229, 185, 79, 0.36)',
      surfaceTint: 'rgba(255, 249, 233, 0.72)',
      surfaceSoap: 'rgba(229, 185, 79, 0.24)',
      logoTint: 'rgba(255, 249, 233, 0.76)',
      logoSoap: 'rgba(229, 185, 79, 0.28)',
    },
    orb: {
      baseColor: '#fdf6dc',
      colorA: '#e5b94f',
      colorB: '#f3d98b',
      colorC: '#e89d58',
    },
    charts: {
      series: ['#C99728', '#7FA57C', '#5C8AB8', '#D18252'],
    },
  },
  {
    id: 'pink',
    name: 'Pink',
    label: 'Pink Mode',
    subtitle: 'Soft Blush',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#E9A5BD',
      border: '#C97B97',
    },
    preview: {
      background: '#FFF7FA',
      secondary: '#FCEEF3',
      card: '#FFF9FB',
      primaryAccent: '#E9A5BD',
      secondaryAccent: '#F4C7D7',
      text: '#59404C',
      mutedText: '#A48794',
      border: '#F2DCE5',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#fff7fa',
      lineColor: '#ead0da',
      accentColor: '#dd8fac',
      opacity: 0.28,
    },
    bubble: {
      shellTint: 'rgba(255, 246, 250, 0.6)',
      activeNavTint: 'rgba(244, 199, 215, 0.48)',
      inactiveNavTint: 'rgba(255, 249, 251, 0.46)',
      activeNavSoap: 'rgba(233, 165, 189, 0.38)',
      surfaceTint: 'rgba(255, 249, 251, 0.74)',
      surfaceSoap: 'rgba(233, 165, 189, 0.25)',
      logoTint: 'rgba(255, 249, 251, 0.78)',
      logoSoap: 'rgba(233, 165, 189, 0.28)',
    },
    orb: {
      baseColor: '#fcedf2',
      colorA: '#e9a5bd',
      colorB: '#f4c7d7',
      colorC: '#b79cd8',
    },
    charts: {
      series: ['#C96C8E', '#8F7BB8', '#5E98AD', '#D99B72'],
    },
  },
  {
    id: 'blue',
    name: 'Blue',
    label: 'Blue Mode',
    subtitle: 'Soft Cloud Blue',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#86B6E8',
      border: '#5E93CC',
    },
    preview: {
      background: '#F4F9FF',
      secondary: '#EAF3FF',
      card: '#F8FBFF',
      primaryAccent: '#86B6E8',
      secondaryAccent: '#BDD8F5',
      text: '#354B65',
      mutedText: '#8196AD',
      border: '#DCE9F7',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#f4f9ff',
      lineColor: '#c9dcf2',
      accentColor: '#6ca3df',
      opacity: 0.28,
    },
    bubble: {
      shellTint: 'rgba(244, 249, 255, 0.6)',
      activeNavTint: 'rgba(189, 216, 245, 0.5)',
      inactiveNavTint: 'rgba(248, 251, 255, 0.48)',
      activeNavSoap: 'rgba(134, 182, 232, 0.38)',
      surfaceTint: 'rgba(248, 251, 255, 0.74)',
      surfaceSoap: 'rgba(134, 182, 232, 0.26)',
      logoTint: 'rgba(248, 251, 255, 0.78)',
      logoSoap: 'rgba(134, 182, 232, 0.3)',
    },
    orb: {
      baseColor: '#eaf3ff',
      colorA: '#86b6e8',
      colorB: '#bdd8f5',
      colorC: '#7ac7cf',
    },
    charts: {
      series: ['#4C88C9', '#4D9F97', '#7F78C8', '#D19358'],
    },
  },
  {
    id: 'white',
    name: 'White',
    label: 'White Mode',
    subtitle: 'Clean Studio White',
    isDark: false,
    bubbleMode: 'light',
    dot: {
      fill: '#FFFFFF',
      border: '#CBD5E1',
    },
    preview: {
      background: '#FFFFFF',
      secondary: '#F8F9FC',
      card: '#FFFFFF',
      primaryAccent: '#64748B',
      secondaryAccent: '#CBD5E1',
      text: '#202938',
      mutedText: '#8490A0',
      border: '#E8ECF2',
    },
    topographic: {
      preset: 'paper',
      backgroundColor: '#ffffff',
      lineColor: '#dbe2ec',
      accentColor: '#64748b',
      opacity: 0.24,
    },
    bubble: {
      shellTint: 'rgba(248, 249, 252, 0.72)',
      activeNavTint: 'rgba(226, 232, 240, 0.62)',
      inactiveNavTint: 'rgba(255, 255, 255, 0.56)',
      activeNavSoap: 'rgba(100, 116, 139, 0.24)',
      surfaceTint: 'rgba(255, 255, 255, 0.84)',
      surfaceSoap: 'rgba(148, 163, 184, 0.22)',
      logoTint: 'rgba(248, 249, 252, 0.85)',
      logoSoap: 'rgba(100, 116, 139, 0.26)',
    },
    orb: {
      baseColor: '#f8f9fc',
      colorA: '#64748b',
      colorB: '#cbd5e1',
      colorC: '#94a3b8',
    },
    charts: {
      series: ['#475569', '#4D9F97', '#6366F1', '#D97706'],
    },
  },
  {
    id: 'dark',
    name: 'Dark',
    label: 'Dark Mode',
    subtitle: 'Original Midnight Glass',
    isDark: true,
    bubbleMode: 'dark',
    dot: {
      fill: '#0C162E',
      border: '#38BDF8',
    },
    preview: {
      background: '#050A18',
      secondary: '#0A1328',
      card: '#0C162E',
      primaryAccent: '#38BDF8',
      secondaryAccent: '#142244',
      text: '#F1F5F9',
      mutedText: '#94A3B8',
      border: 'rgba(148, 163, 184, 0.16)',
    },
    topographic: {
      preset: undefined,
      backgroundColor: '#050a18',
      lineColor: '#1e3a8a',
      accentColor: '#38bdf8',
      opacity: 0.22,
    },
    bubble: {
      shellTint: 'rgba(10, 19, 40, 0.42)',
      activeNavTint: 'rgba(37, 99, 235, 0.24)',
      inactiveNavTint: 'rgba(8, 16, 36, 0.22)',
      activeNavSoap: 'rgba(56, 189, 248, 0.42)',
      surfaceTint: 'rgba(12, 22, 46, 0.56)',
      surfaceSoap: 'rgba(56, 189, 248, 0.24)',
      logoTint: 'rgba(15, 29, 61, 0.5)',
      logoSoap: 'rgba(56, 189, 248, 0.22)',
    },
    orb: {
      baseColor: '#ffffff',
      colorA: '#000000',
      colorB: '#4d4d4d',
      colorC: '#a9a9a9',
    },
    charts: {
      series: ['#38BDF8', '#34D399', '#A78BFA', '#FBBF24'],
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

export function resolveThemeDefinition(
  themeId?: ThemeId | string | null,
): ThemeDefinition {
  if (isValidThemeId(themeId)) {
    return THEMES.find((t) => t.id === themeId) ?? THEMES[4];
  }
  return THEMES.find((t) => t.id === DEFAULT_THEME_ID) ?? THEMES[4];
}

export function applyThemeToDocument(
  themeId: ThemeId,
  doc: Document | undefined = typeof document !== 'undefined'
    ? document
    : undefined,
): void {
  if (!doc) return;
  const def = resolveThemeDefinition(themeId);
  const root = doc.documentElement;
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
