import type { AdvancedEffectsConfig } from './GestureEffectsConfig';
import { DEFAULT_ADVANCED_EFFECTS_CONFIG } from './GestureEffectsConfig';
import type {
  FingerGestureAction,
  GestureProfileDefinition,
  GestureProfileId,
  GestureProfileMappings,
  HandMovementAction,
  PersistedProfileState,
} from './GestureProfileTypes';

export const PROFILE_STORAGE_KEY = 'gps_interaction_profile_v1';
export const EFFECTS_STORAGE_KEY = 'gps_advanced_effects_v1';

export const FINGER_ACTION_LABELS: Record<FingerGestureAction, string> = {
  repel: 'Repel Particles',
  attract: 'Attract Particles',
  orbit: 'Orbit Particles',
  'next-formation': 'Next Formation',
  'color-react': 'Color Reaction',
  explosion: 'Trigger Explosion',
  'pinch-size': 'Particle Size',
  'pinch-size-orbit': 'Particle Size + Orbit',
  expand: 'Expand + Ambient Glow',
  contract: 'Contract Particles',
  'ambient-glow': 'Ambient Glow',
  none: 'Disabled',
};

export const MOVEMENT_ACTION_LABELS: Record<HandMovementAction, string> = {
  'move-point': 'Move Interaction Point',
  trails: 'Particle Trails',
  explosion: 'Fast Move → Explosion',
  none: 'Disabled',
};

export const BUILTIN_GESTURE_PROFILES: Record<
  Exclude<GestureProfileId, 'custom'>,
  GestureProfileDefinition
> = {
  classic: {
    id: 'classic',
    name: 'Classic',
    description:
      'Balanced studio controls: repel, attract, orbit, formation switch, and pointer steering.',
    mappings: {
      'open-palm': 'repel',
      'closed-fist': 'attract',
      pinch: 'orbit',
      'two-fingers': 'next-formation',
      'hand-movement': 'move-point',
    },
  },
  creative: {
    id: 'creative',
    name: 'Creative',
    description:
      'Expressive palette & sculpting: gold reaction, fist explosion, pinch size + orbit, and trails.',
    mappings: {
      'open-palm': 'color-react',
      'closed-fist': 'explosion',
      pinch: 'pinch-size-orbit',
      'two-fingers': 'next-formation',
      'hand-movement': 'trails',
    },
  },
  cinematic: {
    id: 'cinematic',
    name: 'Cinematic',
    description:
      'Atmospheric choreography: palm expansion + glow, fist contraction, focused orbit, and flick bursts.',
    mappings: {
      'open-palm': 'expand',
      'closed-fist': 'contract',
      pinch: 'orbit',
      'two-fingers': 'next-formation',
      'hand-movement': 'explosion',
    },
  },
};

export const DEFAULT_CUSTOM_MAPPINGS: GestureProfileMappings = {
  ...BUILTIN_GESTURE_PROFILES.classic.mappings,
};

const VALID_PROFILE_IDS = new Set<GestureProfileId>([
  'classic',
  'creative',
  'cinematic',
  'custom',
]);

const VALID_FINGER_ACTIONS = new Set<FingerGestureAction>(
  Object.keys(FINGER_ACTION_LABELS) as FingerGestureAction[],
);

const VALID_MOVEMENT_ACTIONS = new Set<HandMovementAction>(
  Object.keys(MOVEMENT_ACTION_LABELS) as HandMovementAction[],
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateProfileMappings(
  raw: unknown,
): GestureProfileMappings | null {
  if (!isRecord(raw)) {
    return null;
  }

  const openPalm = raw['open-palm'];
  const closedFist = raw['closed-fist'];
  const pinch = raw['pinch'];
  const twoFingers = raw['two-fingers'];
  const handMovement = raw['hand-movement'];

  if (
    typeof openPalm !== 'string' ||
    !VALID_FINGER_ACTIONS.has(openPalm as FingerGestureAction) ||
    typeof closedFist !== 'string' ||
    !VALID_FINGER_ACTIONS.has(closedFist as FingerGestureAction) ||
    typeof pinch !== 'string' ||
    !VALID_FINGER_ACTIONS.has(pinch as FingerGestureAction) ||
    typeof twoFingers !== 'string' ||
    !VALID_FINGER_ACTIONS.has(twoFingers as FingerGestureAction) ||
    typeof handMovement !== 'string' ||
    !VALID_MOVEMENT_ACTIONS.has(handMovement as HandMovementAction)
  ) {
    return null;
  }

  return {
    'open-palm': openPalm as FingerGestureAction,
    'closed-fist': closedFist as FingerGestureAction,
    pinch: pinch as FingerGestureAction,
    'two-fingers': twoFingers as FingerGestureAction,
    'hand-movement': handMovement as HandMovementAction,
  };
}

export function getActiveProfileMappings(
  profileId: GestureProfileId,
  customMappings: GestureProfileMappings,
): GestureProfileMappings {
  if (profileId === 'custom') {
    return customMappings;
  }
  return BUILTIN_GESTURE_PROFILES[profileId].mappings;
}

export function loadPersistedProfileState(
  storage?: Pick<Storage, 'getItem'> | null,
): PersistedProfileState {
  const fallback: PersistedProfileState = {
    activeProfileId: 'classic',
    customMappings: { ...DEFAULT_CUSTOM_MAPPINGS },
  };

  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!targetStorage) {
    return fallback;
  }

  try {
    const rawJson = targetStorage.getItem(PROFILE_STORAGE_KEY);
    if (!rawJson) {
      return fallback;
    }
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return fallback;
    }

    const activeProfileId =
      typeof parsed.activeProfileId === 'string' &&
      VALID_PROFILE_IDS.has(parsed.activeProfileId as GestureProfileId)
        ? (parsed.activeProfileId as GestureProfileId)
        : 'classic';

    const customMappings =
      validateProfileMappings(parsed.customMappings) ?? {
        ...DEFAULT_CUSTOM_MAPPINGS,
      };

    return { activeProfileId, customMappings };
  } catch {
    return fallback;
  }
}

export function savePersistedProfileState(
  state: PersistedProfileState,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!targetStorage) {
    return;
  }
  try {
    targetStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, value));
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function loadPersistedEffectsConfig(
  storage?: Pick<Storage, 'getItem'> | null,
): AdvancedEffectsConfig {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!targetStorage) {
    return DEFAULT_ADVANCED_EFFECTS_CONFIG;
  }

  try {
    const rawJson = targetStorage.getItem(EFFECTS_STORAGE_KEY);
    if (!rawJson) {
      return DEFAULT_ADVANCED_EFFECTS_CONFIG;
    }
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return DEFAULT_ADVANCED_EFFECTS_CONFIG;
    }

    const d = DEFAULT_ADVANCED_EFFECTS_CONFIG;
    const cr = isRecord(parsed.colorReactions) ? parsed.colorReactions : {};
    const tr = isRecord(parsed.trails) ? parsed.trails : {};
    const ex = isRecord(parsed.explosion) ? parsed.explosion : {};
    const ps = isRecord(parsed.pinchSize) ? parsed.pinchSize : {};
    const th = isRecord(parsed.twoHandExpansion) ? parsed.twoHandExpansion : {};
    const am = isRecord(parsed.ambient) ? parsed.ambient : {};

    return {
      colorReactions: {
        enabled: readBoolean(cr.enabled, d.colorReactions.enabled),
        gestureColors: { ...d.colorReactions.gestureColors },
      },
      trails: {
        enabled: readBoolean(tr.enabled, d.trails.enabled),
        intensity: clampNumber(tr.intensity, 0, 1.5, d.trails.intensity),
      },
      explosion: {
        enabled: readBoolean(ex.enabled, d.explosion.enabled),
        intensity: clampNumber(ex.intensity, 0.2, 2.0, d.explosion.intensity),
        cooldownMs: clampNumber(ex.cooldownMs, 500, 4000, d.explosion.cooldownMs),
        speedThreshold: clampNumber(
          ex.speedThreshold,
          1.5,
          6.0,
          d.explosion.speedThreshold,
        ),
      },
      pinchSize: {
        enabled: readBoolean(ps.enabled, d.pinchSize.enabled),
        sensitivity: clampNumber(ps.sensitivity, 0.25, 2.0, d.pinchSize.sensitivity),
        minSize: d.pinchSize.minSize,
        maxSize: d.pinchSize.maxSize,
      },
      twoHandExpansion: {
        enabled: readBoolean(th.enabled, d.twoHandExpansion.enabled),
        sensitivity: clampNumber(
          th.sensitivity,
          0.25,
          2.5,
          d.twoHandExpansion.sensitivity,
        ),
        minFactor: d.twoHandExpansion.minFactor,
        maxFactor: d.twoHandExpansion.maxFactor,
      },
      ambient: {
        enabled: readBoolean(am.enabled, d.ambient.enabled),
        glowIntensity: clampNumber(
          am.glowIntensity,
          0,
          1.5,
          d.ambient.glowIntensity,
        ),
        backgroundParticlesEnabled: readBoolean(
          am.backgroundParticlesEnabled,
          d.ambient.backgroundParticlesEnabled,
        ),
        vignetteEnabled: readBoolean(
          am.vignetteEnabled,
          d.ambient.vignetteEnabled,
        ),
      },
    };
  } catch {
    return DEFAULT_ADVANCED_EFFECTS_CONFIG;
  }
}

export function savePersistedEffectsConfig(
  config: AdvancedEffectsConfig,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!targetStorage) {
    return;
  }
  try {
    targetStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}
