import { Hand, RotateCcw, Sparkles } from 'lucide-react';
import {
  BACKGROUND_COLOR_SWATCHES,
  PARTICLE_COUNT_QUICK_OPTIONS,
} from '../../constants/defaults';
import {
  MAX_PARTICLE_COUNT,
  MIN_PARTICLE_COUNT,
} from '../../engine/ParticleGeometry';
import type { AdvancedEffectsConfig } from '../../gestures/GestureEffectsConfig';
import type {
  GestureConfig,
  PrimaryHandPreference,
} from '../../gestures/GestureTypes';
import type {
  ParticleColorMode,
  ParticleSettingsConfig,
} from '../../types/studio';
import { ColorPicker } from './ColorPicker';
import { ParticlePalettePicker } from './ParticlePalettePicker';

interface ParticleSettingsProps {
  settings: ParticleSettingsConfig;
  onUpdateSetting: <K extends keyof ParticleSettingsConfig>(
    key: K,
    value: ParticleSettingsConfig[K],
  ) => void;
  onUpdateColors: (next: {
    particleColor: string;
    particlePalette: string[];
    colorMode: ParticleColorMode;
  }) => void;
  gestureConfig: GestureConfig;
  onUpdateGestureConfig: (partial: Partial<GestureConfig>) => void;
  effectsConfig: AdvancedEffectsConfig;
  onUpdateEffectsConfig: (partial: Partial<AdvancedEffectsConfig>) => void;
  onReset: () => void;
}

const HAND_PREFERENCE_OPTIONS: readonly {
  id: PrimaryHandPreference;
  label: string;
}[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export function ParticleSettings({
  settings,
  onUpdateSetting,
  onUpdateColors,
  gestureConfig,
  onUpdateGestureConfig,
  effectsConfig,
  onUpdateEffectsConfig,
  onReset,
}: ParticleSettingsProps) {
  return (
    <section className="panel-section" aria-labelledby="settings-panel-title">
      <div className="panel-header">
        <div>
          <h2 id="settings-panel-title" className="panel-title">
            Studio Controls
          </h2>
          <p className="panel-description">
            Real-time GPU particle parameters, gesture sensitivity, and advanced
            visual effects.
          </p>
        </div>

        <button
          type="button"
          className="secondary-btn"
          onClick={onReset}
          title="Reset all particle, gesture, and effects settings to defaults"
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="settings-group">
        {/* Particle Count: 10,000 - 50,000 */}
        <div className="control-block">
          <div className="control-header">
            <label htmlFor="ctrl-particle-count" className="control-label">
              Particle Count
            </label>
            <span className="control-value">
              {settings.particleCount.toLocaleString()}
            </span>
          </div>
          <input
            id="ctrl-particle-count"
            type="range"
            className="studio-slider"
            min={MIN_PARTICLE_COUNT}
            max={MAX_PARTICLE_COUNT}
            step={1000}
            value={settings.particleCount}
            onChange={(event) =>
              onUpdateSetting('particleCount', Number(event.target.value))
            }
          />
          <div className="control-header">
            <div
              className="count-quick-group"
              role="group"
              aria-label="Quick particle counts"
            >
              {PARTICLE_COUNT_QUICK_OPTIONS.map((countOpt) => {
                const isActive = settings.particleCount === countOpt;
                return (
                  <button
                    key={countOpt}
                    type="button"
                    className={`count-quick-btn ${
                      isActive ? 'count-quick-btn--active' : ''
                    }`}
                    onClick={() => onUpdateSetting('particleCount', countOpt)}
                    aria-pressed={isActive}
                  >
                    {countOpt / 1000}K
                  </button>
                );
              })}
            </div>
            <span className="phase-badge phase-badge--ready">WebGL Live</span>
          </div>
        </div>

        {/* Particle Size */}
        <div className="control-block">
          <div className="control-header">
            <label htmlFor="ctrl-particle-size" className="control-label">
              Particle Size
            </label>
            <span className="control-value">
              {settings.particleSize.toFixed(1)} px
            </span>
          </div>
          <input
            id="ctrl-particle-size"
            type="range"
            className="studio-slider"
            min={0.5}
            max={6.0}
            step={0.1}
            value={settings.particleSize}
            onChange={(event) =>
              onUpdateSetting('particleSize', Number(event.target.value))
            }
          />
        </div>

        {/* Particle Speed */}
        <div className="control-block">
          <div className="control-header">
            <label htmlFor="ctrl-particle-speed" className="control-label">
              Particle Speed
            </label>
            <span className="control-value">
              {settings.particleSpeed.toFixed(1)}x
            </span>
          </div>
          <input
            id="ctrl-particle-speed"
            type="range"
            className="studio-slider"
            min={0.1}
            max={3.0}
            step={0.1}
            value={settings.particleSpeed}
            onChange={(event) =>
              onUpdateSetting('particleSpeed', Number(event.target.value))
            }
          />
        </div>

        {/* Glow Intensity */}
        <div className="control-block">
          <div className="control-header">
            <label htmlFor="ctrl-glow-intensity" className="control-label">
              Glow Intensity
            </label>
            <span className="control-value">
              {Math.round(settings.glowIntensity * 100)}%
            </span>
          </div>
          <input
            id="ctrl-glow-intensity"
            type="range"
            className="studio-slider"
            min={0}
            max={1}
            step={0.02}
            value={settings.glowIntensity}
            onChange={(event) =>
              onUpdateSetting('glowIntensity', Number(event.target.value))
            }
          />
        </div>

        {/* Full-Spectrum Multi-Color Particle Palette */}
        <ParticlePalettePicker
          particleColor={settings.particleColor}
          palette={settings.particlePalette}
          colorMode={settings.colorMode}
          onUpdateColors={onUpdateColors}
        />

        {/* Background Color */}
        <ColorPicker
          id="ctrl-background-color"
          label="Background Color"
          value={settings.backgroundColor}
          swatches={BACKGROUND_COLOR_SWATCHES}
          onChange={(color) => onUpdateSetting('backgroundColor', color)}
          statusTag="WebGL Live"
        />

        {/* Gesture Interaction Settings */}
        <div className="control-block">
          <div className="control-header">
            <span
              className="control-label"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Hand size={14} color="#fbbf24" aria-hidden="true" />
              <span>Gesture Control</span>
            </span>

            <button
              type="button"
              className={`toggle-pill-btn ${
                gestureConfig.enabled ? 'toggle-pill-btn--on' : ''
              }`}
              onClick={() =>
                onUpdateGestureConfig({ enabled: !gestureConfig.enabled })
              }
              aria-pressed={gestureConfig.enabled}
            >
              {gestureConfig.enabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="control-header" style={{ marginTop: 4 }}>
            <label htmlFor="ctrl-gesture-sensitivity" className="control-label">
              Gesture Sensitivity
            </label>
            <span className="control-value">
              {gestureConfig.sensitivity.toFixed(2)}x
            </span>
          </div>
          <input
            id="ctrl-gesture-sensitivity"
            type="range"
            className="studio-slider"
            min={0.25}
            max={2.0}
            step={0.05}
            value={gestureConfig.sensitivity}
            disabled={!gestureConfig.enabled}
            onChange={(event) =>
              onUpdateGestureConfig({
                sensitivity: Number(event.target.value),
              })
            }
          />

          <div className="control-header" style={{ marginTop: 4 }}>
            <label htmlFor="ctrl-gesture-smoothing" className="control-label">
              Gesture Smoothing
            </label>
            <span className="control-value">
              {Math.round(gestureConfig.smoothing * 100)}%
            </span>
          </div>
          <input
            id="ctrl-gesture-smoothing"
            type="range"
            className="studio-slider"
            min={0}
            max={0.85}
            step={0.05}
            value={gestureConfig.smoothing}
            disabled={!gestureConfig.enabled}
            onChange={(event) =>
              onUpdateGestureConfig({ smoothing: Number(event.target.value) })
            }
          />
        </div>

        {/* Primary Hand Preference & Formation Switching */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Primary Hand Preference</span>
            <span className="phase-badge phase-badge--ready">2-Hand Ready</span>
          </div>
          <div
            className="segmented-three-group"
            role="group"
            aria-label="Primary hand preference"
          >
            {HAND_PREFERENCE_OPTIONS.map((opt) => {
              const isActive = gestureConfig.primaryHandPreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`facing-toggle-btn ${
                    isActive ? 'facing-toggle-btn--active' : ''
                  }`}
                  onClick={() =>
                    onUpdateGestureConfig({ primaryHandPreference: opt.id })
                  }
                  disabled={!gestureConfig.enabled}
                  aria-pressed={isActive}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="control-header" style={{ marginTop: 6 }}>
            <span className="control-label">Two-Fingers Formation Switch</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                gestureConfig.formationSwitchingEnabled
                  ? 'toggle-pill-btn--on'
                  : ''
              }`}
              onClick={() =>
                onUpdateGestureConfig({
                  formationSwitchingEnabled:
                    !gestureConfig.formationSwitchingEnabled,
                })
              }
              disabled={!gestureConfig.enabled}
              aria-pressed={gestureConfig.formationSwitchingEnabled}
            >
              {gestureConfig.formationSwitchingEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="control-header">
            <label htmlFor="ctrl-switch-cooldown" className="control-label">
              Switch Cooldown
            </label>
            <span className="control-value">
              {gestureConfig.formationSwitchCooldownMs} ms
            </span>
          </div>
          <input
            id="ctrl-switch-cooldown"
            type="range"
            className="studio-slider"
            min={500}
            max={2500}
            step={100}
            value={gestureConfig.formationSwitchCooldownMs}
            disabled={
              !gestureConfig.enabled || !gestureConfig.formationSwitchingEnabled
            }
            onChange={(event) =>
              onUpdateGestureConfig({
                formationSwitchCooldownMs: Number(event.target.value),
              })
            }
          />
        </div>

        {/* Phase 5: Advanced Effects */}
        <div className="panel-section-divider">
          <Sparkles size={14} color="#fbbf24" aria-hidden="true" />
          <span>Advanced Effects</span>
        </div>

        {/* 1. Gesture Color Reactions */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Gesture Color Reactions</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                effectsConfig.colorReactions.enabled
                  ? 'toggle-pill-btn--on'
                  : ''
              }`}
              onClick={() =>
                onUpdateEffectsConfig({
                  colorReactions: {
                    ...effectsConfig.colorReactions,
                    enabled: !effectsConfig.colorReactions.enabled,
                  },
                })
              }
              aria-pressed={effectsConfig.colorReactions.enabled}
            >
              {effectsConfig.colorReactions.enabled ? 'On' : 'Off'}
            </button>
          </div>
          <span className="panel-description" style={{ margin: 0 }}>
            Smoothly transitions particle tint per gesture; restores default
            color on Neutral.
          </span>
        </div>

        {/* 2. Particle Trails */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Particle Trails</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                effectsConfig.trails.enabled ? 'toggle-pill-btn--on' : ''
              }`}
              onClick={() =>
                onUpdateEffectsConfig({
                  trails: {
                    ...effectsConfig.trails,
                    enabled: !effectsConfig.trails.enabled,
                  },
                })
              }
              aria-pressed={effectsConfig.trails.enabled}
            >
              {effectsConfig.trails.enabled ? 'On' : 'Off'}
            </button>
          </div>
          <div className="control-header">
            <label htmlFor="ctrl-trail-intensity" className="control-label">
              Trail Intensity
            </label>
            <span className="control-value">
              {Math.round(effectsConfig.trails.intensity * 100)}%
            </span>
          </div>
          <input
            id="ctrl-trail-intensity"
            type="range"
            className="studio-slider"
            min={0.1}
            max={1.5}
            step={0.05}
            value={effectsConfig.trails.intensity}
            disabled={!effectsConfig.trails.enabled}
            onChange={(event) =>
              onUpdateEffectsConfig({
                trails: {
                  ...effectsConfig.trails,
                  intensity: Number(event.target.value),
                },
              })
            }
          />
        </div>

        {/* 3. Gesture Explosion */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Gesture Explosion</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                effectsConfig.explosion.enabled ? 'toggle-pill-btn--on' : ''
              }`}
              onClick={() =>
                onUpdateEffectsConfig({
                  explosion: {
                    ...effectsConfig.explosion,
                    enabled: !effectsConfig.explosion.enabled,
                  },
                })
              }
              aria-pressed={effectsConfig.explosion.enabled}
            >
              {effectsConfig.explosion.enabled ? 'On' : 'Off'}
            </button>
          </div>
          <div className="control-header">
            <label htmlFor="ctrl-explosion-intensity" className="control-label">
              Explosion Intensity
            </label>
            <span className="control-value">
              {effectsConfig.explosion.intensity.toFixed(2)}x
            </span>
          </div>
          <input
            id="ctrl-explosion-intensity"
            type="range"
            className="studio-slider"
            min={0.3}
            max={2.0}
            step={0.05}
            value={effectsConfig.explosion.intensity}
            disabled={!effectsConfig.explosion.enabled}
            onChange={(event) =>
              onUpdateEffectsConfig({
                explosion: {
                  ...effectsConfig.explosion,
                  intensity: Number(event.target.value),
                },
              })
            }
          />
          <div className="control-header">
            <label htmlFor="ctrl-explosion-cooldown" className="control-label">
              Explosion Cooldown
            </label>
            <span className="control-value">
              {effectsConfig.explosion.cooldownMs} ms
            </span>
          </div>
          <input
            id="ctrl-explosion-cooldown"
            type="range"
            className="studio-slider"
            min={600}
            max={3500}
            step={100}
            value={effectsConfig.explosion.cooldownMs}
            disabled={!effectsConfig.explosion.enabled}
            onChange={(event) =>
              onUpdateEffectsConfig({
                explosion: {
                  ...effectsConfig.explosion,
                  cooldownMs: Number(event.target.value),
                },
              })
            }
          />
        </div>

        {/* 4. Pinch Particle Size */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Pinch Particle Size</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                effectsConfig.pinchSize.enabled ? 'toggle-pill-btn--on' : ''
              }`}
              onClick={() =>
                onUpdateEffectsConfig({
                  pinchSize: {
                    ...effectsConfig.pinchSize,
                    enabled: !effectsConfig.pinchSize.enabled,
                  },
                })
              }
              aria-pressed={effectsConfig.pinchSize.enabled}
            >
              {effectsConfig.pinchSize.enabled ? 'On' : 'Off'}
            </button>
          </div>
          <div className="control-header">
            <label htmlFor="ctrl-pinch-size-sens" className="control-label">
              Pinch Size Sensitivity
            </label>
            <span className="control-value">
              {effectsConfig.pinchSize.sensitivity.toFixed(2)}x
            </span>
          </div>
          <input
            id="ctrl-pinch-size-sens"
            type="range"
            className="studio-slider"
            min={0.25}
            max={2.0}
            step={0.05}
            value={effectsConfig.pinchSize.sensitivity}
            disabled={!effectsConfig.pinchSize.enabled}
            onChange={(event) =>
              onUpdateEffectsConfig({
                pinchSize: {
                  ...effectsConfig.pinchSize,
                  sensitivity: Number(event.target.value),
                },
              })
            }
          />
        </div>

        {/* 5. Two-Hand Expansion */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Two-Hand Expansion</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                effectsConfig.twoHandExpansion.enabled
                  ? 'toggle-pill-btn--on'
                  : ''
              }`}
              onClick={() =>
                onUpdateEffectsConfig({
                  twoHandExpansion: {
                    ...effectsConfig.twoHandExpansion,
                    enabled: !effectsConfig.twoHandExpansion.enabled,
                  },
                })
              }
              aria-pressed={effectsConfig.twoHandExpansion.enabled}
            >
              {effectsConfig.twoHandExpansion.enabled ? 'On' : 'Off'}
            </button>
          </div>
          <div className="control-header">
            <label htmlFor="ctrl-twohand-sens" className="control-label">
              Expansion Sensitivity
            </label>
            <span className="control-value">
              {effectsConfig.twoHandExpansion.sensitivity.toFixed(2)}x
            </span>
          </div>
          <input
            id="ctrl-twohand-sens"
            type="range"
            className="studio-slider"
            min={0.25}
            max={2.5}
            step={0.05}
            value={effectsConfig.twoHandExpansion.sensitivity}
            disabled={!effectsConfig.twoHandExpansion.enabled}
            onChange={(event) =>
              onUpdateEffectsConfig({
                twoHandExpansion: {
                  ...effectsConfig.twoHandExpansion,
                  sensitivity: Number(event.target.value),
                },
              })
            }
          />
        </div>

        {/* 6. Ambient Background Effects */}
        <div className="control-block">
          <div className="control-header">
            <span className="control-label">Ambient Background Effects</span>
            <button
              type="button"
              className={`toggle-pill-btn ${
                effectsConfig.ambient.enabled ? 'toggle-pill-btn--on' : ''
              }`}
              onClick={() =>
                onUpdateEffectsConfig({
                  ambient: {
                    ...effectsConfig.ambient,
                    enabled: !effectsConfig.ambient.enabled,
                  },
                })
              }
              aria-pressed={effectsConfig.ambient.enabled}
            >
              {effectsConfig.ambient.enabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="control-header">
            <label htmlFor="ctrl-ambient-glow" className="control-label">
              Ambient Glow Intensity
            </label>
            <span className="control-value">
              {Math.round(effectsConfig.ambient.glowIntensity * 100)}%
            </span>
          </div>
          <input
            id="ctrl-ambient-glow"
            type="range"
            className="studio-slider"
            min={0}
            max={1.5}
            step={0.05}
            value={effectsConfig.ambient.glowIntensity}
            disabled={!effectsConfig.ambient.enabled}
            onChange={(event) =>
              onUpdateEffectsConfig({
                ambient: {
                  ...effectsConfig.ambient,
                  glowIntensity: Number(event.target.value),
                },
              })
            }
          />

          <div className="facing-toggle-group" style={{ marginTop: 4 }}>
            <button
              type="button"
              className={`facing-toggle-btn ${
                effectsConfig.ambient.backgroundParticlesEnabled
                  ? 'facing-toggle-btn--active'
                  : ''
              }`}
              disabled={!effectsConfig.ambient.enabled}
              onClick={() =>
                onUpdateEffectsConfig({
                  ambient: {
                    ...effectsConfig.ambient,
                    backgroundParticlesEnabled:
                      !effectsConfig.ambient.backgroundParticlesEnabled,
                  },
                })
              }
              aria-pressed={effectsConfig.ambient.backgroundParticlesEnabled}
            >
              Ambient Dust
            </button>
            <button
              type="button"
              className={`facing-toggle-btn ${
                effectsConfig.ambient.vignetteEnabled
                  ? 'facing-toggle-btn--active'
                  : ''
              }`}
              disabled={!effectsConfig.ambient.enabled}
              onClick={() =>
                onUpdateEffectsConfig({
                  ambient: {
                    ...effectsConfig.ambient,
                    vignetteEnabled: !effectsConfig.ambient.vignetteEnabled,
                  },
                })
              }
              aria-pressed={effectsConfig.ambient.vignetteEnabled}
            >
              Vignette
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
