import type { TwoHandExpansionConfig } from './GestureEffectsConfig';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface TwoHandExpansionResult {
  active: boolean;
  factor: number;
  referenceDistance: number | null;
}

/**
 * Establishes a neutral baseline distance when two hands first appear and maps
 * subsequent separation changes to a smoothed, clamped formation scale factor.
 */
export class TwoHandExpansionTracker {
  private referenceDistance: number | null = null;
  private smoothedDistance: number | null = null;
  private currentFactor = 1.0;

  public reset(): void {
    this.referenceDistance = null;
    this.smoothedDistance = null;
    this.currentFactor = 1.0;
  }

  public update(
    twoHandDistance: number | null,
    config: TwoHandExpansionConfig,
  ): TwoHandExpansionResult {
    if (!config.enabled || twoHandDistance === null) {
      this.referenceDistance = null;
      this.smoothedDistance = null;
      // Smoothly relax factor back toward neutral 1.0 when second hand disappears
      this.currentFactor += (1.0 - this.currentFactor) * 0.25;
      if (Math.abs(this.currentFactor - 1.0) < 0.01) {
        this.currentFactor = 1.0;
      }
      return {
        active: false,
        factor: this.currentFactor,
        referenceDistance: null,
      };
    }

    const safeDistance = Math.max(0.05, twoHandDistance);

    if (this.referenceDistance === null || this.smoothedDistance === null) {
      this.referenceDistance = safeDistance;
      this.smoothedDistance = safeDistance;
      this.currentFactor = 1.0;
      return {
        active: true,
        factor: 1.0,
        referenceDistance: this.referenceDistance,
      };
    }

    this.smoothedDistance += (safeDistance - this.smoothedDistance) * 0.35;
    const rawRatio = this.smoothedDistance / this.referenceDistance;
    const delta = rawRatio - 1.0;
    const sens = clamp(config.sensitivity, 0.25, 2.5);
    const targetFactor = clamp(
      1.0 + delta * sens,
      config.minFactor,
      config.maxFactor,
    );

    this.currentFactor += (targetFactor - this.currentFactor) * 0.4;

    return {
      active: true,
      factor: clamp(this.currentFactor, config.minFactor, config.maxFactor),
      referenceDistance: this.referenceDistance,
    };
  }
}
