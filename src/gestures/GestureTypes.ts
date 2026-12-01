import type { InteractionMode } from '../types/engine';
import type { HandednessLabel } from '../vision/HandLandmarkTypes';
import type { ActiveEffectsSummary } from './GestureEffectsConfig';

export type GestureName =
  | 'open-palm'
  | 'closed-fist'
  | 'pinch'
  | 'two-fingers'
  | 'neutral';

export type ActiveHandSelection = 'none' | 'left' | 'right' | 'both';

export type PrimaryHandPreference = 'auto' | 'left' | 'right';

export interface NormalizedPoint2D {
  x: number;
  y: number;
}

export interface NormalizedPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface FingerExtensionState {
  thumb: boolean;
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
}

export interface FingerExtensionRatios {
  index: number;
  middle: number;
  ring: number;
  pinky: number;
}

export interface StabilizationProgress {
  pendingGesture: GestureName;
  frames: number;
  required: number;
}

export interface ClassifierDiagnostics {
  landmarkCount: number;
  videoWidth: number;
  videoHeight: number;
  aspectRatio: number;
  fingerStates: FingerExtensionState;
  thumbIndexDistance: number;
  fingerExtensionRatios: FingerExtensionRatios;
}

export interface GestureClassificationResult {
  gesture: GestureName;
  confidence: number;
  openness: number;
  pinchRatio: number;
  palmCenter: NormalizedPoint3D;
  palmSize: number;
  fingerStates: FingerExtensionState;
  fingerExtensionRatios: FingerExtensionRatios;
}

export interface GestureTransitionEvent {
  from: GestureName;
  to: GestureName;
  timestamp: number;
}

export interface GestureConfig {
  enabled: boolean;
  sensitivity: number;
  smoothing: number;
  primaryHandPreference: PrimaryHandPreference;
  formationSwitchingEnabled: boolean;
  formationSwitchCooldownMs: number;
  minConfidence: number;
  stabilizationFrames: number;
  minHoldMs: number;
  lossGraceMs: number;
  pinchEnterRatio: number;
  pinchExitRatio: number;
}

export interface GestureInteractionState {
  mode: InteractionMode;
  strength: number;
  position: NormalizedPoint2D;
  activeHand: ActiveHandSelection;
}

export interface GestureEffectsUpdate {
  colorHex: string | null;
  colorIntensityBoost: number;
  trailEmit: boolean;
  trailX: number;
  trailY: number;
  trailSpeed: number;
  explosionTriggered: boolean;
  explosionX: number;
  explosionY: number;
  explosionIntensity: number;
  explosionCooldownRemainingMs: number;
  pinchParticleSize: number | null;
  expansionFactor: number;
  ambientIntensity: number;
}

export interface GestureFrameUpdate {
  rawGesture: GestureName;
  rawConfidence: number;
  gesture: GestureName;
  confidence: number;
  stabilization: StabilizationProgress;
  classifierDiagnostics: ClassifierDiagnostics;
  activeHand: ActiveHandSelection;
  primaryHandedness: HandednessLabel | null;
  interaction: GestureInteractionState;
  twoHandSpread: number | null;
  shouldAdvanceFormation: boolean;
  formationCooldownRemainingMs: number;
  transition: GestureTransitionEvent | null;
  effects: GestureEffectsUpdate;
  statusMessage: string;
}

export interface GestureTelemetry {
  enabled: boolean;
  controllerActive: boolean;
  subscriptionActive: boolean;
  framesReceivedCount: number;
  lastFrameReceivedAt: number | null;
  rawGesture: GestureName;
  rawConfidence: number;
  detectedGesture: GestureName;
  activeHand: ActiveHandSelection;
  confidence: number;
  stabilization: StabilizationProgress;
  classifierDiagnostics: ClassifierDiagnostics;
  interactionMode: InteractionMode;
  interactionStrength: number;
  handPosition: NormalizedPoint2D | null;
  twoHandSpread: number | null;
  formationCooldownRemainingMs: number;
  lastInteractionUpdatedAt: number | null;
  activeEffects: ActiveEffectsSummary;
  statusMessage: string;
}
