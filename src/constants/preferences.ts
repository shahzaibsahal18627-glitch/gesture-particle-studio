import type { GestureProfileId } from '../gestures/GestureProfileTypes';
import type { PerformanceQuality, UserPreferences } from '../types/preferences';
import type { PresetId } from '../types/studio';

export const USER_PREFERENCES_STORAGE_KEY = 'gps_user_preferences_v1';

const VALID_QUALITIES: ReadonlySet<PerformanceQuality> = new Set([
  'auto',
  'low',
  'balanced',
  'high',
]);

const VALID_PROFILES: ReadonlySet<GestureProfileId> = new Set([
  'classic',
  'creative',
  'cinematic',
  'custom',
]);

const VALID_PRESETS: ReadonlySet<PresetId> = new Set([
  'galaxy',
  'sphere',
  'heart',
  'explosion',
  'spiral',
  'waves',
  'fireworks',
  'text-formation',
]);

function detectReducedMotionPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function createDefaultUserPreferences(): UserPreferences {
  return {
    schemaVersion: 1,
    showWelcome: true,
    onboardingCompleted: false,
    defaultCameraDeviceId: null,
    defaultProfileId: 'classic',
    defaultPresetId: 'galaxy',
    performanceQuality: 'auto',
    reducedMotion: detectReducedMotionPreference(),
    showPresentationFps: true,
  };
}

export function sanitizeUserPreferences(raw: unknown): UserPreferences {
  const fallback = createDefaultUserPreferences();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const record = raw as Record<string, unknown>;

  const showWelcome =
    typeof record.showWelcome === 'boolean'
      ? record.showWelcome
      : fallback.showWelcome;

  const onboardingCompleted =
    typeof record.onboardingCompleted === 'boolean'
      ? record.onboardingCompleted
      : fallback.onboardingCompleted;

  const defaultCameraDeviceId =
    record.defaultCameraDeviceId === null ||
    (typeof record.defaultCameraDeviceId === 'string' &&
      record.defaultCameraDeviceId.trim().length > 0)
      ? record.defaultCameraDeviceId
      : fallback.defaultCameraDeviceId;

  const defaultProfileId =
    typeof record.defaultProfileId === 'string' &&
    VALID_PROFILES.has(record.defaultProfileId as GestureProfileId)
      ? (record.defaultProfileId as GestureProfileId)
      : fallback.defaultProfileId;

  const defaultPresetId =
    typeof record.defaultPresetId === 'string' &&
    VALID_PRESETS.has(record.defaultPresetId as PresetId)
      ? (record.defaultPresetId as PresetId)
      : fallback.defaultPresetId;

  const performanceQuality =
    typeof record.performanceQuality === 'string' &&
    VALID_QUALITIES.has(record.performanceQuality as PerformanceQuality)
      ? (record.performanceQuality as PerformanceQuality)
      : fallback.performanceQuality;

  const reducedMotion =
    typeof record.reducedMotion === 'boolean'
      ? record.reducedMotion
      : fallback.reducedMotion;

  const showPresentationFps =
    typeof record.showPresentationFps === 'boolean'
      ? record.showPresentationFps
      : fallback.showPresentationFps;

  return {
    schemaVersion: 1,
    showWelcome,
    onboardingCompleted,
    defaultCameraDeviceId,
    defaultProfileId,
    defaultPresetId,
    performanceQuality,
    reducedMotion,
    showPresentationFps,
  };
}

export function loadUserPreferences(): UserPreferences {
  const fallback = createDefaultUserPreferences();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(USER_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeUserPreferences(parsed);
  } catch {
    return fallback;
  }
}

export function saveUserPreferences(prefs: UserPreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      USER_PREFERENCES_STORAGE_KEY,
      JSON.stringify(sanitizeUserPreferences(prefs)),
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function clearUserPreferences(): UserPreferences {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(USER_PREFERENCES_STORAGE_KEY);
    } catch {
      // Ignore storage access errors gracefully.
    }
  }
  return createDefaultUserPreferences();
}
