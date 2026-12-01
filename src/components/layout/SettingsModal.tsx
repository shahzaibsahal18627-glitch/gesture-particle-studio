import { useEffect, useState } from 'react';
import {
  Compass,
  Hand,
  Keyboard,
  Layers,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CameraDeviceOption } from '../../camera/CameraTypes';
import { APP_NAME, APP_VERSION } from '../../constants/defaults';
import { PARTICLE_PRESETS } from '../../constants/presets';
import type { GestureProfileId } from '../../gestures/GestureProfileTypes';
import type { PerformanceQuality, UserPreferences } from '../../types/preferences';
import type { PresetId } from '../../types/studio';

interface SettingsModalProps {
  isOpen: boolean;
  preferences: UserPreferences;
  cameraDevices: readonly CameraDeviceOption[];
  isCalibrationEnabled: boolean;
  customPresetCount: number;
  onUpdatePreferences: (partial: Partial<UserPreferences>) => void;
  onRestartTutorial: () => void;
  onOpenWelcome: () => void;
  onOpenCalibration: () => void;
  onOpenShortcuts: () => void;
  onResetSettings: () => void;
  onResetPreferences: () => void;
  onClearSavedPresets: () => void;
  onClose: () => void;
}

const PROFILE_OPTIONS: ReadonlyArray<{
  value: GestureProfileId;
  label: string;
}> = [
  { value: 'classic', label: 'Classic Control' },
  { value: 'creative', label: 'Creative Flow' },
  { value: 'cinematic', label: 'Cinematic Slow' },
  { value: 'custom', label: 'Custom Mapping' },
];

const QUALITY_OPTIONS: ReadonlyArray<{
  value: PerformanceQuality;
  label: string;
}> = [
  { value: 'auto', label: 'Auto Adaptive' },
  { value: 'low', label: 'Low (Battery / Mobile)' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'high', label: 'High (Retina / Desktop GPU)' },
];

export function SettingsModal({
  isOpen,
  preferences,
  cameraDevices,
  isCalibrationEnabled,
  customPresetCount,
  onUpdatePreferences,
  onRestartTutorial,
  onOpenWelcome,
  onOpenCalibration,
  onOpenShortcuts,
  onResetSettings,
  onResetPreferences,
  onClearSavedPresets,
  onClose,
}: SettingsModalProps) {
  const [confirmClearPresets, setConfirmClearPresets] =
    useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setConfirmClearPresets(false);
          onClose();
        }
      }}
    >
      <section
        className="studio-modal gps-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-settings-modal-title"
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-emblem" aria-hidden="true">
              <Sparkles size={16} />
            </div>
            <div>
              <h2 id="studio-settings-modal-title" className="modal-title">
                Studio Preferences &amp; Tools
              </h2>
              <span className="brand-subtitle">
                {APP_NAME} · {APP_VERSION}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setConfirmClearPresets(false);
              onClose();
            }}
            aria-label="Close studio settings dialog"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="gps-settings-sections">
          {/* Quick Actions */}
          <div className="gps-settings-card">
            <h3 className="gps-settings-heading">Onboarding &amp; Calibration</h3>
            <div className="gps-settings-action-grid">
              <button
                type="button"
                className="gps-btn-secondary"
                onClick={() => {
                  onClose();
                  onRestartTutorial();
                }}
              >
                <Compass size={14} />
                <span>Restart Tutorial</span>
              </button>

              <button
                type="button"
                className="gps-btn-secondary"
                onClick={() => {
                  onClose();
                  onOpenWelcome();
                }}
              >
                <Sparkles size={14} />
                <span>Show Welcome</span>
              </button>

              <button
                type="button"
                className="gps-btn-secondary"
                onClick={() => {
                  onClose();
                  onOpenCalibration();
                }}
              >
                <Hand size={14} />
                <span>
                  {isCalibrationEnabled
                    ? 'Recalibrate Gestures'
                    : 'Calibrate Gestures'}
                </span>
              </button>

              <button
                type="button"
                className="gps-btn-secondary"
                onClick={() => {
                  onClose();
                  onOpenShortcuts();
                }}
              >
                <Keyboard size={14} />
                <span>Keyboard Shortcuts</span>
              </button>
            </div>
          </div>

          {/* Startup & Defaults */}
          <div className="gps-settings-card">
            <h3 className="gps-settings-heading">Defaults &amp; Performance</h3>

            <div className="gps-settings-fields">
              <label className="gps-field-row">
                <span>Performance Quality</span>
                <select
                  className="gps-select"
                  value={preferences.performanceQuality}
                  onChange={(event) =>
                    onUpdatePreferences({
                      performanceQuality: event.target.value as PerformanceQuality,
                    })
                  }
                >
                  {QUALITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="gps-field-row">
                <span>Default Formation</span>
                <select
                  className="gps-select"
                  value={preferences.defaultPresetId}
                  onChange={(event) =>
                    onUpdatePreferences({
                      defaultPresetId: event.target.value as PresetId,
                    })
                  }
                >
                  {PARTICLE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="gps-field-row">
                <span>Default Interaction Profile</span>
                <select
                  className="gps-select"
                  value={preferences.defaultProfileId}
                  onChange={(event) =>
                    onUpdatePreferences({
                      defaultProfileId: event.target.value as GestureProfileId,
                    })
                  }
                >
                  {PROFILE_OPTIONS.map((profile) => (
                    <option key={profile.value} value={profile.value}>
                      {profile.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="gps-field-row">
                <span>Preferred Camera</span>
                <select
                  className="gps-select"
                  value={preferences.defaultCameraDeviceId ?? ''}
                  onChange={(event) =>
                    onUpdatePreferences({
                      defaultCameraDeviceId: event.target.value || null,
                    })
                  }
                >
                  <option value="">Auto / Browser Default</option>
                  {cameraDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Accessibility & Presentation */}
          <div className="gps-settings-card">
            <h3 className="gps-settings-heading">
              Accessibility &amp; Startup Behavior
            </h3>

            <label className="gps-toggle-row">
              <span>Show welcome screen on startup</span>
              <input
                type="checkbox"
                checked={preferences.showWelcome}
                onChange={(event) =>
                  onUpdatePreferences({ showWelcome: event.target.checked })
                }
              />
            </label>

            <label className="gps-toggle-row">
              <span>Reduced motion UI transitions</span>
              <input
                type="checkbox"
                checked={preferences.reducedMotion}
                onChange={(event) =>
                  onUpdatePreferences({ reducedMotion: event.target.checked })
                }
              />
            </label>

            <label className="gps-toggle-row">
              <span>Show FPS counter in Presentation Mode</span>
              <input
                type="checkbox"
                checked={preferences.showPresentationFps}
                onChange={(event) =>
                  onUpdatePreferences({
                    showPresentationFps: event.target.checked,
                  })
                }
              />
            </label>
          </div>

          {/* Storage & Reset */}
          <div className="gps-settings-card">
            <h3 className="gps-settings-heading">Data &amp; Recovery</h3>

            <div className="gps-settings-reset-row">
              {!confirmClearPresets ? (
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={customPresetCount === 0}
                  onClick={() => setConfirmClearPresets(true)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>
                    Clear Saved Presets ({customPresetCount})
                  </span>
                </button>
              ) : (
                <div className="gps-confirm-group">
                  <span>Delete {customPresetCount} custom preset(s)?</span>
                  <button
                    type="button"
                    className="gps-mini-btn gps-mini-btn--danger"
                    onClick={() => {
                      onClearSavedPresets();
                      setConfirmClearPresets(false);
                    }}
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    className="gps-mini-btn"
                    onClick={() => setConfirmClearPresets(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}

              <button
                type="button"
                className="secondary-btn"
                onClick={onResetPreferences}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset Preferences</span>
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 14,
          }}
        >
          <button
            type="button"
            className="secondary-btn"
            onClick={onResetSettings}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset Particle &amp; Gesture Controls</span>
          </button>

          <button
            type="button"
            className="icon-btn icon-btn--accent"
            onClick={() => {
              setConfirmClearPresets(false);
              onClose();
            }}
          >
            <Layers size={15} aria-hidden="true" />
            <span>Return to Studio</span>
          </button>
        </div>
      </section>
    </div>
  );
}
