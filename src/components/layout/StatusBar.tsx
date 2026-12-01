import { Activity, Camera, CameraOff, Cpu, Hand } from 'lucide-react';
import { GESTURE_LABELS } from '../../gestures/GestureConfig';
import type {
  CameraConnectionStatus,
  EngineStatus,
  StudioHandTrackingStatus,
  StudioRuntimeStatus,
} from '../../types/studio';

interface StatusBarProps {
  status: StudioRuntimeStatus;
}

function getEngineStatusLabel(engineStatus: EngineStatus): string {
  switch (engineStatus) {
    case 'ready':
      return 'Three.js WebGL Active';
    case 'initializing':
      return 'Initializing...';
    case 'context-lost':
      return 'Context Lost';
    case 'error':
      return 'WebGL Error';
    case 'phase-2-pending':
      return 'Phase 2 Pending';
  }
}

function getCameraLabel(cameraStatus: CameraConnectionStatus): string {
  switch (cameraStatus) {
    case 'connected':
      return 'Connected';
    case 'connecting':
      return 'Connecting...';
    case 'error':
      return 'Error';
    case 'disconnected':
      return 'Not Connected';
  }
}

function getTrackingLabel(
  trackingStatus: StudioHandTrackingStatus,
  detectedHands: number,
  trackingFps: number | null,
): string {
  switch (trackingStatus) {
    case 'tracking':
      return trackingFps !== null
        ? `${detectedHands} ${detectedHands === 1 ? 'Hand' : 'Hands'} · ${trackingFps} FPS`
        : `${detectedHands} ${detectedHands === 1 ? 'Hand' : 'Hands'}`;
    case 'no-hand':
      return trackingFps !== null ? `Scanning · ${trackingFps} FPS` : 'Scanning';
    case 'loading-model':
      return 'Loading Model...';
    case 'ready':
      return 'Model Ready';
    case 'error':
      return 'Tracking Error';
    case 'offline':
      return 'Offline';
  }
}

export function StatusBar({ status }: StatusBarProps) {
  const isCameraConnected = status.cameraStatus === 'connected';
  const gestureSummary = !status.gestureEnabled
    ? 'Disabled'
    : status.activeGesture !== 'neutral'
      ? `${GESTURE_LABELS[status.activeGesture]} (${status.interactionMode})`
      : 'Neutral';

  return (
    <footer
      className="studio-statusbar"
      role="contentinfo"
      aria-label="Studio telemetry bar"
    >
      <div className="statusbar-group">
        <span className="statusbar-item">
          <Cpu size={12} aria-hidden="true" />
          <span>
            Engine: <strong>{getEngineStatusLabel(status.engineStatus)}</strong>
          </span>
        </span>

        <span
          className="statusbar-divider statusbar-hide-mobile"
          aria-hidden="true"
        />

        <span className="statusbar-item statusbar-hide-mobile">
          {isCameraConnected ? (
            <Camera size={12} color="#fbbf24" aria-hidden="true" />
          ) : (
            <CameraOff size={12} aria-hidden="true" />
          )}
          <span>
            Camera: <strong>{getCameraLabel(status.cameraStatus)}</strong>
          </span>
        </span>

        <span
          className="statusbar-divider statusbar-hide-mobile"
          aria-hidden="true"
        />

        <span className="statusbar-item statusbar-hide-mobile">
          <Hand
            size={12}
            color={
              status.handTrackingStatus === 'tracking' ? '#fbbf24' : undefined
            }
            aria-hidden="true"
          />
          <span>
            Tracking:{' '}
            <strong>
              {getTrackingLabel(
                status.handTrackingStatus,
                status.detectedHands,
                status.trackingFps,
              )}
            </strong>
          </span>
        </span>

        <span
          className="statusbar-divider statusbar-hide-mobile"
          aria-hidden="true"
        />

        <span className="statusbar-item statusbar-hide-mobile">
          <span>
            Gesture: <strong>{gestureSummary}</strong>
          </span>
        </span>
      </div>

      <div className="statusbar-group">
        <span className="statusbar-item">
          <Activity size={12} aria-hidden="true" />
          <span>
            Render: <strong>{status.fpsLabel}</strong>
          </span>
        </span>

        <span className="statusbar-divider" aria-hidden="true" />

        <span className="statusbar-item">
          <strong>{status.appVersion}</strong>
        </span>
      </div>
    </footer>
  );
}
