import {
  Camera,
  CameraOff,
  Keyboard,
  Maximize2,
  Minimize2,
  Settings,
  Sparkles,
} from 'lucide-react';
import { APP_NAME } from '../../constants/defaults';
import { GESTURE_LABELS } from '../../gestures/GestureConfig';
import type {
  CameraConnectionStatus,
  EngineStatus,
  StudioRuntimeStatus,
} from '../../types/studio';

interface HeaderProps {
  status: StudioRuntimeStatus;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
}

function getEnginePillLabel(engineStatus: EngineStatus): string {
  switch (engineStatus) {
    case 'ready':
      return '3D Engine Active';
    case 'initializing':
      return 'Initializing WebGL';
    case 'context-lost':
      return 'WebGL Recovering';
    case 'error':
      return 'WebGL Unavailable';
    case 'phase-2-pending':
      return 'Engine Pending';
  }
}

function getCameraPillText(status: StudioRuntimeStatus): string {
  switch (status.cameraStatus) {
    case 'connected':
      if (
        status.gestureEnabled &&
        status.activeGesture !== 'neutral' &&
        status.handTrackingStatus === 'tracking'
      ) {
        return `${GESTURE_LABELS[status.activeGesture]} · ${status.detectedHands}H`;
      }
      if (status.handTrackingStatus === 'tracking') {
        return `Tracking (${status.detectedHands})`;
      }
      if (status.handTrackingStatus === 'loading-model') {
        return 'Camera · Loading Model';
      }
      return 'Camera Connected';
    case 'connecting':
      return 'Camera Connecting...';
    case 'error':
      return 'Camera Error';
    case 'disconnected':
      return 'Camera: Disconnected';
  }
}

function isCameraPillActive(cameraStatus: CameraConnectionStatus): boolean {
  return cameraStatus === 'connected';
}

export function Header({
  status,
  isFullscreen,
  onToggleFullscreen,
  onOpenSettings,
  onOpenShortcuts,
}: HeaderProps) {
  const cameraActive = isCameraPillActive(status.cameraStatus);

  return (
    <header className="studio-header" role="banner">
      <div className="header-brand">
        <div className="brand-emblem" aria-hidden="true">
          <Sparkles size={18} strokeWidth={1.9} />
        </div>
        <div className="brand-text">
          <h1 className="brand-title">{APP_NAME}</h1>
          <span className="brand-subtitle">{status.studioPhase}</span>
        </div>
      </div>

      <div className="header-status-group" aria-label="Studio readiness status">
        <div
          className={`status-pill ${
            status.engineStatus === 'ready' ? 'status-pill--amber' : ''
          }`}
          title="Three.js WebGL engine status"
        >
          <span
            className={`status-dot ${
              status.engineStatus === 'ready'
                ? 'status-dot--amber'
                : 'status-dot--muted'
            }`}
            aria-hidden="true"
          />
          <span>{getEnginePillLabel(status.engineStatus)}</span>
        </div>

        <div
          className={`status-pill status-pill--camera ${
            cameraActive ? 'status-pill--amber' : ''
          }`}
          title="Live camera, MediaPipe hand-tracking, and gesture status"
        >
          {cameraActive ? (
            <Camera size={13} strokeWidth={2} aria-hidden="true" />
          ) : (
            <CameraOff size={13} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{getCameraPillText(status)}</span>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenShortcuts}
          aria-label="Open keyboard shortcuts help"
          title="Keyboard Shortcuts (?)"
        >
          <Keyboard size={16} strokeWidth={1.85} aria-hidden="true" />
          <span className="icon-btn-label">Shortcuts</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onOpenSettings}
          aria-label="Open studio settings and preferences"
          title="Studio Settings & Preferences"
        >
          <Settings size={17} strokeWidth={1.85} aria-hidden="true" />
          <span className="icon-btn-label">Settings</span>
        </button>

        <button
          type="button"
          className={`icon-btn ${isFullscreen ? 'icon-btn--accent' : ''}`}
          onClick={onToggleFullscreen}
          aria-label={
            isFullscreen ? 'Exit fullscreen stage' : 'Enter fullscreen stage'
          }
          aria-pressed={isFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Stage'}
        >
          {isFullscreen ? (
            <Minimize2 size={17} strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <Maximize2 size={17} strokeWidth={1.85} aria-hidden="true" />
          )}
          <span className="icon-btn-label">
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </span>
        </button>
      </div>
    </header>
  );
}
