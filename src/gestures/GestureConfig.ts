import type { GestureConfig, GestureName } from './GestureTypes';

export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  enabled: true,
  sensitivity: 1.0,
  smoothing: 0.45,
  primaryHandPreference: 'auto',
  formationSwitchingEnabled: true,
  formationSwitchCooldownMs: 1000,
  minConfidence: 0.6,
  stabilizationFrames: 3,
  minHoldMs: 110,
  lossGraceMs: 320,
  pinchEnterRatio: 0.38,
  pinchExitRatio: 0.52,
};

export const GESTURE_LABELS: Record<GestureName, string> = {
  'open-palm': 'Open Palm',
  'closed-fist': 'Closed Fist',
  pinch: 'Pinch',
  'two-fingers': 'Two Fingers',
  neutral: 'Neutral',
};

export const GESTURE_ACTION_LABELS: Record<GestureName, string> = {
  'open-palm': 'Repel Particles',
  'closed-fist': 'Attract Particles',
  pinch: 'Orbit Particles',
  'two-fingers': 'Next Formation',
  neutral: 'Idle · No Active Force',
};
