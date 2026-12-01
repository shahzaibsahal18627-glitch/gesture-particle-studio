import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraConnectionState } from '../camera/CameraTypes';
import type { ParticleEngineController } from '../types/engine';
import type { EngineStatus } from '../types/studio';
import type {
  HandTrackingAPI,
  HandTrackingStatus,
} from '../vision/HandLandmarkTypes';
import type { GestureCalibrationData } from './GestureCalibration';
import { GestureController } from './GestureController';
import type {
  ActiveEffectsSummary,
  AdvancedEffectsConfig,
} from './GestureEffectsConfig';
import type { GestureProfileMappings } from './GestureProfileTypes';
import type {
  ClassifierDiagnostics,
  GestureConfig,
  GestureTelemetry,
} from './GestureTypes';

const TELEMETRY_INTERVAL_MS = 140;
const STALE_TRACKING_THRESHOLD_MS = 900;

function createInitialEffectsSummary(
  effectsConfig: AdvancedEffectsConfig,
): ActiveEffectsSummary {
  return {
    colorActive: false,
    activeColorHex: null,
    trailsActive: false,
    explosionActive: false,
    explosionCooldownRemainingMs: 0,
    pinchSizeActive: false,
    pinchParticleSize: null,
    twoHandExpansionActive: false,
    expansionFactor: 1,
    ambientIntensity: effectsConfig.ambient.enabled
      ? 0.45 + effectsConfig.ambient.glowIntensity * 0.35
      : 0.35,
  };
}

function createInitialClassifierDiagnostics(): ClassifierDiagnostics {
  return {
    landmarkCount: 0,
    videoWidth: 0,
    videoHeight: 0,
    aspectRatio: 1,
    fingerStates: {
      thumb: false,
      index: false,
      middle: false,
      ring: false,
      pinky: false,
    },
    thumbIndexDistance: 0,
    fingerExtensionRatios: { index: 0, middle: 0, ring: 0, pinky: 0 },
  };
}

function createInitialTelemetry(
  config: GestureConfig,
  effectsConfig: AdvancedEffectsConfig,
): GestureTelemetry {
  return {
    enabled: config.enabled,
    controllerActive: false,
    subscriptionActive: false,
    framesReceivedCount: 0,
    lastFrameReceivedAt: null,
    rawGesture: 'neutral',
    rawConfidence: 0,
    detectedGesture: 'neutral',
    activeHand: 'none',
    confidence: 0,
    stabilization: {
      pendingGesture: 'neutral',
      frames: 0,
      required: config.stabilizationFrames,
    },
    classifierDiagnostics: createInitialClassifierDiagnostics(),
    interactionMode: 'none',
    interactionStrength: 0,
    handPosition: null,
    twoHandSpread: null,
    formationCooldownRemainingMs: 0,
    lastInteractionUpdatedAt: null,
    activeEffects: createInitialEffectsSummary(effectsConfig),
    statusMessage: config.enabled
      ? 'Connect camera to start gesture control'
      : 'Gesture control disabled',
  };
}

export type ParticleEffectsBridge = Pick<
  ParticleEngineController,
  | 'setInteractionPosition'
  | 'setInteractionStrength'
  | 'setInteractionMode'
  | 'clearInteraction'
  | 'getInteractionDebugState'
  | 'setGestureColor'
  | 'setTrailEnabled'
  | 'setTrailIntensity'
  | 'updateTrailPosition'
  | 'clearTrails'
  | 'triggerExplosion'
  | 'setGestureParticleSize'
  | 'setExpansionFactor'
  | 'setAmbientIntensity'
  | 'setAmbientOptions'
  | 'resetGestureEffects'
>;

export interface UseGestureControlOptions {
  handTracking: HandTrackingAPI;
  handTrackingStatus: HandTrackingStatus;
  cameraState: CameraConnectionState;
  engineStatus: EngineStatus;
  isMirrored: boolean;
  particleBridge: ParticleEffectsBridge;
  config: GestureConfig;
  effectsConfig: AdvancedEffectsConfig;
  profileMappings: GestureProfileMappings;
  calibration?: GestureCalibrationData | null;
  onAdvanceFormation: () => void;
}

export interface UseGestureControlResult {
  telemetry: GestureTelemetry;
  resetInteraction: () => void;
}

export function useGestureControl({
  handTracking,
  handTrackingStatus,
  cameraState,
  engineStatus,
  isMirrored,
  particleBridge,
  config,
  effectsConfig,
  profileMappings,
  calibration = null,
  onAdvanceFormation,
}: UseGestureControlOptions): UseGestureControlResult {
  const { subscribeFrames } = handTracking;

  const controllerRef = useRef<GestureController | null>(null);
  const configRef = useRef<GestureConfig>(config);
  const effectsConfigRef = useRef<AdvancedEffectsConfig>(effectsConfig);
  const mappingsRef = useRef<GestureProfileMappings>(profileMappings);
  const calibrationRef = useRef<GestureCalibrationData | null>(calibration);
  const isMirroredRef = useRef<boolean>(isMirrored);
  const engineReadyRef = useRef<boolean>(engineStatus === 'ready');
  const onAdvanceFormationRef = useRef<() => void>(onAdvanceFormation);
  const bridgeRef = useRef<ParticleEffectsBridge>(particleBridge);

  const lastSnapshotAtRef = useRef<number>(0);
  const lastFrameReceivedAtRef = useRef<number | null>(null);
  const framesReceivedCountRef = useRef<number>(0);
  const lastInteractionUpdatedAtRef = useRef<number | null>(null);
  const lastTelemetryEmitRef = useRef<number>(0);
  const lastModeRef = useRef<string>('none');
  const lastGestureRef = useRef<string>('neutral');
  const lastRawGestureRef = useRef<string>('neutral');

  const [telemetry, setTelemetry] = useState<GestureTelemetry>(() =>
    createInitialTelemetry(config, effectsConfig),
  );

  useEffect(() => {
    isMirroredRef.current = isMirrored;
  }, [isMirrored]);

  useEffect(() => {
    engineReadyRef.current = engineStatus === 'ready';
  }, [engineStatus]);

  useEffect(() => {
    onAdvanceFormationRef.current = onAdvanceFormation;
  }, [onAdvanceFormation]);

  useEffect(() => {
    bridgeRef.current = particleBridge;
  }, [particleBridge]);

  const resetInteraction = useCallback(() => {
    controllerRef.current?.reset();
    bridgeRef.current.resetGestureEffects();
    lastModeRef.current = 'none';
    lastGestureRef.current = 'neutral';
    lastRawGestureRef.current = 'neutral';
  }, []);

  useEffect(() => {
    configRef.current = config;
    controllerRef.current?.updateConfig(config);
    if (!config.enabled) {
      bridgeRef.current.resetGestureEffects();
      lastModeRef.current = 'none';
      lastGestureRef.current = 'neutral';
      lastRawGestureRef.current = 'neutral';
    }
  }, [config]);

  useEffect(() => {
    effectsConfigRef.current = effectsConfig;
    controllerRef.current?.updateEffectsConfig(effectsConfig);
    const bridge = bridgeRef.current;
    bridge.setTrailEnabled(
      effectsConfig.trails.enabled ||
        mappingsRef.current['hand-movement'] === 'trails',
    );
    bridge.setTrailIntensity(effectsConfig.trails.intensity);
    bridge.setAmbientOptions({
      ambientGlowEnabled: effectsConfig.ambient.enabled,
      backgroundParticlesEnabled:
        effectsConfig.ambient.enabled &&
        effectsConfig.ambient.backgroundParticlesEnabled,
      vignetteEnabled:
        effectsConfig.ambient.enabled && effectsConfig.ambient.vignetteEnabled,
    });
    if (!effectsConfig.colorReactions.enabled) {
      bridge.setGestureColor(null, 0);
    }
    if (!effectsConfig.pinchSize.enabled) {
      bridge.setGestureParticleSize(null);
    }
    if (!effectsConfig.twoHandExpansion.enabled) {
      bridge.setExpansionFactor(1);
    }
  }, [effectsConfig]);

  useEffect(() => {
    calibrationRef.current = calibration;
    controllerRef.current?.updateCalibration(calibration);
  }, [calibration]);

  useEffect(() => {
    mappingsRef.current = profileMappings;
    controllerRef.current?.updateProfileMappings(profileMappings);
    bridgeRef.current.setTrailEnabled(
      effectsConfigRef.current.trails.enabled ||
        profileMappings['hand-movement'] === 'trails',
    );
  }, [profileMappings]);

  const isTrackingPipelineReady =
    config.enabled &&
    cameraState === 'connected' &&
    handTrackingStatus !== 'error' &&
    handTrackingStatus !== 'offline';

  useEffect(() => {
    if (!isTrackingPipelineReady) {
      framesReceivedCountRef.current = 0;
      lastFrameReceivedAtRef.current = null;
      resetInteraction();
      return;
    }

    const controller =
      controllerRef.current ??
      new GestureController(
        configRef.current,
        effectsConfigRef.current,
        mappingsRef.current,
        calibrationRef.current,
      );
    controllerRef.current = controller;
    controller.updateConfig(configRef.current);
    controller.updateEffectsConfig(effectsConfigRef.current);
    controller.updateProfileMappings(mappingsRef.current);
    controller.updateCalibration(calibrationRef.current);

    const unsubscribe = subscribeFrames((snapshot) => {
      const now = performance.now();
      lastSnapshotAtRef.current = now;
      framesReceivedCountRef.current += 1;
      lastFrameReceivedAtRef.current = Date.now();

      const update = controller.processSnapshot(snapshot, {
        isMirrored: isMirroredRef.current,
      });

      const { interaction, effects } = update;
      const engine = bridgeRef.current;

      // 1. Core interaction mode & coordinates
      const hasActiveForce =
        interaction.mode !== 'none' && interaction.strength > 0.001;
      if (!hasActiveForce) {
        if (lastModeRef.current !== 'none') {
          engine.clearInteraction();
        }
      } else {
        engine.setInteractionMode(interaction.mode);
        engine.setInteractionPosition(
          interaction.position.x,
          interaction.position.y,
        );
        engine.setInteractionStrength(interaction.strength);
      }

      // 2. Phase 5 Color Reactions
      engine.setGestureColor(effects.colorHex, effects.colorIntensityBoost);

      // 3. Phase 5 Particle Trails
      if (effects.trailEmit && update.activeHand !== 'none') {
        engine.setTrailEnabled(true);
        engine.updateTrailPosition(
          effects.trailX,
          effects.trailY,
          effects.trailSpeed,
        );
      } else if (update.activeHand === 'none') {
        engine.clearTrails();
      }

      // 4. Phase 5 Gesture Explosion
      if (effects.explosionTriggered) {
        engine.triggerExplosion(
          effects.explosionX,
          effects.explosionY,
          effects.explosionIntensity,
        );
      }

      // 5. Phase 5 Pinch Particle Size
      engine.setGestureParticleSize(effects.pinchParticleSize);

      // 6. Phase 5 Two-Hand Expansion / Profile Scale
      engine.setExpansionFactor(effects.expansionFactor);

      // 7. Phase 5 Dynamic Ambient Background Intensity
      engine.setAmbientIntensity(effects.ambientIntensity);

      if (update.shouldAdvanceFormation) {
        onAdvanceFormationRef.current();
      }

      const appliedAnyEffect =
        engineReadyRef.current &&
        (hasActiveForce ||
          effects.explosionTriggered ||
          effects.colorHex !== null ||
          effects.pinchParticleSize !== null ||
          Math.abs(effects.expansionFactor - 1) > 0.03 ||
          (effects.trailEmit && update.activeHand !== 'none'));

      if (appliedAnyEffect) {
        lastInteractionUpdatedAtRef.current = Date.now();
      }

      const stateChanged =
        update.gesture !== lastGestureRef.current ||
        update.rawGesture !== lastRawGestureRef.current ||
        interaction.mode !== lastModeRef.current ||
        effects.explosionTriggered;

      lastGestureRef.current = update.gesture;
      lastRawGestureRef.current = update.rawGesture;
      lastModeRef.current = interaction.mode;

      if (
        stateChanged ||
        now - lastTelemetryEmitRef.current >= TELEMETRY_INTERVAL_MS
      ) {
        lastTelemetryEmitRef.current = now;
        setTelemetry({
          enabled: configRef.current.enabled,
          controllerActive: controllerRef.current !== null,
          subscriptionActive: true,
          framesReceivedCount: framesReceivedCountRef.current,
          lastFrameReceivedAt: lastFrameReceivedAtRef.current,
          rawGesture: update.rawGesture,
          rawConfidence: update.rawConfidence,
          detectedGesture: update.gesture,
          activeHand: update.activeHand,
          confidence: update.confidence,
          stabilization: update.stabilization,
          classifierDiagnostics: update.classifierDiagnostics,
          interactionMode: interaction.mode,
          interactionStrength: interaction.strength,
          handPosition:
            update.activeHand !== 'none' ? interaction.position : null,
          twoHandSpread: update.twoHandSpread,
          formationCooldownRemainingMs: update.formationCooldownRemainingMs,
          lastInteractionUpdatedAt: lastInteractionUpdatedAtRef.current,
          activeEffects: {
            colorActive: effects.colorHex !== null,
            activeColorHex: effects.colorHex,
            trailsActive: effects.trailEmit && update.activeHand !== 'none',
            explosionActive: effects.explosionTriggered,
            explosionCooldownRemainingMs: effects.explosionCooldownRemainingMs,
            pinchSizeActive: effects.pinchParticleSize !== null,
            pinchParticleSize: effects.pinchParticleSize,
            twoHandExpansionActive: Math.abs(effects.expansionFactor - 1) > 0.03,
            expansionFactor: effects.expansionFactor,
            ambientIntensity: effects.ambientIntensity,
          },
          statusMessage: update.statusMessage,
        });
      }
    });

    const staleTimer = window.setInterval(() => {
      if (
        lastSnapshotAtRef.current > 0 &&
        performance.now() - lastSnapshotAtRef.current >
          STALE_TRACKING_THRESHOLD_MS &&
        lastModeRef.current !== 'none'
      ) {
        resetInteraction();
        setTelemetry((prev) => ({
          ...createInitialTelemetry(
            configRef.current,
            effectsConfigRef.current,
          ),
          controllerActive: controllerRef.current !== null,
          subscriptionActive: true,
          framesReceivedCount: framesReceivedCountRef.current,
          lastFrameReceivedAt: lastFrameReceivedAtRef.current,
          activeEffects: prev.activeEffects,
          statusMessage: 'Tracking stalled · Effects cleared',
        }));
      }
    }, 350);

    const handleVisibility = () => {
      if (document.hidden) {
        resetInteraction();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      window.clearInterval(staleTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      resetInteraction();
    };
  }, [isTrackingPipelineReady, resetInteraction, subscribeFrames]);

  if (!config.enabled) {
    return {
      telemetry: {
        ...createInitialTelemetry(config, effectsConfig),
        statusMessage: 'Gesture control disabled',
      },
      resetInteraction,
    };
  }

  if (cameraState !== 'connected') {
    return {
      telemetry: {
        ...createInitialTelemetry(config, effectsConfig),
        statusMessage: 'Connect camera to start gesture control',
      },
      resetInteraction,
    };
  }

  if (handTrackingStatus === 'error') {
    return {
      telemetry: {
        ...createInitialTelemetry(config, effectsConfig),
        statusMessage: 'Hand tracking unavailable · Effects cleared',
      },
      resetInteraction,
    };
  }

  if (handTrackingStatus === 'loading-model') {
    return {
      telemetry: {
        ...createInitialTelemetry(config, effectsConfig),
        controllerActive: true,
        subscriptionActive: true,
        statusMessage: 'Loading MediaPipe hand tracking model...',
      },
      resetInteraction,
    };
  }

  return {
    telemetry,
    resetInteraction,
  };
}
