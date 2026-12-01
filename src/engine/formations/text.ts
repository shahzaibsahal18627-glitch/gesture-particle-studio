import type { FormationBuffers } from './types';
import { particleHash } from './types';

interface SampledPoint {
  x: number;
  y: number;
  weight: number;
}

let cachedPoints: SampledPoint[] | null = null;

function sampleStudioTextPoints(): SampledPoint[] {
  if (cachedPoints) {
    return cachedPoints;
  }

  if (typeof document === 'undefined') {
    return [];
  }

  const canvas = document.createElement('canvas');
  const width = 760;
  const height = 320;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return [];
  }

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '800 108px "Space Grotesk", "Inter", system-ui, sans-serif';
  ctx.fillText('GESTURE', width / 2, height * 0.34);

  ctx.font = '700 92px "Space Grotesk", "Inter", system-ui, sans-serif';
  ctx.fillText('STUDIO', width / 2, height * 0.69);

  const imageData = ctx.getImageData(0, 0, width, height).data;
  const points: SampledPoint[] = [];

  const step = 2;
  const worldWidth = 7.4;
  const worldHeight = (height / width) * worldWidth;

  for (let py = 0; py < height; py += step) {
    for (let px = 0; px < width; px += step) {
      const alpha = imageData[(py * width + px) * 4 + 3];
      if (alpha > 96) {
        const nx = (px / width - 0.5) * worldWidth;
        const ny = (0.5 - py / height) * worldHeight;
        points.push({ x: nx, y: ny, weight: alpha / 255 });
      }
    }
  }

  cachedPoints = points;
  return points;
}

export function generateTextFormation(
  count: number,
  out: FormationBuffers,
): void {
  const points = sampleStudioTextPoints();
  const pointCount = points.length;

  for (let i = 0; i < count; i++) {
    const r1 = particleHash(i, 1);
    const r2 = particleHash(i, 2);
    const r3 = particleHash(i, 3);
    const r4 = particleHash(i, 4);

    const idx3 = i * 3;

    if (pointCount > 0) {
      const sampleIndex = Math.floor(r1 * pointCount) % pointCount;
      const sample = points[sampleIndex];
      const jitterX = (r2 - 0.5) * 0.045;
      const jitterY = (r3 - 0.5) * 0.045;
      const depthZ = (r4 - 0.5) * 0.62;

      out.positions[idx3] = sample.x + jitterX;
      out.positions[idx3 + 1] = sample.y + jitterY;
      out.positions[idx3 + 2] = depthZ;
      out.colorMix[i] = Math.min(1, Math.abs(sample.y) * 0.35 + r4 * 0.4);
      out.scales[i] = 0.62 + sample.weight * 0.45 + r2 * 0.25;
    } else {
      // Non-DOM fallback lattice
      const cols = Math.ceil(Math.sqrt(count));
      const col = i % cols;
      const row = Math.floor(i / cols);
      out.positions[idx3] = (col / cols - 0.5) * 6.0;
      out.positions[idx3 + 1] = (0.5 - row / cols) * 2.5;
      out.positions[idx3 + 2] = (r4 - 0.5) * 0.4;
      out.colorMix[i] = r3;
      out.scales[i] = 0.85;
    }

    const idx4 = i * 4;
    out.motion[idx4] = r1;
    out.motion[idx4 + 1] = r2;
    out.motion[idx4 + 2] = r3;
    out.motion[idx4 + 3] = r4;
  }
}
