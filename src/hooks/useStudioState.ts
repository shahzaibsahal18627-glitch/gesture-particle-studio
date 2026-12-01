import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_PARTICLE_SETTINGS } from '../constants/defaults';
import {
  clearUserPreferences,
  loadUserPreferences,
  saveUserPreferences,
} from '../constants/preferences';
import { PARTICLE_PRESETS } from '../constants/presets';
import { DEFAULT_GESTURE_CONFIG } from '../gestures/GestureConfig';
import {
  DEFAULT_ADVANCED_EFFECTS_CONFIG,
  type AdvancedEffectsConfig,
} from '../gestures/GestureEffectsConfig';
import {
  BUILTIN_GESTURE_PROFILES,
  DEFAULT_CUSTOM_MAPPINGS,
  getActiveProfileMappings,
  loadPersistedEffectsConfig,
  loadPersistedProfileState,
  savePersistedEffectsConfig,
  savePersistedProfileState,
} from '../gestures/GestureProfiles';
import type {
  GestureProfileId,
  GestureProfileMappings,
} from '../gestures/GestureProfileTypes';
import type { GestureConfig } from '../gestures/GestureTypes';
import { sanitizePresetSettings } from '../presets/VisualPresetsStore';
import type { UserPreferences } from '../types/preferences';
import type {
  ParticleColorMode,
  ParticlePreset,
  ParticleSettingsConfig,
  PresetId,
  StudioSectionId,
} from '../types/studio';

const PARTICLE_SETTINGS_STORAGE_KEY = 'gps_particle_settings_v1';

function loadPersistedParticleSettings(): ParticleSettingsConfig {
  const fallback: ParticleSettingsConfig = {
    ...DEFAULT_PARTICLE_SETTINGS,
    particlePalette: [...DEFAULT_PARTICLE_SETTINGS.particlePalette],
    interactionSensitivity: DEFAULT_GESTURE_CONFIG.sensitivity,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(PARTICLE_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    return sanitizePresetSettings(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function savePersistedParticleSettings(settings: ParticleSettingsConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      PARTICLE_SETTINGS_STORAGE_KEY,
      JSON.stringify(sanitizePresetSettings(settings)),
    );
  } catch {
    // Ignore quota or storage errors gracefully.
  }
}

export interface UseStudioStateResult {
  selectedPresetId: PresetId;
  selectedPreset: ParticlePreset;
  selectPreset: (presetId: PresetId) => void;
  advancePreset: () => void;
  previousPreset: () => void;
  settings: ParticleSettingsConfig;
  updateSetting: <K extends keyof ParticleSettingsConfig>(
    key: K,
    value: ParticleSettingsConfig[K],
  ) => void;
  updateParticleColors: (next: {
    particleColor: string;
    particlePalette: string[];
    colorMode: ParticleColorMode;
  }) => void;
  applyVisualPreset: (
    presetId: PresetId,
    nextSettings: ParticleSettingsConfig,
  ) => void;
  gestureConfig: GestureConfig;
  updateGestureConfig: (partial: Partial<GestureConfig>) => void;
  effectsConfig: AdvancedEffectsConfig;
  updateEffectsConfig: (partial: Partial<AdvancedEffectsConfig>) => void;
  activeProfileId: GestureProfileId;
  customMappings: GestureProfileMappings;
  activeProfileMappings: GestureProfileMappings;
  selectProfile: (profileId: GestureProfileId) => void;
  updateCustomMapping: <K extends keyof GestureProfileMappings>(
    gestureKey: K,
    action: GestureProfileMappings[K],
  ) => void;
  resetActiveProfile: () => void;
  resetSettings: () => void;
  preferences: UserPreferences;
  updatePreferences: (partial: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
  activeSection: StudioSectionId;
  setActiveSection: (section: StudioSectionId) => void;
  isSidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
  isMobileDrawerOpen: boolean;
  setMobileDrawerOpen: (open: boolean) => void;
  isSettingsModalOpen: boolean;
  setSettingsModalOpen: (open: boolean) => void;
  isWelcomeOpen: boolean;
  dismissWelcome: (dontShowAgain?: boolean) => void;
  openWelcome: () => void;
  isOnboardingOpen: boolean;
  startOnboarding: () => void;
  closeOnboarding: (markCompleted?: boolean) => void;
  isCalibrationModalOpen: boolean;
  setCalibrationModalOpen: (open: boolean) => void;
  isShortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;
  isUiHidden: boolean;
  setUiHidden: (hidden: boolean) => void;
  toggleUiHidden: () => void;
}

export function useStudioState(): UseStudioStateResult {
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadUserPreferences(),
  );
  const [selectedPresetId, setSelectedPresetId] = useState<PresetId>(
    () => loadUserPreferences().defaultPresetId,
  );
  const [settings, setSettings] = useState<ParticleSettingsConfig>(() =>
    loadPersistedParticleSettings(),
  );
  const [gestureConfig, setGestureConfig] = useState<GestureConfig>(
    DEFAULT_GESTURE_CONFIG,
  );
  const [effectsConfig, setEffectsConfig] = useState<AdvancedEffectsConfig>(
    () => loadPersistedEffectsConfig(),
  );
  const [profileState, setProfileState] = useState(() =>
    loadPersistedProfileState(),
  );

  const [activeSection, setActiveSection] = useState<StudioSectionId>('presets');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState<boolean>(
    () => loadUserPreferences().showWelcome,
  );
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [isCalibrationModalOpen, setCalibrationModalOpen] =
    useState<boolean>(false);
  const [isShortcutsModalOpen, setShortcutsModalOpen] =
    useState<boolean>(false);
  const [isUiHidden, setUiHidden] = useState<boolean>(false);

  useEffect(() => {
    savePersistedProfileState(profileState);
  }, [profileState]);

  useEffect(() => {
    savePersistedEffectsConfig(effectsConfig);
  }, [effectsConfig]);

  useEffect(() => {
    saveUserPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    savePersistedParticleSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.classList.toggle(
      'gps-reduced-motion',
      preferences.reducedMotion,
    );
  }, [preferences.reducedMotion]);

  const selectedPreset = useMemo(
    () =>
      PARTICLE_PRESETS.find((preset) => preset.id === selectedPresetId) ??
      PARTICLE_PRESETS[0],
    [selectedPresetId],
  );

  const activeProfileMappings = useMemo(
    () =>
      getActiveProfileMappings(
        profileState.activeProfileId,
        profileState.customMappings,
      ),
    [profileState.activeProfileId, profileState.customMappings],
  );

  const selectPreset = useCallback((presetId: PresetId) => {
    setSelectedPresetId(presetId);
  }, []);

  const advancePreset = useCallback(() => {
    setSelectedPresetId((current) => {
      const idx = PARTICLE_PRESETS.findIndex((preset) => preset.id === current);
      const nextIdx = (idx + 1) % PARTICLE_PRESETS.length;
      return PARTICLE_PRESETS[nextIdx].id;
    });
  }, []);

  const previousPreset = useCallback(() => {
    setSelectedPresetId((current) => {
      const idx = PARTICLE_PRESETS.findIndex((preset) => preset.id === current);
      const prevIdx =
        (idx - 1 + PARTICLE_PRESETS.length) % PARTICLE_PRESETS.length;
      return PARTICLE_PRESETS[prevIdx].id;
    });
  }, []);

  const applyVisualPreset = useCallback(
    (presetId: PresetId, nextSettings: ParticleSettingsConfig) => {
      setSelectedPresetId(presetId);
      setSettings({ ...nextSettings });
      setGestureConfig((prev) => ({
        ...prev,
        sensitivity: nextSettings.interactionSensitivity,
      }));
    },
    [],
  );

  const updateSetting = useCallback(
    <K extends keyof ParticleSettingsConfig>(
      key: K,
      value: ParticleSettingsConfig[K],
    ) => {
      setSettings((prev) => ({
        ...prev,
        [key]: value,
      }));
      if (key === 'interactionSensitivity' && typeof value === 'number') {
        setGestureConfig((prev) => ({
          ...prev,
          sensitivity: value,
        }));
      }
    },
    [],
  );

  const updateParticleColors = useCallback(
    (next: {
      particleColor: string;
      particlePalette: string[];
      colorMode: ParticleColorMode;
    }) => {
      setSettings((prev) => ({
        ...prev,
        particleColor: next.particleColor,
        particlePalette: [...next.particlePalette],
        colorMode: next.colorMode,
      }));
    },
    [],
  );

  const updateGestureConfig = useCallback(
    (partial: Partial<GestureConfig>) => {
      setGestureConfig((prev) => ({
        ...prev,
        ...partial,
      }));
      if (typeof partial.sensitivity === 'number') {
        const nextSens = partial.sensitivity;
        setSettings((prev) => ({
          ...prev,
          interactionSensitivity: nextSens,
        }));
      }
    },
    [],
  );

  const updateEffectsConfig = useCallback(
    (partial: Partial<AdvancedEffectsConfig>) => {
      setEffectsConfig((prev) => ({
        ...prev,
        ...partial,
      }));
    },
    [],
  );

  const selectProfile = useCallback((profileId: GestureProfileId) => {
    setProfileState((prev) => ({
      ...prev,
      activeProfileId: profileId,
    }));
  }, []);

  const updateCustomMapping = useCallback(
    <K extends keyof GestureProfileMappings>(
      gestureKey: K,
      action: GestureProfileMappings[K],
    ) => {
      setProfileState((prev) => ({
        activeProfileId: 'custom',
        customMappings: {
          ...(prev.activeProfileId === 'custom'
            ? prev.customMappings
            : BUILTIN_GESTURE_PROFILES[prev.activeProfileId].mappings),
          [gestureKey]: action,
        },
      }));
    },
    [],
  );

  const resetActiveProfile = useCallback(() => {
    setProfileState((prev) => {
      if (prev.activeProfileId === 'custom') {
        return {
          activeProfileId: 'custom',
          customMappings: { ...DEFAULT_CUSTOM_MAPPINGS },
        };
      }
      return {
        ...prev,
        activeProfileId: 'classic',
      };
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({
      ...DEFAULT_PARTICLE_SETTINGS,
      particlePalette: [...DEFAULT_PARTICLE_SETTINGS.particlePalette],
      interactionSensitivity: DEFAULT_GESTURE_CONFIG.sensitivity,
    });
    setGestureConfig(DEFAULT_GESTURE_CONFIG);
    setEffectsConfig(DEFAULT_ADVANCED_EFFECTS_CONFIG);
  }, []);

  const updatePreferences = useCallback((partial: Partial<UserPreferences>) => {
    setPreferences((prev) => ({
      ...prev,
      ...partial,
    }));
  }, []);

  const resetPreferences = useCallback(() => {
    const fresh = clearUserPreferences();
    setPreferences(fresh);
    setSelectedPresetId(fresh.defaultPresetId);
    setProfileState((prev) => ({
      ...prev,
      activeProfileId: fresh.defaultProfileId,
    }));
  }, []);

  const dismissWelcome = useCallback((dontShowAgain?: boolean) => {
    setIsWelcomeOpen(false);
    if (dontShowAgain) {
      setPreferences((prev) => ({
        ...prev,
        showWelcome: false,
      }));
    }
  }, []);

  const openWelcome = useCallback(() => {
    setIsWelcomeOpen(true);
  }, []);

  const startOnboarding = useCallback(() => {
    setIsWelcomeOpen(false);
    setIsOnboardingOpen(true);
  }, []);

  const closeOnboarding = useCallback((markCompleted?: boolean) => {
    setIsOnboardingOpen(false);
    if (markCompleted) {
      setPreferences((prev) => ({
        ...prev,
        onboardingCompleted: true,
        showWelcome: false,
      }));
    }
  }, []);

  const toggleUiHidden = useCallback(() => {
    setUiHidden((prev) => !prev);
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);
  }, []);

  return {
    selectedPresetId,
    selectedPreset,
    selectPreset,
    advancePreset,
    previousPreset,
    settings,
    updateSetting,
    updateParticleColors,
    applyVisualPreset,
    gestureConfig,
    updateGestureConfig,
    effectsConfig,
    updateEffectsConfig,
    activeProfileId: profileState.activeProfileId,
    customMappings: profileState.customMappings,
    activeProfileMappings,
    selectProfile,
    updateCustomMapping,
    resetActiveProfile,
    resetSettings,
    preferences,
    updatePreferences,
    resetPreferences,
    activeSection,
    setActiveSection,
    isSidebarCollapsed,
    toggleSidebarCollapsed,
    isMobileDrawerOpen,
    setMobileDrawerOpen,
    isSettingsModalOpen,
    setSettingsModalOpen,
    isWelcomeOpen,
    dismissWelcome,
    openWelcome,
    isOnboardingOpen,
    startOnboarding,
    closeOnboarding,
    isCalibrationModalOpen,
    setCalibrationModalOpen,
    isShortcutsModalOpen,
    setShortcutsModalOpen,
    isUiHidden,
    setUiHidden,
    toggleUiHidden,
  };
}
