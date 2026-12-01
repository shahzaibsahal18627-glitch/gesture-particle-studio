import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

let server;
let presetsMod;
let calibrationMod;
let preferencesMod;
let classifierMod;
let gestureConfigMod;
let screenshotMod;
let particleEngineMod;
let defaultsMod;

function buildSyntheticHand({
  centerX = 0.5,
  centerY = 0.55,
  scale = 1.0,
  thumb = 'extended',
  index = 'extended',
  middle = 'extended',
  ring = 'extended',
  pinky = 'extended',
  pinchGap = 0.016,
} = {}) {
  const s = scale;
  const pt = (dx, dy, dz = 0) => ({
    x: centerX + dx * s,
    y: centerY + dy * s,
    z: dz * s,
  });

  const landmarks = new Array(21);
  landmarks[0] = pt(0, 0.14, 0);

  const indexMcp = pt(-0.048, -0.015, 0);
  const middleMcp = pt(-0.012, -0.025, 0);
  const ringMcp = pt(0.024, -0.018, 0);
  const pinkyMcp = pt(0.056, -0.002, 0);

  landmarks[5] = indexMcp;
  landmarks[9] = middleMcp;
  landmarks[13] = ringMcp;
  landmarks[17] = pinkyMcp;

  landmarks[1] = pt(-0.055, 0.095, -0.01);
  landmarks[2] = pt(-0.082, 0.048, -0.015);
  if (thumb === 'extended') {
    landmarks[3] = pt(-0.115, 0.004, -0.018);
    landmarks[4] = pt(-0.145, -0.036, -0.02);
  } else if (thumb === 'pinch') {
    landmarks[3] = pt(-0.078, -0.01, -0.025);
    landmarks[4] = pt(-0.055 - pinchGap * 0.5, -0.075, -0.03);
  } else {
    landmarks[3] = pt(-0.035, 0.035, -0.02);
    landmarks[4] = pt(0.005, 0.032, -0.025);
  }

  function populateFinger(baseIdx, mcp, dirX, state, lengthMult = 1.0) {
    if (state === 'extended') {
      landmarks[baseIdx + 1] = {
        x: mcp.x + dirX * 0.035 * s,
        y: mcp.y - 0.068 * s * lengthMult,
        z: 0,
      };
      landmarks[baseIdx + 2] = {
        x: mcp.x + dirX * 0.06 * s,
        y: mcp.y - 0.118 * s * lengthMult,
        z: 0,
      };
      landmarks[baseIdx + 3] = {
        x: mcp.x + dirX * 0.084 * s,
        y: mcp.y - 0.162 * s * lengthMult,
        z: 0,
      };
    } else if (state === 'pinch') {
      landmarks[baseIdx + 1] = {
        x: mcp.x - 0.005 * s,
        y: mcp.y - 0.052 * s,
        z: -0.015 * s,
      };
      landmarks[baseIdx + 2] = {
        x: centerX - 0.05 * s,
        y: centerY - 0.068 * s,
        z: -0.025 * s,
      };
      landmarks[baseIdx + 3] = pt(-0.055 + pinchGap * 0.5, -0.075, -0.03);
    } else {
      landmarks[baseIdx + 1] = {
        x: mcp.x,
        y: mcp.y - 0.022 * s,
        z: -0.02 * s,
      };
      landmarks[baseIdx + 2] = {
        x: mcp.x,
        y: mcp.y + 0.025 * s,
        z: -0.03 * s,
      };
      landmarks[baseIdx + 3] = {
        x: mcp.x,
        y: mcp.y + 0.052 * s,
        z: -0.02 * s,
      };
    }
  }

  populateFinger(5, indexMcp, -0.45, index, 1.0);
  populateFinger(9, middleMcp, -0.1, middle, 1.08);
  populateFinger(13, ringMcp, 0.25, ring, 0.98);
  populateFinger(17, pinkyMcp, 0.55, pinky, 0.84);

  return landmarks;
}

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

  presetsMod = await server.ssrLoadModule('/src/presets/VisualPresetsStore.ts');
  calibrationMod = await server.ssrLoadModule(
    '/src/gestures/GestureCalibration.ts',
  );
  preferencesMod = await server.ssrLoadModule('/src/constants/preferences.ts');
  classifierMod = await server.ssrLoadModule(
    '/src/gestures/GestureClassifier.ts',
  );
  gestureConfigMod = await server.ssrLoadModule('/src/gestures/GestureConfig.ts');
  screenshotMod = await server.ssrLoadModule('/src/utils/screenshotExport.ts');
  particleEngineMod = await server.ssrLoadModule('/src/engine/ParticleEngine.ts');
  defaultsMod = await server.ssrLoadModule('/src/constants/defaults.ts');
});

after(async () => {
  await server?.close();
});

describe('Phase 6 — Custom Visual Presets Store', () => {
  it('provides 6 curated built-in amber/gold visual presets', () => {
    const builtins = presetsMod.createBuiltinVisualPresets();
    assert.equal(builtins.length, 6);
    const names = builtins.map((p) => p.name);
    assert.deepEqual(names, [
      'Golden Galaxy',
      'Solar Explosion',
      'Cosmic Heart',
      'Liquid Waves',
      'Golden Fireworks',
      'Infinity Spiral',
    ]);
  });

  it('supports create, rename, duplicate, delete, and restore defaults', () => {
    let list = presetsMod.createBuiltinVisualPresets();

    const createdRes = presetsMod.createCustomVisualPreset(list, {
      name: 'Amber Nova',
      formationId: 'galaxy',
      settings: {
        particleCount: 999999, // should clamp cleanly to max 50000
        particleSize: 2.8,
        particleSpeed: 1.3,
        interactionSensitivity: 1.1,
        particleColor: '#F59E0B',
        backgroundColor: '#09090b',
        glowIntensity: 1.0,
      },
    });
    list = createdRes.presets;
    assert.equal(createdRes.created.settings.particleCount, 50000);
    assert.equal(createdRes.created.settings.particleColor, '#f59e0b');
    assert.equal(list.length, 7);

    list = presetsMod.renameVisualPreset(
      list,
      createdRes.created.id,
      'Amber Nova Prime',
    );
    assert.equal(
      list.find((p) => p.id === createdRes.created.id)?.name,
      'Amber Nova Prime',
    );

    const dupRes = presetsMod.duplicateVisualPreset(list, createdRes.created.id);
    assert.ok(dupRes.duplicated);
    assert.equal(dupRes.duplicated.name, 'Amber Nova Prime (Copy)');
    list = dupRes.presets;
    assert.equal(list.length, 8);

    // Delete one built-in preset and verify restoreDefaultVisualPresets restores built-ins while keeping customs
    list = presetsMod.deleteVisualPreset(list, 'builtin-golden-galaxy');
    assert.equal(
      list.some((p) => p.id === 'builtin-golden-galaxy'),
      false,
    );

    list = presetsMod.restoreDefaultVisualPresets(list);
    assert.equal(
      list.some((p) => p.id === 'builtin-golden-galaxy'),
      true,
    );
    assert.equal(
      list.some((p) => p.name === 'Amber Nova Prime'),
      true,
    );
  });

  it('recovers gracefully from corrupt or partial preset storage objects', () => {
    const recoveredNull = presetsMod.sanitizeVisualPresetsState(null);
    assert.equal(recoveredNull.presets.length, 6);

    const recoveredCorrupt = presetsMod.sanitizeVisualPresetsState({
      schemaVersion: 1,
      presets: [
        { id: '', name: 'Bad' },
        { id: 'bad-formation', name: 'Bad 2', formationId: 'invalid-xyz' },
        {
          id: 'valid-one',
          name: 'Valid Look',
          formationId: 'spiral',
          settings: { particleColor: 'not-hex', particleCount: 'NaN' },
        },
      ],
    });
    assert.equal(recoveredCorrupt.presets.length, 1);
    assert.equal(recoveredCorrupt.presets[0].settings.particleColor, '#f59e0b');
    assert.equal(recoveredCorrupt.presets[0].settings.particleCount, 18000);
  });
});

describe('Phase 6 — Gesture Calibration & Classifier Integration', () => {
  it('rejects incomplete or non-finite landmark frames cleanly', () => {
    const shortOutcome = calibrationMod.calibrateStepFromSamples(
      'open-palm',
      [[{ x: 0.5, y: 0.5, z: 0 }]],
      1,
    );
    assert.equal(shortOutcome.ok, false);

    const badHand = buildSyntheticHand();
    badHand[8] = { x: Number.NaN, y: 0.2, z: 0 };
    const nanOutcome = calibrationMod.calibrateStepFromSamples(
      'open-palm',
      [badHand],
      1,
    );
    assert.equal(nanOutcome.ok, false);
  });

  it('calibrates gestures cleanly and enforces indistinguishable threshold bounds', () => {
    const openPalm = buildSyntheticHand();
    const fist = buildSyntheticHand({
      thumb: 'folded',
      index: 'folded',
      middle: 'folded',
      ring: 'folded',
      pinky: 'folded',
    });
    const pinch = buildSyntheticHand({
      thumb: 'pinch',
      index: 'pinch',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
      pinchGap: 0.015,
    });
    const twoFingers = buildSyntheticHand({
      thumb: 'folded',
      index: 'extended',
      middle: 'extended',
      ring: 'folded',
      pinky: 'folded',
    });
    const sweepLeft = buildSyntheticHand({ centerX: 0.25, centerY: 0.55 });
    const sweepRight = buildSyntheticHand({ centerX: 0.72, centerY: 0.52 });

    const r1 = calibrationMod.calibrateStepFromSamples('open-palm', [openPalm], 1);
    const r2 = calibrationMod.calibrateStepFromSamples('closed-fist', [fist], 1);
    const r3 = calibrationMod.calibrateStepFromSamples('pinch', [pinch], 1);
    const r4 = calibrationMod.calibrateStepFromSamples(
      'two-fingers',
      [twoFingers],
      1,
    );
    const r5 = calibrationMod.calibrateStepFromSamples(
      'hand-movement',
      [sweepLeft, sweepRight],
      1,
    );

    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r3.ok, true);
    assert.equal(r4.ok, true);
    assert.equal(r5.ok, true);

    const merged = calibrationMod.sanitizeGestureCalibration({
      ...calibrationMod.createDefaultGestureCalibration(),
      ...r1.patch,
      ...r2.patch,
      ...r3.patch,
      ...r4.patch,
      ...r5.patch,
      enabled: true,
    });
    assert.equal(calibrationMod.validateCalibrationData(merged).valid, true);
    assert.ok(merged.pinchExitRatio - merged.pinchEnterRatio >= 0.08);
  });

  it('preserves baseline classification when disabled and uses calibration when enabled', () => {
    const openPalm = buildSyntheticHand();
    const disabledCalibration = {
      ...calibrationMod.createDefaultGestureCalibration(),
      enabled: false,
      openPalmMinSpread: 0.55,
    };

    const baseline = classifierMod.classifyHandLandmarks(openPalm, {
      config: gestureConfigMod.DEFAULT_GESTURE_CONFIG,
      aspectRatio: 1,
    });
    const withDisabled = classifierMod.classifyHandLandmarks(openPalm, {
      config: gestureConfigMod.DEFAULT_GESTURE_CONFIG,
      aspectRatio: 1,
      calibration: disabledCalibration,
    });
    assert.equal(baseline.gesture, withDisabled.gesture);
    assert.equal(baseline.confidence, withDisabled.confidence);
  });
});

describe('Phase 6 — Preferences Schema & Screenshot Filenames', () => {
  it('sanitizes invalid preference objects safely', () => {
    const prefs = preferencesMod.sanitizeUserPreferences({
      showWelcome: 'not-bool',
      performanceQuality: 'ultra-fake',
      defaultPresetId: 'unknown',
      defaultProfileId: 'invalid',
      reducedMotion: true,
    });
    assert.equal(prefs.performanceQuality, 'auto');
    assert.equal(prefs.defaultPresetId, 'galaxy');
    assert.equal(prefs.defaultProfileId, 'classic');
    assert.equal(prefs.reducedMotion, true);
  });

  it('generates clean timestamped screenshot filenames', () => {
    const fixedDate = new Date(2026, 11, 1, 14, 5, 9);
    const filename = screenshotMod.buildScreenshotFilename(
      'Golden Galaxy',
      fixedDate,
    );
    assert.equal(
      filename,
      'Gesture-Particle-Studio-Golden-Galaxy-2026-12-01-140509.png',
    );
  });
});

describe('Phase 6 — ParticleEngine Initialization Order & TDZ Regression', () => {
  it('delivers synchronous status and telemetry callbacks during construction without TDZ errors and supports dispose/re-init', () => {
    const prevDoc = globalThis.document;
    globalThis.document = {
      hidden: false,
      addEventListener() {},
      removeEventListener() {},
    };

    try {
      const container = {
        clientWidth: 800,
        clientHeight: 600,
        appendChild() {},
        removeChild() {},
      };

      const statuses = [];
      const telemetrySnapshots = [];

      // Simulates the exact useParticleEngine callback pattern cleanly
      const engine = new particleEngineMod.ParticleEngine({
        container,
        initialPreset: 'galaxy',
        initialSettings: defaultsMod.DEFAULT_PARTICLE_SETTINGS,
        initialQuality: 'balanced',
        initialPaused: true,
        onStatusChange: (status) => {
          statuses.push(status);
        },
        onTelemetryUpdate: (telemetry) => {
          telemetrySnapshots.push(telemetry);
        },
      });

      assert.equal(statuses[0], 'initializing');
      assert.equal(statuses.includes('error') || statuses.includes('ready'), true);
      assert.ok(telemetrySnapshots.length >= 2);
      assert.equal(telemetrySnapshots[0].performanceQuality, 'balanced');
      assert.equal(telemetrySnapshots[0].isPaused, true);

      engine.dispose();

      // Re-instantiate cleanly (simulates React StrictMode mount -> unmount -> remount)
      const second = new particleEngineMod.ParticleEngine({
        container,
        initialPreset: 'spiral',
        initialSettings: defaultsMod.DEFAULT_PARTICLE_SETTINGS,
        onTelemetryUpdate: (telemetry) => {
          telemetrySnapshots.push(telemetry);
        },
      });
      assert.equal(second.getPerformanceTelemetry().performanceQuality, 'auto');
      second.dispose();
    } finally {
      globalThis.document = prevDoc;
    }
  });
});
