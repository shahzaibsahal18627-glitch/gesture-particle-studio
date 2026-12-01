import type { GestureColorConfig } from './GestureEffectsConfig';
import type { GestureName } from './GestureTypes';

export interface ColorReactionResult {
  overrideHex: string | null;
  intensityBoost: number;
}

/**
 * Resolves the target particle color and movement intensity boost for a gesture.
 * Returns `overrideHex = null` on Neutral or when disabled so the user's default color restores smoothly.
 */
export function resolveGestureColorReaction(
  gesture: GestureName,
  handSpeed: number,
  config: GestureColorConfig,
  forceColorReaction = false,
): ColorReactionResult {
  if (!config.enabled && !forceColorReaction) {
    return {
      overrideHex: null,
      intensityBoost: 0,
    };
  }

  const normalizedSpeedBoost = Math.min(0.35, Math.max(0, handSpeed * 0.08));

  if (gesture === 'neutral') {
    return {
      overrideHex: null,
      intensityBoost: normalizedSpeedBoost * 0.5,
    };
  }

  return {
    overrideHex: config.gestureColors[gesture],
    intensityBoost: normalizedSpeedBoost,
  };
}
