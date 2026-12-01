import type { FormationBuffers } from './types';
import { particleHash } from './types';

export function generateSphereFormation(
  count: number,
  out: FormationBuffers,
): void {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const baseRadius = 3.15;

  for (let i = 0; i < count; i++) {
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);

    // Fibonacci distribution across unit sphere + layered inner/outer depth
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const radialSlice = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (r1 - 0.5) * 0.08;

    const shellLayer = r2 > 0.82 ? 0.55 + r3 * 0.45 : 0.92 + r3 * 0.16;
    const radius = baseRadius * shellLayer;

    const nx = Math.cos(theta) * radialSlice;
    const nz = Math.sin(theta) * radialSlice;

    const idx3 = i * 3;
    out.positions[idx3] = nx * radius;
    out.positions[idx3 + 1] = y * radius;
    out.positions[idx3 + 2] = nz * radius;

    const idx4 = i * 4;
    out.motion[idx4] = nx;
    out.motion[idx4 + 1] = y;
    out.motion[idx4 + 2] = nz;
    out.motion[idx4 + 3] = r1;

    out.colorMix[i] = Math.min(1, Math.abs(y) * 0.55 + (1 - shellLayer) * 0.75);
    out.scales[i] = 0.75 + r2 * 0.65;
  }
}
