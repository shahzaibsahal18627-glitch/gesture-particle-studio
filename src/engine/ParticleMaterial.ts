import * as THREE from 'three';
import type { InteractionMode } from '../types/engine';
import type { ParticleSettingsConfig, PresetId } from '../types/studio';
import { FORMATION_MODE_INDEX } from './formations';
import fragmentShader from './shaders/particle.frag?raw';
import vertexShader from './shaders/particle.vert?raw';

const INTERACTION_MODE_INDEX: Record<InteractionMode, number> = {
  none: 0,
  attract: 1,
  repel: 2,
  orbit: 3,
};

function computeSecondaryAccentColor(primaryHex: string, target: THREE.Color): void {
  target.set(primaryHex);
  const hsl = { h: 0, s: 0, l: 0 };
  target.getHSL(hsl);

  if (hsl.s < 0.08) {
    // Neutral colors (white, gray, black): vary luminance gently without injecting unwanted hue
    const neutralL = hsl.l > 0.7 ? 0.62 : Math.min(0.85, hsl.l + 0.16);
    target.setHSL(hsl.h, hsl.s, neutralL);
    return;
  }

  // Subtle analogous harmonic shift preserving the chosen color family across full RGB spectrum
  const shiftedHue = (hsl.h + 0.045) % 1.0;
  const sat = Math.min(1, Math.max(0.4, hsl.s));
  const light = hsl.l > 0.7 ? 0.56 : Math.min(0.76, hsl.l + 0.12);
  target.setHSL(shiftedHue, sat, light);
}

export class ParticleMaterial {
  public readonly material: THREE.ShaderMaterial;

  private readonly primaryColor = new THREE.Color();
  private readonly secondaryColor = new THREE.Color();
  private readonly targetPrimaryColor = new THREE.Color();
  private readonly targetSecondaryColor = new THREE.Color();
  private readonly interactionPos = new THREE.Vector3();
  private readonly explosionCenter = new THREE.Vector3();

  private userColorHex: string;
  private gestureColorHex: string | null = null;
  private userParticleSize: number;
  private gestureParticleSize: number | null = null;
  private currentParticleSize: number;
  private userGlowIntensity: number;
  private explosionGlowBoost = 0;
  private movementColorBoost = 0;

  constructor(
    initialPreset: PresetId,
    initialSettings: ParticleSettingsConfig,
    pixelRatio: number,
  ) {
    this.userColorHex = initialSettings.particlePalette?.[0] ?? initialSettings.particleColor;
    this.userParticleSize = initialSettings.particleSize;
    this.currentParticleSize = initialSettings.particleSize;
    this.userGlowIntensity = initialSettings.glowIntensity;

    this.primaryColor.set(this.userColorHex);
    computeSecondaryAccentColor(this.userColorHex, this.secondaryColor);
    this.targetPrimaryColor.copy(this.primaryColor);
    this.targetSecondaryColor.copy(this.secondaryColor);

    const modeIndex = FORMATION_MODE_INDEX[initialPreset];
    const useMultiPalette =
      initialSettings.colorMode !== 'single' &&
      (initialSettings.particlePalette?.length ?? 1) > 1
        ? 1.0
        : 0.0;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 1 },
        uFromMode: { value: modeIndex },
        uTargetMode: { value: modeIndex },
        uSpeed: { value: initialSettings.particleSpeed },
        uParticleSize: { value: initialSettings.particleSize },
        uPixelRatio: { value: pixelRatio },
        uParticleColor: { value: this.primaryColor },
        uSecondaryColor: { value: this.secondaryColor },
        uGlowIntensity: { value: initialSettings.glowIntensity },
        uUsePaletteAttribute: { value: useMultiPalette },
        uGestureColorActive: { value: 0 },
        uInteractionPos: { value: this.interactionPos },
        uInteractionStrength: { value: 0 },
        uInteractionMode: { value: 0 },
        uExpansionFactor: { value: 1 },
        uExplosionCenter: { value: this.explosionCenter },
        uExplosionProgress: { value: 0 },
        uExplosionIntensity: { value: 0 },
      },
    });
  }

  public setTime(timeSeconds: number): void {
    this.material.uniforms.uTime.value = timeSeconds;
  }

  public setMorph(progress: number): void {
    this.material.uniforms.uMorph.value = progress;
  }

  public setModes(fromPreset: PresetId, targetPreset: PresetId): void {
    this.material.uniforms.uFromMode.value = FORMATION_MODE_INDEX[fromPreset];
    this.material.uniforms.uTargetMode.value = FORMATION_MODE_INDEX[targetPreset];
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  public applySettings(settings: ParticleSettingsConfig): void {
    this.material.uniforms.uSpeed.value = settings.particleSpeed;
    this.userParticleSize = settings.particleSize;
    this.userGlowIntensity = settings.glowIntensity;
    this.userColorHex = settings.particlePalette?.[0] ?? settings.particleColor;
    this.material.uniforms.uUsePaletteAttribute.value =
      settings.colorMode !== 'single' &&
      (settings.particlePalette?.length ?? 1) > 1
        ? 1.0
        : 0.0;
    this.refreshTargetColors();
  }

  public setGestureColor(hexColor: string | null, intensityBoost = 0): void {
    this.gestureColorHex = hexColor;
    this.movementColorBoost = Math.max(0, Math.min(0.4, intensityBoost));
    this.refreshTargetColors();
  }

  public setGestureParticleSize(size: number | null): void {
    this.gestureParticleSize =
      size === null ? null : Math.max(0.5, Math.min(6.5, size));
  }

  public setExpansionFactor(factor: number): void {
    this.material.uniforms.uExpansionFactor.value = Math.max(
      0.45,
      Math.min(2.2, factor),
    );
  }

  public setExplosionState(
    x: number,
    y: number,
    progress: number,
    intensity: number,
    glowBoost: number,
  ): void {
    this.explosionCenter.set(x * 4.5, y * 3.2, 0);
    this.material.uniforms.uExplosionProgress.value = progress;
    this.material.uniforms.uExplosionIntensity.value = intensity;
    this.explosionGlowBoost = glowBoost;
  }

  /**
   * Smoothly interpolates live color, particle size, and glow intensity per frame
   * without overwriting stored user defaults.
   */
  public stepVisualTransitions(deltaSeconds: number): void {
    const colorLerp = 1 - Math.exp(-deltaSeconds * 6.5);
    this.primaryColor.lerp(this.targetPrimaryColor, colorLerp);
    this.secondaryColor.lerp(this.targetSecondaryColor, colorLerp);

    const targetGestureOverride = this.gestureColorHex ? 1.0 : 0.0;
    const currentOverride = Number(this.material.uniforms.uGestureColorActive.value);
    this.material.uniforms.uGestureColorActive.value =
      currentOverride + (targetGestureOverride - currentOverride) * colorLerp;

    const targetSize = this.gestureParticleSize ?? this.userParticleSize;
    const sizeLerp = 1 - Math.exp(-deltaSeconds * 9.0);
    this.currentParticleSize += (targetSize - this.currentParticleSize) * sizeLerp;
    this.material.uniforms.uParticleSize.value = this.currentParticleSize;

    const effectiveGlow = Math.min(
      1.35,
      this.userGlowIntensity + this.explosionGlowBoost + this.movementColorBoost * 0.45,
    );
    this.material.uniforms.uGlowIntensity.value = effectiveGlow;
  }

  private refreshTargetColors(): void {
    const activeHex = this.gestureColorHex ?? this.userColorHex;
    this.targetPrimaryColor.set(activeHex);
    computeSecondaryAccentColor(activeHex, this.targetSecondaryColor);

    if (this.movementColorBoost > 0.001) {
      this.targetPrimaryColor.offsetHSL(0, 0, this.movementColorBoost * 0.14);
    }
  }

  public setInteractionPosition(x: number, y: number): void {
    this.interactionPos.set(x * 4.5, y * 3.2, 0);
  }

  public setInteractionLocalPosition(localPos: THREE.Vector3): void {
    this.interactionPos.copy(localPos);
  }

  public setInteractionStrength(value: number): void {
    this.material.uniforms.uInteractionStrength.value = Math.max(0, value);
  }

  public setInteractionMode(mode: InteractionMode): void {
    this.material.uniforms.uInteractionMode.value = INTERACTION_MODE_INDEX[mode];
  }

  public clearInteraction(): void {
    this.interactionPos.set(0, 0, 0);
    this.material.uniforms.uInteractionStrength.value = 0;
    this.material.uniforms.uInteractionMode.value = 0;
  }

  public getInteractionUniforms(): {
    mode: number;
    strength: number;
    x: number;
    y: number;
  } {
    return {
      mode: Number(this.material.uniforms.uInteractionMode.value),
      strength: Number(this.material.uniforms.uInteractionStrength.value),
      x: this.interactionPos.x,
      y: this.interactionPos.y,
    };
  }

  public dispose(): void {
    this.material.dispose();
  }
}
