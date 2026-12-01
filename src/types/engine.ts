import type { PerformanceQuality } from './preferences';
import type {
  EngineStatus,
  GestureId,
  ParticleSettingsConfig,
  PresetId,
} from './studio';

export type InteractionMode = 'none' | 'attract' | 'repel' | 'orbit';

export interface AmbientVisualOptions {
  ambientGlowEnabled: boolean;
  backgroundParticlesEnabled: boolean;
  vignetteEnabled: boolean;
}

export interface ParticleEngineInitOptions {
  container: HTMLElement;
  initialPreset: PresetId;
  initialSettings: ParticleSettingsConfig;
  initialQuality?: PerformanceQuality;
  initialPaused?: boolean;
  onFpsUpdate?: (fps: number | null) => void;
  onTelemetryUpdate?: (telemetry: EnginePerformanceTelemetry) => void;
  onStatusChange?: (status: EngineStatus, errorMessage?: string) => void;
}

export interface ParticleInteractionDebugState {
  engineReady: boolean;
  uniformMode: number;
  uniformStrength: number;
  uniformX: number;
  uniformY: number;
}

export interface ParticleInteractionAPI {
  setInteractionPosition: (x: number, y: number) => void;
  setInteractionStrength: (value: number) => void;
  setInteractionMode: (mode: InteractionMode) => void;
  clearInteraction: () => void;
  getInteractionDebugState: () => ParticleInteractionDebugState;
}

export interface ParticleAdvancedEffectsAPI {
  setGestureColor: (hexColor: string | null, intensityBoost?: number) => void;
  setTrailEnabled: (enabled: boolean) => void;
  setTrailIntensity: (intensity: number) => void;
  updateTrailPosition: (x: number, y: number, speed: number) => void;
  clearTrails: () => void;
  triggerExplosion: (x: number, y: number, intensity: number) => void;
  setGestureParticleSize: (size: number | null) => void;
  setExpansionFactor: (value: number) => void;
  setAmbientIntensity: (value: number) => void;
  setAmbientOptions: (options: AmbientVisualOptions) => void;
  resetGestureEffects: () => void;
}

export interface EnginePerformanceTelemetry {
  fps: number | null;
  avgFps: number | null;
  minFps: number | null;
  particleCount: number;
  effectiveParticleCount: number;
  resolutionWidth: number;
  resolutionHeight: number;
  devicePixelRatio: number;
  effectivePixelRatio: number;
  performanceQuality: PerformanceQuality;
  isPaused: boolean;
  webglContextLost: boolean;
  webglRendererInfo: string | null;
  performanceWarning: string | null;
}

export type ScreenshotCaptureResult =
  | { ok: true; dataUrl: string }
  | { ok: false; reason: string };

export interface ParticleEngineController
  extends ParticleInteractionAPI,
    ParticleAdvancedEffectsAPI {
  updateSettings: (settings: ParticleSettingsConfig) => void;
  setPreset: (preset: PresetId) => void;
  setPaused: (paused: boolean) => void;
  setPerformanceQuality: (quality: PerformanceQuality) => void;
  resetFormationView: () => void;
  captureScreenshot: () => ScreenshotCaptureResult;
  getPerformanceTelemetry: () => EnginePerformanceTelemetry;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

/**
 * Contract reserved for Phase 3/4 MediaPipe HandLandmarker + Camera stream pipeline.
 */
export interface CameraStreamDescriptor {
  deviceId: string;
  label: string;
  facingMode?: 'user' | 'environment';
}

export interface HandGestureFrame {
  detectedGesture: GestureId | null;
  confidence: number;
  normalizedAnchor: { x: number; y: number; z: number } | null;
}
