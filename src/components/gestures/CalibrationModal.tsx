import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Hand,
  RotateCcw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import type { CameraConnectionState } from '../../camera/CameraTypes';
import {
  calibrateStepFromSamples,
  createDefaultGestureCalibration,
  validateCalibrationData,
  type CalibrationStepId,
  type GestureCalibrationData,
} from '../../gestures/GestureCalibration';
import type {
  HandLandmarkPoint,
  HandTrackingAPI,
  HandTrackingStatus,
} from '../../vision/HandLandmarkTypes';

interface CalibrationStepMeta {
  id: CalibrationStepId;
  title: string;
  instruction: string;
  captureDurationMs: number;
}

const CALIBRATION_STEPS: readonly CalibrationStepMeta[] = [
  {
    id: 'open-palm',
    title: '1. Open Palm',
    instruction:
      'Hold your hand open with all five fingers spread naturally toward the camera.',
    captureDurationMs: 700,
  },
  {
    id: 'closed-fist',
    title: '2. Closed Fist',
    instruction:
      'Close your fingers into a relaxed fist facing the camera lens.',
    captureDurationMs: 700,
  },
  {
    id: 'pinch',
    title: '3. Pinch Pose',
    instruction:
      'Bring your thumb and index fingertips together as if holding a small sphere.',
    captureDurationMs: 700,
  },
  {
    id: 'two-fingers',
    title: '4. Two Fingers',
    instruction:
      'Extend your index and middle fingers in a clear V-shape while folding ring and pinky.',
    captureDurationMs: 700,
  },
  {
    id: 'hand-movement',
    title: '5. Hand Movement Sweep',
    instruction:
      'Move your open hand smoothly across your comfortable horizontal & vertical range.',
    captureDurationMs: 1600,
  },
];

interface CalibrationModalProps {
  isOpen: boolean;
  calibration: GestureCalibrationData;
  handTracking: HandTrackingAPI;
  handTrackingStatus: HandTrackingStatus;
  cameraState: CameraConnectionState;
  onSaveCalibration: (nextCalibration: GestureCalibrationData) => void;
  onResetCalibration: () => void;
  onOpenCameraPanel: () => void;
  onClose: () => void;
}

export function CalibrationModal({
  isOpen,
  calibration,
  handTracking,
  handTrackingStatus,
  cameraState,
  onSaveCalibration,
  onResetCalibration,
  onOpenCameraPanel,
  onClose,
}: CalibrationModalProps) {
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [draft, setDraft] = useState<GestureCalibrationData>(calibration);
  const [stepSummaries, setStepSummaries] = useState<
    Partial<Record<CalibrationStepId, string>>
  >({});
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [hasLiveHand, setHasLiveHand] = useState<boolean>(false);

  const sampleBufferRef = useRef<Array<readonly HandLandmarkPoint[]>>([]);
  const isCapturingRef = useRef<boolean>(false);
  const aspectRatioRef = useRef<number>(1);
  const captureTimerRef = useRef<number | null>(null);

  const { subscribeFrames } = handTracking;
  const isLiveReady =
    cameraState === 'connected' &&
    handTrackingStatus !== 'offline' &&
    handTrackingStatus !== 'error';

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
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isLiveReady) {
      return;
    }

    const unsubscribe = subscribeFrames((snapshot) => {
      aspectRatioRef.current =
        snapshot.videoWidth > 0 && snapshot.videoHeight > 0
          ? snapshot.videoWidth / snapshot.videoHeight
          : 1;

      const primary = snapshot.hands[0];
      setHasLiveHand(Boolean(primary && primary.landmarks.length >= 21));

      if (
        isCapturingRef.current &&
        primary &&
        primary.landmarks.length >= 21
      ) {
        sampleBufferRef.current.push(primary.landmarks);
      }
    });

    return () => {
      unsubscribe();
      if (captureTimerRef.current !== null) {
        window.clearTimeout(captureTimerRef.current);
        captureTimerRef.current = null;
      }
      isCapturingRef.current = false;
    };
  }, [isOpen, isLiveReady, subscribeFrames]);

  const currentStep = CALIBRATION_STEPS[stepIndex];

  const handleStartCapture = useCallback(() => {
    if (!isLiveReady || isCapturingRef.current) {
      return;
    }
    sampleBufferRef.current = [];
    isCapturingRef.current = true;
    setIsCapturing(true);
    setFeedbackError(null);

    const step = CALIBRATION_STEPS[stepIndex];
    captureTimerRef.current = window.setTimeout(() => {
      isCapturingRef.current = false;
      setIsCapturing(false);

      const outcome = calibrateStepFromSamples(
        step.id,
        sampleBufferRef.current,
        aspectRatioRef.current,
      );

      if (!outcome.ok || !outcome.patch) {
        setFeedbackError(
          outcome.reason ?? 'Could not capture a clean hand sample. Try again.',
        );
        return;
      }

      const patch = outcome.patch;
      setDraft((prev) => ({
        ...prev,
        ...patch,
        enabled: true,
        calibratedAt: new Date().toISOString(),
      }));

      if (outcome.summary) {
        setStepSummaries((prev) => ({
          ...prev,
          [step.id]: outcome.summary,
        }));
      }
    }, step.captureDurationMs);
  }, [isLiveReady, stepIndex]);

  const handleSave = () => {
    const validation = validateCalibrationData(draft);
    if (!validation.valid) {
      setFeedbackError(validation.errors[0] ?? 'Calibration thresholds invalid.');
      return;
    }
    onSaveCalibration({
      ...draft,
      calibratedAt: draft.calibratedAt ?? new Date().toISOString(),
    });
    onClose();
  };

  const handleReset = () => {
    const defaults = createDefaultGestureCalibration();
    setDraft(defaults);
    setStepSummaries({});
    setFeedbackError(null);
    onResetCalibration();
  };

  if (!isOpen) {
    return null;
  }

  const completedCount = Object.keys(stepSummaries).length;
  const validation = validateCalibrationData(draft);

  return (
    <div
      className="gps-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calibration-modal-title"
    >
      <div className="gps-modal-panel gps-calibration-modal">
        <div className="gps-modal-header">
          <div>
            <p className="gps-modal-kicker">Gesture Recognition</p>
            <h2 id="calibration-modal-title" className="gps-modal-title">
              Gesture Calibration Wizard
            </h2>
          </div>
          <button
            type="button"
            className="gps-icon-btn"
            onClick={onClose}
            aria-label="Close gesture calibration"
          >
            <X size={16} />
          </button>
        </div>

        <div className="gps-modal-body">
          <div className="gps-calib-status-row">
            <label className="gps-toggle-row">
              <span>Use Custom Calibration</span>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    enabled: event.target.checked,
                  }))
                }
              />
            </label>
            <span className="gps-status-badge gps-status-badge--active">
              {completedCount} / {CALIBRATION_STEPS.length} calibrated
            </span>
          </div>

          <div className="gps-calib-step-tabs" role="tablist">
            {CALIBRATION_STEPS.map((step, idx) => {
              const isCaptured = Boolean(stepSummaries[step.id]);
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === stepIndex}
                  className={`gps-calib-step-tab ${
                    idx === stepIndex ? 'is-active' : ''
                  } ${isCaptured ? 'is-captured' : ''}`}
                  onClick={() => {
                    setStepIndex(idx);
                    setFeedbackError(null);
                  }}
                >
                  {isCaptured && <CheckCircle2 size={12} />}
                  <span>{step.title}</span>
                </button>
              );
            })}
          </div>

          <div className="gps-calib-stage-card">
            <div className="gps-calib-stage-head">
              <div className="gps-calib-icon">
                <Hand size={22} />
              </div>
              <div>
                <h3>{currentStep.title}</h3>
                <p>{currentStep.instruction}</p>
              </div>
            </div>

            {!isLiveReady ? (
              <div className="gps-calib-camera-notice">
                <Camera size={16} />
                <div>
                  <p>
                    Start your camera to capture real hand landmarks for{' '}
                    {currentStep.title}. Calibration never opens your webcam
                    automatically.
                  </p>
                  <button
                    type="button"
                    className="gps-btn-secondary"
                    onClick={() => {
                      onClose();
                      onOpenCameraPanel();
                    }}
                  >
                    <Camera size={14} />
                    <span>Go to Camera Panel</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="gps-calib-capture-row">
                <span className="gps-calib-live-indicator">
                  <span
                    className={`gps-status-dot ${
                      hasLiveHand ? 'is-ready' : 'is-warn'
                    }`}
                  />
                  {hasLiveHand
                    ? 'Hand detected · ready to sample'
                    : 'Show your hand in camera frame'}
                </span>

                <button
                  type="button"
                  className="gps-btn-primary"
                  disabled={isCapturing}
                  onClick={handleStartCapture}
                >
                  <Sparkles size={14} />
                  <span>
                    {isCapturing
                      ? 'Sampling Pose...'
                      : `Capture ${currentStep.title.replace(/^\d+\.\s*/, '')}`}
                  </span>
                </button>
              </div>
            )}

            {stepSummaries[currentStep.id] && (
              <p className="gps-calib-success-msg">
                <CheckCircle2 size={14} />
                <span>{stepSummaries[currentStep.id]}</span>
              </p>
            )}

            {feedbackError && (
              <p className="gps-calib-error-msg" role="alert">
                {feedbackError}
              </p>
            )}
          </div>

          <div className="gps-calib-thresholds">
            <div className="gps-calib-thresholds-head">
              <Sliders size={14} />
              <span>Active Threshold Summary</span>
            </div>
            <div className="gps-calib-metrics-grid">
              <div>
                <span>Pinch Enter / Exit</span>
                <strong>
                  {draft.pinchEnterRatio.toFixed(2)} /{' '}
                  {draft.pinchExitRatio.toFixed(2)}
                </strong>
              </div>
              <div>
                <span>Open Palm Spread</span>
                <strong>{draft.openPalmMinSpread.toFixed(2)}</strong>
              </div>
              <div>
                <span>Fist Compactness</span>
                <strong>{draft.closedFistMaxAvgTipRatio.toFixed(2)}</strong>
              </div>
              <div>
                <span>Movement Gain</span>
                <strong>{draft.movementSensitivity.toFixed(2)}x</strong>
              </div>
            </div>
          </div>

          {!validation.valid && (
            <p className="gps-calib-error-msg">{validation.errors[0]}</p>
          )}
        </div>

        <div className="gps-modal-footer">
          <button
            type="button"
            className="gps-btn-secondary"
            onClick={handleReset}
          >
            <RotateCcw size={14} />
            <span>Reset Calibration</span>
          </button>

          <div className="gps-modal-footer-right">
            <button
              type="button"
              className="gps-btn-ghost"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="gps-btn-primary"
              disabled={!validation.valid}
              onClick={handleSave}
            >
              <span>Save Calibration</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
