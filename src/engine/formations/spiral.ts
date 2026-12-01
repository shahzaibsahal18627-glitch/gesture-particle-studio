import type { FormationBuffers } from './types';
import { particleHash } from './types';

export function generateSpiralFormation(
  count: number,
  out: FormationBuffers,
): void {
  const strands = 3;
  const turns = 4.25;
  const heightSpan = 6.2;

  for (let i = 0; i < count; i++) {
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);
    const r4 = particleHash(i, 4);

    const progress = i / Math.max(1, count - 1);
    const strand = i % strands;
    const strandOffset = (strand / strands) * Math.PI * 2;

    const angle = progress * Math.PI * 2 * turns + strandOffset;
    // Hourglass / vortex radius envelope
    const radiusEnvelope = 0.65 + Math.sin(progress * Math.PI) * 2.55 + progress * 0.55;
    const radialJitter = (r1 - 0.5) * 0.42;
    const radius = Math.max(0.2, radiusEnvelope + radialJitter);

    const y = (progress - 0.5) * heightSpan + (r2 - 0.5) * 0.28;
    const thicknessJitter = (r3 - 0.5) * 0.34;

    const idx3 = i * 3;
    out.positions[idx3] = Math.cos(angle) * radius + thicknessJitter;
    out.positions[idx3 + 1] = y;
    out.positions[idx3 + 2] = Math.sin(angle) * radius + (r4 - 0.5) * 0.34;

    const idx4 = i * 4;
    out.motion[idx4] = Math.cos(angle);
    out.motion[idx4 + 1] = progress;
    out.motion[idx4 + 2] = Math.sin(angle);
    out.motion[idx4 + 3] = progress + r4 * 0.2;

    out.colorMix[i] = Math.min(1, progress * 0.75 + (r1 * 0.25));
    out.scales[i] = 0.7 + r2 * 0.75;
  }
}
