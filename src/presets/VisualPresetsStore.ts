import {
  HEX_COLOR_REGEX,
  sanitizeColorMode,
  sanitizeColorPalette,
} from '../constants/colors';
import type { ParticleSettingsConfig, PresetId } from '../types/studio';

export const VISUAL_PRESETS_STORAGE_KEY = 'gps_custom_presets_v1';

export interface SavedVisualPreset {
  id: string;
  name: string;
  formationId: PresetId;
  settings: ParticleSettingsConfig;
  isBuiltin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VisualPresetsStoreState {
  schemaVersion: 1;
  presets: SavedVisualPreset[];
}

const VALID_FORMATION_IDS: ReadonlySet<PresetId> = new Set([
  'galaxy',
  'sphere',
  'heart',
  'explosion',
  'spiral',
  'waves',
  'fireworks',
  'text-formation',
]);

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, value));
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && HEX_COLOR_REGEX.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return fallback;
}

export function sanitizePresetSettings(raw: unknown): ParticleSettingsConfig {
  const rec =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const particleColor = sanitizeHexColor(rec.particleColor, '#f59e0b');
  const particlePalette = Array.isArray(rec.particlePalette)
    ? rec.particlePalette.length === 0
      ? []
      : sanitizeColorPalette(rec.particlePalette, particleColor)
    : [particleColor];

  return {
    particleCount: Math.round(
      clampNumber(rec.particleCount, 5000, 50000, 18000),
    ),
    particleSize: Number(clampNumber(rec.particleSize, 0.5, 6.0, 2.2).toFixed(2)),
    particleSpeed: Number(
      clampNumber(rec.particleSpeed, 0.2, 3.0, 1.0).toFixed(2),
    ),
    interactionSensitivity: Number(
      clampNumber(rec.interactionSensitivity, 0.25, 2.0, 1.0).toFixed(2),
    ),
    particleColor: particlePalette[0] ?? particleColor,
    particlePalette,
    colorMode: sanitizeColorMode(rec.colorMode),
    backgroundColor: sanitizeHexColor(rec.backgroundColor, '#09090b'),
    glowIntensity: Number(
      clampNumber(rec.glowIntensity, 0.1, 1.5, 0.72).toFixed(2),
    ),
  };
}

export function createBuiltinVisualPresets(): SavedVisualPreset[] {
  const timestamp = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'builtin-golden-galaxy',
      name: 'Golden Galaxy',
      formationId: 'galaxy',
      isBuiltin: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      settings: {
        particleCount: 24000,
        particleSize: 2.3,
        particleSpeed: 1.05,
        interactionSensitivity: 1.0,
        particleColor: '#f59e0b',
        particlePalette: ['#f59e0b', '#fbbf24'],
        colorMode: 'gradient',
        backgroundColor: '#09090b',
        glowIntensity: 0.85,
      },
    },
    {
      id: 'builtin-solar-explosion',
      name: 'Solar Explosion',
      formationId: 'explosion',
      isBuiltin: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      settings: {
        particleCount: 28000,
        particleSize: 2.6,
        particleSpeed: 1.45,
        interactionSensitivity: 1.2,
        particleColor: '#f97316',
        particlePalette: ['#f97316', '#ef4444', '#fbbf24'],
        colorMode: 'random',
        backgroundColor: '#14100d',
        glowIntensity: 1.15,
      },
    },
    {
      id: 'builtin-cosmic-heart',
      name: 'Cosmic Heart',
      formationId: 'heart',
      isBuiltin: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      settings: {
        particleCount: 20000,
        particleSize: 2.4,
        particleSpeed: 0.9,
        interactionSensitivity: 1.0,
        particleColor: '#ea580c',
        particlePalette: ['#ea580c', '#ec4899', '#fbbf24'],
        colorMode: 'gradient',
        backgroundColor: '#0f0c09',
        glowIntensity: 0.95,
      },
    },
    {
      id: 'builtin-liquid-waves',
      name: 'Liquid Waves',
      formationId: 'waves',
      isBuiltin: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      settings: {
        particleCount: 22000,
        particleSize: 2.0,
        particleSpeed: 1.15,
        interactionSensitivity: 1.05,
        particleColor: '#fbbf24',
        particlePalette: ['#fbbf24', '#22d3ee', '#f59e0b'],
        colorMode: 'gradient',
        backgroundColor: '#111114',
        glowIntensity: 0.78,
      },
    },
    {
      id: 'builtin-golden-fireworks',
      name: 'Golden Fireworks',
      formationId: 'fireworks',
      isBuiltin: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      settings: {
        particleCount: 30000,
        particleSize: 2.5,
        particleSpeed: 1.35,
        interactionSensitivity: 1.15,
        particleColor: '#fef3c7',
        particlePalette: ['#fef3c7', '#f59e0b', '#ec4899', '#22d3ee'],
        colorMode: 'random',
        backgroundColor: '#09090b',
        glowIntensity: 1.25,
      },
    },
    {
      id: 'builtin-infinity-spiral',
      name: 'Infinity Spiral',
      formationId: 'spiral',
      isBuiltin: true,
      createdAt: timestamp,
      updatedAt: timestamp,
      settings: {
        particleCount: 21000,
        particleSize: 2.1,
        particleSpeed: 1.1,
        interactionSensitivity: 1.0,
        particleColor: '#f59e0b',
        particlePalette: ['#f59e0b'],
        colorMode: 'single',
        backgroundColor: '#18181b',
        glowIntensity: 0.88,
      },
    },
  ];
}

function sanitizeSavedPreset(raw: unknown): SavedVisualPreset | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== 'string' || rec.id.trim().length === 0) {
    return null;
  }
  if (typeof rec.name !== 'string' || rec.name.trim().length === 0) {
    return null;
  }
  if (
    typeof rec.formationId !== 'string' ||
    !VALID_FORMATION_IDS.has(rec.formationId as PresetId)
  ) {
    return null;
  }

  const now = new Date().toISOString();
  return {
    id: rec.id.trim(),
    name: rec.name.trim().slice(0, 48),
    formationId: rec.formationId as PresetId,
    settings: sanitizePresetSettings(rec.settings),
    isBuiltin: Boolean(rec.isBuiltin),
    createdAt:
      typeof rec.createdAt === 'string' && rec.createdAt.length > 0
        ? rec.createdAt
        : now,
    updatedAt:
      typeof rec.updatedAt === 'string' && rec.updatedAt.length > 0
        ? rec.updatedAt
        : now,
  };
}

export function sanitizeVisualPresetsState(raw: unknown): VisualPresetsStoreState {
  if (!raw || typeof raw !== 'object') {
    return {
      schemaVersion: 1,
      presets: createBuiltinVisualPresets(),
    };
  }
  const rec = raw as Record<string, unknown>;
  if (!Array.isArray(rec.presets)) {
    return {
      schemaVersion: 1,
      presets: createBuiltinVisualPresets(),
    };
  }

  const seenIds = new Set<string>();
  const valid: SavedVisualPreset[] = [];
  for (const item of rec.presets) {
    const parsed = sanitizeSavedPreset(item);
    if (parsed && !seenIds.has(parsed.id)) {
      seenIds.add(parsed.id);
      valid.push(parsed);
    }
  }

  return {
    schemaVersion: 1,
    presets: valid.length > 0 ? valid : createBuiltinVisualPresets(),
  };
}

export function createCustomVisualPreset(
  presets: readonly SavedVisualPreset[],
  input: {
    name: string;
    formationId: PresetId;
    settings: ParticleSettingsConfig;
  },
): { presets: SavedVisualPreset[]; created: SavedVisualPreset } {
  const trimmed = input.name.trim().slice(0, 48);
  if (!trimmed) {
    throw new Error('Preset name cannot be empty.');
  }

  const now = new Date().toISOString();
  const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const created: SavedVisualPreset = {
    id,
    name: trimmed,
    formationId: VALID_FORMATION_IDS.has(input.formationId)
      ? input.formationId
      : 'galaxy',
    settings: sanitizePresetSettings(input.settings),
    isBuiltin: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    presets: [created, ...presets],
    created,
  };
}

export function renameVisualPreset(
  presets: readonly SavedVisualPreset[],
  id: string,
  nextName: string,
): SavedVisualPreset[] {
  const trimmed = nextName.trim().slice(0, 48);
  if (!trimmed) {
    return [...presets];
  }
  const now = new Date().toISOString();
  return presets.map((preset) =>
    preset.id === id
      ? {
          ...preset,
          name: trimmed,
          updatedAt: now,
        }
      : preset,
  );
}

export function duplicateVisualPreset(
  presets: readonly SavedVisualPreset[],
  id: string,
): { presets: SavedVisualPreset[]; duplicated: SavedVisualPreset | null } {
  const source = presets.find((p) => p.id === id);
  if (!source) {
    return { presets: [...presets], duplicated: null };
  }

  const baseName = source.name.replace(/\s+\(Copy(?:\s+\d+)?\)$/, '');
  let candidate = `${baseName} (Copy)`;
  let counter = 2;
  const existingNames = new Set(presets.map((p) => p.name.toLowerCase()));
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${baseName} (Copy ${counter})`;
    counter += 1;
  }

  const now = new Date().toISOString();
  const duplicated: SavedVisualPreset = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: candidate.slice(0, 48),
    formationId: source.formationId,
    settings: sanitizePresetSettings(source.settings),
    isBuiltin: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    presets: [duplicated, ...presets],
    duplicated,
  };
}

export function deleteVisualPreset(
  presets: readonly SavedVisualPreset[],
  id: string,
): SavedVisualPreset[] {
  return presets.filter((preset) => preset.id !== id);
}

export function restoreDefaultVisualPresets(
  existingPresets: readonly SavedVisualPreset[],
): SavedVisualPreset[] {
  const builtins = createBuiltinVisualPresets();
  const builtinIds = new Set(builtins.map((b) => b.id));
  const customOnly = existingPresets.filter(
    (preset) => !preset.isBuiltin && !builtinIds.has(preset.id),
  );
  return [...builtins, ...customOnly];
}

export function clearCustomVisualPresetsOnly(): SavedVisualPreset[] {
  return createBuiltinVisualPresets();
}

export function loadVisualPresetsState(): VisualPresetsStoreState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      schemaVersion: 1,
      presets: createBuiltinVisualPresets(),
    };
  }
  try {
    const raw = window.localStorage.getItem(VISUAL_PRESETS_STORAGE_KEY);
    if (!raw) {
      return {
        schemaVersion: 1,
        presets: createBuiltinVisualPresets(),
      };
    }
    return sanitizeVisualPresetsState(JSON.parse(raw));
  } catch {
    return {
      schemaVersion: 1,
      presets: createBuiltinVisualPresets(),
    };
  }
}

export function saveVisualPresetsState(state: VisualPresetsStoreState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      VISUAL_PRESETS_STORAGE_KEY,
      JSON.stringify(sanitizeVisualPresetsState(state)),
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}
