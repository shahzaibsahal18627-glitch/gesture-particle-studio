import type { CSSProperties, RefObject } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  Eye,
  EyeOff,
  Hand,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { GESTURE_LABELS } from '../../gestures/GestureConfig';
import type { AmbientEffectsConfig } from '../../gestures/GestureEffectsConfig';
import type { GestureName } from '../../gestures/GestureTypes';
import type {
  EnginePerformanceTelemetry,
  InteractionMode,
} from '../../types/engine';
import type { PerformanceQuality } from '../../types/preferences';
import type {
  EngineStatus,
  ParticlePreset,
  ParticleSettingsConfig,
} from '../../types/studio';
import type { HandTrackingStatus } from '../../vision/HandLandmarkTypes';
import { PerformanceMonitor } from '../performance/PerformanceMonitor';
import { ParticlePlaceholder } from './ParticlePlaceholder';

interface VisualizationStageProps {
  stageRef: RefObject<HTMLElement | null>;
  canvasMountRef: RefObject<HTMLDivElement | null>;
  selectedPreset: ParticlePreset;
  settings: ParticleSettingsConfig;
  engineStatus: EngineStatus;
  engineError: string | null;
  fps: number | null;
  performanceTelemetry: EnginePerformanceTelemetry;
  performanceQuality: PerformanceQuality;
  showPresentationFps: boolean;
  trackingFps: number | null;
  handTrackingStatus: HandTrackingStatus;
  activeGesture: GestureName;
  interactionMode: InteractionMode;
  ambientConfig: AmbientEffectsConfig;
  ambientIntensity: number;
  activeColorHex: string | null;
  isFullscreen: boolean;
  isPaused: boolean;
  isUiHidden: boolean;
  fullscreenError: string | null;
  stageNotice: string | null;
  onToggleFullscreen: () => void;
  onTogglePaused: () => void;
  onToggleUiHidden: () => void;
  onCaptureScreenshot: () => void;
  onChangeQuality: (quality: PerformanceQuality) => void;
  onRetryEngine: () => void;
  onDismissFullscreenError: () => void;
  onDismissStageNotice: () => void;
}

export function VisualizationStage({
  stageRef,
  canvasMountRef,
  selectedPreset,
  settings,
  engineStatus,
  engineError,
  fps,
  performanceTelemetry,
  performanceQuality,
  showPresentationFps,
  trackingFps,
  handTrackingStatus,
  activeGesture,
  interactionMode,
  ambientConfig,
  ambientIntensity,
  activeColorHex,
  isFullscreen,
  isPaused,
  isUiHidden,
  fullscreenError,
  stageNotice,
  onToggleFullscreen,
  onTogglePaused,
  onToggleUiHidden,
  onCaptureScreenshot,
  onChangeQuality,
  onRetryEngine,
  onDismissFullscreenError,
  onDismissStageNotice,
}: VisualizationStageProps) {
  const glowAccent = activeColorHex ?? settings.particleColor;
  const stageStyle = {
    '--stage-bg': settings.backgroundColor,
    '--stage-ambient-color': glowAccent,
    '--stage-ambient-opacity': ambientConfig.enabled
      ? String(Math.min(0.42, 0.08 + ambientIntensity * 0.22))
      : '0',
  } as CSSProperties;

  const showFallbackPlaceholder = engineStatus === 'error';

  return (
    <main
      ref={stageRef}
      className="visualization-stage"
      style={stageStyle}
      aria-label="3D Particle Visualization Stage"
    >
      {/* Dedicated Three.js WebGLRenderer mount container */}
      <div
        ref={canvasMountRef}
        className="stage-canvas-mount"
        data-engine-slot="threejs-webgl-active"
      />

      {/* Lightweight gesture-responsive ambient aura & optional vignette */}
      {ambientConfig.enabled ? (
        <div className="stage-dynamic-ambient" aria-hidden="true" />
      ) : null}
      {ambientConfig.enabled && ambientConfig.vignetteEnabled ? (
        <div className="stage-vignette-overlay" aria-hidden="true" />
      ) : null}

      {/* Fallback ambient backdrop shown only if WebGL initialization fails */}
      {showFallbackPlaceholder ? (
        <ParticlePlaceholder settings={settings} />
      ) : null}

      <div className={`stage-hud-top ${isFullscreen ? 'is-presentation' : ''}`}>
        {!isUiHidden ? (
          <div className="stage-hud-cluster">
            <div className="stage-badge">
              <Box size={13} aria-hidden="true" />
              <span>
                Preset: <strong>{selectedPreset.name}</strong>
              </span>
            </div>

            {!isFullscreen ? (
              <div className="stage-badge stage-badge--mono">
                <Sparkles size={12} aria-hidden="true" />
                <span>
                  <strong>
                    {performanceTelemetry.effectiveParticleCount.toLocaleString()}
                  </strong>{' '}
                  pts
                </span>
                {fps !== null ? (
                  <span className="stage-fps-chip">{fps} FPS</span>
                ) : null}
              </div>
            ) : showPresentationFps && fps !== null ? (
              <div className="stage-badge stage-badge--mono">
                <span className="stage-fps-chip">{fps} FPS</span>
              </div>
            ) : null}

            {interactionMode !== 'none' || activeGesture !== 'neutral' ? (
              <div className="stage-badge stage-badge--amber">
                <Hand size={12} aria-hidden="true" />
                <span>
                  <strong>{GESTURE_LABELS[activeGesture]}</strong>
                  {interactionMode !== 'none' ? ` · ${interactionMode}` : ''}
                </span>
              </div>
            ) : null}

            {isPaused ? (
              <div className="stage-badge stage-badge--amber">
                <Pause size={12} aria-hidden="true" />
                <span>Simulation Paused</span>
              </div>
            ) : null}
          </div>
        ) : (
          <div />
        )}

        <div className="stage-hud-actions">
          {!isFullscreen && !isUiHidden ? (
            <PerformanceMonitor
              telemetry={performanceTelemetry}
              engineStatus={engineStatus}
              formationName={selectedPreset.name}
              trackingFps={trackingFps}
              handTrackingStatus={handTrackingStatus}
              performanceQuality={performanceQuality}
              onChangeQuality={onChangeQuality}
            />
          ) : null}

          {!isUiHidden ? (
            <>
              <button
                type="button"
                className="icon-btn stage-action-btn"
                onClick={onCaptureScreenshot}
                aria-label="Capture PNG screenshot"
                title="Capture PNG Screenshot (S)"
              >
                <Camera size={15} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="icon-btn stage-action-btn"
                onClick={onTogglePaused}
                aria-label={
                  isPaused ? 'Resume particle simulation' : 'Pause particle simulation'
                }
                title={isPaused ? 'Resume Simulation (Space)' : 'Pause Simulation (Space)'}
              >
                {isPaused ? (
                  <Play size={15} aria-hidden="true" />
                ) : (
                  <Pause size={15} aria-hidden="true" />
                )}
              </button>
            </>
          ) : null}

          <button
            type="button"
            className="icon-btn stage-action-btn"
            onClick={onToggleUiHidden}
            aria-label={isUiHidden ? 'Show studio HUD' : 'Hide studio chrome'}
            title={isUiHidden ? 'Show Studio UI (H)' : 'Hide Studio UI (H)'}
          >
            {isUiHidden ? (
              <Eye size={15} aria-hidden="true" />
            ) : (
              <EyeOff size={15} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="icon-btn stage-fullscreen-float"
            onClick={onToggleFullscreen}
            aria-label={
              isFullscreen
                ? 'Exit fullscreen presentation mode'
                : 'Enter fullscreen presentation mode'
            }
            title={
              isFullscreen
                ? 'Exit Presentation Mode (F / Esc)'
                : 'Presentation Mode (F)'
            }
          >
            {isFullscreen ? (
              <Minimize2 size={15} aria-hidden="true" />
            ) : (
              <Maximize2 size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isFullscreen && !isUiHidden ? (
        <div className="stage-presentation-hint">
          <span>
            Presentation Mode · <strong>{selectedPreset.name}</strong> ·{' '}
            {GESTURE_LABELS[activeGesture]}
          </span>
          <button
            type="button"
            className="gps-mini-btn"
            onClick={onToggleFullscreen}
          >
            Exit (Esc)
          </button>
        </div>
      ) : null}

      {engineStatus === 'initializing' ? (
        <div className="stage-notice-toast" role="status" aria-live="polite">
          <Sparkles size={14} aria-hidden="true" />
          <span>Initializing 3D WebGL particle engine...</span>
        </div>
      ) : null}

      {engineStatus === 'error' || engineStatus === 'context-lost' ? (
        <section className="stage-center-card" role="alert">
          <div className="stage-phase-chip">
            <AlertTriangle size={13} aria-hidden="true" />
            <span>
              {engineStatus === 'context-lost'
                ? 'WebGL Context Lost'
                : 'WebGL Renderer Unavailable'}
            </span>
          </div>
          <h2 className="stage-welcome-title">
            3D Engine <span>Fallback Active</span>
          </h2>
          <p className="stage-welcome-copy">
            {engineError ??
              'Unable to initialize hardware-accelerated WebGL rendering in this browser.'}
          </p>
          {engineStatus === 'error' ? (
            <button
              type="button"
              className="gps-btn-secondary"
              style={{ marginTop: 10 }}
              onClick={onRetryEngine}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Retry WebGL Engine</span>
            </button>
          ) : null}
        </section>
      ) : null}

      {stageNotice && !fullscreenError ? (
        <div className="stage-notice-toast" role="status">
          <span>{stageNotice}</span>
          <button
            type="button"
            onClick={onDismissStageNotice}
            aria-label="Dismiss notification"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {fullscreenError ? (
        <div className="stage-error-toast" role="alert">
          <span>{fullscreenError}</span>
          <button
            type="button"
            onClick={onDismissFullscreenError}
            aria-label="Dismiss fullscreen error"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </main>
  );
}
