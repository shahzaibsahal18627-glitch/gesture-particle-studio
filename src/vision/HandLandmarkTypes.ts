export const HAND_LANDMARK_NAMES = [
  'Wrist',
  'Thumb CMC',
  'Thumb MCP',
  'Thumb IP',
  'Thumb Tip',
  'Index MCP',
  'Index PIP',
  'Index DIP',
  'Index Tip',
  'Middle MCP',
  'Middle PIP',
  'Middle DIP',
  'Middle Tip',
  'Ring MCP',
  'Ring PIP',
  'Ring DIP',
  'Ring Tip',
  'Pinky MCP',
  'Pinky PIP',
  'Pinky DIP',
  'Pinky Tip',
] as const;

export interface HandLandmarkPoint {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
}

export type HandednessLabel = 'Left' | 'Right' | 'Unknown';

export interface TrackedHand {
  index: number;
  handedness: HandednessLabel;
  confidence: number | null;
  landmarks: readonly HandLandmarkPoint[];
  wrist: HandLandmarkPoint;
  indexTip: HandLandmarkPoint;
}

export type HandTrackingStatus =
  | 'offline'
  | 'loading-model'
  | 'ready'
  | 'tracking'
  | 'no-hand'
  | 'error';

export type HandTrackingDelegate = 'GPU' | 'CPU';

export type HandTrackingErrorCode =
  | 'wasm-load-failed'
  | 'model-load-failed'
  | 'gpu-unavailable'
  | 'inference-error'
  | 'unknown';

export interface HandTrackingErrorInfo {
  code: HandTrackingErrorCode;
  message: string;
}

export interface HandTrackingConfig {
  numHands: number;
  minHandDetectionConfidence: number;
  minHandPresenceConfidence: number;
  minTrackingConfidence: number;
  targetFps: number;
}

export interface HandTrackingFrameSnapshot {
  timestamp: number;
  videoWidth: number;
  videoHeight: number;
  hands: readonly TrackedHand[];
  detectedCount: number;
  trackingFps: number | null;
}

export interface HandSummaryItem {
  index: number;
  handedness: HandednessLabel;
  confidence: number | null;
  wrist: HandLandmarkPoint;
  indexTip: HandLandmarkPoint;
}

export interface HandTrackingTelemetry {
  status: HandTrackingStatus;
  delegate: HandTrackingDelegate | null;
  delegateNote: string | null;
  detectedHands: number;
  trackingFps: number | null;
  frameWidth: number;
  frameHeight: number;
  handsSummary: readonly HandSummaryItem[];
  error: HandTrackingErrorInfo | null;
}

export type HandTrackingSubscriber = (
  snapshot: HandTrackingFrameSnapshot,
) => void;

/**
 * Typed tracking contract exposed for Phase 4 gesture recognition.
 */
export interface HandTrackingAPI {
  getLatestSnapshot: () => HandTrackingFrameSnapshot | null;
  subscribeFrames: (subscriber: HandTrackingSubscriber) => () => void;
}
