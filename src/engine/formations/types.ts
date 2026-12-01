import type { PresetId } from '../../types/studio';

export interface FormationBuffers {
  positions: Float32Array;
  motion: Float32Array;
  colorMix: Float32Array;
  scales: Float32Array;
}

export const FORMATION_MODE_INDEX: Record<PresetId, number> = {
  galaxy: 0,
  sphere: 1,
  heart: 2,
  explosion: 3,
  spiral: 4,
  waves: 5,
  fireworks: 6,
  'text-formation': 7,
};

/**
 * Fast deterministic hash in [0, 1) for a particle index and channel.
 * Keeps particle identities consistent across count and preset changes.
 */
export function particleHash(index: number, channel: number): number {
  let x = (index + 1) * 374761393 + channel * 668265263;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}
