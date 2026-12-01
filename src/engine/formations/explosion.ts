import type { FormationBuffers } from './types';
import { particleHash } from './types';

export function generateExplosionFormation(
  count: number,
  out: FormationBuffers,
): void {
  for (let i = 0; i < count; i++) {
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);
    const r4 = particleHash(i, 4);

    // Uniform spherical direction
    const theta = r1 * Math.PI * 2;
    const cosPhi = r2 * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));

    const dx = sinPhi * Math.cos(theta);
    const dy = cosPhi;
    const dz = sinPhi * Math.sin(theta);

    // Base resting radius (also modulated continuously in vertex shader)
    const baseRadius = 0.45 + Math.pow(r3, 0.7) * 1.25;

    const idx3 = i * 3;
    out.positions[idx3] = dx * baseRadius;
    out.positions[idx3 + 1] = dy * baseRadius;
    out.positions[idx3 + 2] = dz * baseRadius;

    const idx4 = i * 4;
    out.motion[idx4] = dx;
    out.motion[idx4 + 1] = dy;
    out.motion[idx4 + 2] = dz;
    out.motion[idx4 + 3] = r4;

    out.colorMix[i] = Math.min(1, r3 * 0.85 + r4 * 0.15);
    out.scales[i] = 0.68 + (1.0 - r3) * 0.88;
  }
}
