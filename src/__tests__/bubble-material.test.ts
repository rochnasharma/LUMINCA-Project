import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUBBLE_LIGHTING_SETTINGS,
  DARK_BUBBLE_MATERIAL,
  LIGHT_BUBBLE_MATERIAL,
  resolveBubbleMaterial,
} from '../lib/bubble-material.ts';

test('Approved Light and Dark theme defaults match specification exactly', () => {
  const light = resolveBubbleMaterial('light');
  for (const [key, value] of Object.entries(LIGHT_BUBBLE_MATERIAL)) {
    assert.equal((light as Record<string, unknown>)[key], value);
  }
  assert.equal(light.environment, 'soft');

  const dark = resolveBubbleMaterial('dark');
  for (const [key, value] of Object.entries(DARK_BUBBLE_MATERIAL)) {
    assert.equal((dark as Record<string, unknown>)[key], value);
  }
  assert.equal(dark.environment, 'studio');
});

test('Approved lighting and reflection settings are preserved including intentional zeros', () => {
  const dark = resolveBubbleMaterial('dark');
  for (const [key, value] of Object.entries(BUBBLE_LIGHTING_SETTINGS)) {
    assert.equal((dark as Record<string, unknown>)[key], value);
  }
  assert.equal(dark.glintIntensity, 0);
  assert.equal(dark.windowTwin, false);
  assert.equal(dark.bottomShadeColor, '#ffffff');
});

test('Override preservation: explicit 0 and custom values are never overwritten by defaults', () => {
  const custom = resolveBubbleMaterial('dark', {
    iridescence: 0,
    oilOpacity: 0,
    oilEdge: 0,
    clearCenter: 0,
    drainage: 0,
    swirl: 0,
    refraction: 0,
    filmScale: 6,
    tint: 'rgba(37, 99, 235, 0.24)',
    glass: undefined,
  });

  assert.equal(custom.iridescence, 0);
  assert.equal(custom.oilOpacity, 0);
  assert.equal(custom.oilEdge, 0);
  assert.equal(custom.clearCenter, 0);
  assert.equal(custom.drainage, 0);
  assert.equal(custom.swirl, 0);
  assert.equal(custom.refraction, 0);
  assert.equal(custom.filmScale, 6);
  assert.equal(custom.tint, 'rgba(37, 99, 235, 0.24)');
  // Undefined override falls back to theme default
  assert.equal(custom.glass, DARK_BUBBLE_MATERIAL.glass);
});
