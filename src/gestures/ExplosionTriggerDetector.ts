import type { ExplosionEffectsConfig } from './GestureEffectsConfig';
import type { NormalizedPoint2D } from './GestureTypes';

export interface ExplosionTriggerResult {
  triggered: boolean;
  x: number;
  y: number;
  intensity: number;
  speed: number;
  cooldownRemainingMs: number;
}

/**
 * Detects intentional fast hand movements (or explicit gesture triggers) while
 * rejecting tracking jitter and enforcing cooldown + re-arm hysteresis.
 */
export class ExplosionTriggerDetector {
  private prevPosition: NormalizedPoint2D | null = null;
  private prevTimestamp: number | null = null;
  private lastTriggerAt = -Infinity;
  private consecutiveFastFrames = 0;
  private armed = true;

  public reset(): void {
    this.prevPosition = null;
    this.prevTimestamp = null;
    this.consecutiveFastFrames = 0;
    this.armed = true;
  }

  public updateMovement(
    position: NormalizedPoint2D | null,
    timestampMs: number,
    config: ExplosionEffectsConfig,
    allowMovementTrigger: boolean,
  ): ExplosionTriggerResult {
    const cooldownRemaining = this.getCooldownRemaining(timestampMs, config);

    if (!position) {
      this.prevPosition = null;
      this.prevTimestamp = null;
      this.consecutiveFastFrames = 0;
      this.armed = true;
      return {
        triggered: false,
        x: 0,
        y: 0,
        intensity: 0,
        speed: 0,
        cooldownRemainingMs: cooldownRemaining,
      };
    }

    let speed = 0;
    if (this.prevPosition !== null && this.prevTimestamp !== null) {
      const dtSeconds = Math.max(0.008, (timestampMs - this.prevTimestamp) / 1000);
      if (dtSeconds <= 0.25) {
        const dist = Math.hypot(
          position.x - this.prevPosition.x,
          position.y - this.prevPosition.y,
        );
        speed = dist / dtSeconds;
      }
    }

    this.prevPosition = { x: position.x, y: position.y };
    this.prevTimestamp = timestampMs;

    // Re-arm only after hand slows below 45% of trigger threshold
    if (!this.armed && speed < config.speedThreshold * 0.45) {
      this.armed = true;
    }

    if (!config.enabled || !allowMovementTrigger) {
      this.consecutiveFastFrames = 0;
      return {
        triggered: false,
        x: position.x,
        y: position.y,
        intensity: 0,
        speed,
        cooldownRemainingMs: cooldownRemaining,
      };
    }

    if (speed >= config.speedThreshold) {
      this.consecutiveFastFrames += 1;
    } else {
      this.consecutiveFastFrames = 0;
    }

    if (
      this.armed &&
      this.consecutiveFastFrames >= 2 &&
      cooldownRemaining === 0
    ) {
      this.armed = false;
      this.consecutiveFastFrames = 0;
      this.lastTriggerAt = timestampMs;
      return {
        triggered: true,
        x: position.x,
        y: position.y,
        intensity: config.intensity,
        speed,
        cooldownRemainingMs: config.cooldownMs,
      };
    }

    return {
      triggered: false,
      x: position.x,
      y: position.y,
      intensity: 0,
      speed,
      cooldownRemainingMs: cooldownRemaining,
    };
  }

  public tryTriggerFromGesture(
    position: NormalizedPoint2D,
    timestampMs: number,
    config: ExplosionEffectsConfig,
  ): ExplosionTriggerResult {
    const cooldownRemaining = this.getCooldownRemaining(timestampMs, config);
    if (!config.enabled || cooldownRemaining > 0) {
      return {
        triggered: false,
        x: position.x,
        y: position.y,
        intensity: 0,
        speed: 0,
        cooldownRemainingMs: cooldownRemaining,
      };
    }

    this.lastTriggerAt = timestampMs;
    return {
      triggered: true,
      x: position.x,
      y: position.y,
      intensity: config.intensity,
      speed: 0,
      cooldownRemainingMs: config.cooldownMs,
    };
  }

  private getCooldownRemaining(
    now: number,
    config: ExplosionEffectsConfig,
  ): number {
    if (!Number.isFinite(this.lastTriggerAt)) {
      return 0;
    }
    return Math.max(0, Math.round(config.cooldownMs - (now - this.lastTriggerAt)));
  }
}
