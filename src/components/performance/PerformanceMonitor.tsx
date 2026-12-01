import { useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Cpu } from 'lucide-react';
import type { EnginePerformanceTelemetry } from '../../types/engine';
import type { PerformanceQuality } from '../../types/preferences';
import type { EngineStatus } from '../../types/studio';
import type { HandTrackingStatus } from '../../vision/HandLandmarkTypes';

interface PerformanceMonitorProps {
  telemetry: EnginePerformanceTelemetry;
  engineStatus: EngineStatus;
  formationName: string;
  trackingFps: number | null;
  handTrackingStatus: HandTrackingStatus;
  performanceQuality: PerformanceQuality;
  onChangeQuality: (quality: PerformanceQuality) => void;
}

const QUALITY_OPTIONS: ReadonlyArray<{
  value: PerformanceQuality;
  label: string;
}> = [
  { value: 'auto', label: 'Auto' },
  { value: 'low', label: 'Low' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'high', label: 'High' },
];

export function PerformanceMonitor({
  telemetry,
  engineStatus,
  formationName,
  trackingFps,
  handTrackingStatus,
  performanceQuality,
  onChangeQuality,
}: PerformanceMonitorProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const contextLabel = telemetry.webglContextLost
    ? 'Context Lost'
    : engineStatus === 'ready'
      ? 'WebGL Active'
      : engineStatus;

  const isBudgetScaled =
    telemetry.effectiveParticleCount < telemetry.particleCount;

  return (
    <div
      className={`gps-perf-monitor ${isExpanded ? 'is-expanded' : ''}`}
      aria-label="Performance Monitor"
    >
      <div className="gps-perf-header">
        <button
          type="button"
          className="gps-perf-toggle"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          title={
            isExpanded
              ? 'Collapse performance telemetry'
              : 'Expand performance telemetry'
          }
        >
          <Activity size={13} aria-hidden="true" />
          <span className="gps-perf-fps">
            {telemetry.isPaused
              ? 'Paused'
              : telemetry.fps !== null
                ? `${telemetry.fps} FPS`
                : '-- FPS'}
          </span>
          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {isExpanded && (
        <div className="gps-perf-body">
          <div className="gps-perf-grid">
            <div className="gps-perf-cell">
              <span>Current / Avg / Min</span>
              <strong>
                {telemetry.fps ?? '--'} / {telemetry.avgFps ?? '--'} /{' '}
                {telemetry.minFps ?? '--'} FPS
              </strong>
            </div>

            <div className="gps-perf-cell">
              <span>Formation</span>
              <strong>{formationName}</strong>
            </div>

            <div className="gps-perf-cell">
              <span>Particles</span>
              <strong>
                {telemetry.effectiveParticleCount.toLocaleString()}
                {isBudgetScaled
                  ? ` (capped from ${telemetry.particleCount.toLocaleString()})`
                  : ''}
              </strong>
            </div>

            <div className="gps-perf-cell">
              <span>Canvas &amp; DPR</span>
              <strong>
                {telemetry.resolutionWidth}×{telemetry.resolutionHeight} ·{' '}
                {telemetry.effectivePixelRatio}x
              </strong>
            </div>

            <div className="gps-perf-cell">
              <span>Camera Tracking</span>
              <strong>
                {trackingFps !== null ? `${trackingFps} FPS` : 'Standby'} ·{' '}
                {handTrackingStatus}
              </strong>
            </div>

            <div className="gps-perf-cell">
              <span>Context Status</span>
              <strong>{contextLabel}</strong>
            </div>
          </div>

          {telemetry.webglRendererInfo && (
            <div className="gps-perf-gpu" title={telemetry.webglRendererInfo}>
              <Cpu size={12} aria-hidden="true" />
              <span>{telemetry.webglRendererInfo}</span>
            </div>
          )}

          {telemetry.performanceWarning && (
            <p className="gps-calib-error-msg" role="status">
              {telemetry.performanceWarning}
            </p>
          )}

          <div className="gps-perf-quality-row">
            <span>Quality</span>
            <div
              className="gps-perf-quality-pills"
              role="group"
              aria-label="Performance Quality"
            >
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`gps-mini-btn ${
                    performanceQuality === opt.value ? 'gps-mini-btn--accent' : ''
                  }`}
                  onClick={() => onChangeQuality(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
