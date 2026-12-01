import type {
  GestureConfig,
  GestureName,
  GestureTransitionEvent,
  NormalizedPoint2D,
  StabilizationProgress,
} from './GestureTypes';

export interface SmootherSampleInput {
  candidateGesture: GestureName;
  confidence: number;
  position: NormalizedPoint2D;
  targetStrength: number;
  timestamp: number;
  hasHand: boolean;
}

export interface SmootherOutput {
  stabilizedGesture: GestureName;
  confidence: number;
  stabilization: StabilizationProgress;
  smoothedPosition: NormalizedPoint2D;
  smoothedStrength: number;
  shouldAdvanceFormation: boolean;
  formationCooldownRemainingMs: number;
  transition: GestureTransitionEvent | null;
  inGracePeriod: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Stabilizes raw per-frame gesture predictions using consecutive-frame voting,
 * minimum hold duration, formation-switch cooldown, tracking-loss grace periods,
 * and exponential smoothing for coordinates and interaction strength.
 */
export class GestureSmoother {
  private stabilizedGesture: GestureName = 'neutral';
  private stabilizedConfidence = 0;
  private gestureEnteredAt = 0;

  private pendingGesture: GestureName = 'neutral';
  private pendingFrames = 0;

  private lastValidTrackingAt = 0;
  private lastFormationSwitchAt = -Infinity;

  private smoothedPos: NormalizedPoint2D = { x: 0, y: 0 };
  private hasPositionSample = false;
  private smoothedStrength = 0;

  public getStabilizedGesture(): GestureName {
    return this.stabilizedGesture;
  }

  public reset(): void {
    this.stabilizedGesture = 'neutral';
    this.stabilizedConfidence = 0;
    this.gestureEnteredAt = 0;
    this.pendingGesture = 'neutral';
    this.pendingFrames = 0;
    this.lastValidTrackingAt = 0;
    this.hasPositionSample = false;
    this.smoothedPos = { x: 0, y: 0 };
    this.smoothedStrength = 0;
  }

  public update(
    input: SmootherSampleInput,
    config: GestureConfig,
  ): SmootherOutput {
    const now = input.timestamp;
    const cooldownRemaining = this.getCooldownRemaining(now, config);

    if (!input.hasHand) {
      const timeSinceLost =
        this.lastValidTrackingAt > 0 ? now - this.lastValidTrackingAt : Infinity;

      if (
        this.lastValidTrackingAt > 0 &&
        timeSinceLost <= config.lossGraceMs &&
        this.stabilizedGesture !== 'neutral'
      ) {
        // Hold smoothly during brief tracking drop
        this.smoothedStrength *= 0.92;
        return {
          stabilizedGesture: this.stabilizedGesture,
          confidence: this.stabilizedConfidence,
          stabilization: {
            pendingGesture: this.stabilizedGesture,
            frames: config.stabilizationFrames,
            required: config.stabilizationFrames,
          },
          smoothedPosition: { ...this.smoothedPos },
          smoothedStrength: this.smoothedStrength,
          shouldAdvanceFormation: false,
          formationCooldownRemainingMs: cooldownRemaining,
          transition: null,
          inGracePeriod: true,
        };
      }

      // Grace period expired -> safely reset to neutral
      const previous = this.stabilizedGesture;
      this.reset();
      return {
        stabilizedGesture: 'neutral',
        confidence: 0,
        stabilization: {
          pendingGesture: 'neutral',
          frames: 0,
          required: config.stabilizationFrames,
        },
        smoothedPosition: { x: 0, y: 0 },
        smoothedStrength: 0,
        shouldAdvanceFormation: false,
        formationCooldownRemainingMs: cooldownRemaining,
        transition:
          previous !== 'neutral'
            ? { from: previous, to: 'neutral', timestamp: now }
            : null,
        inGracePeriod: false,
      };
    }

    this.lastValidTrackingAt = now;

    // Position EMA smoothing
    const posAlpha = clamp(1 - config.smoothing, 0.12, 1.0);
    if (!this.hasPositionSample) {
      this.smoothedPos.x = clamp(input.position.x, -1, 1);
      this.smoothedPos.y = clamp(input.position.y, -1, 1);
      this.hasPositionSample = true;
    } else {
      this.smoothedPos.x = clamp(
        this.smoothedPos.x + (input.position.x - this.smoothedPos.x) * posAlpha,
        -1,
        1,
      );
      this.smoothedPos.y = clamp(
        this.smoothedPos.y + (input.position.y - this.smoothedPos.y) * posAlpha,
        -1,
        1,
      );
    }

    // Gate low-confidence raw classifications to neutral
    const gatedCandidate: GestureName =
      input.confidence >= config.minConfidence
        ? input.candidateGesture
        : 'neutral';

    let transition: GestureTransitionEvent | null = null;
    let shouldAdvanceFormation = false;

    if (gatedCandidate === this.stabilizedGesture) {
      this.pendingGesture = gatedCandidate;
      this.pendingFrames = 0;
      this.stabilizedConfidence = input.confidence;
    } else {
      if (gatedCandidate === this.pendingGesture) {
        this.pendingFrames += 1;
      } else {
        this.pendingGesture = gatedCandidate;
        this.pendingFrames = 1;
      }

      const requiredFrames = Math.max(1, Math.round(config.stabilizationFrames));
      const holdElapsed =
        this.gestureEnteredAt > 0 ? now - this.gestureEnteredAt : Infinity;

      if (
        this.pendingFrames >= requiredFrames &&
        (this.stabilizedGesture === 'neutral' || holdElapsed >= config.minHoldMs)
      ) {
        const prevGesture = this.stabilizedGesture;
        this.stabilizedGesture = gatedCandidate;
        this.stabilizedConfidence = input.confidence;
        this.gestureEnteredAt = now;
        this.pendingFrames = 0;

        transition = {
          from: prevGesture,
          to: gatedCandidate,
          timestamp: now,
        };

        if (
          gatedCandidate === 'two-fingers' &&
          config.formationSwitchingEnabled &&
          now - this.lastFormationSwitchAt >= config.formationSwitchCooldownMs
        ) {
          this.lastFormationSwitchAt = now;
          shouldAdvanceFormation = true;
        }
      }
    }

    // Smooth interaction strength toward active target (0 if neutral or two-fingers)
    const effectiveTargetStrength =
      this.stabilizedGesture === 'open-palm' ||
      this.stabilizedGesture === 'closed-fist' ||
      this.stabilizedGesture === 'pinch'
        ? clamp(input.targetStrength, 0, 2.5)
        : 0;

    const strengthAlpha = clamp(1 - config.smoothing * 0.75, 0.18, 1.0);
    this.smoothedStrength = clamp(
      this.smoothedStrength +
        (effectiveTargetStrength - this.smoothedStrength) * strengthAlpha,
      0,
      2.5,
    );

    const requiredFrames = Math.max(1, Math.round(config.stabilizationFrames));

    return {
      stabilizedGesture: this.stabilizedGesture,
      confidence: this.stabilizedConfidence,
      stabilization: {
        pendingGesture: this.pendingGesture,
        frames:
          this.pendingGesture === this.stabilizedGesture
            ? requiredFrames
            : this.pendingFrames,
        required: requiredFrames,
      },
      smoothedPosition: { ...this.smoothedPos },
      smoothedStrength: this.smoothedStrength,
      shouldAdvanceFormation,
      formationCooldownRemainingMs: this.getCooldownRemaining(now, config),
      transition,
      inGracePeriod: false,
    };
  }

  private getCooldownRemaining(now: number, config: GestureConfig): number {
    if (!Number.isFinite(this.lastFormationSwitchAt)) {
      return 0;
    }
    const elapsed = now - this.lastFormationSwitchAt;
    return Math.max(0, Math.round(config.formationSwitchCooldownMs - elapsed));
  }
}
