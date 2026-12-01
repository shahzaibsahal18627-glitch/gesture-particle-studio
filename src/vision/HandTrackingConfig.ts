import type { HandTrackingConfig } from './HandLandmarkTypes';

export const MEDIAPIPE_TASKS_VISION_VERSION = '1.2.3';

// Local WASM assets copied from pinned @mediapipe/tasks-vision@1.2.3 package
export const MEDIAPIPE_WASM_LOCAL_PATH = '/mediapipe/wasm';

// Pinned official jsDelivr mirror used only as fallback if local WASM assets fail to load
export const MEDIAPIPE_WASM_CDN_FALLBACK = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_TASKS_VISION_VERSION}/wasm`;

// Official Google MediaPipe HandLandmarker model bundle
export const OFFICIAL_HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const DEFAULT_HAND_TRACKING_CONFIG: HandTrackingConfig = {
  numHands: 2,
  minHandDetectionConfidence: 0.5,
  minHandPresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
  targetFps: 30,
};

export const TRACKING_FPS_OPTIONS: readonly number[] = [15, 24, 30];

export const FINGERTIP_LANDMARK_INDICES = new Set<number>([4, 8, 12, 16, 20]);
