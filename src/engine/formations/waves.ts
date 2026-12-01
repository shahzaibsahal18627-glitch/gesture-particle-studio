import type { FormationBuffers } from './types';
import { particleHash } from './types';

export function generateWavesFormation(
  count: number,
  out: FormationBuffers,
): void {
  const cols = Math.max(16, Math.round(Math.sqrt(count * 1.45)));
  const rows = Math.max(12, Math.ceil(count / cols));
  const width = 9.2;
  const depth = 6.6;

  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);

    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);

    const u = col / Math.max(1, cols - 1) - 0.5;
    const v = row / Math.max(1, rows - 1) - 0.5;

    const x = u * width + (r1 - 0.5) * 0.12;
    const z = v * depth + (r2 - 0.5) * 0.12;
    const baseY =
      Math.sin(x * 0.9) * 0.35 + Math.cos(z * 1.1) * 0.25 - 0.15;

    const idx3 = i * 3;
    out.positions[idx3] = x;
    out.positions[idx3 + 1] = baseY;
    out.positions[idx3 + 2] = z;

    const idx4 = i * 4;
    out.motion[idx4] = u;
    out.motion[idx4 + 1] = v;
    out.motion[idx4 + 2] = r3;
    out.motion[idx4 + 3] = (u + v) * 0.5 + 0.5;

    out.colorMix[i] = Math.min(
      1,
      Math.max(0, 0.5 + u * 0.35 + Math.sin(x * 0.8) * 0.25),
    );
    out.scales[i] = 0.72 + r3 * 0.58;
  }
}
