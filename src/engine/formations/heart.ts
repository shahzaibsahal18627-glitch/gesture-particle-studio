import type { FormationBuffers } from './types';
import { particleHash } from './types';

export function generateHeartFormation(
  count: number,
  out: FormationBuffers,
): void {
  const scale = 0.205;

  for (let i = 0; i < count; i++) {
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);
    const r4 = particleHash(i, 4);

    const t = r1 * Math.PI * 2;
    const sinT = Math.sin(t);
    const cosT = Math.cos(t);

    // Parametric 2D heart silhouette
    const hx = 16 * sinT * sinT * sinT;
    const hy =
      13 * cosT - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);

    // Distribute both along outer shell and volumetric interior
    const shellBias = r2 > 0.25 ? 0.88 + r3 * 0.14 : Math.pow(r3, 0.55) * 0.88;
    const thickness = (r4 - 0.5) * 8.2 * (1.0 - Math.min(0.75, Math.abs(hy) / 22));

    const px = hx * scale * shellBias;
    const py = (hy + 2.2) * scale * shellBias;
    const pz = thickness * scale * (0.45 + 0.55 * Math.sqrt(Math.max(0.05, 1 - Math.abs(hx) / 18)));

    const idx3 = i * 3;
    out.positions[idx3] = px;
    out.positions[idx3 + 1] = py;
    out.positions[idx3 + 2] = pz;

    const len = Math.hypot(px, py, pz) || 1;
    const idx4 = i * 4;
    out.motion[idx4] = px / len;
    out.motion[idx4 + 1] = py / len;
    out.motion[idx4 + 2] = pz / len;
    out.motion[idx4 + 3] = r1;

    out.colorMix[i] = Math.min(1, 1.0 - shellBias * 0.65 + Math.abs(pz) * 0.3);
    out.scales[i] = 0.72 + (1.0 - shellBias * 0.4) * 0.65 + r2 * 0.2;
  }
}
