import type { InteractionMode } from '../types/engine';
import type {
  HandednessLabel,
  HandTrackingFrameSnapshot,
  TrackedHand,
} from '../vision/HandLandmarkTypes';
import { ExplosionTriggerDetector } from './ExplosionTriggerDetector';
import {
  applyCalibrationToConfig,
  validateCalibrationData,
  type GestureCalibrationData,
} from './GestureCalibration';
import { classifyHandLandmarks } from './GestureClassifier';
import { resolveGestureColorReaction } from './GestureColorMapper';
import { DEFAULT_GESTURE_CONFIG, GESTURE_LABELS } from './GestureConfig';
import {
  DEFAULT_ADVANCED_EFFECTS_CONFIG,
  type AdvancedEffectsConfig,
} from './GestureEffectsConfig';
import { BUILTIN_GESTURE_PROFILES } from './GestureProfiles';
import type {
  FingerGestureAction,
  GestureProfileMappings,
} from './GestureProfileTypes';
import { GestureSmoother } from './GestureSmoother';
import type {
  ActiveHandSelection,
  ClassifierDiagnostics,
  GestureClassificationResult,
  GestureConfig,
  GestureEffectsUpdate,
  GestureFrameUpdate,
  NormalizedPoint2D,
} from './GestureTypes';
import { PinchSizeController } from './PinchSizeController';
import { TwoHandExpansionTracker } from './TwoHandExpansionTracker';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function toStageInteractionCoords(
  palmX: number,
  palmY: number,
  isMirrored: boolean,
): NormalizedPoint2D {
  const displayX = isMirrored ? 1 - palmX : palmX;
  return {
    x: clamp((displayX - 0.5) * 2, -1, 1),
    y: clamp((0.5 - palmY) * 2, -1, 1),
  };
}

function actionToInteractionMode(action: FingerGestureAction): InteractionMode {
  switch (action) {
    case 'repel':
      return 'repel';
    case 'attract':
      return 'attract';
    case 'orbit':
    case 'pinch-size-orbit':
      return 'orbit';
    default:
      return 'none';
  }
}

function computeGestureRawStrength(
  classification: GestureClassificationResult,
  sensitivity: number,
  config: GestureConfig,
): number {
  const sens = clamp(sensitivity, 0.25, 2.0);
  switch (classification.gesture) {
    case 'open-palm': {
      const opennessBoost = 0.55 + classification.openness * 0.65;
      return clamp(opennessBoost * sens, 0, 2.5);
    }
    case 'closed-fist': {
      const centerDist = Math.hypot(
        classification.palmCenter.x - 0.5,
        classification.palmCenter.y - 0.5,
      );
      const focusFactor = 1.15 - clamp(centerDist * 0.7, 0, 0.4);
      return clamp(0.85 * focusFactor * sens, 0, 2.5);
    }
    case 'pinch': {
      const tightness = clamp(
        1 - classification.pinchRatio / Math.max(config.pinchExitRatio, 0.1),
        0.15,
        1,
      );
      return clamp((0.65 + tightness * 0.85) * sens, 0, 2.5);
    }
    case 'two-fingers':
    case 'neutral':
      return 0;
  }
}

function createEmptyClassifierDiagnostics(
  videoWidth = 0,
  videoHeight = 0,
): ClassifierDiagnostics {
  const aspectRatio =
    videoWidth > 0 && videoHeight > 0 ? videoWidth / videoHeight : 1;
  return {
    landmarkCount: 0,
    videoWidth,
    videoHeight,
    aspectRatio,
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

function createNeutralEffectsUpdate(
  baselineAmbient: number,
  cooldownRemainingMs = 0,
): GestureEffectsUpdate {
  return {
    colorHex: null,
    colorIntensityBoost: 0,
    trailEmit: false,
    trailX: 0,
    trailY: 0,
    trailSpeed: 0,
    explosionTriggered: false,
    explosionX: 0,
    explosionY: 0,
    explosionIntensity: 0,
    explosionCooldownRemainingMs: cooldownRemainingMs,
    pinchParticleSize: null,
    expansionFactor: 1,
    ambientIntensity: baselineAmbient,
  };
}

export interface ProcessSnapshotOptions {
  isMirrored: boolean;
}

/**
 * Coordinates multi-hand classification, interaction profile mappings, smoothing,
 * color reactions, particle trails, explosions, pinch size, two-hand expansion,
 * and ambient background intensity.
 */
export class GestureController {
  private readonly smoother = new GestureSmoother();
  private readonly pinchSizeController = new PinchSizeController();
  private readonly explosionDetector = new ExplosionTriggerDetector();
  private readonly twoHandExpansion = new TwoHandExpansionTracker();

  private stickyPrimaryHandedness: HandednessLabel | null = null;
  private config: GestureConfig;
  private effectsConfig: AdvancedEffectsConfig;
  private profileMappings: GestureProfileMappings;
  private calibration: GestureCalibrationData | null = null;

  constructor(
    initialConfig: GestureConfig = DEFAULT_GESTURE_CONFIG,
    initialEffects: AdvancedEffectsConfig = DEFAULT_ADVANCED_EFFECTS_CONFIG,
    initialMappings: GestureProfileMappings = BUILTIN_GESTURE_PROFILES.classic
      .mappings,
    initialCalibration: GestureCalibrationData | null = null,
  ) {
    this.config = { ...initialConfig };
    this.effectsConfig = initialEffects;
    this.profileMappings = initialMappings;
    this.calibration = initialCalibration;
  }

  public updateCalibration(nextCalibration: GestureCalibrationData | null): void {
    this.calibration = nextCalibration;
  }

  public updateConfig(nextConfig: GestureConfig): void {
    const wasEnabled = this.config.enabled;
    this.config = { ...nextConfig };
    if (wasEnabled && !nextConfig.enabled) {
      this.reset();
    }
  }

  public updateEffectsConfig(nextEffects: AdvancedEffectsConfig): void {
    this.effectsConfig = nextEffects;
    if (!nextEffects.pinchSize.enabled) {
      this.pinchSizeController.reset();
    }
    if (!nextEffects.twoHandExpansion.enabled) {
      this.twoHandExpansion.reset();
    }
  }

  public updateProfileMappings(nextMappings: GestureProfileMappings): void {
    this.profileMappings = nextMappings;
  }

  public reset(): void {
    this.smoother.reset();
    this.pinchSizeController.reset();
    this.explosionDetector.reset();
    this.twoHandExpansion.reset();
    this.stickyPrimaryHandedness = null;
  }

  public processSnapshot(
    snapshot: HandTrackingFrameSnapshot,
    options: ProcessSnapshotOptions,
  ): GestureFrameUpdate {
    const baseAmbient = this.effectsConfig.ambient.enabled
      ? 0.45 + this.effectsConfig.ambient.glowIntensity * 0.35
      : 0.35;

    if (!this.config.enabled) {
      this.reset();
      return {
        rawGesture: 'neutral',
        rawConfidence: 0,
        gesture: 'neutral',
        confidence: 0,
        stabilization: {
          pendingGesture: 'neutral',
          frames: 0,
          required: this.config.stabilizationFrames,
        },
        classifierDiagnostics: createEmptyClassifierDiagnostics(
          snapshot.videoWidth,
          snapshot.videoHeight,
        ),
        activeHand: 'none',
        primaryHandedness: null,
        interaction: {
          mode: 'none',
          strength: 0,
          position: { x: 0, y: 0 },
          activeHand: 'none',
        },
        twoHandSpread: null,
        shouldAdvanceFormation: false,
        formationCooldownRemainingMs: 0,
        transition: null,
        effects: createNeutralEffectsUpdate(baseAmbient),
        statusMessage: 'Gesture control disabled',
      };
    }

    const hands = snapshot.hands;
    if (hands.length === 0) {
      const smooth = this.smoother.update(
        {
          candidateGesture: 'neutral',
          confidence: 0,
          position: { x: 0, y: 0 },
          targetStrength: 0,
          timestamp: snapshot.timestamp,
          hasHand: false,
        },
        this.config,
      );

      if (!smooth.inGracePeriod) {
        this.stickyPrimaryHandedness = null;
        this.pinchSizeController.reset();
        this.explosionDetector.updateMovement(
          null,
          snapshot.timestamp,
          this.effectsConfig.explosion,
          false,
        );
      }

      const expansionResult = this.twoHandExpansion.update(
        null,
        this.effectsConfig.twoHandExpansion,
      );

      const mappedAction =
        smooth.stabilizedGesture !== 'neutral'
          ? this.profileMappings[smooth.stabilizedGesture]
          : 'none';
      const mode = actionToInteractionMode(mappedAction);

      return {
        rawGesture: 'neutral',
        rawConfidence: 0,
        gesture: smooth.stabilizedGesture,
        confidence: smooth.confidence,
        stabilization: smooth.stabilization,
        classifierDiagnostics: createEmptyClassifierDiagnostics(
          snapshot.videoWidth,
          snapshot.videoHeight,
        ),
        activeHand: smooth.inGracePeriod
          ? this.handednessToActiveHand(this.stickyPrimaryHandedness)
          : 'none',
        primaryHandedness: smooth.inGracePeriod
          ? this.stickyPrimaryHandedness
          : null,
        interaction: {
          mode,
          strength: mode === 'none' ? 0 : smooth.smoothedStrength,
          position: smooth.smoothedPosition,
          activeHand: smooth.inGracePeriod
            ? this.handednessToActiveHand(this.stickyPrimaryHandedness)
            : 'none',
        },
        twoHandSpread: null,
        shouldAdvanceFormation: false,
        formationCooldownRemainingMs: smooth.formationCooldownRemainingMs,
        transition: smooth.transition,
        effects: {
          ...createNeutralEffectsUpdate(baseAmbient),
          expansionFactor: expansionResult.factor,
        },
        statusMessage: smooth.inGracePeriod
          ? 'Holding briefly during tracking gap...'
          : 'No hand detected in frame',
      };
    }

    const previousGesture = this.smoother.getStabilizedGesture();
    const aspectRatio =
      snapshot.videoWidth > 0 && snapshot.videoHeight > 0
        ? snapshot.videoWidth / snapshot.videoHeight
        : 1.0;

    const activeCalibration =
      this.calibration &&
      this.calibration.enabled &&
      validateCalibrationData(this.calibration).valid
        ? this.calibration
        : null;
    const effectiveConfig = applyCalibrationToConfig(
      this.config,
      activeCalibration,
    );
    const effectiveSensitivity = activeCalibration
      ? clamp(
          effectiveConfig.sensitivity * activeCalibration.movementSensitivity,
          0.25,
          2.2,
        )
      : effectiveConfig.sensitivity;

    const classified = hands.map((hand) => ({
      hand,
      result: classifyHandLandmarks(hand.landmarks, {
        previousGesture,
        config: effectiveConfig,
        aspectRatio,
        calibration: activeCalibration,
      }),
    }));

    const primaryEntry = this.selectPrimaryHand(classified);
    this.stickyPrimaryHandedness = primaryEntry.hand.handedness;

    let activeHand: ActiveHandSelection = this.handednessToActiveHand(
      primaryEntry.hand.handedness,
    );
    let candidateGesture = primaryEntry.result.gesture;
    let candidateConfidence = primaryEntry.result.confidence;
    let targetCoords = toStageInteractionCoords(
      primaryEntry.result.palmCenter.x,
      primaryEntry.result.palmCenter.y,
      options.isMirrored,
    );
    let targetStrength = computeGestureRawStrength(
      primaryEntry.result,
      effectiveSensitivity,
      effectiveConfig,
    );
    let twoHandSpread: number | null = null;
    let twoHandDistance: number | null = null;

    if (classified.length >= 2) {
      const first = classified[0];
      const second = classified[1];
      const spread = Math.hypot(
        first.result.palmCenter.x - second.result.palmCenter.x,
        first.result.palmCenter.y - second.result.palmCenter.y,
      );
      twoHandDistance = spread;
      twoHandSpread = clamp(spread, 0, 1.4);

      if (
        first.result.gesture === 'open-palm' &&
        second.result.gesture === 'open-palm'
      ) {
        activeHand = 'both';
        candidateGesture = 'open-palm';
        candidateConfidence =
          (first.result.confidence + second.result.confidence) * 0.5;
        const midX =
          (first.result.palmCenter.x + second.result.palmCenter.x) * 0.5;
        const midY =
          (first.result.palmCenter.y + second.result.palmCenter.y) * 0.5;
        targetCoords = toStageInteractionCoords(midX, midY, options.isMirrored);
        const spreadBoost = 1 + clamp(spread * 0.85, 0, 0.75);
        targetStrength = clamp(
          ((computeGestureRawStrength(
            first.result,
            effectiveSensitivity,
            effectiveConfig,
          ) +
            computeGestureRawStrength(
              second.result,
              effectiveSensitivity,
              effectiveConfig,
            )) *
            0.5) *
            spreadBoost,
          0,
          2.5,
        );
      } else if (
        first.result.gesture === 'closed-fist' &&
        second.result.gesture === 'closed-fist'
      ) {
        activeHand = 'both';
        candidateGesture = 'closed-fist';
        candidateConfidence =
          (first.result.confidence + second.result.confidence) * 0.5;
        const midX =
          (first.result.palmCenter.x + second.result.palmCenter.x) * 0.5;
        const midY =
          (first.result.palmCenter.y + second.result.palmCenter.y) * 0.5;
        targetCoords = toStageInteractionCoords(midX, midY, options.isMirrored);
        targetStrength = clamp(targetStrength * 1.25, 0, 2.5);
      } else if (this.effectsConfig.twoHandExpansion.enabled) {
        activeHand = 'both';
      }
    }

    const smooth = this.smoother.update(
      {
        candidateGesture,
        confidence: candidateConfidence,
        position: targetCoords,
        targetStrength,
        timestamp: snapshot.timestamp,
        hasHand: true,
      },
      this.config,
    );

    const movementAction = this.profileMappings['hand-movement'];
    const activeGestureAction: FingerGestureAction =
      smooth.stabilizedGesture !== 'neutral'
        ? this.profileMappings[smooth.stabilizedGesture]
        : 'none';

    const mode: InteractionMode =
      movementAction === 'none' && activeGestureAction === 'none'
        ? 'none'
        : actionToInteractionMode(activeGestureAction);
    const strength = mode === 'none' ? 0 : smooth.smoothedStrength;

    // 1. Formation switching (supports Two Fingers or any profile action mapped to next-formation)
    let shouldAdvanceFormation = smooth.shouldAdvanceFormation;
    if (
      smooth.transition &&
      smooth.transition.to !== 'neutral' &&
      this.profileMappings[smooth.transition.to] === 'next-formation' &&
      smooth.transition.to !== 'two-fingers' &&
      this.config.formationSwitchingEnabled
    ) {
      shouldAdvanceFormation = true;
    }
    if (
      smooth.stabilizedGesture === 'two-fingers' &&
      activeGestureAction !== 'next-formation'
    ) {
      shouldAdvanceFormation = false;
    }

    // 2. Fast-hand movement & gesture-triggered Explosion
    const allowFastMoveExplosion =
      movementAction === 'explosion' ||
      (movementAction !== 'none' && this.effectsConfig.explosion.enabled);

    let explosionResult = this.explosionDetector.updateMovement(
      smooth.smoothedPosition,
      snapshot.timestamp,
      this.effectsConfig.explosion,
      allowFastMoveExplosion,
    );

    if (
      !explosionResult.triggered &&
      smooth.transition &&
      smooth.transition.to !== 'neutral' &&
      this.profileMappings[smooth.transition.to] === 'explosion'
    ) {
      explosionResult = this.explosionDetector.tryTriggerFromGesture(
        smooth.smoothedPosition,
        snapshot.timestamp,
        this.effectsConfig.explosion,
      );
    }

    // 3. Gesture-based particle color reaction
    const forceColorReaction = activeGestureAction === 'color-react';
    const colorResult = resolveGestureColorReaction(
      smooth.stabilizedGesture,
      explosionResult.speed,
      this.effectsConfig.colorReactions,
      forceColorReaction,
    );

    // 4. Pinch-controlled particle size
    const isPinchActive = smooth.stabilizedGesture === 'pinch';
    const forcePinchSize =
      activeGestureAction === 'pinch-size' ||
      activeGestureAction === 'pinch-size-orbit';
    const pinchParticleSize = this.pinchSizeController.update(
      isPinchActive,
      primaryEntry.result.pinchRatio,
      this.effectsConfig.pinchSize,
      this.config,
      forcePinchSize,
    );

    // 5. Two-hand expansion & single-hand expand/contract actions
    const twoHandResult = this.twoHandExpansion.update(
      twoHandDistance,
      this.effectsConfig.twoHandExpansion,
    );
    let expansionFactor = twoHandResult.factor;
    if (!twoHandResult.active) {
      if (activeGestureAction === 'expand') {
        expansionFactor = 1.32;
      } else if (activeGestureAction === 'contract') {
        expansionFactor = 0.68;
      }
    }

    // 6. Particle trails
    const trailEmit =
      movementAction !== 'none' &&
      (this.effectsConfig.trails.enabled || movementAction === 'trails');

    // 7. Ambient background intensity
    let ambientIntensity = baseAmbient;
    if (this.effectsConfig.ambient.enabled) {
      if (explosionResult.triggered) {
        ambientIntensity = Math.min(1.5, baseAmbient + 0.65);
      } else if (
        activeGestureAction === 'expand' ||
        activeGestureAction === 'ambient-glow' ||
        smooth.stabilizedGesture === 'open-palm'
      ) {
        ambientIntensity = Math.min(1.4, baseAmbient + 0.35);
      } else if (smooth.stabilizedGesture === 'closed-fist') {
        ambientIntensity = Math.min(1.3, baseAmbient + 0.2);
      } else if (smooth.stabilizedGesture === 'pinch') {
        ambientIntensity = Math.min(1.35, baseAmbient + 0.28);
      }
    }

    const statusMessage =
      smooth.stabilizedGesture === 'neutral'
        ? 'Tracking hand · Show a gesture to interact'
        : `${GESTURE_LABELS[smooth.stabilizedGesture]} active`;

    return {
      rawGesture: candidateGesture,
      rawConfidence: candidateConfidence,
      gesture: smooth.stabilizedGesture,
      confidence: smooth.confidence,
      stabilization: smooth.stabilization,
      classifierDiagnostics: {
        landmarkCount: primaryEntry.hand.landmarks.length,
        videoWidth: snapshot.videoWidth,
        videoHeight: snapshot.videoHeight,
        aspectRatio,
        fingerStates: primaryEntry.result.fingerStates,
        thumbIndexDistance: primaryEntry.result.pinchRatio,
        fingerExtensionRatios: primaryEntry.result.fingerExtensionRatios,
      },
      activeHand,
      primaryHandedness: primaryEntry.hand.handedness,
      interaction: {
        mode,
        strength,
        position: smooth.smoothedPosition,
        activeHand,
      },
      twoHandSpread,
      shouldAdvanceFormation,
      formationCooldownRemainingMs: smooth.formationCooldownRemainingMs,
      transition: smooth.transition,
      effects: {
        colorHex: colorResult.overrideHex,
        colorIntensityBoost: colorResult.intensityBoost,
        trailEmit,
        trailX: smooth.smoothedPosition.x,
        trailY: smooth.smoothedPosition.y,
        trailSpeed: explosionResult.speed,
        explosionTriggered: explosionResult.triggered,
        explosionX: explosionResult.x,
        explosionY: explosionResult.y,
        explosionIntensity: explosionResult.intensity,
        explosionCooldownRemainingMs: explosionResult.cooldownRemainingMs,
        pinchParticleSize,
        expansionFactor,
        ambientIntensity,
      },
      statusMessage,
    };
  }

  private selectPrimaryHand(
    classified: readonly {
      hand: TrackedHand;
      result: GestureClassificationResult;
    }[],
  ): { hand: TrackedHand; result: GestureClassificationResult } {
    const pref = this.config.primaryHandPreference;

    if (pref === 'left' || pref === 'right') {
      const targetLabel = pref === 'left' ? 'Left' : 'Right';
      const preferred = classified.find(
        (entry) => entry.hand.handedness === targetLabel,
      );
      if (preferred) {
        return preferred;
      }
    }

    if (this.stickyPrimaryHandedness) {
      const sticky = classified.find(
        (entry) => entry.hand.handedness === this.stickyPrimaryHandedness,
      );
      if (sticky) {
        return sticky;
      }
    }

    return classified[0];
  }

  private handednessToActiveHand(
    handedness: HandednessLabel | null,
  ): ActiveHandSelection {
    if (handedness === 'Left') {
      return 'left';
    }
    if (handedness === 'Right') {
      return 'right';
    }
    return 'none';
  }
}
