import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import {
  AlertCircle,
  Camera,
  CameraOff,
  Cpu,
  Hand,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  VideoOff,
} from 'lucide-react';
import type {
  CameraConnectionState,
  CameraPermissionState,
} from '../../camera/CameraTypes';
import type { UseCameraResult } from '../../camera/useCamera';
import { TRACKING_FPS_OPTIONS } from '../../vision/HandTrackingConfig';
import type { HandTrackingStatus } from '../../vision/HandLandmarkTypes';
import type { UseHandTrackingResult } from '../../vision/useHandTracking';

interface CameraPanelProps {
  camera: UseCameraResult;
  handTracking: UseHandTrackingResult;
  overlayCanvasRef: RefObject<HTMLCanvasElement | null>;
}

function getConnectionBadge(state: CameraConnectionState): {
  label: string;
  toneClass: string;
} {
  switch (state) {
    case 'connected':
      return { label: 'Connected', toneClass: 'phase-badge--ready' };
    case 'connecting':
      return { label: 'Connecting...', toneClass: 'phase-badge--coming' };
    case 'error':
      return { label: 'Camera Error', toneClass: 'phase-badge--coming' };
    case 'disconnected':
      return { label: 'Disconnected', toneClass: 'phase-badge--pending' };
  }
}

function getPermissionLabel(state: CameraPermissionState): string {
  switch (state) {
    case 'granted':
      return 'Permission Granted';
    case 'denied':
      return 'Permission Denied';
    case 'prompt':
      return 'Prompt on Connect';
    case 'insecure-context':
      return 'HTTPS Required';
    case 'unsupported':
      return 'API Unsupported';
  }
}

function getTrackingStatusLabel(status: HandTrackingStatus): string {
  switch (status) {
    case 'tracking':
      return 'Hands Detected';
    case 'no-hand':
      return 'Scanning · No Hand';
    case 'loading-model':
      return 'Loading MediaPipe...';
    case 'ready':
      return 'Model Ready';
    case 'error':
      return 'Tracking Error';
    case 'offline':
      return 'Offline';
  }
}

export function CameraPanel({
  camera,
  handTracking,
  overlayCanvasRef,
}: CameraPanelProps) {
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Bind the active MediaStream to the visible preview video whenever mounted/connected
  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (!videoEl) {
      return;
    }

    if (camera.connectionState === 'connected' && camera.activeStream) {
      videoEl.srcObject = camera.activeStream;
      videoEl.playsInline = true;
      videoEl.muted = true;
      void videoEl.play().catch(() => {
        // Playback errors are surfaced cleanly by CameraManager on the primary stream
      });
    } else {
      videoEl.pause();
      videoEl.srcObject = null;
    }

    return () => {
      videoEl.pause();
      videoEl.srcObject = null;
    };
  }, [camera.activeStream, camera.connectionState]);

  const { telemetry, config, updateConfig } = handTracking;
  const connectionBadge = getConnectionBadge(camera.connectionState);
  const isConnected = camera.connectionState === 'connected';
  const isConnecting = camera.connectionState === 'connecting';

  const frameDimensions =
    telemetry.frameWidth > 0 && telemetry.frameHeight > 0
      ? `${telemetry.frameWidth}×${telemetry.frameHeight}`
      : camera.streamInfo && camera.streamInfo.width > 0
        ? `${camera.streamInfo.width}×${camera.streamInfo.height}`
        : '--';

  return (
    <section className="panel-section" aria-labelledby="camera-panel-title">
      <div className="panel-header">
        <div>
          <h2 id="camera-panel-title" className="panel-title">
            Camera &amp; Hand Tracking
          </h2>
          <p className="panel-description">
            Real-time webcam &amp; mobile camera capture with MediaPipe
            21-landmark detection.
          </p>
        </div>
        <span className={`phase-badge ${connectionBadge.toneClass}`}>
          {connectionBadge.label}
        </span>
      </div>

      {/* Live Video Preview + Amber/Gold 21-Landmark Skeleton Overlay */}
      <div
        className={`camera-preview-frame ${
          isConnected ? 'camera-preview-frame--active' : ''
        }`}
        role="region"
        aria-label="Live camera preview and hand landmark skeleton"
      >
        <video
          ref={previewVideoRef}
          className={`camera-preview-video ${
            camera.isMirrored ? 'camera-preview-video--mirrored' : ''
          }`}
          playsInline
          muted
          autoPlay
          aria-hidden={!isConnected}
        />

        <canvas
          ref={overlayCanvasRef}
          className="camera-skeleton-canvas"
          aria-hidden={!isConnected}
        />

        {!isConnected ? (
          <div className="camera-empty-overlay">
            <div className="camera-reticle" aria-hidden="true">
              <CameraOff size={20} strokeWidth={1.8} />
            </div>
            <h3 className="camera-preview-title">
              {isConnecting ? 'Requesting Camera...' : 'Camera Disconnected'}
            </h3>
            <p className="camera-preview-caption">
              {camera.isSecureContext
                ? 'Connect a camera to preview live video and 21-point hand tracking.'
                : 'Browser camera access requires HTTPS or localhost.'}
            </p>
          </div>
        ) : (
          <div className="camera-preview-hud">
            <span className="camera-hud-chip">
              <Hand size={11} aria-hidden="true" />
              <span>{getTrackingStatusLabel(telemetry.status)}</span>
            </span>
            {telemetry.trackingFps !== null ? (
              <span className="camera-hud-chip camera-hud-chip--gold">
                {telemetry.trackingFps} FPS
              </span>
            ) : null}
          </div>
        )}
      </div>

      {/* Connect / Disconnect Actions */}
      <div className="camera-action-row">
        {!isConnected ? (
          <button
            type="button"
            className="primary-action-btn"
            onClick={() => {
              void camera.connect();
            }}
            disabled={isConnecting || !camera.isSupported}
          >
            <Camera size={16} aria-hidden="true" />
            <span>
              {isConnecting ? 'Connecting Camera...' : 'Connect Camera'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            className="danger-action-btn"
            onClick={camera.disconnect}
          >
            <VideoOff size={16} aria-hidden="true" />
            <span>Disconnect Camera</span>
          </button>
        )}
      </div>

      {/* Front / Rear Camera Quick Switch (Ideal for Mobile & Tablets) */}
      <div className="form-field">
        <div className="form-label-row">
          <span className="form-label">Camera Facing Mode</span>
          <span className="phase-badge phase-badge--pending">
            <SwitchCamera size={11} aria-hidden="true" />
            <span>{camera.facingMode === 'user' ? 'Front' : 'Rear'}</span>
          </span>
        </div>
        <div
          className="facing-toggle-group"
          role="group"
          aria-label="Front or rear camera selection"
        >
          <button
            type="button"
            className={`facing-toggle-btn ${
              camera.facingMode === 'user' ? 'facing-toggle-btn--active' : ''
            }`}
            onClick={() => {
              void camera.switchFacingMode('user');
            }}
            disabled={isConnecting}
            aria-pressed={camera.facingMode === 'user'}
          >
            Front (Selfie)
          </button>
          <button
            type="button"
            className={`facing-toggle-btn ${
              camera.facingMode === 'environment'
                ? 'facing-toggle-btn--active'
                : ''
            }`}
            onClick={() => {
              void camera.switchFacingMode('environment');
            }}
            disabled={isConnecting}
            aria-pressed={camera.facingMode === 'environment'}
          >
            Rear (World)
          </button>
        </div>
      </div>

      {/* Camera Device Selection Dropdown */}
      <div className="form-field">
        <div className="form-label-row">
          <label htmlFor="camera-device-select" className="form-label">
            Camera Device
          </label>
          <button
            type="button"
            className="text-action-btn"
            onClick={() => {
              void camera.refreshDevices();
            }}
            title="Refresh available camera devices"
          >
            <RefreshCw size={12} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
        <select
          id="camera-device-select"
          className="studio-select studio-select--active"
          value={camera.selectedDeviceId}
          disabled={isConnecting || camera.devices.length === 0}
          onChange={(event) => {
            void camera.selectDevice(event.target.value);
          }}
        >
          {camera.devices.length === 0 ? (
            <option value="">
              {camera.permissionState === 'granted'
                ? 'No video input devices detected'
                : 'Grant permission to list device labels'}
            </option>
          ) : (
            camera.devices.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label}
              </option>
            ))
          )}
        </select>
      </div>

      {/* Error Messages (Camera or MediaPipe) */}
      {camera.error ? (
        <div className="notice-banner notice-banner--error" role="alert">
          <AlertCircle
            size={16}
            style={{ flexShrink: 0, marginTop: 2 }}
            aria-hidden="true"
          />
          <div style={{ flex: 1 }}>
            <strong>Camera Error:</strong> {camera.error.message}
            {camera.isSupported ? (
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="gps-mini-btn gps-mini-btn--accent"
                  onClick={() => {
                    void camera.connect();
                  }}
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  <span>Retry Camera</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {telemetry.error ? (
        <div className="notice-banner notice-banner--error" role="alert">
          <AlertCircle
            size={16}
            style={{ flexShrink: 0, marginTop: 2 }}
            aria-hidden="true"
          />
          <div style={{ flex: 1 }}>
            <strong>Tracking Error:</strong> {telemetry.error.message}
            {isConnected ? (
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="gps-mini-btn gps-mini-btn--accent"
                  onClick={handTracking.retryTracking}
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  <span>Retry Model Load</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {telemetry.delegateNote ? (
        <div className="notice-banner" role="status">
          <Cpu
            size={15}
            style={{ flexShrink: 0, marginTop: 2 }}
            aria-hidden="true"
          />
          <div>{telemetry.delegateNote}</div>
        </div>
      ) : null}

      {/* Real-Time Tracking Telemetry (Actual Measurements Only) */}
      <div className="studio-card">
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
            <Hand size={14} color="#fbbf24" aria-hidden="true" />
            <span>Hand Tracking Telemetry</span>
          </span>
          <span
            className={`phase-badge ${
              telemetry.status === 'tracking'
                ? 'phase-badge--ready'
                : telemetry.status === 'error'
                  ? 'phase-badge--coming'
                  : 'phase-badge--pending'
            }`}
          >
            {getTrackingStatusLabel(telemetry.status)}
          </span>
        </div>

        <div className="telemetry-grid">
          <div className="telemetry-cell">
            <span className="telemetry-label">Detected Hands</span>
            <strong className="telemetry-value">
              {isConnected ? telemetry.detectedHands : '--'}
            </strong>
          </div>

          <div className="telemetry-cell">
            <span className="telemetry-label">Tracking FPS</span>
            <strong className="telemetry-value">
              {telemetry.trackingFps !== null
                ? `${telemetry.trackingFps} FPS`
                : '--'}
            </strong>
          </div>

          <div className="telemetry-cell">
            <span className="telemetry-label">Frame Size</span>
            <strong className="telemetry-value">{frameDimensions}</strong>
          </div>

          <div className="telemetry-cell">
            <span className="telemetry-label">Delegate</span>
            <strong className="telemetry-value">
              {telemetry.delegate ?? '--'}
            </strong>
          </div>
        </div>

        {telemetry.handsSummary.length > 0 ? (
          <div className="hand-readout-list">
            {telemetry.handsSummary.map((hand) => (
              <div key={hand.index} className="hand-readout-item">
                <div className="control-header">
                  <strong style={{ fontSize: '0.78rem', color: '#fcd34d' }}>
                    Hand {hand.index + 1} · {hand.handedness}
                  </strong>
                  <span className="control-value">
                    {hand.confidence !== null
                      ? `${Math.round(hand.confidence * 100)}% conf`
                      : 'Conf N/A'}
                  </span>
                </div>
                <div className="hand-coord-row">
                  <span>
                    Wrist (0): ({hand.wrist.x.toFixed(3)},{' '}
                    {hand.wrist.y.toFixed(3)}, {hand.wrist.z.toFixed(3)})
                  </span>
                  <span>
                    Index Tip (8): ({hand.indexTip.x.toFixed(3)},{' '}
                    {hand.indexTip.y.toFixed(3)}, {hand.indexTip.z.toFixed(3)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Detection Settings (Target FPS & Confidence Threshold) */}
      <div className="control-block">
        <div className="control-header">
          <span className="control-label">Detection Frame Rate</span>
          <div className="count-quick-group">
            {TRACKING_FPS_OPTIONS.map((fpsOption) => (
              <button
                key={fpsOption}
                type="button"
                className={`count-quick-btn ${
                  config.targetFps === fpsOption ? 'count-quick-btn--active' : ''
                }`}
                onClick={() => updateConfig({ targetFps: fpsOption })}
                aria-pressed={config.targetFps === fpsOption}
              >
                {fpsOption} FPS
              </button>
            ))}
          </div>
        </div>

        <div className="control-header">
          <label htmlFor="ctrl-detect-conf" className="control-label">
            Confidence Threshold
          </label>
          <span className="control-value">
            {config.minHandDetectionConfidence.toFixed(2)}
          </span>
        </div>
        <input
          id="ctrl-detect-conf"
          type="range"
          className="studio-slider"
          min={0.3}
          max={0.9}
          step={0.05}
          value={config.minHandDetectionConfidence}
          onChange={(event) => {
            const threshold = Number(event.target.value);
            updateConfig({
              minHandDetectionConfidence: threshold,
              minHandPresenceConfidence: threshold,
              minTrackingConfidence: threshold,
            });
          }}
        />
      </div>

      {/* Permission & Secure Context Status */}
      <div className="studio-card">
        <div className="control-header" style={{ marginBottom: 6 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.79rem',
              fontWeight: 600,
            }}
          >
            <ShieldCheck
              size={15}
              color={
                camera.permissionState === 'granted' ? '#fbbf24' : '#f97316'
              }
              aria-hidden="true"
            />
            <span>Browser Permission</span>
          </span>
          <span
            className={`phase-badge ${
              camera.permissionState === 'granted'
                ? 'phase-badge--ready'
                : 'phase-badge--pending'
            }`}
          >
            {getPermissionLabel(camera.permissionState)}
          </span>
        </div>
        <p className="panel-description" style={{ marginTop: 0 }}>
          {camera.isSecureContext
            ? 'Camera frames and 21-landmark detection run locally in your browser via MediaPipe—video is never recorded or uploaded. On first tracking start, the official hand_landmarker.task model is fetched from Google Storage.'
            : 'Camera capture is blocked on insecure origins. Serve the app over HTTPS (such as Vercel production URLs) or localhost for Chrome, Edge, Android, and iPhone Safari.'}
        </p>
      </div>
    </section>
  );
}
