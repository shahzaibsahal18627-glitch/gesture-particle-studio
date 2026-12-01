import type { CameraConnectionState } from '../camera/CameraTypes';
import type { GestureName } from '../gestures/GestureTypes';
import type { InteractionMode } from './engine';
import type { HandTrackingStatus } from '../vision/HandLandmarkTypes';

export type PresetId =
  | 'galaxy'
  | 'sphere'
  | 'heart'
  | 'explosion'
  | 'spiral'
  | 'waves'
  | 'fireworks'
  | 'text-formation';

export type GestureId =
  | 'open-palm'
  | 'closed-fist'
  | 'pinch'
  | 'two-fingers'
  | 'hand-movement';

export type StudioSectionId = 'camera' | 'gestures' | 'settings' | 'presets';

export type EngineStatus =
  | 'phase-2-pending'
  | 'initializing'
  | 'ready'
  | 'context-lost'
  | 'error';

export type CameraConnectionStatus = CameraConnectionState;

export type StudioHandTrackingStatus = HandTrackingStatus;

export interface ParticlePreset {
  id: PresetId;
  name: string;
  subtitle: string;
  description: string;
  particleHint: string;
  targetPhase: string;
  accentTone: 'amber' | 'gold' | 'ember';
}

export interface GestureDefinition {
  id: GestureId;
  name: string;
  shortExplanation: string;
  particleAction: string;
  statusLabel: string;
  targetPhase: string;
}

export type ParticleColorMode = 'single' | 'random' | 'gradient';

export interface ParticleSettingsConfig {
  particleCount: number;
  particleSize: number;
  particleSpeed: number;
  interactionSensitivity: number;
  particleColor: string;
  particlePalette: string[];
  colorMode: ParticleColorMode;
  backgroundColor: string;
  glowIntensity: number;
}

export interface ColorSwatchOption {
  label: string;
  value: string;
}

export interface StudioRuntimeStatus {
  studioPhase: string;
  appVersion: string;
  engineStatus: EngineStatus;
  cameraStatus: CameraConnectionStatus;
  handTrackingStatus: StudioHandTrackingStatus;
  detectedHands: number;
  trackingFps: number | null;
  activeGesture: GestureName;
  interactionMode: InteractionMode;
  gestureEnabled: boolean;
  fpsLabel: string;
}
