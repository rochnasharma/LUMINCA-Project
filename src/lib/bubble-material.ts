import type { SoapBubbleMaterialProps } from '../components/soap-bubble/index.ts';

export type BubbleThemeMode = 'light' | 'dark';

export const LIGHT_BUBBLE_MATERIAL: SoapBubbleMaterialProps = {
  glass: 0.95,
  iridescence: 0.5,
  filmScale: 4.85,
  oilOpacity: 1,
  oilCoverage: 0.73,
  oilEdge: 18,
  oilEdgeFade: 2.33,
  clearCenter: 0.57,
  thickness: 480,
  drainage: 0.35,
  swirl: 0.5,
  reflectivity: 1.3,
  refraction: 0.15,
  dispersion: 1,
  bevel: 14,
};

export const DARK_BUBBLE_MATERIAL: SoapBubbleMaterialProps = {
  glass: 0.95,
  iridescence: 2,
  filmScale: 4.85,
  oilOpacity: 1,
  oilCoverage: 1,
  oilEdge: 18,
  oilEdgeFade: 1,
  clearCenter: 0.73,
  thickness: 480,
  drainage: 0.35,
  swirl: 0.5,
  reflectivity: 1.3,
  refraction: 0.15,
  dispersion: 1,
  bevel: 14,
};

export const BUBBLE_LIGHTING_SETTINGS: SoapBubbleMaterialProps = {
  windowLength: 1.3,
  windowMargin: 0.85,
  windowBend: 0.75,
  windowSize: 0.75,
  windowWidth: 0.8,
  windowGradient: 0.96,
  windowHead: 0.7,
  windowTail: 0.6,
  glintSize: 1.65,
  glintIntensity: 0,
  glintDistance: -0.45,
  glintHeight: 0.65,
  windowIntensity: 0.85,
  windowTwin: false,
  bottomShadeColor: '#ffffff',
};

/**
 * Merges theme defaults, lighting defaults, and explicit overrides without
 * clobbering intentional zero values (e.g. glintIntensity: 0 or iridescence: 0).
 */
export function resolveBubbleMaterial(
  theme: BubbleThemeMode,
  overrides: SoapBubbleMaterialProps = {},
): SoapBubbleMaterialProps {
  const base = theme === 'light' ? LIGHT_BUBBLE_MATERIAL : DARK_BUBBLE_MATERIAL;
  const merged: SoapBubbleMaterialProps = {
    ...base,
    ...BUBBLE_LIGHTING_SETTINGS,
    environment: theme === 'light' ? 'soft' : 'studio',
  };

  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      (merged as Record<string, unknown>)[key] = value;
    }
  }

  return merged;
}
