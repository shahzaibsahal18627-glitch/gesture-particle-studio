import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ParticleEngine } from '../engine/ParticleEngine';
import type {
  AmbientVisualOptions,
  EnginePerformanceTelemetry,
  InteractionMode,
  ParticleEngineController,
  ParticleInteractionDebugState,
  ScreenshotCaptureResult,
} from '../types/engine';
import type { PerformanceQuality } from '../types/preferences';
import type {
  EngineStatus,
  ParticleSettingsConfig,
  PresetId,
} from '../types/studio';

export interface UseParticleEngineOptions {
  containerRef: RefObject<HTMLElement | null>;
  presetId: PresetId;
  settings: ParticleSettingsConfig;
  performanceQuality: PerformanceQuality;
  isPaused: boolean;
}

export interface UseParticleEngineResult
  extends Omit<
    ParticleEngineController,
    | 'updateSettings'
    | 'setPreset'
    | 'setPaused'
    | 'setPerformanceQuality'
    | 'resize'
    | 'dispose'
  > {
  engineStatus: EngineStatus;
  fps: number | null;
  engineError: string | null;
  performanceTelemetry: EnginePerformanceTelemetry;
  retryEngine: () => void;
}

function createInitialPerformanceTelemetry(
  particleCount: number,
  quality: PerformanceQuality,
): EnginePerformanceTelemetry {
  return {
    fps: null,
    avgFps: null,
    minFps: null,
    particleCount,
    effectiveParticleCount: particleCount,
    resolutionWidth: 0,
    resolutionHeight: 0,
    devicePixelRatio:
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    effectivePixelRatio: 1,
    performanceQuality: quality,
    isPaused: false,
    webglContextLost: false,
    webglRendererInfo: null,
    performanceWarning: null,
  };
}

export function useParticleEngine({
  containerRef,
  presetId,
  settings,
  performanceQuality,
  isPaused,
}: UseParticleEngineOptions): UseParticleEngineResult {
  const engineRef = useRef<ParticleEngine | null>(null);
  const initialPresetRef = useRef<PresetId>(presetId);
  const initialSettingsRef = useRef<ParticleSettingsConfig>(settings);
  const initialQualityRef = useRef<PerformanceQuality>(performanceQuality);
  const initialPausedRef = useRef<boolean>(isPaused);

  const [initAttempt, setInitAttempt] = useState<number>(0);
  const [engineStatus, setEngineStatus] =
    useState<EngineStatus>('initializing');
  const [fps, setFps] = useState<number | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [performanceTelemetry, setPerformanceTelemetry] =
    useState<EnginePerformanceTelemetry>(() =>
      createInitialPerformanceTelemetry(
        settings.particleCount,
        performanceQuality,
      ),
    );

  const retryEngine = useCallback(() => {
    setInitAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const engine = new ParticleEngine({
      container,
      initialPreset: initialPresetRef.current,
      initialSettings: initialSettingsRef.current,
      initialQuality: initialQualityRef.current,
      initialPaused: initialPausedRef.current,
      onFpsUpdate: (measuredFps) => {
        setFps(measuredFps);
      },
      onTelemetryUpdate: (telemetry) => {
        setPerformanceTelemetry(telemetry);
      },
      onStatusChange: (status, message) => {
        setEngineStatus(status);
        setEngineError(message ?? null);
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [containerRef, initAttempt]);

  useEffect(() => {
    initialPresetRef.current = presetId;
    engineRef.current?.setPreset(presetId);
  }, [presetId]);

  useEffect(() => {
    initialSettingsRef.current = settings;
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    initialQualityRef.current = performanceQuality;
    engineRef.current?.setPerformanceQuality(performanceQuality);
  }, [performanceQuality]);

  useEffect(() => {
    initialPausedRef.current = isPaused;
    engineRef.current?.setPaused(isPaused);
  }, [isPaused]);

  const setInteractionPosition = useCallback((x: number, y: number) => {
    engineRef.current?.setInteractionPosition(x, y);
  }, []);

  const setInteractionStrength = useCallback((value: number) => {
    engineRef.current?.setInteractionStrength(value);
  }, []);

  const setInteractionMode = useCallback((mode: InteractionMode) => {
    engineRef.current?.setInteractionMode(mode);
  }, []);

  const clearInteraction = useCallback(() => {
    engineRef.current?.clearInteraction();
  }, []);

  const getInteractionDebugState = useCallback((): ParticleInteractionDebugState => {
    return (
      engineRef.current?.getInteractionDebugState() ?? {
        engineReady: false,
        uniformMode: 0,
        uniformStrength: 0,
        uniformX: 0,
        uniformY: 0,
      }
    );
  }, []);

  const setGestureColor = useCallback(
    (hexColor: string | null, intensityBoost?: number) => {
      engineRef.current?.setGestureColor(hexColor, intensityBoost);
    },
    [],
  );

  const setTrailEnabled = useCallback((enabled: boolean) => {
    engineRef.current?.setTrailEnabled(enabled);
  }, []);

  const setTrailIntensity = useCallback((intensity: number) => {
    engineRef.current?.setTrailIntensity(intensity);
  }, []);

  const updateTrailPosition = useCallback(
    (x: number, y: number, speed: number) => {
      engineRef.current?.updateTrailPosition(x, y, speed);
    },
    [],
  );

  const clearTrails = useCallback(() => {
    engineRef.current?.clearTrails();
  }, []);

  const triggerExplosion = useCallback(
    (x: number, y: number, intensity: number) => {
      engineRef.current?.triggerExplosion(x, y, intensity);
    },
    [],
  );

  const setGestureParticleSize = useCallback((size: number | null) => {
    engineRef.current?.setGestureParticleSize(size);
  }, []);

  const setExpansionFactor = useCallback((value: number) => {
    engineRef.current?.setExpansionFactor(value);
  }, []);

  const setAmbientIntensity = useCallback((value: number) => {
    engineRef.current?.setAmbientIntensity(value);
  }, []);

  const setAmbientOptions = useCallback((options: AmbientVisualOptions) => {
    engineRef.current?.setAmbientOptions(options);
  }, []);

  const resetGestureEffects = useCallback(() => {
    engineRef.current?.resetGestureEffects();
  }, []);

  const resetFormationView = useCallback(() => {
    engineRef.current?.resetFormationView();
  }, []);

  const captureScreenshot = useCallback((): ScreenshotCaptureResult => {
    if (!engineRef.current) {
      return {
        ok: false,
        reason: 'WebGL engine has not finished initializing yet.',
      };
    }
    return engineRef.current.captureScreenshot();
  }, []);

  const getPerformanceTelemetry = useCallback((): EnginePerformanceTelemetry => {
    return (
      engineRef.current?.getPerformanceTelemetry() ??
      createInitialPerformanceTelemetry(
        initialSettingsRef.current.particleCount,
        initialQualityRef.current,
      )
    );
  }, []);

  return {
    engineStatus,
    fps,
    engineError,
    performanceTelemetry,
    setInteractionPosition,
    setInteractionStrength,
    setInteractionMode,
    clearInteraction,
    getInteractionDebugState,
    setGestureColor,
    setTrailEnabled,
    setTrailIntensity,
    updateTrailPosition,
    clearTrails,
    triggerExplosion,
    setGestureParticleSize,
    setExpansionFactor,
    setAmbientIntensity,
    setAmbientOptions,
    resetGestureEffects,
    resetFormationView,
    captureScreenshot,
    getPerformanceTelemetry,
    retryEngine,
  };
}
