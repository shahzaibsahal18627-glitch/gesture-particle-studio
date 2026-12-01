import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

let server;
let deviceCapsMod;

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

  deviceCapsMod = await server.ssrLoadModule('/src/utils/deviceCapabilities.ts');
});

after(async () => {
  await server?.close();
});

describe('Phase 7 — Mobile GPU & Camera Capability Defaults', () => {
  it('selects lighter camera stream and tracking cadence for mobile while preserving desktop defaults', () => {
    assert.deepEqual(deviceCapsMod.resolveRecommendedCameraResolution(false), {
      idealWidth: 1280,
      idealHeight: 720,
    });
    assert.deepEqual(deviceCapsMod.resolveRecommendedCameraResolution(true), {
      idealWidth: 960,
      idealHeight: 540,
    });
    assert.equal(deviceCapsMod.resolveDefaultTrackingFps(false), 30);
    assert.equal(deviceCapsMod.resolveDefaultTrackingFps(true), 24);
  });

  it('caps DPR cleanly across quality modes and auto throttling without lowering desktop High quality', () => {
    assert.equal(
      deviceCapsMod.computeEffectivePixelRatio(1440, 'high', false, 2, false),
      2,
    );
    assert.equal(
      deviceCapsMod.computeEffectivePixelRatio(390, 'auto', false, 3, true),
      1.25,
    );
    assert.equal(
      deviceCapsMod.computeEffectivePixelRatio(390, 'auto', true, 3, true),
      1,
    );
    assert.equal(
      deviceCapsMod.computeEffectivePixelRatio(1440, 'low', false, 2, false),
      1,
    );
  });

  it('preserves max particle budget on desktop High/Balanced while applying safe Low/Auto caps', () => {
    assert.equal(
      deviceCapsMod.computeEffectiveParticleBudget(50000, 'high', false, false),
      50000,
    );
    assert.equal(
      deviceCapsMod.computeEffectiveParticleBudget(50000, 'low', false, false),
      15000,
    );
    assert.equal(
      deviceCapsMod.computeEffectiveParticleBudget(50000, 'auto', true, true),
      14000,
    );
  });
});

describe('Phase 7 — Vercel Config & MediaPipe Static Assets', () => {
  it('provides valid vercel.json with SPA rewrites and asset cache/camera headers', () => {
    const raw = fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8');
    const config = JSON.parse(raw);

    assert.equal(config.framework, 'vite');
    assert.equal(config.buildCommand, 'npm run build');
    assert.equal(config.outputDirectory, 'dist');

    assert.ok(Array.isArray(config.rewrites) && config.rewrites.length >= 1);
    const spaRewrite = config.rewrites[0];
    assert.equal(spaRewrite.destination, '/index.html');
    assert.ok(spaRewrite.source.includes('assets/'));
    assert.ok(spaRewrite.source.includes('mediapipe/'));

    const allHeaders = config.headers ?? [];
    const htmlHeaderRule = allHeaders.find((h) => h.source === '/index.html');
    assert.ok(htmlHeaderRule);
    assert.ok(
      htmlHeaderRule.headers.some(
        (entry) =>
          entry.key === 'Cache-Control' && entry.value.includes('no-cache'),
      ),
    );

    const globalHeaderRule = allHeaders.find((h) => h.source === '/(.*)');
    assert.ok(globalHeaderRule);
    assert.ok(
      globalHeaderRule.headers.some(
        (entry) =>
          entry.key === 'Permissions-Policy' &&
          entry.value.includes('camera=(self)'),
      ),
    );
  });

  it('includes all required local MediaPipe WASM files under public/mediapipe/wasm', () => {
    const wasmDir = path.join(process.cwd(), 'public', 'mediapipe', 'wasm');
    const requiredFiles = [
      'vision_wasm_internal.js',
      'vision_wasm_internal.wasm',
      'vision_wasm_module_internal.js',
      'vision_wasm_module_internal.wasm',
    ];
    for (const file of requiredFiles) {
      assert.equal(
        fs.existsSync(path.join(wasmDir, file)),
        true,
        `Missing MediaPipe WASM asset: ${file}`,
      );
    }
  });
});
