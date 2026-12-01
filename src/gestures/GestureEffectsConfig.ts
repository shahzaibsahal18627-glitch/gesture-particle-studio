import type { GestureName } from './GestureTypes';

export interface GestureColorConfig {
  enabled: boolean;
  gestureColors: Record<Exclude<GestureName, 'neutral'>, string>;
}

export interface TrailEffectsConfig {
  enabled: boolean;
  intensity: number;
}

export interface ExplosionEffectsConfig {
  enabled: boolean;
  intensity: number;
  cooldownMs: number;
  speedThreshold: number;
}

export interface PinchSizeEffectsConfig {
  enabled: boolean;
  sensitivity: number;
  minSize: number;
  maxSize: number;
}

export interface TwoHandExpansionConfig {
  enabled: boolean;
  sensitivity: number;
  minFactor: number;
  maxFactor: number;
}

export interface AmbientEffectsConfig {
  enabled: boolean;
  glowIntensity: number;
  backgroundParticlesEnabled: boolean;
  vignetteEnabled: boolean;
}

export interface AdvancedEffectsConfig {
  colorReactions: GestureColorConfig;
  trails: TrailEffectsConfig;
  explosion: ExplosionEffectsConfig;
  pinchSize: PinchSizeEffectsConfig;
  twoHandExpansion: TwoHandExpansionConfig;
  ambient: AmbientEffectsConfig;
}

export interface ActiveEffectsSummary {
  colorActive: boolean;
  activeColorHex: string | null;
  trailsActive: boolean;
  explosionActive: boolean;
  explosionCooldownRemainingMs: number;
  pinchSizeActive: boolean;
  pinchParticleSize: number | null;
  twoHandExpansionActive: boolean;
  expansionFactor: number;
  ambientIntensity: number;
}

export const DEFAULT_ADVANCED_EFFECTS_CONFIG: AdvancedEffectsConfig = {
  colorReactions: {
    enabled: true,
    gestureColors: {
      'open-palm': '#fbbf24', // Warm amber/gold
      'closed-fist': '#f97316', // Fiery orange
      pinch: '#fef3c7', // Bright golden/white
      'two-fingers': '#fcd34d', // Champagne gold
    },
  },
  trails: {
    enabled: true,
    intensity: 0.85,
  },
  explosion: {
    enabled: true,
    intensity: 1.15,
    cooldownMs: 1400,
    speedThreshold: 3.1,
  },
  pinchSize: {
    enabled: true,
    sensitivity: 1.0,
    minSize: 0.9,
    maxSize: 5.5,
  },
  twoHandExpansion: {
    enabled: true,
    sensitivity: 1.0,
    minFactor: 0.55,
    maxFactor: 1.85,
  },
  ambient: {
    enabled: true,
    glowIntensity: 0.72,
    backgroundParticlesEnabled: true,
    vignetteEnabled: true,
  },
};
