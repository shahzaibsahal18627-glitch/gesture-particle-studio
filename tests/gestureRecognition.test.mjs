import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

let server;
let classifyHandLandmarks;
let GestureSmoother;
let GestureController;
let DEFAULT_GESTURE_CONFIG;
let ParticleMaterial;
let DEFAULT_PARTICLE_SETTINGS;

/**
 * Generates anatomically proportioned synthetic 21-landmark hand fixtures.
 * Allows scaling hand size/distance and setting per-finger postures.
 */
function buildSyntheticHand({
  centerX = 0.5,
  centerY = 0.55,
  scale = 1.0,
  thumb = 'extended', // 'extended' | 'folded' | 'pinch'
  index = 'extended', // 'extended' | 'folded' | 'pinch'
  middle = 'extended', // 'extended' | 'folded'
  ring = 'extended', // 'extended' | 'folded'
  pinky = 'extended', // 'extended' | 'folded'
  pinchGap = 0.016,
} = {}) {
  const s = scale;
  const pt = (dx, dy, dz = 0) => ({
    x: centerX + dx * s,
    y: centerY + dy * s,
    z: dz * s,
  });

  const landmarks = new Array(21);

  // 0: Wrist
  landmarks[0] = pt(0, 0.14, 0);

  // Palm knuckles (MCPs)
  const indexMcp = pt(-0.048, -0.015, 0);
  const middleMcp = pt(-0.012, -0.025, 0);
  const ringMcp = pt(0.024, -0.018, 0);
  const pinkyMcp = pt(0.056, -0.002, 0);

  landmarks[5] = indexMcp;
  landmarks[9] = middleMcp;
  landmarks[13] = ringMcp;
  landmarks[17] = pinkyMcp;

  // Thumb (1-4)
  landmarks[1] = pt(-0.055, 0.095, -0.01);
  landmarks[2] = pt(-0.082, 0.048, -0.015);
  if (thumb === 'extended') {
    landmarks[3] = pt(-0.115, 0.004, -0.018);
    landmarks[4] = pt(-0.145, -0.036, -0.02);
  } else if (thumb === 'pinch') {
    landmarks[3] = pt(-0.078, -0.01, -0.025);
    landmarks[4] = pt(-0.055 - pinchGap * 0.5, -0.075, -0.03);
  } else {
    // folded across palm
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
      // folded toward palm center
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

function makeSnapshot({
  hands = [],
  timestamp = 1000,
  videoWidth = 1280,
  videoHeight = 720,
} = {}) {
  return {
    timestamp,
    videoWidth,
    videoHeight,
    hands,
    detectedCount: hands.length,
    trackingFps: 30,
  };
}

function makeTrackedHand(landmarks, handedness = 'Right', index = 0) {
  return {
    index,
    handedness,
    confidence: 0.95,
    landmarks,
    wrist: landmarks[0],
    indexTip: landmarks[8],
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

  const classifierMod = await server.ssrLoadModule(
    '/src/gestures/GestureClassifier.ts',
  );
  const smootherMod = await server.ssrLoadModule(
    '/src/gestures/GestureSmoother.ts',
  );
  const controllerMod = await server.ssrLoadModule(
    '/src/gestures/GestureController.ts',
  );
  const configMod = await server.ssrLoadModule(
    '/src/gestures/GestureConfig.ts',
  );
  const materialMod = await server.ssrLoadModule(
    '/src/engine/ParticleMaterial.ts',
  );
  const defaultsMod = await server.ssrLoadModule(
    '/src/constants/defaults.ts',
  );

  classifyHandLandmarks = classifierMod.classifyHandLandmarks;
  GestureSmoother = smootherMod.GestureSmoother;
  GestureController = controllerMod.GestureController;
  DEFAULT_GESTURE_CONFIG = configMod.DEFAULT_GESTURE_CONFIG;
  ParticleMaterial = materialMod.ParticleMaterial;
  DEFAULT_PARTICLE_SETTINGS = defaultsMod.DEFAULT_PARTICLE_SETTINGS;
});

after(async () => {
  await server?.close();
});

describe('GestureClassifier', () => {
  it('classifies Open Palm across hand scales', () => {
    const normalPalm = buildSyntheticHand({
      scale: 1.0,
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    });
    const distantSmallPalm = buildSyntheticHand({
      scale: 0.48,
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    });

    const resNormal = classifyHandLandmarks(normalPalm);
    const resSmall = classifyHandLandmarks(distantSmallPalm);

    assert.equal(resNormal.gesture, 'open-palm');
    assert.ok(resNormal.confidence >= 0.7);
    assert.equal(resSmall.gesture, 'open-palm');
    assert.ok(resSmall.confidence >= 0.7);
  });

  it('classifies Closed Fist', () => {
    const fist = buildSyntheticHand({
      thumb: 'folded',
      index: 'folded',
      middle: 'folded',
      ring: 'folded',
      pinky: 'folded',
    });
    const res = classifyHandLandmarks(fist);
    assert.equal(res.gesture, 'closed-fist');
    assert.ok(res.confidence >= 0.7);
  });

  it('classifies Pinch and honors enter/exit hysteresis', () => {
    const tightPinch = buildSyntheticHand({
      thumb: 'pinch',
      index: 'pinch',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
      pinchGap: 0.015,
    });
    const resTight = classifyHandLandmarks(tightPinch, {
      previousGesture: 'neutral',
      config: DEFAULT_GESTURE_CONFIG,
    });
    assert.equal(resTight.gesture, 'pinch');

    // Mid-gap between pinchEnterRatio (0.36) and pinchExitRatio (0.50)
    const borderlinePinch = buildSyntheticHand({
      thumb: 'pinch',
      index: 'pinch',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
      pinchGap: 0.072, // ~0.43 * palmSize
    });

    const fromNeutral = classifyHandLandmarks(borderlinePinch, {
      previousGesture: 'neutral',
      config: DEFAULT_GESTURE_CONFIG,
    });
    assert.notEqual(fromNeutral.gesture, 'pinch');

    const heldFromPinch = classifyHandLandmarks(borderlinePinch, {
      previousGesture: 'pinch',
      config: DEFAULT_GESTURE_CONFIG,
    });
    assert.equal(heldFromPinch.gesture, 'pinch');
  });

  it('classifies Two Fingers without confusing Open Palm', () => {
    const peace = buildSyntheticHand({
      thumb: 'folded',
      index: 'extended',
      middle: 'extended',
      ring: 'folded',
      pinky: 'folded',
    });
    const res = classifyHandLandmarks(peace);
    assert.equal(res.gesture, 'two-fingers');
    assert.ok(res.confidence >= 0.7);

    const openPalm = buildSyntheticHand({
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    });
    assert.equal(classifyHandLandmarks(openPalm).gesture, 'open-palm');
  });

  it('classifies ambiguous hand posture as Neutral', () => {
    // Only pinky extended -> ambiguous / neutral
    const ambiguous = buildSyntheticHand({
      thumb: 'folded',
      index: 'folded',
      middle: 'folded',
      ring: 'folded',
      pinky: 'extended',
    });
    const res = classifyHandLandmarks(ambiguous);
    assert.equal(res.gesture, 'neutral');
  });
});

describe('GestureSmoother & GestureController', () => {
  it('stabilizes transitions across consecutive frames and prevents flicker', () => {
    const smoother = new GestureSmoother();
    const cfg = { ...DEFAULT_GESTURE_CONFIG, stabilizationFrames: 4 };

    // Single stray frame should not switch out of neutral
    for (let i = 0; i < 3; i++) {
      const out = smoother.update(
        {
          candidateGesture: 'open-palm',
          confidence: 0.9,
          position: { x: 0.2, y: 0.1 },
          targetStrength: 1.0,
          timestamp: 1000 + i * 33,
          hasHand: true,
        },
        cfg,
      );
      assert.equal(out.stabilizedGesture, 'neutral');
    }

    // 4th consecutive frame activates open-palm
    const confirmed = smoother.update(
      {
        candidateGesture: 'open-palm',
        confidence: 0.9,
        position: { x: 0.2, y: 0.1 },
        targetStrength: 1.0,
        timestamp: 1099,
        hasHand: true,
      },
      cfg,
    );
    assert.equal(confirmed.stabilizedGesture, 'open-palm');
  });

  it('triggers Two Fingers formation switch once per hold and enforces cooldown', () => {
    const controller = new GestureController({
      ...DEFAULT_GESTURE_CONFIG,
      stabilizationFrames: 3,
      minHoldMs: 50,
      formationSwitchCooldownMs: 1000,
    });

    const peaceLm = buildSyntheticHand({
      thumb: 'folded',
      index: 'extended',
      middle: 'extended',
      ring: 'folded',
      pinky: 'folded',
    });
    const hand = makeTrackedHand(peaceLm, 'Right');

    let switchCount = 0;
    // Hold for 10 frames starting at t=1000
    for (let i = 0; i < 10; i++) {
      const upd = controller.processSnapshot(
        makeSnapshot({ hands: [hand], timestamp: 1000 + i * 35 }),
        { isMirrored: true },
      );
      if (upd.shouldAdvanceFormation) {
        switchCount++;
      }
    }
    assert.equal(switchCount, 1);

    // Return to neutral briefly (< cooldown), then show two-fingers again within 1000ms
    const fistLm = buildSyntheticHand({
      thumb: 'folded',
      index: 'folded',
      middle: 'folded',
      ring: 'folded',
      pinky: 'folded',
    });
    const fistHand = makeTrackedHand(fistLm, 'Right');
    for (let i = 0; i < 4; i++) {
      controller.processSnapshot(
        makeSnapshot({ hands: [fistHand], timestamp: 1400 + i * 35 }),
        { isMirrored: true },
      );
    }

    for (let i = 0; i < 4; i++) {
      const upd = controller.processSnapshot(
        makeSnapshot({ hands: [hand], timestamp: 1600 + i * 35 }),
        { isMirrored: true },
      );
      if (upd.shouldAdvanceFormation) {
        switchCount++;
      }
    }
    // Still inside 1000ms cooldown from t~1070 -> must NOT switch again
    assert.equal(switchCount, 1);

    // After cooldown expires (> 2070ms), switching works again
    for (let i = 0; i < 4; i++) {
      controller.processSnapshot(
        makeSnapshot({ hands: [fistHand], timestamp: 2100 + i * 35 }),
        { isMirrored: true },
      );
    }
    for (let i = 0; i < 4; i++) {
      const upd = controller.processSnapshot(
        makeSnapshot({ hands: [hand], timestamp: 2300 + i * 35 }),
        { isMirrored: true },
      );
      if (upd.shouldAdvanceFormation) {
        switchCount++;
      }
    }
    assert.equal(switchCount, 2);
  });

  it('tolerates brief tracking loss and resets safely after grace period', () => {
    const controller = new GestureController({
      ...DEFAULT_GESTURE_CONFIG,
      stabilizationFrames: 2,
      lossGraceMs: 250,
    });

    const palmLm = buildSyntheticHand({
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    });
    const hand = makeTrackedHand(palmLm, 'Right');

    controller.processSnapshot(
      makeSnapshot({ hands: [hand], timestamp: 1000 }),
      { isMirrored: true },
    );
    const active = controller.processSnapshot(
      makeSnapshot({ hands: [hand], timestamp: 1033 }),
      { isMirrored: true },
    );
    assert.equal(active.interaction.mode, 'repel');

    // Brief 100ms drop -> holds safely in grace period
    const duringGrace = controller.processSnapshot(
      makeSnapshot({ hands: [], timestamp: 1133 }),
      { isMirrored: true },
    );
    assert.equal(duringGrace.interaction.mode, 'repel');

    // Beyond 250ms -> resets to neutral & clears interaction
    const afterGrace = controller.processSnapshot(
      makeSnapshot({ hands: [], timestamp: 1350 }),
      { isMirrored: true },
    );
    assert.equal(afterGrace.gesture, 'neutral');
    assert.equal(afterGrace.interaction.mode, 'none');
    assert.equal(afterGrace.interaction.strength, 0);
  });

  it('clears interaction immediately when gesture control is disabled', () => {
    const controller = new GestureController({
      ...DEFAULT_GESTURE_CONFIG,
      stabilizationFrames: 2,
    });

    const palmLm = buildSyntheticHand({
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    });
    const hand = makeTrackedHand(palmLm, 'Left');

    controller.processSnapshot(
      makeSnapshot({ hands: [hand], timestamp: 1000 }),
      { isMirrored: true },
    );
    const active = controller.processSnapshot(
      makeSnapshot({ hands: [hand], timestamp: 1033 }),
      { isMirrored: true },
    );
    assert.equal(active.interaction.mode, 'repel');

    controller.updateConfig({
      ...DEFAULT_GESTURE_CONFIG,
      enabled: false,
    });

    const disabledOut = controller.processSnapshot(
      makeSnapshot({ hands: [hand], timestamp: 1066 }),
      { isMirrored: true },
    );
    assert.equal(disabledOut.gesture, 'neutral');
    assert.equal(disabledOut.interaction.mode, 'none');
    assert.equal(disabledOut.interaction.strength, 0);
  });

  it('coordinates two open palms with midpoint and spread amplification', () => {
    const controller = new GestureController({
      ...DEFAULT_GESTURE_CONFIG,
      stabilizationFrames: 2,
    });

    const leftPalm = makeTrackedHand(
      buildSyntheticHand({ centerX: 0.25, centerY: 0.5 }),
      'Left',
      0,
    );
    const rightPalm = makeTrackedHand(
      buildSyntheticHand({ centerX: 0.75, centerY: 0.5 }),
      'Right',
      1,
    );

    controller.processSnapshot(
      makeSnapshot({ hands: [leftPalm, rightPalm], timestamp: 1000 }),
      { isMirrored: true },
    );
    const bothOut = controller.processSnapshot(
      makeSnapshot({ hands: [leftPalm, rightPalm], timestamp: 1033 }),
      { isMirrored: true },
    );

    assert.equal(bothOut.activeHand, 'both');
    assert.equal(bothOut.gesture, 'open-palm');
    assert.equal(bothOut.interaction.mode, 'repel');
    assert.ok(Math.abs(bothOut.interaction.position.x) < 0.15);
    assert.ok(bothOut.twoHandSpread !== null && bothOut.twoHandSpread > 0.4);
  });

  it('handles 16:9 webcam aspect-ratio compression for Open Palm, Closed Fist, Curled Pinch, and Two Fingers', () => {
    const aspect = 1280 / 720;
    const compressTo16x9 = (landmarks) =>
      landmarks.map((pt) => ({
        x: 0.5 + (pt.x - 0.5) / aspect,
        y: pt.y,
        z: pt.z / aspect,
      }));

    const controller = new GestureController({
      ...DEFAULT_GESTURE_CONFIG,
      stabilizationFrames: 2,
      minHoldMs: 0,
    });

    // 1. Relaxed 16:9 Open Palm -> Repel
    const palm16x9 = compressTo16x9(buildSyntheticHand({ centerX: 0.35, centerY: 0.45 }));
    const palmHand = makeTrackedHand(palm16x9, 'Right');

    controller.processSnapshot(
      makeSnapshot({ hands: [palmHand], timestamp: 1000, videoWidth: 1280, videoHeight: 720 }),
      { isMirrored: true },
    );
    const palmActive = controller.processSnapshot(
      makeSnapshot({ hands: [palmHand], timestamp: 1033, videoWidth: 1280, videoHeight: 720 }),
      { isMirrored: true },
    );
    assert.equal(palmActive.rawGesture, 'open-palm');
    assert.equal(palmActive.gesture, 'open-palm');
    assert.equal(palmActive.interaction.mode, 'repel');
    assert.ok(palmActive.interaction.strength > 0.5);

    // 2. Real-world curled Pinch (index tip slightly closer to wrist ~0.82 * palmSize) -> Orbit
    const pinchLm = buildSyntheticHand({
      thumb: 'pinch',
      index: 'pinch',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
      pinchGap: 0.014,
    });
    // Bring thumb & index pinch slightly forward/closer in realistic curled pinch
    pinchLm[4] = { x: 0.435, y: 0.475, z: -0.03 };
    pinchLm[8] = { x: 0.448, y: 0.475, z: -0.03 };
    const pinch16x9 = makeTrackedHand(compressTo16x9(pinchLm), 'Right');

    controller.processSnapshot(
      makeSnapshot({ hands: [pinch16x9], timestamp: 1100, videoWidth: 1280, videoHeight: 720 }),
      { isMirrored: true },
    );
    const pinchActive = controller.processSnapshot(
      makeSnapshot({ hands: [pinch16x9], timestamp: 1133, videoWidth: 1280, videoHeight: 720 }),
      { isMirrored: true },
    );
    assert.equal(pinchActive.rawGesture, 'pinch');
    assert.equal(pinchActive.gesture, 'pinch');
    assert.equal(pinchActive.interaction.mode, 'orbit');

    // 3. Closed Fist -> Attract
    const fist16x9 = makeTrackedHand(
      compressTo16x9(
        buildSyntheticHand({
          thumb: 'folded',
          index: 'folded',
          middle: 'folded',
          ring: 'folded',
          pinky: 'folded',
        }),
      ),
      'Right',
    );
    controller.processSnapshot(
      makeSnapshot({ hands: [fist16x9], timestamp: 1200, videoWidth: 1280, videoHeight: 720 }),
      { isMirrored: true },
    );
    const fistActive = controller.processSnapshot(
      makeSnapshot({ hands: [fist16x9], timestamp: 1233, videoWidth: 1280, videoHeight: 720 }),
      { isMirrored: true },
    );
    assert.equal(fistActive.rawGesture, 'closed-fist');
    assert.equal(fistActive.gesture, 'closed-fist');
    assert.equal(fistActive.interaction.mode, 'attract');

    // 4. Verify ParticleMaterial shader uniforms update and report via getInteractionUniforms
    const mat = new ParticleMaterial('galaxy', DEFAULT_PARTICLE_SETTINGS, 1);
    const modeIndexMap = { none: 0, attract: 1, repel: 2, orbit: 3 };

    mat.setInteractionMode('repel');
    mat.setInteractionPosition(0.35, 0.25);
    mat.setInteractionStrength(1.65);
    let u = mat.getInteractionUniforms();
    assert.equal(u.mode, modeIndexMap.repel);
    assert.equal(u.strength, 1.65);
    assert.ok(u.x > 0 && u.y > 0);

    mat.setInteractionMode(fistActive.interaction.mode);
    mat.setInteractionPosition(
      fistActive.interaction.position.x,
      fistActive.interaction.position.y,
    );
    mat.setInteractionStrength(fistActive.interaction.strength);
    u = mat.getInteractionUniforms();
    assert.equal(u.mode, modeIndexMap.attract);
    assert.ok(u.strength > 0.5);

    mat.setInteractionMode('orbit');
    u = mat.getInteractionUniforms();
    assert.equal(u.mode, modeIndexMap.orbit);

    mat.clearInteraction();
    u = mat.getInteractionUniforms();
    assert.equal(u.mode, modeIndexMap.none);
    assert.equal(u.strength, 0);
    mat.dispose();

    // 5. Verify classifierDiagnostics & stabilization progress are populated accurately
    assert.equal(fistActive.classifierDiagnostics.landmarkCount, 21);
    assert.equal(fistActive.classifierDiagnostics.videoWidth, 1280);
    assert.equal(fistActive.classifierDiagnostics.videoHeight, 720);
    assert.ok(Math.abs(fistActive.classifierDiagnostics.aspectRatio - 1280 / 720) < 0.01);
    assert.equal(fistActive.stabilization.frames, fistActive.stabilization.required);
  });
});
