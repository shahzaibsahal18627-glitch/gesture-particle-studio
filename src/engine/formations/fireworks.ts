import type { FormationBuffers } from './types';
import { particleHash } from './types';

interface BurstOrigin {
  x: number;
  y: number;
  z: number;
  phaseOffset: number;
  radiusScale: number;
}

const BURST_ORIGINS: readonly BurstOrigin[] = [
  { x: 0.0, y: 1.15, z: 0.2, phaseOffset: 0.0, radiusScale: 1.15 },
  { x: -2.45, y: 0.45, z: -0.7, phaseOffset: 0.22, radiusScale: 0.92 },
  { x: 2.35, y: 0.75, z: -0.45, phaseOffset: 0.45, radiusScale: 0.98 },
  { x: -1.15, y: -0.75, z: 0.9, phaseOffset: 0.68, radiusScale: 0.85 },
  { x: 1.45, y: -0.55, z: 0.75, phaseOffset: 0.84, radiusScale: 0.88 },
];

export function generateFireworksFormation(
  count: number,
  out: FormationBuffers,
): void {
  const numBursts = BURST_ORIGINS.length;

  for (let i = 0; i < count; i++) {
    const burst = BURST_ORIGINS[i % numBursts];
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);
    const r4 = particleHash(i, 4);

    // Spherical burst ray directions with inner core sparks + outer shell streamers
    const theta = r1 * Math.PI * 2;
    const cosPhi = r2 * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));

    const speedTier = r3 > 0.2 ? 0.65 + r3 * 0.55 : 0.25 + r3 * 1.4;
    const velocityMag = speedTier * burst.radiusScale;

    const vx = sinPhi * Math.cos(theta) * velocityMag;
    const vy = cosPhi * velocityMag;
    const vz = sinPhi * Math.sin(theta) * velocityMag;

    const idx3 = i * 3;
    out.positions[idx3] = burst.x + vx * 0.14;
    out.positions[idx3 + 1] = burst.y + vy * 0.14;
    out.positions[idx3 + 2] = burst.z + vz * 0.14;

    const idx4 = i * 4;
    out.motion[idx4] = vx;
    out.motion[idx4 + 1] = vy;
    out.motion[idx4 + 2] = vz;
    out.motion[idx4 + 3] = burst.phaseOffset + (r4 - 0.5) * 0.04;

    out.colorMix[i] = Math.min(1, r3 * 0.8 + r4 * 0.2);
    out.scales[i] = 0.65 + (1.0 - r3 * 0.5) * 0.82;
  }
}
