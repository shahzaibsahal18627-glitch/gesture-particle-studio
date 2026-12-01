import { useState } from 'react';
import {
  Activity,
  Bug,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Hand,
  Power,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { CameraConnectionState } from '../../camera/CameraTypes';
import { SUPPORTED_GESTURES } from '../../constants/gestures';
import { GESTURE_LABELS } from '../../gestures/GestureConfig';
import {
  BUILTIN_GESTURE_PROFILES,
  FINGER_ACTION_LABELS,
  MOVEMENT_ACTION_LABELS,
} from '../../gestures/GestureProfiles';
import type {
  FingerGestureAction,
  GestureProfileId,
  GestureProfileMappings,
  HandMovementAction,
} from '../../gestures/GestureProfileTypes';
import type {
  ActiveHandSelection,
  GestureConfig,
  GestureTelemetry,
} from '../../gestures/GestureTypes';
import type { ParticleEffectsBridge } from '../../gestures/useGestureControl';
import type { InteractionMode } from '../../types/engine';
import type { EngineStatus } from '../../types/studio';
import type { HandTrackingStatus } from '../../vision/HandLandmarkTypes';
import { GestureCard } from './GestureCard';

interface GesturePanelProps {
  telemetry: GestureTelemetry;
  gestureConfig: GestureConfig;
  handTrackingStatus: HandTrackingStatus;
  cameraState: CameraConnectionState;
  detectedHands: number;
  engineStatus: EngineStatus;
  particleBridge: ParticleEffectsBridge;
  activeProfileId: GestureProfileId;
  activeProfileMappings: GestureProfileMappings;
  onUpdateGestureConfig: (partial: Partial<GestureConfig>) => void;
  onSelectProfile: (profileId: GestureProfileId) => void;
  onUpdateCustomMapping: <K extends keyof GestureProfileMappings>(
    gestureKey: K,
    action: GestureProfileMappings[K],
  ) => void;
  onResetProfile: () => void;
  isCalibrationEnabled: boolean;
  onOpenCalibration: () => void;
}

const PROFILE_TABS: readonly { id: GestureProfileId; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'creative', label: 'Creative' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'custom', label: 'Custom' },
];

const FINGER_ACTION_OPTIONS = Object.entries(FINGER_ACTION_LABELS) as [
  FingerGestureAction,
  string,
][];

const MOVEMENT_ACTION_OPTIONS = Object.entries(MOVEMENT_ACTION_LABELS) as [
  HandMovementAction,
  string,
][];

const EXPECTED_MODE_UNIFORM: Record<InteractionMode, number> = {
  none: 0,
  attract: 1,
  repel: 2,
  orbit: 3,
};

function formatActiveHand(hand: ActiveHandSelection): string {
  switch (hand) {
    case 'left':
      return 'Left';
    case 'right':
      return 'Right';
    case 'both':
      return 'Both';
    case 'none':
      return 'None';
  }
}

function formatTrackingStatus(status: HandTrackingStatus): string {
  switch (status) {
    case 'tracking':
      return 'Tracking Active';
    case 'no-hand':
      return 'Scanning';
    case 'loading-model':
      return 'Loading Model';
    case 'ready':
      return 'Model Ready';
    case 'error':
      return 'Tracking Error';
    case 'offline':
      return 'Camera Offline';
  }
}

function formatTimestamp(timestampMs: number | null): string {
  if (timestampMs === null) {
    return '--';
  }
  const date = new Date(timestampMs);
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function GesturePanel({
  telemetry,
  gestureConfig,
  handTrackingStatus,
  cameraState,
  detectedHands,
  engineStatus,
  particleBridge,
  activeProfileId,
  activeProfileMappings,
  onUpdateGestureConfig,
  onSelectProfile,
  onUpdateCustomMapping,
  onResetProfile,
  isCalibrationEnabled,
  onOpenCalibration,
}: GesturePanelProps) {
  const [debugOpen, setDebugOpen] = useState(true);
  const [devTestReport, setDevTestReport] = useState<string | null>(null);

  const strengthPercent = Math.min(
    100,
    Math.round((telemetry.interactionStrength / 2.5) * 100),
  );

  const { activeEffects, classifierDiagnostics, stabilization } = telemetry;
  const coordsLabel = telemetry.handPosition
    ? `${telemetry.handPosition.x.toFixed(2)}, ${telemetry.handPosition.y.toFixed(2)}`
    : '--';

  const fingerFlagSummary = [
    `T:${classifierDiagnostics.fingerStates.thumb ? '1' : '0'}`,
    `I:${classifierDiagnostics.fingerStates.index ? '1' : '0'}`,
    `M:${classifierDiagnostics.fingerStates.middle ? '1' : '0'}`,
    `R:${classifierDiagnostics.fingerStates.ring ? '1' : '0'}`,
    `P:${classifierDiagnostics.fingerStates.pinky ? '1' : '0'}`,
  ].join(' ');

  const ratiosSummary =
    classifierDiagnostics.landmarkCount >= 21
      ? `${classifierDiagnostics.fingerExtensionRatios.index.toFixed(2)} / ${classifierDiagnostics.fingerExtensionRatios.middle.toFixed(2)} / ${classifierDiagnostics.fingerExtensionRatios.ring.toFixed(2)} / ${classifierDiagnostics.fingerExtensionRatios.pinky.toFixed(2)}`
      : '--';

  const runDevInteractionTest = (mode: InteractionMode) => {
    if (mode === 'none') {
      particleBridge.clearInteraction();
    } else {
      particleBridge.setInteractionMode(mode);
      particleBridge.setInteractionPosition(0.35, 0.25);
      particleBridge.setInteractionStrength(1.65);
    }

    const verified = particleBridge.getInteractionDebugState();
    const expectedUniform = EXPECTED_MODE_UNIFORM[mode];
    const accepted =
      verified.engineReady &&
      verified.uniformMode === expectedUniform &&
      (mode === 'none'
        ? verified.uniformStrength === 0
        : verified.uniformStrength > 0);

    setDevTestReport(
      `${mode.toUpperCase()}: ${accepted ? 'Accepted' : 'Rejected'} (uMode=${verified.uniformMode}, uStr=${verified.uniformStrength.toFixed(2)})`,
    );
  };

  return (
    <section className="panel-section" aria-labelledby="gesture-panel-title">
      <div className="panel-header">
        <div>
          <h2 id="gesture-panel-title" className="panel-title">
            Gesture Controls
          </h2>
          <p className="panel-description">
            Real-time gesture classification, interaction profiles, and live
            visual reactions.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="gps-mini-btn"
            onClick={onOpenCalibration}
            title="Open Gesture Calibration Wizard"
          >
            <Sliders size={12} aria-hidden="true" />
            <span>{isCalibrationEnabled ? 'Calibrated' : 'Calibrate'}</span>
          </button>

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
            <Power size={13} aria-hidden="true" />
            <span>{gestureConfig.enabled ? 'Enabled' : 'Disabled'}</span>
          </button>
        </div>
      </div>

      {/* Live Gesture Status Card */}
      <div className="studio-card" aria-label="Live gesture status">
        <div className="control-header" style={{ marginBottom: 10 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            <Activity size={14} color="#fbbf24" aria-hidden="true" />
            <span>Live Gesture Status</span>
          </span>
          <span
            className={`phase-badge ${
              telemetry.interactionMode !== 'none'
                ? 'phase-badge--ready'
                : 'phase-badge--pending'
            }`}
          >
            {formatTrackingStatus(handTrackingStatus)}
          </span>
        </div>

        <div className="telemetry-grid">
          <div className="telemetry-cell">
            <span className="telemetry-label">Detected Gesture</span>
            <strong className="telemetry-value">
              {GESTURE_LABELS[telemetry.detectedGesture]}
            </strong>
          </div>

          <div className="telemetry-cell">
            <span className="telemetry-label">Active Hand</span>
            <strong className="telemetry-value">
              {formatActiveHand(telemetry.activeHand)}
            </strong>
          </div>

          <div className="telemetry-cell">
            <span className="telemetry-label">Confidence</span>
            <strong className="telemetry-value">
              {telemetry.confidence > 0
                ? `${Math.round(telemetry.confidence * 100)}%`
                : '--'}
            </strong>
          </div>

          <div className="telemetry-cell">
            <span className="telemetry-label">Interaction Mode</span>
            <strong className="telemetry-value">
              {telemetry.interactionMode}
            </strong>
          </div>
        </div>

        <div className="strength-meter-block">
          <div className="control-header">
            <span className="telemetry-label">Interaction Strength</span>
            <span className="control-value">
              {telemetry.interactionStrength.toFixed(2)}
            </span>
          </div>
          <div className="strength-meter-track" aria-hidden="true">
            <div
              className="strength-meter-fill"
              style={{ width: `${strengthPercent}%` }}
            />
          </div>
        </div>

        {/* Live Visual Effects Status */}
        <div className="effects-status-row" aria-label="Active visual effects">
          <span
            className={`effect-status-chip ${
              activeEffects.colorActive ? 'effect-status-chip--on' : ''
            }`}
          >
            <Sparkles size={11} aria-hidden="true" />
            <span>
              Color{' '}
              {activeEffects.activeColorHex
                ? activeEffects.activeColorHex.toUpperCase()
                : 'Default'}
            </span>
          </span>

          <span
            className={`effect-status-chip ${
              activeEffects.trailsActive ? 'effect-status-chip--on' : ''
            }`}
          >
            <span>Trails {activeEffects.trailsActive ? 'On' : 'Idle'}</span>
          </span>

          <span
            className={`effect-status-chip ${
              activeEffects.pinchSizeActive ? 'effect-status-chip--on' : ''
            }`}
          >
            <span>
              Size{' '}
              {activeEffects.pinchParticleSize !== null
                ? `${activeEffects.pinchParticleSize.toFixed(1)}px`
                : 'Default'}
            </span>
          </span>

          <span
            className={`effect-status-chip ${
              activeEffects.twoHandExpansionActive
                ? 'effect-status-chip--on'
                : ''
            }`}
          >
            <span>Scale {activeEffects.expansionFactor.toFixed(2)}x</span>
          </span>
        </div>

        <div className="gesture-live-footer">
          <span>{telemetry.statusMessage}</span>
          {activeEffects.explosionCooldownRemainingMs > 0 ? (
            <span className="phase-badge phase-badge--coming">
              Burst CD{' '}
              {(activeEffects.explosionCooldownRemainingMs / 1000).toFixed(1)}s
            </span>
          ) : telemetry.formationCooldownRemainingMs > 0 ? (
            <span className="phase-badge phase-badge--coming">
              Switch CD{' '}
              {(telemetry.formationCooldownRemainingMs / 1000).toFixed(1)}s
            </span>
          ) : null}
        </div>
      </div>

      {/* Compact Live Gesture Debug Panel */}
      <div
        className="studio-card gesture-debug-card"
        aria-label="Gesture Debug diagnostics"
      >
        <button
          type="button"
          className="debug-collapse-header"
          onClick={() => setDebugOpen((prev) => !prev)}
          aria-expanded={debugOpen}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.79rem',
              fontWeight: 600,
            }}
          >
            <Bug size={14} color="#fbbf24" aria-hidden="true" />
            <span>Gesture Debug</span>
          </span>
          {debugOpen ? (
            <ChevronUp size={15} aria-hidden="true" />
          ) : (
            <ChevronDown size={15} aria-hidden="true" />
          )}
        </button>

        {debugOpen ? (
          <>
            <div className="debug-kv-grid">
              <div className="debug-kv-row">
                <span>Camera / Tracking</span>
                <strong>
                  {cameraState} · {handTrackingStatus}
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Hands / Landmarks</span>
                <strong>
                  {detectedHands}H · {classifierDiagnostics.landmarkCount} pts
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Video / Aspect</span>
                <strong>
                  {classifierDiagnostics.videoWidth > 0
                    ? `${classifierDiagnostics.videoWidth}×${classifierDiagnostics.videoHeight} (${classifierDiagnostics.aspectRatio.toFixed(2)})`
                    : '--'}
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Controller / Sub</span>
                <strong>
                  {gestureConfig.enabled ? 'On' : 'Off'} ·{' '}
                  {telemetry.subscriptionActive ? 'Sub' : 'Idle'} (
                  {telemetry.framesReceivedCount})
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Fingers (T/I/M/R/P)</span>
                <strong>{fingerFlagSummary}</strong>
              </div>
              <div className="debug-kv-row">
                <span>Pinch Dist (Norm)</span>
                <strong>
                  {classifierDiagnostics.landmarkCount >= 21
                    ? classifierDiagnostics.thumbIndexDistance.toFixed(3)
                    : '--'}
                </strong>
              </div>
              <div className="debug-kv-row debug-kv-row--wide">
                <span>Extension Ratios (I / M / R / P)</span>
                <strong>{ratiosSummary}</strong>
              </div>
              <div className="debug-kv-row">
                <span>Raw Classification</span>
                <strong>
                  {GESTURE_LABELS[telemetry.rawGesture]} (
                  {Math.round(telemetry.rawConfidence * 100)}%)
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Smoothed / Stabilizer</span>
                <strong>
                  {GESTURE_LABELS[telemetry.detectedGesture]} (
                  {stabilization.frames}/{stabilization.required})
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Mode / Strength</span>
                <strong>
                  {telemetry.interactionMode} ·{' '}
                  {telemetry.interactionStrength.toFixed(2)}
                </strong>
              </div>
              <div className="debug-kv-row">
                <span>Coords (X, Y)</span>
                <strong>{coordsLabel}</strong>
              </div>
              <div className="debug-kv-row">
                <span>Event Timestamp</span>
                <strong>{formatTimestamp(telemetry.lastFrameReceivedAt)}</strong>
              </div>
              <div className="debug-kv-row">
                <span>Engine / Last Applied</span>
                <strong>
                  {engineStatus} ·{' '}
                  {formatTimestamp(telemetry.lastInteractionUpdatedAt)}
                </strong>
              </div>
            </div>

            {import.meta.env.DEV ? (
              <div className="dev-test-block">
                <div className="control-header" style={{ marginBottom: 6 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: '0.73rem',
                      fontWeight: 600,
                      color: '#fcd34d',
                    }}
                  >
                    <FlaskConical size={12} aria-hidden="true" />
                    <span>Test Particle Interaction (Dev)</span>
                  </span>
                </div>
                <div className="dev-test-btn-grid">
                  <button
                    type="button"
                    className="count-quick-btn"
                    onClick={() => runDevInteractionTest('repel')}
                  >
                    Repel
                  </button>
                  <button
                    type="button"
                    className="count-quick-btn"
                    onClick={() => runDevInteractionTest('attract')}
                  >
                    Attract
                  </button>
                  <button
                    type="button"
                    className="count-quick-btn"
                    onClick={() => runDevInteractionTest('orbit')}
                  >
                    Orbit
                  </button>
                  <button
                    type="button"
                    className="count-quick-btn"
                    onClick={() => runDevInteractionTest('none')}
                  >
                    Clear
                  </button>
                </div>
                {devTestReport ? (
                  <div className="dev-test-result" role="status">
                    {devTestReport}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      {/* Interaction Profiles */}
      <div className="studio-card" aria-label="Interaction Profiles">
        <div className="control-header" style={{ marginBottom: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            <Sliders size={14} color="#fbbf24" aria-hidden="true" />
            <span>Interaction Profiles</span>
          </span>
          <button
            type="button"
            className="text-action-btn"
            onClick={onResetProfile}
            title="Reset profile to defaults"
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div
          className="profile-tab-grid"
          role="group"
          aria-label="Select gesture profile"
        >
          {PROFILE_TABS.map((tab) => {
            const isSelected = activeProfileId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`facing-toggle-btn ${
                  isSelected ? 'facing-toggle-btn--active' : ''
                }`}
                onClick={() => onSelectProfile(tab.id)}
                aria-pressed={isSelected}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p
          className="panel-description"
          style={{ marginTop: 8, marginBottom: 10 }}
        >
          {activeProfileId === 'custom'
            ? 'Custom mappings persisted locally in your browser.'
            : BUILTIN_GESTURE_PROFILES[activeProfileId].description}
        </p>

        <div className="profile-mapping-editor">
          {(
            ['open-palm', 'closed-fist', 'pinch', 'two-fingers'] as const
          ).map((gestureKey) => (
            <div key={gestureKey} className="mapping-row">
              <label
                htmlFor={`map-${gestureKey}`}
                className="mapping-row-label"
              >
                {GESTURE_LABELS[gestureKey]}
              </label>
              <select
                id={`map-${gestureKey}`}
                className="studio-select studio-select--compact studio-select--active"
                value={activeProfileMappings[gestureKey]}
                onChange={(event) =>
                  onUpdateCustomMapping(
                    gestureKey,
                    event.target.value as FingerGestureAction,
                  )
                }
              >
                {FINGER_ACTION_OPTIONS.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <div className="mapping-row">
            <label htmlFor="map-hand-movement" className="mapping-row-label">
              Hand Movement
            </label>
            <select
              id="map-hand-movement"
              className="studio-select studio-select--compact studio-select--active"
              value={activeProfileMappings['hand-movement']}
              onChange={(event) =>
                onUpdateCustomMapping(
                  'hand-movement',
                  event.target.value as HandMovementAction,
                )
              }
            >
              {MOVEMENT_ACTION_OPTIONS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Active Profile Mapping Cards */}
      <div className="studio-card">
        <div className="control-header" style={{ marginBottom: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.79rem',
              fontWeight: 600,
            }}
          >
            <Hand size={14} color="#f59e0b" aria-hidden="true" />
            <span>Active Gesture Guide</span>
          </span>
          <span className="phase-badge phase-badge--ready">
            {PROFILE_TABS.find((p) => p.id === activeProfileId)?.label}
          </span>
        </div>

        <div className="gesture-list">
          {SUPPORTED_GESTURES.map((gesture) => {
            const isActive =
              gestureConfig.enabled &&
              (gesture.id === telemetry.detectedGesture ||
                (gesture.id === 'hand-movement' &&
                  telemetry.activeHand !== 'none'));

            const mappedActionLabel =
              gesture.id === 'hand-movement'
                ? MOVEMENT_ACTION_LABELS[activeProfileMappings['hand-movement']]
                : FINGER_ACTION_LABELS[activeProfileMappings[gesture.id]];

            return (
              <GestureCard
                key={gesture.id}
                gesture={{
                  ...gesture,
                  particleAction: mappedActionLabel,
                }}
                isActive={isActive}
                isDisabled={!gestureConfig.enabled}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
