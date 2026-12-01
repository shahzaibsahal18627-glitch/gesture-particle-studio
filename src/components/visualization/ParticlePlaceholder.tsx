import type { CSSProperties } from 'react';
import type { ParticleSettingsConfig } from '../../types/studio';

interface AmbientParticleSpec {
  id: number;
  x: string;
  y: string;
  size: number;
  dx: string;
  dy: string;
  duration: number;
  delay: number;
  opacity: number;
}

const AMBIENT_PARTICLES: readonly AmbientParticleSpec[] = [
  { id: 1, x: '14%', y: '22%', size: 3.5, dx: '18px', dy: '-22px', duration: 11, delay: -2, opacity: 0.72 },
  { id: 2, x: '26%', y: '70%', size: 2.5, dx: '-14px', dy: '-18px', duration: 14, delay: -5, opacity: 0.5 },
  { id: 3, x: '37%', y: '16%', size: 2, dx: '12px', dy: '16px', duration: 13, delay: -1, opacity: 0.45 },
  { id: 4, x: '72%', y: '18%', size: 3, dx: '-18px', dy: '14px', duration: 12, delay: -4, opacity: 0.65 },
  { id: 5, x: '84%', y: '34%', size: 4, dx: '-12px', dy: '-24px', duration: 15, delay: -6, opacity: 0.78 },
  { id: 6, x: '78%', y: '74%', size: 2.5, dx: '14px', dy: '-14px', duration: 10, delay: -3, opacity: 0.54 },
  { id: 7, x: '58%', y: '84%', size: 3, dx: '-16px', dy: '-12px', duration: 16, delay: -7, opacity: 0.5 },
  { id: 8, x: '19%', y: '48%', size: 2, dx: '20px', dy: '10px', duration: 12, delay: -2.5, opacity: 0.42 },
  { id: 9, x: '88%', y: '60%', size: 2.5, dx: '-16px', dy: '14px', duration: 13.5, delay: -8, opacity: 0.58 },
  { id: 10, x: '48%', y: '11%', size: 3, dx: '10px', dy: '18px', duration: 11.5, delay: -4.5, opacity: 0.6 },
  { id: 11, x: '64%', y: '28%', size: 2, dx: '-10px', dy: '-16px', duration: 9.5, delay: -1.5, opacity: 0.46 },
  { id: 12, x: '31%', y: '82%', size: 3.5, dx: '16px', dy: '-20px', duration: 14.5, delay: -6.5, opacity: 0.68 },
  { id: 13, x: '9%', y: '80%', size: 2.5, dx: '14px', dy: '-12px', duration: 13, delay: -3.2, opacity: 0.48 },
  { id: 14, x: '91%', y: '15%', size: 2, dx: '-12px', dy: '18px', duration: 15, delay: -9, opacity: 0.44 },
];

interface ParticlePlaceholderProps {
  settings: ParticleSettingsConfig;
}

/**
 * Pure CSS ambient backdrop for Phase 1.
 * Intentionally avoids WebGL simulation; Phase 2 mounts Three.js in the sibling container.
 */
export function ParticlePlaceholder({ settings }: ParticlePlaceholderProps) {
  const speedMultiplier = Math.max(0.25, settings.particleSpeed);
  const sizeScale = Math.max(0.6, Math.min(1.8, settings.particleSize / 2.2));
  const orbitDuration = `${(42 / speedMultiplier).toFixed(1)}s`;

  const layerStyle = {
    '--stage-particle': settings.particleColor,
    '--stage-glow': String(settings.glowIntensity),
    '--stage-size-scale': sizeScale.toFixed(2),
    '--orbit-duration': orbitDuration,
  } as CSSProperties;

  return (
    <div className="stage-ambient-layer" style={layerStyle} aria-hidden="true">
      <div className="stage-radial-aura" />
      <div className="stage-grid-overlay" />
      <div className="stage-orbital-ring stage-orbital-ring--outer" />
      <div className="stage-orbital-ring stage-orbital-ring--inner" />

      {AMBIENT_PARTICLES.map((dot) => {
        const dotStyle = {
          '--px': dot.x,
          '--py': dot.y,
          '--psize': `${dot.size}px`,
          '--pdx': dot.dx,
          '--pdy': dot.dy,
          '--pduration': `${(dot.duration / speedMultiplier).toFixed(1)}s`,
          '--pdelay': `${dot.delay}s`,
          '--popacity': String(
            Math.min(0.95, dot.opacity * (0.45 + settings.glowIntensity * 0.65)),
          ),
        } as CSSProperties;

        return <span key={dot.id} className="ambient-particle" style={dotStyle} />;
      })}
    </div>
  );
}
