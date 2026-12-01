import type { HandLandmarkPoint } from '../vision/HandLandmarkTypes';
import {
  applyCalibrationToConfig,
  validateCalibrationData,
  type GestureCalibrationData,
} from './GestureCalibration';
import { DEFAULT_GESTURE_CONFIG } from './GestureConfig';
import type {
  FingerExtensionState,
  GestureClassificationResult,
  GestureConfig,
  GestureName,
} from './GestureTypes';

const PALM_ANCHOR_INDICES = [0, 5, 9, 13, 17] as const;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function distance3D(
  a: HandLandmarkPoint,
  b: HandLandmarkPoint,
  aspectRatio: number,
): number {
  const dx = (a.x - b.x) * aspectRatio;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * aspectRatio * 0.5;
  return Math.hypot(dx, dy, dz);
}

function distance2D(
  a: HandLandmarkPoint,
  b: HandLandmarkPoint,
  aspectRatio: number,
): number {
  return Math.hypot((a.x - b.x) * aspectRatio, a.y - b.y);
}

function segmentAlignmentCos(
  origin: HandLandmarkPoint,
  mid: HandLandmarkPoint,
  tip: HandLandmarkPoint,
  aspectRatio: number,
): number {
  const v1x = (mid.x - origin.x) * aspectRatio;
  const v1y = mid.y - origin.y;
  const v1z = (mid.z - origin.z) * aspectRatio * 0.5;

  const v2x = (tip.x - mid.x) * aspectRatio;
  const v2y = tip.y - mid.y;
  const v2z = (tip.z - mid.z) * aspectRatio * 0.5;

  const len1 = Math.hypot(v1x, v1y, v1z);
  const len2 = Math.hypot(v2x, v2y, v2z);
  if (len1 < 1e-5 || len2 < 1e-5) {
    return 0;
  }

  return (v1x * v2x + v1y * v2y + v1z * v2z) / (len1 * len2);
}

function computeFingerExtensionRatio(
  landmarks: readonly HandLandmarkPoint[],
  pipIdx: number,
  tipIdx: number,
  aspectRatio: number,
): number {
  const wrist = landmarks[0];
  const pipToWrist = distance3D(landmarks[pipIdx], wrist, aspectRatio);
  if (pipToWrist < 1e-5) {
    return 0;
  }
  return distance3D(landmarks[tipIdx], wrist, aspectRatio) / pipToWrist;
}

function isFingerExtended(
  landmarks: readonly HandLandmarkPoint[],
  mcpIdx: number,
  pipIdx: number,
  tipIdx: number,
  palmSize: number,
  aspectRatio: number,
): boolean {
  const wrist = landmarks[0];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const tip = landmarks[tipIdx];

  const tipToWrist = distance3D(tip, wrist, aspectRatio);
  const pipToWrist = distance3D(pip, wrist, aspectRatio);
  const mcpToWrist = distance3D(mcp, wrist, aspectRatio);
  const tipToMcp = distance3D(tip, mcp, aspectRatio);
  const alignment = segmentAlignmentCos(mcp, pip, tip, aspectRatio);

  return (
    tipToWrist > pipToWrist * 1.03 &&
    tipToWrist > mcpToWrist * 1.16 &&
    tipToMcp > palmSize * 0.36 &&
    alignment > 0.12
  );
}

function isThumbExtended(
  landmarks: readonly HandLandmarkPoint[],
  palmSize: number,
  aspectRatio: number,
): boolean {
  const cmc = landmarks[1];
  const mcp = landmarks[2];
  const ip = landmarks[3];
  const tip = landmarks[4];
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  const tipToPinkyMcp = distance3D(tip, pinkyMcp, aspectRatio);
  const tipToIndexMcp = distance3D(tip, indexMcp, aspectRatio);
  const alignment = segmentAlignmentCos(cmc, mcp, ip, aspectRatio);
  const outerAlignment = segmentAlignmentCos(mcp, ip, tip, aspectRatio);

  return (
    tipToPinkyMcp > palmSize * 0.84 &&
    tipToIndexMcp > palmSize * 0.4 &&
    alignment > 0.1 &&
    outerAlignment > 0.15
  );
}

function computePalmCenter(landmarks: readonly HandLandmarkPoint[]): {
  x: number;
  y: number;
  z: number;
} {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const idx of PALM_ANCHOR_INDICES) {
    const pt = landmarks[idx];
    sx += pt.x;
    sy += pt.y;
    sz += pt.z;
  }
  const n = PALM_ANCHOR_INDICES.length;
  return {
    x: sx / n,
    y: sy / n,
    z: sz / n,
  };
}

export interface ClassifyHandOptions {
  previousGesture?: GestureName;
  config?: GestureConfig;
  aspectRatio?: number;
  calibration?: GestureCalibrationData | null;
}

/**
 * Classifies a 21-landmark MediaPipe hand into one of the supported studio gestures
 * using aspect-compensated palm-normalized distances, joint ratios, and bone angles.
 */
export function classifyHandLandmarks(
  landmarks: readonly HandLandmarkPoint[],
  options: ClassifyHandOptions = {},
): GestureClassificationResult {
  const activeCalibration =
    options.calibration &&
    options.calibration.enabled &&
    validateCalibrationData(options.calibration).valid
      ? options.calibration
      : null;

  const config = applyCalibrationToConfig(
    options.config ?? DEFAULT_GESTURE_CONFIG,
    activeCalibration,
  );
  const previousGesture = options.previousGesture ?? 'neutral';
  const aspectRatio =
    options.aspectRatio && options.aspectRatio > 0.2
      ? options.aspectRatio
      : 1.0;

  const closedFistAvgLimit = activeCalibration
    ? activeCalibration.closedFistMaxAvgTipRatio
    : 0.98;
  const closedFistMaxLimit = activeCalibration
    ? activeCalibration.closedFistMaxAvgTipRatio + 0.17
    : 1.15;
  const twoFingersRatioMargin = activeCalibration
    ? activeCalibration.twoFingersRatioMargin
    : 1.1;
  const openPalmMinSpread = activeCalibration
    ? activeCalibration.openPalmMinSpread
    : 0.28;
  const openPalmThumbSpread = activeCalibration
    ? activeCalibration.openPalmMinSpread + 0.08
    : 0.36;

  const emptyRatios = { index: 0, middle: 0, ring: 0, pinky: 0 };

  if (landmarks.length < 21) {
    return {
      gesture: 'neutral',
      confidence: 0,
      openness: 0,
      pinchRatio: 1,
      palmCenter: { x: 0.5, y: 0.5, z: 0 },
      palmSize: 0.1,
      fingerStates: {
        thumb: false,
        index: false,
        middle: false,
        ring: false,
        pinky: false,
      },
      fingerExtensionRatios: emptyRatios,
    };
  }

  const palmCenter = computePalmCenter(landmarks);
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  // Aspect-compensated, scale-invariant palm metric
  const palmLength = distance3D(wrist, middleMcp, aspectRatio);
  const palmWidth = distance3D(indexMcp, pinkyMcp, aspectRatio);
  const palmSize = Math.max(palmLength, palmWidth * 1.15, 0.04);

  const fingerStates: FingerExtensionState = {
    thumb: isThumbExtended(landmarks, palmSize, aspectRatio),
    index: isFingerExtended(landmarks, 5, 6, 8, palmSize, aspectRatio),
    middle: isFingerExtended(landmarks, 9, 10, 12, palmSize, aspectRatio),
    ring: isFingerExtended(landmarks, 13, 14, 16, palmSize, aspectRatio),
    pinky: isFingerExtended(landmarks, 17, 18, 20, palmSize, aspectRatio),
  };

  const fingerExtensionRatios = {
    index: computeFingerExtensionRatio(landmarks, 6, 8, aspectRatio),
    middle: computeFingerExtensionRatio(landmarks, 10, 12, aspectRatio),
    ring: computeFingerExtensionRatio(landmarks, 14, 16, aspectRatio),
    pinky: computeFingerExtensionRatio(landmarks, 18, 20, aspectRatio),
  };

  const extendedFourCount =
    (fingerStates.index ? 1 : 0) +
    (fingerStates.middle ? 1 : 0) +
    (fingerStates.ring ? 1 : 0) +
    (fingerStates.pinky ? 1 : 0);

  const extendedTotalCount =
    extendedFourCount + (fingerStates.thumb ? 1 : 0);

  // Adjacent fingertip spread normalized by palm size
  const tipSpread =
    (distance2D(landmarks[8], landmarks[12], aspectRatio) +
      distance2D(landmarks[12], landmarks[16], aspectRatio) +
      distance2D(landmarks[16], landmarks[20], aspectRatio)) /
    palmSize;

  // Normalized pinch distance between thumb tip (4) and index tip (8)
  const pinchRatio = distance3D(landmarks[4], landmarks[8], aspectRatio) / palmSize;
  const pinchThreshold =
    previousGesture === 'pinch'
      ? config.pinchExitRatio
      : config.pinchEnterRatio;

  const palmPoint: HandLandmarkPoint = palmCenter;
  const avgFourTipsToPalm =
    (distance3D(landmarks[8], palmPoint, aspectRatio) +
      distance3D(landmarks[12], palmPoint, aspectRatio) +
      distance3D(landmarks[16], palmPoint, aspectRatio) +
      distance3D(landmarks[20], palmPoint, aspectRatio)) /
    (4 * palmSize);

  const indexTipToPalm = distance3D(landmarks[8], palmPoint, aspectRatio) / palmSize;
  const indexTipToWrist = distance3D(landmarks[8], wrist, aspectRatio) / palmSize;
  const indexTipToMcp = distance3D(landmarks[8], indexMcp, aspectRatio) / palmSize;

  // 1. Pinch: thumb tip & index tip close, while index is forming an aperture rather than curled flat into palm/fist
  const isIndexCollapsedIntoPalm =
    indexTipToPalm < 0.42 || (indexTipToWrist < 0.72 && indexTipToMcp < 0.34);
  const isFistCompact =
    extendedFourCount === 0 &&
    avgFourTipsToPalm < 0.72 &&
    indexTipToPalm < 0.56;

  if (
    pinchRatio <= pinchThreshold &&
    !isIndexCollapsedIntoPalm &&
    !isFistCompact
  ) {
    const closeness = clamp01(1 - pinchRatio / Math.max(pinchThreshold, 0.05));
    const confidence = clamp01(0.74 + closeness * 0.26);
    return {
      gesture: 'pinch',
      confidence,
      openness: clamp01(extendedFourCount / 4),
      pinchRatio,
      palmCenter,
      palmSize,
      fingerStates,
      fingerExtensionRatios,
    };
  }

  // 2. Closed Fist: all four main fingers folded toward palm
  const maxFourTipToPalm =
    Math.max(
      distance3D(landmarks[8], palmPoint, aspectRatio),
      distance3D(landmarks[12], palmPoint, aspectRatio),
      distance3D(landmarks[16], palmPoint, aspectRatio),
      distance3D(landmarks[20], palmPoint, aspectRatio),
    ) / palmSize;

  if (
    extendedFourCount === 0 &&
    avgFourTipsToPalm < closedFistAvgLimit &&
    maxFourTipToPalm < closedFistMaxLimit
  ) {
    const compactness = clamp01((1.05 - avgFourTipsToPalm) / 0.55);
    const thumbPenalty = fingerStates.thumb ? 0.06 : 0;
    const confidence = clamp01(0.74 + compactness * 0.24 - thumbPenalty);
    return {
      gesture: 'closed-fist',
      confidence,
      openness: 0,
      pinchRatio,
      palmCenter,
      palmSize,
      fingerStates,
      fingerExtensionRatios,
    };
  }

  // 3. Two Fingers: index + middle extended, ring + pinky folded (avoiding open palm)
  const indexToWrist = distance3D(landmarks[8], wrist, aspectRatio);
  const middleToWrist = distance3D(landmarks[12], wrist, aspectRatio);
  const ringToWrist = distance3D(landmarks[16], wrist, aspectRatio);
  const pinkyToWrist = distance3D(landmarks[20], wrist, aspectRatio);

  if (
    fingerStates.index &&
    fingerStates.middle &&
    !fingerStates.ring &&
    !fingerStates.pinky &&
    indexToWrist > ringToWrist * twoFingersRatioMargin &&
    middleToWrist > pinkyToWrist * twoFingersRatioMargin
  ) {
    const separation = distance2D(landmarks[8], landmarks[12], aspectRatio) / palmSize;
    const extensionRatio = clamp01(
      (Math.min(indexToWrist, middleToWrist) /
        Math.max(ringToWrist, pinkyToWrist, 1e-4) -
        1.05) *
        0.9,
    );
    const confidence = clamp01(
      0.74 + extensionRatio * 0.16 + clamp01(separation * 0.6) * 0.1,
    );
    return {
      gesture: 'two-fingers',
      confidence,
      openness: 0.45,
      pinchRatio,
      palmCenter,
      palmSize,
      fingerStates,
      fingerExtensionRatios,
    };
  }

  // 4. Open Palm: four main fingers extended (or 3 + thumb) with natural separation
  if (
    (extendedFourCount === 4 && tipSpread > openPalmMinSpread) ||
    (extendedFourCount >= 3 &&
      fingerStates.thumb &&
      tipSpread > openPalmThumbSpread)
  ) {
    const fingerRatio = extendedTotalCount / 5;
    const spreadScore = clamp01((tipSpread - 0.25) / 0.85);
    const openness = clamp01(fingerRatio * 0.68 + spreadScore * 0.32);
    const confidence = clamp01(0.72 + fingerRatio * 0.18 + spreadScore * 0.1);
    return {
      gesture: 'open-palm',
      confidence,
      openness,
      pinchRatio,
      palmCenter,
      palmSize,
      fingerStates,
      fingerExtensionRatios,
    };
  }

  // 5. Neutral / Ambiguous posture
  return {
    gesture: 'neutral',
    confidence: 0.4,
    openness: clamp01(extendedTotalCount / 5),
    pinchRatio,
    palmCenter,
    palmSize,
    fingerStates,
    fingerExtensionRatios,
  };
}
