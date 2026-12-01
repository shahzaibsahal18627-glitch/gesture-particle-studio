import type { HandLandmarkPoint } from '../vision/HandLandmarkTypes';
import type { GestureConfig } from './GestureTypes';

export const GESTURE_CALIBRATION_STORAGE_KEY = 'gps_gesture_calibration_v1';

export type CalibrationStepId =
  | 'open-palm'
  | 'closed-fist'
  | 'pinch'
  | 'two-fingers'
  | 'hand-movement';

export interface GestureCalibrationData {
  schemaVersion: 1;
  enabled: boolean;
  calibratedAt: string | null;
  pinchEnterRatio: number;
  pinchExitRatio: number;
  openPalmMinSpread: number;
  closedFistMaxAvgTipRatio: number;
  twoFingersRatioMargin: number;
  movementSensitivity: number;
}

export interface CalibrationValidationResult {
  valid: boolean;
  errors: string[];
}

export interface ExtractedCalibrationFeatures {
  valid: boolean;
  reason?: string;
  palmSize: number;
  palmCenter: { x: number; y: number };
  pinchRatio: number;
  tipSpread: number;
  avgFourTipsToPalm: number;
  twoFingersRatio: number;
  extendedFourCount: number;
}

export interface StepCalibrationOutcome {
  ok: boolean;
  reason?: string;
  patch?: Partial<GestureCalibrationData>;
  summary?: string;
}

export const CALIBRATION_BOUNDS = {
  pinchEnterRatio: { min: 0.24, max: 0.48, fallback: 0.38 },
  pinchExitRatio: { min: 0.34, max: 0.64, fallback: 0.52 },
  minPinchHysteresisGap: 0.08,
  openPalmMinSpread: { min: 0.18, max: 0.55, fallback: 0.28 },
  closedFistMaxAvgTipRatio: { min: 0.78, max: 1.08, fallback: 0.98 },
  twoFingersRatioMargin: { min: 1.04, max: 1.35, fallback: 1.1 },
  movementSensitivity: { min: 0.5, max: 1.8, fallback: 1.0 },
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function isFinitePoint(pt: unknown): pt is HandLandmarkPoint {
  if (!pt || typeof pt !== 'object') {
    return false;
  }
  const p = pt as Record<string, unknown>;
  return (
    typeof p.x === 'number' &&
    Number.isFinite(p.x) &&
    typeof p.y === 'number' &&
    Number.isFinite(p.y) &&
    typeof p.z === 'number' &&
    Number.isFinite(p.z)
  );
}

function dist3(
  a: HandLandmarkPoint,
  b: HandLandmarkPoint,
  aspectRatio: number,
): number {
  const dx = (a.x - b.x) * aspectRatio;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * aspectRatio * 0.5;
  return Math.hypot(dx, dy, dz);
}

function dist2(
  a: HandLandmarkPoint,
  b: HandLandmarkPoint,
  aspectRatio: number,
): number {
  return Math.hypot((a.x - b.x) * aspectRatio, a.y - b.y);
}

export function createDefaultGestureCalibration(): GestureCalibrationData {
  return {
    schemaVersion: 1,
    enabled: false,
    calibratedAt: null,
    pinchEnterRatio: CALIBRATION_BOUNDS.pinchEnterRatio.fallback,
    pinchExitRatio: CALIBRATION_BOUNDS.pinchExitRatio.fallback,
    openPalmMinSpread: CALIBRATION_BOUNDS.openPalmMinSpread.fallback,
    closedFistMaxAvgTipRatio:
      CALIBRATION_BOUNDS.closedFistMaxAvgTipRatio.fallback,
    twoFingersRatioMargin: CALIBRATION_BOUNDS.twoFingersRatioMargin.fallback,
    movementSensitivity: CALIBRATION_BOUNDS.movementSensitivity.fallback,
  };
}

export function validateCalibrationData(
  data: GestureCalibrationData,
): CalibrationValidationResult {
  const errors: string[] = [];

  const numericFields: Array<[string, number]> = [
    ['pinchEnterRatio', data.pinchEnterRatio],
    ['pinchExitRatio', data.pinchExitRatio],
    ['openPalmMinSpread', data.openPalmMinSpread],
    ['closedFistMaxAvgTipRatio', data.closedFistMaxAvgTipRatio],
    ['twoFingersRatioMargin', data.twoFingersRatioMargin],
    ['movementSensitivity', data.movementSensitivity],
  ];

  for (const [label, value] of numericFields) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      errors.push(`${label} must be a finite number`);
    }
  }

  if (
    data.pinchExitRatio - data.pinchEnterRatio <
    CALIBRATION_BOUNDS.minPinchHysteresisGap - 1e-6
  ) {
    errors.push(
      'Pinch exit threshold must stay sufficiently above pinch enter threshold',
    );
  }

  if (
    data.openPalmMinSpread < CALIBRATION_BOUNDS.openPalmMinSpread.min ||
    data.openPalmMinSpread > CALIBRATION_BOUNDS.openPalmMinSpread.max
  ) {
    errors.push('Open palm spread threshold out of safe bounds');
  }

  if (
    data.closedFistMaxAvgTipRatio <
      CALIBRATION_BOUNDS.closedFistMaxAvgTipRatio.min ||
    data.closedFistMaxAvgTipRatio >
      CALIBRATION_BOUNDS.closedFistMaxAvgTipRatio.max
  ) {
    errors.push('Closed fist compactness threshold out of safe bounds');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function sanitizeGestureCalibration(
  raw: unknown,
): GestureCalibrationData {
  const fallback = createDefaultGestureCalibration();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const record = raw as Record<string, unknown>;
  const num = (
    key: keyof typeof CALIBRATION_BOUNDS,
    rawVal: unknown,
  ): number => {
    const bounds = CALIBRATION_BOUNDS[key];
    if (typeof bounds === 'number') {
      return bounds;
    }
    if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      return clamp(rawVal, bounds.min, bounds.max);
    }
    return bounds.fallback;
  };

  const pinchEnterRatio = num('pinchEnterRatio', record.pinchEnterRatio);
  let pinchExitRatio = num('pinchExitRatio', record.pinchExitRatio);
  if (
    pinchExitRatio - pinchEnterRatio <
    CALIBRATION_BOUNDS.minPinchHysteresisGap
  ) {
    pinchExitRatio = clamp(
      pinchEnterRatio + CALIBRATION_BOUNDS.minPinchHysteresisGap,
      CALIBRATION_BOUNDS.pinchExitRatio.min,
      CALIBRATION_BOUNDS.pinchExitRatio.max,
    );
  }

  const sanitized: GestureCalibrationData = {
    schemaVersion: 1,
    enabled: Boolean(record.enabled),
    calibratedAt:
      typeof record.calibratedAt === 'string' && record.calibratedAt.length > 0
        ? record.calibratedAt
        : null,
    pinchEnterRatio,
    pinchExitRatio,
    openPalmMinSpread: num('openPalmMinSpread', record.openPalmMinSpread),
    closedFistMaxAvgTipRatio: num(
      'closedFistMaxAvgTipRatio',
      record.closedFistMaxAvgTipRatio,
    ),
    twoFingersRatioMargin: num(
      'twoFingersRatioMargin',
      record.twoFingersRatioMargin,
    ),
    movementSensitivity: num(
      'movementSensitivity',
      record.movementSensitivity,
    ),
  };

  const validation = validateCalibrationData(sanitized);
  return validation.valid ? sanitized : fallback;
}

export function extractCalibrationFeatures(
  landmarks: readonly HandLandmarkPoint[],
  aspectRatio = 1,
): ExtractedCalibrationFeatures {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return {
      valid: false,
      reason: 'A complete 21-point hand detection frame is required.',
      palmSize: 0,
      palmCenter: { x: 0.5, y: 0.5 },
      pinchRatio: 1,
      tipSpread: 0,
      avgFourTipsToPalm: 1,
      twoFingersRatio: 1,
      extendedFourCount: 0,
    };
  }

  for (let i = 0; i < 21; i++) {
    if (!isFinitePoint(landmarks[i])) {
      return {
        valid: false,
        reason: 'Detected hand landmarks contain invalid coordinates.',
        palmSize: 0,
        palmCenter: { x: 0.5, y: 0.5 },
        pinchRatio: 1,
        tipSpread: 0,
        avgFourTipsToPalm: 1,
        twoFingersRatio: 1,
        extendedFourCount: 0,
      };
    }
  }

  const ratio = aspectRatio > 0.2 && Number.isFinite(aspectRatio) ? aspectRatio : 1;
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];

  const palmAnchors = [
    wrist,
    indexMcp,
    middleMcp,
    landmarks[13],
    pinkyMcp,
  ];
  const palmCenter = {
    x: palmAnchors.reduce((acc, p) => acc + p.x, 0) / 5,
    y: palmAnchors.reduce((acc, p) => acc + p.y, 0) / 5,
    z: palmAnchors.reduce((acc, p) => acc + p.z, 0) / 5,
  };

  const palmLength = dist3(wrist, middleMcp, ratio);
  const palmWidth = dist3(indexMcp, pinkyMcp, ratio);
  const palmSize = Math.max(palmLength, palmWidth * 1.15);

  if (!Number.isFinite(palmSize) || palmSize < 0.03) {
    return {
      valid: false,
      reason: 'Hand is too far or unclear in frame. Move closer to camera.',
      palmSize: 0,
      palmCenter: { x: palmCenter.x, y: palmCenter.y },
      pinchRatio: 1,
      tipSpread: 0,
      avgFourTipsToPalm: 1,
      twoFingersRatio: 1,
      extendedFourCount: 0,
    };
  }

  const pinchRatio = dist3(landmarks[4], landmarks[8], ratio) / palmSize;
  const tipSpread =
    (dist2(landmarks[8], landmarks[12], ratio) +
      dist2(landmarks[12], landmarks[16], ratio) +
      dist2(landmarks[16], landmarks[20], ratio)) /
    palmSize;

  const avgFourTipsToPalm =
    (dist3(landmarks[8], palmCenter, ratio) +
      dist3(landmarks[12], palmCenter, ratio) +
      dist3(landmarks[16], palmCenter, ratio) +
      dist3(landmarks[20], palmCenter, ratio)) /
    (4 * palmSize);

  const indexToWrist = dist3(landmarks[8], wrist, ratio);
  const middleToWrist = dist3(landmarks[12], wrist, ratio);
  const ringToWrist = dist3(landmarks[16], wrist, ratio);
  const pinkyToWrist = dist3(landmarks[20], wrist, ratio);

  const twoFingersRatio =
    Math.min(indexToWrist, middleToWrist) /
    Math.max(ringToWrist, pinkyToWrist, 1e-4);

  const checkExtended = (mcpIdx: number, pipIdx: number, tipIdx: number) =>
    dist3(landmarks[tipIdx], wrist, ratio) >
      dist3(landmarks[pipIdx], wrist, ratio) * 1.02 &&
    dist3(landmarks[tipIdx], wrist, ratio) >
      dist3(landmarks[mcpIdx], wrist, ratio) * 1.12;

  const extendedFourCount =
    (checkExtended(5, 6, 8) ? 1 : 0) +
    (checkExtended(9, 10, 12) ? 1 : 0) +
    (checkExtended(13, 14, 16) ? 1 : 0) +
    (checkExtended(17, 18, 20) ? 1 : 0);

  return {
    valid: true,
    palmSize,
    palmCenter: { x: palmCenter.x, y: palmCenter.y },
    pinchRatio,
    tipSpread,
    avgFourTipsToPalm,
    twoFingersRatio,
    extendedFourCount,
  };
}

function mean(values: readonly number[]): number {
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function calibrateStepFromSamples(
  step: CalibrationStepId,
  samples: readonly (readonly HandLandmarkPoint[])[],
  aspectRatio = 1,
): StepCalibrationOutcome {
  if (!samples || samples.length === 0) {
    return {
      ok: false,
      reason: 'No valid hand frame captured yet. Hold the pose steadily.',
    };
  }

  const features = samples.map((lm) =>
    extractCalibrationFeatures(lm, aspectRatio),
  );
  const validFeatures = features.filter((f) => f.valid);
  if (validFeatures.length === 0) {
    return {
      ok: false,
      reason:
        features[0]?.reason ??
        'Captured hand landmarks were incomplete or out of bounds.',
    };
  }

  switch (step) {
    case 'open-palm': {
      const avgSpread = mean(validFeatures.map((f) => f.tipSpread));
      const avgExtended = mean(validFeatures.map((f) => f.extendedFourCount));
      if (avgExtended < 3.0 || avgSpread < 0.22) {
        return {
          ok: false,
          reason:
            'Fingers did not appear open enough. Spread all fingers clearly and try again.',
        };
      }
      const openPalmMinSpread = clamp(
        avgSpread * 0.65,
        CALIBRATION_BOUNDS.openPalmMinSpread.min,
        CALIBRATION_BOUNDS.openPalmMinSpread.max,
      );
      return {
        ok: true,
        patch: { openPalmMinSpread },
        summary: `Measured finger spread ${avgSpread.toFixed(2)} -> trigger at ${openPalmMinSpread.toFixed(2)}`,
      };
    }

    case 'closed-fist': {
      const avgCompact = mean(validFeatures.map((f) => f.avgFourTipsToPalm));
      const avgExtended = mean(validFeatures.map((f) => f.extendedFourCount));
      if (avgExtended > 1.0 || avgCompact > 1.1) {
        return {
          ok: false,
          reason:
            'Hand looks partially open. Curl your fingers into a closed fist and capture again.',
        };
      }
      const closedFistMaxAvgTipRatio = clamp(
        avgCompact * 1.15,
        CALIBRATION_BOUNDS.closedFistMaxAvgTipRatio.min,
        CALIBRATION_BOUNDS.closedFistMaxAvgTipRatio.max,
      );
      return {
        ok: true,
        patch: { closedFistMaxAvgTipRatio },
        summary: `Measured fist compactness ${avgCompact.toFixed(2)} -> threshold ${closedFistMaxAvgTipRatio.toFixed(2)}`,
      };
    }

    case 'pinch': {
      const avgPinch = mean(validFeatures.map((f) => f.pinchRatio));
      if (avgPinch > 0.52) {
        return {
          ok: false,
          reason:
            'Thumb and index tips are too far apart for a pinch. Touch tips gently and retry.',
        };
      }
      const pinchEnterRatio = clamp(
        avgPinch * 1.38 + 0.08,
        CALIBRATION_BOUNDS.pinchEnterRatio.min,
        CALIBRATION_BOUNDS.pinchEnterRatio.max,
      );
      const pinchExitRatio = clamp(
        pinchEnterRatio + 0.14,
        pinchEnterRatio + CALIBRATION_BOUNDS.minPinchHysteresisGap,
        CALIBRATION_BOUNDS.pinchExitRatio.max,
      );
      return {
        ok: true,
        patch: { pinchEnterRatio, pinchExitRatio },
        summary: `Measured pinch ${avgPinch.toFixed(2)} -> enter ${pinchEnterRatio.toFixed(2)} / exit ${pinchExitRatio.toFixed(2)}`,
      };
    }

    case 'two-fingers': {
      const avgTwoRatio = mean(validFeatures.map((f) => f.twoFingersRatio));
      if (avgTwoRatio < 1.08) {
        return {
          ok: false,
          reason:
            'Raise only index and middle fingers while folding ring and pinky.',
        };
      }
      const twoFingersRatioMargin = clamp(
        1.04 + (avgTwoRatio - 1.08) * 0.25,
        CALIBRATION_BOUNDS.twoFingersRatioMargin.min,
        CALIBRATION_BOUNDS.twoFingersRatioMargin.max,
      );
      return {
        ok: true,
        patch: { twoFingersRatioMargin },
        summary: `Measured V-ratio ${avgTwoRatio.toFixed(2)} -> margin ${twoFingersRatioMargin.toFixed(2)}`,
      };
    }

    case 'hand-movement': {
      if (validFeatures.length < 2) {
        return {
          ok: false,
          reason:
            'Sweep your hand smoothly side-to-side during sampling so range can be measured.',
        };
      }
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const f of validFeatures) {
        minX = Math.min(minX, f.palmCenter.x);
        maxX = Math.max(maxX, f.palmCenter.x);
        minY = Math.min(minY, f.palmCenter.y);
        maxY = Math.max(maxY, f.palmCenter.y);
      }
      const sweepSpan = Math.hypot(maxX - minX, maxY - minY);
      if (sweepSpan < 0.06) {
        return {
          ok: false,
          reason:
            'Hand barely moved during capture. Move across a comfortable arc while recording.',
        };
      }
      // Comfortable sweep around ~0.35 maps to 1.0 sensitivity; smaller range boosts sensitivity slightly.
      const movementSensitivity = clamp(
        0.35 / sweepSpan,
        CALIBRATION_BOUNDS.movementSensitivity.min,
        CALIBRATION_BOUNDS.movementSensitivity.max,
      );
      return {
        ok: true,
        patch: {
          movementSensitivity: Number(movementSensitivity.toFixed(2)),
        },
        summary: `Measured sweep ${(sweepSpan * 100).toFixed(0)}% -> sensitivity ${movementSensitivity.toFixed(2)}x`,
      };
    }
  }
}

export function applyCalibrationToConfig(
  baseConfig: GestureConfig,
  calibration: GestureCalibrationData | null | undefined,
): GestureConfig {
  if (!calibration || !calibration.enabled) {
    return baseConfig;
  }
  const validation = validateCalibrationData(calibration);
  if (!validation.valid) {
    return baseConfig;
  }
  return {
    ...baseConfig,
    pinchEnterRatio: calibration.pinchEnterRatio,
    pinchExitRatio: calibration.pinchExitRatio,
  };
}

export function loadGestureCalibration(): GestureCalibrationData {
  const fallback = createDefaultGestureCalibration();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(GESTURE_CALIBRATION_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    return sanitizeGestureCalibration(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export function saveGestureCalibration(data: GestureCalibrationData): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      GESTURE_CALIBRATION_STORAGE_KEY,
      JSON.stringify(sanitizeGestureCalibration(data)),
    );
  } catch {
    // Ignore storage errors gracefully.
  }
}

export function clearGestureCalibration(): GestureCalibrationData {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(GESTURE_CALIBRATION_STORAGE_KEY);
    } catch {
      // Ignore storage errors gracefully.
    }
  }
  return createDefaultGestureCalibration();
}
