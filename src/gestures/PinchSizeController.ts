import type { PinchSizeEffectsConfig } from './GestureEffectsConfig';
import type { GestureConfig } from './GestureTypes';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Maps normalized thumb-index pinch ratio to a smoothed, clamped particle size.
 * Smaller pinch distance yields larger particles; opening pinch decreases size.
 * Returns null when pinch ends so the engine restores the user's saved particle size.
 */
export class PinchSizeController {
  private smoothedSize: number | null = null;

  public reset(): void {
    this.smoothedSize = null;
  }

  public update(
    isPinching: boolean,
    pinchRatio: number,
    config: PinchSizeEffectsConfig,
    gestureConfig: GestureConfig,
    forceEnabled = false,
  ): number | null {
    if ((!config.enabled && !forceEnabled) || !isPinching) {
      this.smoothedSize = null;
      return null;
    }

    const maxPinchSpan = Math.max(gestureConfig.pinchExitRatio, 0.2);
    const minPinchSpan = 0.08;

    // 1.0 when tightly pinched (near minPinchSpan), 0.0 when opened near exit threshold
    const closeness = clamp(
      (maxPinchSpan - pinchRatio) / (maxPinchSpan - minPinchSpan),
      0,
      1,
    );

    const sens = clamp(config.sensitivity, 0.25, 2.0);
    const span = config.maxSize - config.minSize;
    const rawTarget =
      config.minSize + clamp(closeness * (0.55 + sens * 0.45), 0, 1) * span;
    const clampedTarget = clamp(rawTarget, config.minSize, config.maxSize);

    if (this.smoothedSize === null) {
      this.smoothedSize = clampedTarget;
    } else {
      this.smoothedSize += (clampedTarget - this.smoothedSize) * 0.35;
    }

    return clamp(this.smoothedSize, config.minSize, config.maxSize);
  }
}
