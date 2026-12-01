import type {
  ColorSwatchOption,
  ParticleSettingsConfig,
  StudioRuntimeStatus,
} from '../types/studio';

export const APP_NAME = 'Gesture Particle Studio';
export const APP_VERSION = 'v1.0.0 · Phase 6';

export const DEFAULT_PARTICLE_SETTINGS: ParticleSettingsConfig = {
  particleCount: 18000,
  particleSize: 2.2,
  particleSpeed: 1.0,
  interactionSensitivity: 1.0,
  particleColor: '#f59e0b',
  particlePalette: ['#f59e0b'],
  colorMode: 'single',
  backgroundColor: '#09090b',
  glowIntensity: 0.72,
};

export const PARTICLE_COUNT_QUICK_OPTIONS: readonly number[] = [
  10000, 25000, 50000,
];

export const PARTICLE_COLOR_SWATCHES: readonly ColorSwatchOption[] = [
  { label: 'Solar Amber', value: '#f59e0b' },
  { label: 'Molten Orange', value: '#f97316' },
  { label: 'Champagne Gold', value: '#fbbf24' },
  { label: 'Burnished Copper', value: '#ea580c' },
  { label: 'Warm Ivory', value: '#fef3c7' },
  { label: 'Pure White', value: '#fafafa' },
];

export const BACKGROUND_COLOR_SWATCHES: readonly ColorSwatchOption[] = [
  { label: 'Obsidian Void', value: '#09090b' },
  { label: 'Deep Charcoal', value: '#111114' },
  { label: 'Smoked Graphite', value: '#18181b' },
  { label: 'Warm Espresso', value: '#14100d' },
  { label: 'Midnight Umber', value: '#0f0c09' },
];

export const INITIAL_RUNTIME_STATUS: StudioRuntimeStatus = {
  studioPhase: 'Phase 6 · Production Studio',
  appVersion: APP_VERSION,
  engineStatus: 'initializing',
  cameraStatus: 'disconnected',
  handTrackingStatus: 'offline',
  detectedHands: 0,
  trackingFps: null,
  activeGesture: 'neutral',
  interactionMode: 'none',
  gestureEnabled: true,
  fpsLabel: '-- FPS',
};
