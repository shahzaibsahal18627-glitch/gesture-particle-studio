import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

let server;
let colorsMod;
let geometryMod;
let materialMod;
let defaultsMod;
let presetsMod;
let threeMod;

before(async () => {
  const viteEntry = pathToFileURL(
    path.join(process.cwd(), 'node_modules/vite/dist/node/index.js'),
  ).href;
  const { createServer } = await import(viteEntry);
  server = await createServer({
    root: process.cwd(),
    server: { middlewareMode: true },
    appType: 'custom',
  });

  colorsMod = await server.ssrLoadModule('/src/constants/colors.ts');
  geometryMod = await server.ssrLoadModule('/src/engine/ParticleGeometry.ts');
  materialMod = await server.ssrLoadModule('/src/engine/ParticleMaterial.ts');
  defaultsMod = await server.ssrLoadModule('/src/constants/defaults.ts');
  presetsMod = await server.ssrLoadModule('/src/presets/VisualPresetsStore.ts');
  threeMod = await import('three');
});

after(async () => {
  await server?.close();
});

describe('Full-Spectrum Particle Color System', () => {
  it('provides organized presets covering all common color families and supports arbitrary custom hex values', () => {
    const allLabels = colorsMod.ALL_PRESET_COLOR_SWATCHES.map((s) =>
      s.label.toLowerCase(),
    ).join(' ');

    for (const requiredColor of [
      'red',
      'green',
      'blue',
      'yellow',
      'orange',
      'pink',
      'purple',
      'cyan',
      'magenta',
      'white',
      'black',
      'brown',
      'gray',
      'gold',
      'lime',
    ]) {
      assert.equal(
        allLabels.includes(requiredColor),
        true,
        `Expected organized palette to include ${requiredColor}`,
      );
    }

    assert.equal(colorsMod.normalizeHexColor('#12ABef'), '#12abef');
    assert.equal(colorsMod.normalizeHexColor('#0f8'), '#00ff88');

    // Supports unlimited unique custom RGB hex entries
    const manyColors = Array.from({ length: 24 }, (_, idx) => {
      const channel = (idx * 10 + 15).toString(16).padStart(2, '0');
      return `#${channel}88ff`;
    });
    const sanitized = colorsMod.sanitizeColorPalette(manyColors);
    assert.equal(sanitized.length, 24);
  });

  it('distributes Single, Random Multi-Color, and Smooth Gradient colors across GPU particle buffers without recreating geometry', () => {
    const geom = new geometryMod.ParticleGeometry(
      'galaxy',
      10000,
      ['#ef4444'],
      'single',
    );
    const initialBufferRef = geom.geometry;

    // 1. Single color mode: all particles share exact primary RGB
    const expectedRed = new threeMod.Color('#ef4444');
    const buf = geom.getPaletteColorBuffer();
    assert.ok(Math.abs(buf[0] - expectedRed.r) < 1e-4);
    assert.ok(Math.abs(buf[300] - expectedRed.r) < 1e-4);

    // 2. Random Multi-Color mode: all selected colors appear across 10,000 particles
    const multiPalette = ['#ef4444', '#22c55e', '#3b82f6', '#d946ef', '#ffffff'];
    geom.updateColorPalette(multiPalette, 'random');
    assert.equal(geom.geometry, initialBufferRef);

    const parsedPalette = multiPalette.map((hex) => new threeMod.Color(hex));
    const seenIndices = new Set();
    for (let i = 0; i < 10000; i++) {
      const idx3 = i * 3;
      const r = buf[idx3];
      const g = buf[idx3 + 1];
      const b = buf[idx3 + 2];
      const matchIdx = parsedPalette.findIndex(
        (c) =>
          Math.abs(c.r - r) < 1e-4 &&
          Math.abs(c.g - g) < 1e-4 &&
          Math.abs(c.b - b) < 1e-4,
      );
      if (matchIdx >= 0) {
        seenIndices.add(matchIdx);
      }
    }
    assert.equal(seenIndices.size, multiPalette.length);

    // 3. Smooth Gradient mode: produces continuous intermediate colors between stops
    geom.updateColorPalette(['#ef4444', '#22d3ee'], 'gradient');
    let distinctGradients = 0;
    const stopA = new threeMod.Color('#ef4444');
    const stopB = new threeMod.Color('#22d3ee');
    for (let i = 0; i < 1000; i++) {
      const idx3 = i * 3;
      const distA =
        Math.abs(buf[idx3] - stopA.r) +
        Math.abs(buf[idx3 + 1] - stopA.g) +
        Math.abs(buf[idx3 + 2] - stopA.b);
      const distB =
        Math.abs(buf[idx3] - stopB.r) +
        Math.abs(buf[idx3 + 1] - stopB.g) +
        Math.abs(buf[idx3 + 2] - stopB.b);
      if (distA > 0.05 && distB > 0.05) {
        distinctGradients += 1;
      }
    }
    assert.ok(distinctGradients > 200);

    geom.dispose();
  });

  it('toggles ParticleMaterial multi-color uniform and preserves gesture color override transitions', () => {
    const mat = new materialMod.ParticleMaterial(
      'sphere',
      defaultsMod.DEFAULT_PARTICLE_SETTINGS,
      1,
    );
    assert.equal(mat.material.uniforms.uUsePaletteAttribute.value, 0);

    mat.applySettings({
      ...defaultsMod.DEFAULT_PARTICLE_SETTINGS,
      particleColor: '#3b82f6',
      particlePalette: ['#3b82f6', '#22c55e', '#ec4899'],
      colorMode: 'random',
    });
    assert.equal(mat.material.uniforms.uUsePaletteAttribute.value, 1);

    mat.setGestureColor('#f97316', 0.2);
    mat.stepVisualTransitions(0.4);
    assert.ok(mat.material.uniforms.uGestureColorActive.value > 0.5);

    mat.setGestureColor(null, 0);
    mat.stepVisualTransitions(0.8);
    assert.ok(mat.material.uniforms.uGestureColorActive.value < 0.05);

    mat.dispose();
  });

  it('persists and sanitizes full particlePalette and colorMode in VisualPresetsStore', () => {
    const sanitized = presetsMod.sanitizePresetSettings({
      particleColor: '#06b6d4',
      particlePalette: ['#06b6d4', '#8b5cf6', 'bad-hex', '#22c55e'],
      colorMode: 'gradient',
      particleCount: 25000,
    });
    assert.deepEqual(sanitized.particlePalette, [
      '#06b6d4',
      '#8b5cf6',
      '#22c55e',
    ]);
    assert.equal(sanitized.colorMode, 'gradient');
    assert.equal(sanitized.particleColor, '#06b6d4');

    // Backwards compatibility when older stored preset lacks particlePalette/colorMode
    const legacy = presetsMod.sanitizePresetSettings({
      particleColor: '#ec4899',
    });
    assert.deepEqual(legacy.particlePalette, ['#ec4899']);
    assert.equal(legacy.colorMode, 'single');
  });
});
