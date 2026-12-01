import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

let server;
let resolveGestureColorReaction;
let PinchSizeController;
let ExplosionTriggerDetector;
let TwoHandExpansionTracker;
let ParticleTrailSystem;
let ParticleMaterial;
let BUILTIN_GESTURE_PROFILES;
let DEFAULT_CUSTOM_MAPPINGS;
let getActiveProfileMappings;
let loadPersistedProfileState;
let savePersistedProfileState;
let loadPersistedEffectsConfig;
let PROFILE_STORAGE_KEY;
let EFFECTS_STORAGE_KEY;
let DEFAULT_ADVANCED_EFFECTS_CONFIG;
let DEFAULT_GESTURE_CONFIG;
let DEFAULT_PARTICLE_SETTINGS;

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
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

  ({ resolveGestureColorReaction } = await server.ssrLoadModule(
    '/src/gestures/GestureColorMapper.ts',
  ));
  ({ PinchSizeController } = await server.ssrLoadModule(
    '/src/gestures/PinchSizeController.ts',
  ));
  ({ ExplosionTriggerDetector } = await server.ssrLoadModule(
    '/src/gestures/ExplosionTriggerDetector.ts',
  ));
  ({ TwoHandExpansionTracker } = await server.ssrLoadModule(
    '/src/gestures/TwoHandExpansionTracker.ts',
  ));
  ({ ParticleTrailSystem } = await server.ssrLoadModule(
    '/src/engine/ParticleTrailSystem.ts',
  ));
  ({ ParticleMaterial } = await server.ssrLoadModule(
    '/src/engine/ParticleMaterial.ts',
  ));
  ({
    BUILTIN_GESTURE_PROFILES,
    DEFAULT_CUSTOM_MAPPINGS,
    getActiveProfileMappings,
    loadPersistedProfileState,
    savePersistedProfileState,
    loadPersistedEffectsConfig,
    PROFILE_STORAGE_KEY,
    EFFECTS_STORAGE_KEY,
  } = await server.ssrLoadModule('/src/gestures/GestureProfiles.ts'));
  ({ DEFAULT_ADVANCED_EFFECTS_CONFIG } = await server.ssrLoadModule(
    '/src/gestures/GestureEffectsConfig.ts',
  ));
  ({ DEFAULT_GESTURE_CONFIG } = await server.ssrLoadModule(
    '/src/gestures/GestureConfig.ts',
  ));
  ({ DEFAULT_PARTICLE_SETTINGS } = await server.ssrLoadModule(
    '/src/constants/defaults.ts',
  ));
});

after(async () => {
  await server?.close();
});

describe('Color Reactions & Smooth Transitions', () => {
  it('maps each gesture to expected warm color and restores null on neutral', () => {
    const cfg = DEFAULT_ADVANCED_EFFECTS_CONFIG.colorReactions;
    assert.equal(resolveGestureColorReaction('open-palm', 0, cfg).overrideHex, '#fbbf24');
    assert.equal(resolveGestureColorReaction('closed-fist', 0, cfg).overrideHex, '#f97316');
    assert.equal(resolveGestureColorReaction('pinch', 0, cfg).overrideHex, '#fef3c7');
    assert.equal(resolveGestureColorReaction('two-fingers', 0, cfg).overrideHex, '#fcd34d');
    assert.equal(resolveGestureColorReaction('neutral', 0, cfg).overrideHex, null);

    const speedMod = resolveGestureColorReaction('open-palm', 2.5, cfg);
    assert.ok(speedMod.intensityBoost > 0);
  });

  it('smoothly interpolates ParticleMaterial color without abrupt jump and respects disabled state', () => {
    const mat = new ParticleMaterial('galaxy', DEFAULT_PARTICLE_SETTINGS, 1);
    const startHex = mat.material.uniforms.uParticleColor.value.getHexString();

    mat.setGestureColor('#fef3c7', 0.2);
    // Step a small 16ms frame -> should move smoothly, not jump instantaneously to #fef3c7
    mat.stepVisualTransitions(0.016);
    const midHex = mat.material.uniforms.uParticleColor.value.getHexString();
    assert.notEqual(midHex, startHex);
    assert.notEqual(midHex, 'fef3c7');

    // Many frames -> converges smoothly
    for (let i = 0; i < 60; i++) {
      mat.stepVisualTransitions(0.03);
    }
    const converged = mat.material.uniforms.uParticleColor.value;
    assert.ok(converged.r > 0.9 && converged.g > 0.9);
    mat.dispose();

    const disabledCfg = {
      ...DEFAULT_ADVANCED_EFFECTS_CONFIG.colorReactions,
      enabled: false,
    };
    const disabledRes = resolveGestureColorReaction('open-palm', 1.0, disabledCfg);
    assert.equal(disabledRes.overrideHex, null);
    assert.equal(disabledRes.intensityBoost, 0);
  });
});

describe('Particle Trails', () => {
  it('updates from hand position, clears on tracking loss, and obeys enable/disable', () => {
    const trail = new ParticleTrailSystem(1);
    trail.setEnabled(true);
    trail.updatePosition(0.3, -0.2, 2.0);
    trail.step(0.016);

    assert.equal(trail.points.visible, true);

    // Clear on tracking loss
    trail.clear();
    assert.equal(trail.points.visible, false);

    // Disable stops spawning
    trail.setEnabled(false);
    trail.updatePosition(0.5, 0.5, 3.0);
    trail.step(0.016);
    assert.equal(trail.points.visible, false);

    trail.dispose();
  });
});

describe('Gesture Explosion Detector', () => {
  it('triggers on fast intentional movement, prevents double trigger on same flick, and enforces cooldown', () => {
    const detector = new ExplosionTriggerDetector();
    const cfg = {
      enabled: true,
      intensity: 1.2,
      cooldownMs: 1000,
      speedThreshold: 3.0,
    };

    // Baseline frame
    let res = detector.updateMovement({ x: -0.4, y: 0 }, 1000, cfg, true);
    assert.equal(res.triggered, false);

    // Fast flick frame 1 -> needs 2 consecutive fast frames
    res = detector.updateMovement({ x: -0.2, y: 0 }, 1030, cfg, true); // speed ~6.67
    assert.equal(res.triggered, false);

    // Fast flick frame 2 -> triggers
    res = detector.updateMovement({ x: 0.02, y: 0 }, 1060, cfg, true);
    assert.equal(res.triggered, true);
    assert.equal(res.intensity, 1.2);

    // Continued fast movement during same flick -> must NOT retrigger even after cooldown unless re-armed
    res = detector.updateMovement({ x: 0.25, y: 0 }, 1090, cfg, true);
    assert.equal(res.triggered, false);

    // Inside cooldown -> cannot trigger even after slowing down
    detector.updateMovement({ x: 0.25, y: 0 }, 1200, cfg, true); // speed = 0 (re-armed)
    detector.updateMovement({ x: 0.45, y: 0 }, 1230, cfg, true);
    res = detector.updateMovement({ x: 0.65, y: 0 }, 1260, cfg, true);
    assert.equal(res.triggered, false);
    assert.ok(res.cooldownRemainingMs > 0);

    // After cooldown (> 2060ms) -> can trigger again cleanly
    detector.updateMovement({ x: 0.65, y: 0 }, 2150, cfg, true);
    detector.updateMovement({ x: 0.4, y: 0 }, 2180, cfg, true);
    res = detector.updateMovement({ x: 0.15, y: 0 }, 2210, cfg, true);
    assert.equal(res.triggered, true);

    detector.reset();
  });
});

describe('Pinch Particle Size Controller', () => {
  it('scales size inversely with pinch distance, clamps bounds, and restores user size on exit', () => {
    const ctrl = new PinchSizeController();
    const cfg = DEFAULT_ADVANCED_EFFECTS_CONFIG.pinchSize;

    // Wide pinch -> smaller particle size
    const wideSize = ctrl.update(true, 0.46, cfg, DEFAULT_GESTURE_CONFIG);
    assert.ok(wideSize !== null && wideSize >= cfg.minSize && wideSize <= cfg.maxSize);

    // Tighter pinch -> larger particle size
    let tightSize = wideSize;
    for (let i = 0; i < 8; i++) {
      tightSize = ctrl.update(true, 0.12, cfg, DEFAULT_GESTURE_CONFIG);
    }
    assert.ok(tightSize !== null && tightSize > wideSize);
    assert.ok(tightSize <= cfg.maxSize);

    // Extreme tiny pinch still clamped to maxSize
    const extremeSize = ctrl.update(true, 0.01, cfg, DEFAULT_GESTURE_CONFIG);
    assert.ok(extremeSize !== null && extremeSize <= cfg.maxSize);

    // Pinch ends -> returns null so original user setting restores
    const released = ctrl.update(false, 0.6, cfg, DEFAULT_GESTURE_CONFIG);
    assert.equal(released, null);
  });
});

describe('Two-Hand Expansion Tracker', () => {
  it('establishes reference distance on entry, expands/contracts smoothly, and resets safely', () => {
    const tracker = new TwoHandExpansionTracker();
    const cfg = DEFAULT_ADVANCED_EFFECTS_CONFIG.twoHandExpansion;

    // Initial two-hand appearance -> baseline 1.0
    const initial = tracker.update(0.4, cfg);
    assert.equal(initial.active, true);
    assert.equal(initial.factor, 1.0);
    assert.equal(initial.referenceDistance, 0.4);

    // Hands move apart -> expands > 1.0
    let expanded = 1.0;
    for (let i = 0; i < 8; i++) {
      expanded = tracker.update(0.75, cfg).factor;
    }
    assert.ok(expanded > 1.2 && expanded <= cfg.maxFactor);

    // Hands move closer -> contracts < 1.0
    let contracted = expanded;
    for (let i = 0; i < 12; i++) {
      contracted = tracker.update(0.2, cfg).factor;
    }
    assert.ok(contracted < 0.9 && contracted >= cfg.minFactor);

    // One hand disappears -> safely relaxes toward 1.0 and clears reference
    let relaxed = contracted;
    for (let i = 0; i < 25; i++) {
      const step = tracker.update(null, cfg);
      assert.equal(step.active, false);
      assert.equal(step.referenceDistance, null);
      relaxed = step.factor;
    }
    assert.equal(relaxed, 1.0);
  });
});

describe('Interaction Profiles & Persistence', () => {
  it('provides Classic, Creative, and Cinematic mappings and supports Custom editing', () => {
    assert.equal(BUILTIN_GESTURE_PROFILES.classic.mappings['open-palm'], 'repel');
    assert.equal(BUILTIN_GESTURE_PROFILES.classic.mappings['closed-fist'], 'attract');

    assert.equal(BUILTIN_GESTURE_PROFILES.creative.mappings['open-palm'], 'color-react');
    assert.equal(BUILTIN_GESTURE_PROFILES.creative.mappings['closed-fist'], 'explosion');
    assert.equal(BUILTIN_GESTURE_PROFILES.creative.mappings.pinch, 'pinch-size-orbit');
    assert.equal(BUILTIN_GESTURE_PROFILES.creative.mappings['hand-movement'], 'trails');

    assert.equal(BUILTIN_GESTURE_PROFILES.cinematic.mappings['open-palm'], 'expand');
    assert.equal(BUILTIN_GESTURE_PROFILES.cinematic.mappings['closed-fist'], 'contract');
    assert.equal(BUILTIN_GESTURE_PROFILES.cinematic.mappings['hand-movement'], 'explosion');

    const custom = { ...DEFAULT_CUSTOM_MAPPINGS, 'open-palm': 'ambient-glow' };
    const resolved = getActiveProfileMappings('custom', custom);
    assert.equal(resolved['open-palm'], 'ambient-glow');
  });

  it('persists valid profiles and recovers safely from corrupted localStorage data', () => {
    const mockStorage = createMockStorage();
    const stateToSave = {
      activeProfileId: 'custom',
      customMappings: { ...DEFAULT_CUSTOM_MAPPINGS, pinch: 'pinch-size' },
    };
    savePersistedProfileState(stateToSave, mockStorage);

    const loaded = loadPersistedProfileState(mockStorage);
    assert.equal(loaded.activeProfileId, 'custom');
    assert.equal(loaded.customMappings.pinch, 'pinch-size');

    // Corrupted JSON and invalid schema recovery
    const corruptStorage = createMockStorage({
      [PROFILE_STORAGE_KEY]: '{invalid-json',
      [EFFECTS_STORAGE_KEY]: JSON.stringify({ trails: { intensity: 'bad' } }),
    });
    const recoveredProfile = loadPersistedProfileState(corruptStorage);
    assert.equal(recoveredProfile.activeProfileId, 'classic');
    assert.equal(recoveredProfile.customMappings['open-palm'], 'repel');

    const recoveredEffects = loadPersistedEffectsConfig(corruptStorage);
    assert.equal(
      recoveredEffects.trails.intensity,
      DEFAULT_ADVANCED_EFFECTS_CONFIG.trails.intensity,
    );
  });
});
