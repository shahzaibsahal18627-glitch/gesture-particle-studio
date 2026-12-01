import type { FormationBuffers } from './types';
import { particleHash } from './types';

export function generateGalaxyFormation(
  count: number,
  out: FormationBuffers,
): void {
  const arms = 4;
  const maxRadius = 4.9;
  const armTwist = 2.45;

  for (let i = 0; i < count; i++) {
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);
    const r4 = particleHash(i, 4);

    // Bias toward galactic core while extending gracefully into outer halo
    const isHalo = r4 > 0.9;
    const radiusNorm = isHalo ? 0.35 + r1 * 0.85 : Math.pow(r1, 1.55);
    const radius = radiusNorm * maxRadius;

    const armIndex = i % arms;
    const baseAngle = (armIndex / arms) * Math.PI * 2;
    const spiralAngle = radius * armTwist;

    // Tighter arms near mid-radius, wider scatter in halo
    const spreadAngle = (r2 - 0.5) * (isHalo ? 2.4 : 0.65 + radiusNorm * 0.55);
    const angle = baseAngle + spiralAngle + spreadAngle;

    const verticalThickness = isHalo
      ? (r3 - 0.5) * 1.9
      : (r3 - 0.5) * (0.75 * (1.0 - radiusNorm * 0.65));

    const idx3 = i * 3;
    out.positions[idx3] = Math.cos(angle) * radius;
    out.positions[idx3 + 1] = verticalThickness;
    out.positions[idx3 + 2] = Math.sin(angle) * radius;

    // Differential Keplerian-inspired orbital speed (faster near center)
    const idx4 = i * 4;
    out.motion[idx4] = 0.42 / (0.35 + radiusNorm * 1.35);
    out.motion[idx4 + 1] = 0.04 + (1.0 - radiusNorm) * 0.06;
    out.motion[idx4 + 2] = radiusNorm;
    out.motion[idx4 + 3] = r2;

    out.colorMix[i] = Math.min(1, radiusNorm * 1.08);
    out.scales[i] = isHalo ? 0.65 + r3 * 0.5 : 0.72 + (1.0 - radiusNorm) * 0.75;
  }
}
