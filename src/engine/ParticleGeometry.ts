import * as THREE from 'three';
import {
  normalizeHexColor,
  sanitizeColorPalette,
} from '../constants/colors';
import type { ParticleColorMode, PresetId } from '../types/studio';
import {
  particleHash,
  populateFormationBuffers,
  type FormationBuffers,
} from './formations';

export const MIN_PARTICLE_COUNT = 10000;
export const MAX_PARTICLE_COUNT = 50000;

export function clampParticleCount(count: number): number {
  return Math.max(
    MIN_PARTICLE_COUNT,
    Math.min(MAX_PARTICLE_COUNT, Math.round(count)),
  );
}

export class ParticleGeometry {
  public readonly geometry: THREE.BufferGeometry;

  private activeCount: number;
  private readonly fromPositions: Float32Array;
  private readonly targetPositions: Float32Array;
  private readonly fromMotion: Float32Array;
  private readonly targetMotion: Float32Array;
  private readonly fromColor: Float32Array;
  private readonly targetColor: Float32Array;
  private readonly fromScale: Float32Array;
  private readonly targetScale: Float32Array;
  private readonly paletteColors: Float32Array;

  private readonly attrFromPos: THREE.BufferAttribute;
  private readonly attrTargetPos: THREE.BufferAttribute;
  private readonly attrFromMotion: THREE.BufferAttribute;
  private readonly attrTargetMotion: THREE.BufferAttribute;
  private readonly attrFromColor: THREE.BufferAttribute;
  private readonly attrTargetColor: THREE.BufferAttribute;
  private readonly attrFromScale: THREE.BufferAttribute;
  private readonly attrTargetScale: THREE.BufferAttribute;
  private readonly attrPaletteColor: THREE.BufferAttribute;

  private readonly scratchFromBuffers: FormationBuffers;
  private readonly scratchTargetBuffers: FormationBuffers;
  private readonly scratchColor = new THREE.Color();

  private activePalette: string[] = ['#f59e0b'];
  private activeColorMode: ParticleColorMode = 'single';

  constructor(
    initialPreset: PresetId,
    initialCount: number,
    initialPalette: readonly string[] = ['#f59e0b'],
    initialColorMode: ParticleColorMode = 'single',
  ) {
    this.activeCount = clampParticleCount(initialCount);
    this.activePalette = sanitizeColorPalette(initialPalette);
    this.activeColorMode = initialColorMode;
    this.geometry = new THREE.BufferGeometry();

    // Base position attribute required by Three.js Points pipeline
    const dummyPositions = new Float32Array(MAX_PARTICLE_COUNT * 3);
    this.fromPositions = new Float32Array(MAX_PARTICLE_COUNT * 3);
    this.targetPositions = new Float32Array(MAX_PARTICLE_COUNT * 3);
    this.fromMotion = new Float32Array(MAX_PARTICLE_COUNT * 4);
    this.targetMotion = new Float32Array(MAX_PARTICLE_COUNT * 4);
    this.fromColor = new Float32Array(MAX_PARTICLE_COUNT);
    this.targetColor = new Float32Array(MAX_PARTICLE_COUNT);
    this.fromScale = new Float32Array(MAX_PARTICLE_COUNT);
    this.targetScale = new Float32Array(MAX_PARTICLE_COUNT);
    this.paletteColors = new Float32Array(MAX_PARTICLE_COUNT * 3);
    const seeds = new Float32Array(MAX_PARTICLE_COUNT * 4);

    for (let i = 0; i < MAX_PARTICLE_COUNT; i++) {
      const idx4 = i * 4;
      seeds[idx4] = particleHash(i, 11);
      seeds[idx4 + 1] = particleHash(i, 12);
      seeds[idx4 + 2] = particleHash(i, 13);
      seeds[idx4 + 3] = particleHash(i, 14);
    }

    this.scratchFromBuffers = {
      positions: this.fromPositions,
      motion: this.fromMotion,
      colorMix: this.fromColor,
      scales: this.fromScale,
    };

    this.scratchTargetBuffers = {
      positions: this.targetPositions,
      motion: this.targetMotion,
      colorMix: this.targetColor,
      scales: this.targetScale,
    };

    this.attrFromPos = new THREE.BufferAttribute(this.fromPositions, 3);
    this.attrTargetPos = new THREE.BufferAttribute(this.targetPositions, 3);
    this.attrFromMotion = new THREE.BufferAttribute(this.fromMotion, 4);
    this.attrTargetMotion = new THREE.BufferAttribute(this.targetMotion, 4);
    this.attrFromColor = new THREE.BufferAttribute(this.fromColor, 1);
    this.attrTargetColor = new THREE.BufferAttribute(this.targetColor, 1);
    this.attrFromScale = new THREE.BufferAttribute(this.fromScale, 1);
    this.attrTargetScale = new THREE.BufferAttribute(this.targetScale, 1);
    this.attrPaletteColor = new THREE.BufferAttribute(this.paletteColors, 3);

    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(dummyPositions, 3),
    );
    this.geometry.setAttribute('aFrom', this.attrFromPos);
    this.geometry.setAttribute('aTarget', this.attrTargetPos);
    this.geometry.setAttribute('aMotionFrom', this.attrFromMotion);
    this.geometry.setAttribute('aMotionTarget', this.attrTargetMotion);
    this.geometry.setAttribute('aColorFrom', this.attrFromColor);
    this.geometry.setAttribute('aColorTarget', this.attrTargetColor);
    this.geometry.setAttribute('aScaleFrom', this.attrFromScale);
    this.geometry.setAttribute('aScaleTarget', this.attrTargetScale);
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    this.geometry.setAttribute('aPaletteColor', this.attrPaletteColor);

    this.initialize(initialPreset, this.activeCount);
  }

  public getActiveCount(): number {
    return this.activeCount;
  }

  public initialize(preset: PresetId, count: number): void {
    const clamped = clampParticleCount(count);
    this.activeCount = clamped;

    populateFormationBuffers(preset, clamped, this.scratchTargetBuffers);
    this.copyTargetToFrom(clamped);
    this.populatePaletteAttribute(clamped);
    this.geometry.setDrawRange(0, clamped);
    this.markAttributesDirty(clamped);
  }

  /**
   * Snapshots current eased blend into `from` attributes and writes new destination
   * formation into `target` attributes without reallocating GPU buffers.
   */
  public transitionTo(
    nextPreset: PresetId,
    count: number,
    currentEasedT: number,
  ): void {
    const clamped = clampParticleCount(count);
    const blendCount = Math.min(this.activeCount, clamped);
    const t = Math.max(0, Math.min(1, currentEasedT));

    // Blend existing active particles into `from` so mid-transition switches never jump
    for (let i = 0; i < blendCount; i++) {
      const idx3 = i * 3;
      this.fromPositions[idx3] =
        this.fromPositions[idx3] +
        (this.targetPositions[idx3] - this.fromPositions[idx3]) * t;
      this.fromPositions[idx3 + 1] =
        this.fromPositions[idx3 + 1] +
        (this.targetPositions[idx3 + 1] - this.fromPositions[idx3 + 1]) * t;
      this.fromPositions[idx3 + 2] =
        this.fromPositions[idx3 + 2] +
        (this.targetPositions[idx3 + 2] - this.fromPositions[idx3 + 2]) * t;

      const idx4 = i * 4;
      this.fromMotion[idx4] =
        this.fromMotion[idx4] +
        (this.targetMotion[idx4] - this.fromMotion[idx4]) * t;
      this.fromMotion[idx4 + 1] =
        this.fromMotion[idx4 + 1] +
        (this.targetMotion[idx4 + 1] - this.fromMotion[idx4 + 1]) * t;
      this.fromMotion[idx4 + 2] =
        this.fromMotion[idx4 + 2] +
        (this.targetMotion[idx4 + 2] - this.fromMotion[idx4 + 2]) * t;
      this.fromMotion[idx4 + 3] =
        this.fromMotion[idx4 + 3] +
        (this.targetMotion[idx4 + 3] - this.fromMotion[idx4 + 3]) * t;

      this.fromColor[i] =
        this.fromColor[i] + (this.targetColor[i] - this.fromColor[i]) * t;
      this.fromScale[i] =
        this.fromScale[i] + (this.targetScale[i] - this.fromScale[i]) * t;
    }

    this.activeCount = clamped;
    populateFormationBuffers(nextPreset, clamped, this.scratchTargetBuffers);

    // If particle count increased simultaneously, initialize newly added particles at target
    if (clamped > blendCount) {
      for (let i = blendCount; i < clamped; i++) {
        const idx3 = i * 3;
        this.fromPositions[idx3] = this.targetPositions[idx3];
        this.fromPositions[idx3 + 1] = this.targetPositions[idx3 + 1];
        this.fromPositions[idx3 + 2] = this.targetPositions[idx3 + 2];

        const idx4 = i * 4;
        this.fromMotion[idx4] = this.targetMotion[idx4];
        this.fromMotion[idx4 + 1] = this.targetMotion[idx4 + 1];
        this.fromMotion[idx4 + 2] = this.targetMotion[idx4 + 2];
        this.fromMotion[idx4 + 3] = this.targetMotion[idx4 + 3];

        this.fromColor[i] = this.targetColor[i];
        this.fromScale[i] = this.targetScale[i];
      }
    }

    this.populatePaletteAttribute(clamped);
    this.geometry.setDrawRange(0, clamped);
    this.markAttributesDirty(clamped);
  }

  public updateCount(
    fromPreset: PresetId,
    targetPreset: PresetId,
    newCount: number,
  ): void {
    const clamped = clampParticleCount(newCount);
    if (clamped === this.activeCount) {
      return;
    }

    this.activeCount = clamped;
    if (fromPreset === targetPreset) {
      populateFormationBuffers(targetPreset, clamped, this.scratchTargetBuffers);
      this.copyTargetToFrom(clamped);
    } else {
      populateFormationBuffers(fromPreset, clamped, this.scratchFromBuffers);
      populateFormationBuffers(targetPreset, clamped, this.scratchTargetBuffers);
    }

    this.populatePaletteAttribute(clamped);
    this.geometry.setDrawRange(0, clamped);
    this.markAttributesDirty(clamped);
  }

  public updateColorPalette(
    palette: readonly string[],
    colorMode: ParticleColorMode,
    fallbackColor = '#f59e0b',
  ): void {
    this.activePalette = sanitizeColorPalette(
      palette,
      normalizeHexColor(fallbackColor, '#f59e0b'),
    );
    this.activeColorMode = colorMode;
    this.populatePaletteAttribute(this.activeCount);

    const len = this.activeCount * 3;
    this.attrPaletteColor.clearUpdateRanges();
    this.attrPaletteColor.addUpdateRange(0, len);
    this.attrPaletteColor.needsUpdate = true;
  }

  public getPaletteColorBuffer(): Float32Array {
    return this.paletteColors;
  }

  private populatePaletteAttribute(count: number): void {
    const parsed = this.activePalette.map((hex) => new THREE.Color(hex));
    const paletteLen = parsed.length;

    if (paletteLen === 0) {
      return;
    }

    if (this.activeColorMode === 'single' || paletteLen === 1) {
      const c = parsed[0];
      for (let i = 0; i < count; i++) {
        const idx3 = i * 3;
        this.paletteColors[idx3] = c.r;
        this.paletteColors[idx3 + 1] = c.g;
        this.paletteColors[idx3 + 2] = c.b;
      }
      return;
    }

    if (this.activeColorMode === 'random') {
      for (let i = 0; i < count; i++) {
        const hashVal = particleHash(i, 71);
        const colorIdx = Math.min(
          paletteLen - 1,
          Math.floor(hashVal * paletteLen),
        );
        const c = parsed[colorIdx];
        const idx3 = i * 3;
        this.paletteColors[idx3] = c.r;
        this.paletteColors[idx3 + 1] = c.g;
        this.paletteColors[idx3 + 2] = c.b;
      }
      return;
    }

    // Smooth Gradient mode: blend spatial formation progression & particle index evenly
    const maxStop = paletteLen - 1;
    const denom = Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const spatialMix = Math.max(0, Math.min(1, this.targetColor[i]));
      const linearMix = i / denom;
      const tGrad = Math.max(0, Math.min(1, spatialMix * 0.6 + linearMix * 0.4));
      const scaled = tGrad * maxStop;
      const idx0 = Math.floor(scaled);
      const idx1 = Math.min(maxStop, idx0 + 1);
      const frac = scaled - idx0;

      this.scratchColor.copy(parsed[idx0]).lerp(parsed[idx1], frac);
      const idx3 = i * 3;
      this.paletteColors[idx3] = this.scratchColor.r;
      this.paletteColors[idx3 + 1] = this.scratchColor.g;
      this.paletteColors[idx3 + 2] = this.scratchColor.b;
    }
  }

  private copyTargetToFrom(count: number): void {
    this.fromPositions.set(this.targetPositions.subarray(0, count * 3));
    this.fromMotion.set(this.targetMotion.subarray(0, count * 4));
    this.fromColor.set(this.targetColor.subarray(0, count));
    this.fromScale.set(this.targetScale.subarray(0, count));
  }

  private markAttributesDirty(count: number): void {
    const posLen = count * 3;
    const motionLen = count * 4;

    this.attrFromPos.clearUpdateRanges();
    this.attrFromPos.addUpdateRange(0, posLen);
    this.attrFromPos.needsUpdate = true;

    this.attrTargetPos.clearUpdateRanges();
    this.attrTargetPos.addUpdateRange(0, posLen);
    this.attrTargetPos.needsUpdate = true;

    this.attrFromMotion.clearUpdateRanges();
    this.attrFromMotion.addUpdateRange(0, motionLen);
    this.attrFromMotion.needsUpdate = true;

    this.attrTargetMotion.clearUpdateRanges();
    this.attrTargetMotion.addUpdateRange(0, motionLen);
    this.attrTargetMotion.needsUpdate = true;

    this.attrFromColor.clearUpdateRanges();
    this.attrFromColor.addUpdateRange(0, count);
    this.attrFromColor.needsUpdate = true;

    this.attrTargetColor.clearUpdateRanges();
    this.attrTargetColor.addUpdateRange(0, count);
    this.attrTargetColor.needsUpdate = true;

    this.attrFromScale.clearUpdateRanges();
    this.attrFromScale.addUpdateRange(0, count);
    this.attrFromScale.needsUpdate = true;

    this.attrTargetScale.clearUpdateRanges();
    this.attrTargetScale.addUpdateRange(0, count);
    this.attrTargetScale.needsUpdate = true;

    this.attrPaletteColor.clearUpdateRanges();
    this.attrPaletteColor.addUpdateRange(0, posLen);
    this.attrPaletteColor.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
  }
}
