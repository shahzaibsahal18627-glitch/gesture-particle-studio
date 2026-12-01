import * as THREE from 'three';
import type {
  AmbientVisualOptions,
  EnginePerformanceTelemetry,
  InteractionMode,
  ParticleEngineController,
  ParticleEngineInitOptions,
  ParticleInteractionDebugState,
  ScreenshotCaptureResult,
} from '../types/engine';
import type { PerformanceQuality } from '../types/preferences';
import type {
  EngineStatus,
  ParticleSettingsConfig,
  PresetId,
} from '../types/studio';
import {
  computeEffectiveParticleBudget,
  computeEffectivePixelRatio,
  detectMobileClient,
} from '../utils/deviceCapabilities';
import { AmbientBackgroundSystem } from './AmbientBackgroundSystem';
import { ParticleGeometry } from './ParticleGeometry';
import { ParticleMaterial } from './ParticleMaterial';
import { ParticleTrailSystem } from './ParticleTrailSystem';

const MORPH_DURATION_SECONDS = 1.45;
const EXPLOSION_DURATION_SECONDS = 1.35;
const FPS_REPORT_INTERVAL_MS = 500;
const FPS_HISTORY_LIMIT = 30;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getEffectivePixelRatio(
  width: number,
  quality: PerformanceQuality,
  autoReduced: boolean,
): number {
  return computeEffectivePixelRatio(
    width,
    quality,
    autoReduced,
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    detectMobileClient(),
  );
}

function getEffectiveParticleBudget(
  requestedCount: number,
  quality: PerformanceQuality,
  autoReduced: boolean,
): number {
  return computeEffectiveParticleBudget(
    requestedCount,
    quality,
    autoReduced,
    detectMobileClient(),
  );
}

function queryWebglRendererInfo(
  renderer: THREE.WebGLRenderer,
): string | null {
  try {
    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      const unmasked = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked.trim().length > 0) {
        return unmasked.trim();
      }
    }
    const baseRenderer = gl.getParameter(gl.RENDERER);
    if (typeof baseRenderer === 'string' && baseRenderer.trim().length > 0) {
      return baseRenderer.trim();
    }
    return null;
  } catch {
    return null;
  }
}

export class ParticleEngine implements ParticleEngineController {
  private readonly container: HTMLElement;
  private readonly onFpsUpdate?: (fps: number | null) => void;
  private readonly onTelemetryUpdate?: ParticleEngineInitOptions['onTelemetryUpdate'];
  private readonly onStatusChange?: ParticleEngineInitOptions['onStatusChange'];

  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private points: THREE.Points | null = null;
  private particleGeometry: ParticleGeometry | null = null;
  private particleMaterial: ParticleMaterial | null = null;
  private trailSystem: ParticleTrailSystem | null = null;
  private ambientSystem: AmbientBackgroundSystem | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private currentSettings: ParticleSettingsConfig;
  private fromPreset: PresetId;
  private targetPreset: PresetId;
  private morphProgress = 1;
  private elapsedSeconds = 0;
  private lastFrameTimestamp = 0;
  private rafId: number | null = null;
  private isDisposed = false;
  private isPausedByVisibility = false;
  private isPausedByUser = false;
  private isContextLost = false;
  private performanceQuality: PerformanceQuality = 'auto';
  private autoReducedQuality = false;

  // Phase 5 effect animation state
  private explosionProgress = 0;
  private explosionIntensity = 0;
  private explosionCenterX = 0;
  private explosionCenterY = 0;
  private interactionNdcX = 0;
  private interactionNdcY = 0;
  private currentExpansion = 1;
  private targetExpansion = 1;
  private currentAmbientIntensity = 0.55;
  private targetAmbientIntensity = 0.55;

  // FPS & GPU telemetry accumulators
  private fpsFrameCount = 0;
  private fpsWindowStart = 0;
  private fpsHistory: number[] = [];
  private lastMeasuredFps: number | null = null;
  private minMeasuredFps: number | null = null;
  private effectivePixelRatio = 1;
  private effectiveParticleCount = 0;
  private resolutionWidth = 0;
  private resolutionHeight = 0;
  private webglRendererInfo: string | null = null;

  private readonly bgColor = new THREE.Color();
  private readonly interactionWorldVec = new THREE.Vector3();
  private readonly inversePointsQuat = new THREE.Quaternion();

  constructor(options: ParticleEngineInitOptions) {
    this.container = options.container;
    this.onFpsUpdate = options.onFpsUpdate;
    this.onTelemetryUpdate = options.onTelemetryUpdate;
    this.onStatusChange = options.onStatusChange;
    this.currentSettings = { ...options.initialSettings };
    this.fromPreset = options.initialPreset;
    this.targetPreset = options.initialPreset;
    this.performanceQuality = options.initialQuality ?? 'auto';
    this.isPausedByUser = Boolean(options.initialPaused);

    this.init();
  }

  private notifyStatus(status: EngineStatus, message?: string): void {
    this.onStatusChange?.(status, message);
    this.onTelemetryUpdate?.(this.getPerformanceTelemetry());
  }

  private init(): void {
    this.notifyStatus('initializing');

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelRatio = getEffectivePixelRatio(
      width,
      this.performanceQuality,
      this.autoReducedQuality,
    );
    this.effectivePixelRatio = pixelRatio;
    this.resolutionWidth = width;
    this.resolutionHeight = height;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'WebGL could not be initialized in this browser.';
      this.notifyStatus('error', message);
      return;
    }

    this.webglRendererInfo = queryWebglRendererInfo(this.renderer);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.bgColor.set(this.currentSettings.backgroundColor);
    this.renderer.setClearColor(this.bgColor, 1);

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 100);
    this.updateCameraDistance(aspect);

    const initialBudgetCount = getEffectiveParticleBudget(
      this.currentSettings.particleCount,
      this.performanceQuality,
      this.autoReducedQuality,
    );
    this.effectiveParticleCount = initialBudgetCount;

    this.particleGeometry = new ParticleGeometry(
      this.targetPreset,
      initialBudgetCount,
      this.currentSettings.particlePalette,
      this.currentSettings.colorMode,
    );
    this.particleMaterial = new ParticleMaterial(
      this.targetPreset,
      this.currentSettings,
      pixelRatio,
    );

    this.points = new THREE.Points(
      this.particleGeometry.geometry,
      this.particleMaterial.material,
    );
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.trailSystem = new ParticleTrailSystem(pixelRatio);
    this.scene.add(this.trailSystem.points);

    this.ambientSystem = new AmbientBackgroundSystem(pixelRatio);
    this.scene.add(this.ambientSystem.points);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false,
    );
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width: nextW, height: nextH } = entry.contentRect;
          if (nextW > 0 && nextH > 0) {
            this.resize(nextW, nextH);
          }
        }
      });
      this.resizeObserver.observe(this.container);
    }

    this.notifyStatus('ready');
    if (this.isPausedByUser) {
      this.renderCurrentFrame();
    } else {
      this.startLoop();
    }
  }

  private updateCameraDistance(aspect: number): void {
    if (!this.camera) {
      return;
    }
    const portraitCompensation = aspect < 1 ? (1 - aspect) * 4.8 : 0;
    this.camera.position.set(0, 0.25, 10.2 + portraitCompensation);
    this.camera.lookAt(0, 0, 0);
  }

  private startLoop(): void {
    if (
      this.isDisposed ||
      this.isPausedByVisibility ||
      this.isPausedByUser ||
      this.isContextLost ||
      this.rafId !== null
    ) {
      return;
    }

    const now = performance.now();
    this.lastFrameTimestamp = now;
    this.fpsWindowStart = now;
    this.fpsFrameCount = 0;

    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderCurrentFrame(): void {
    if (this.renderer && this.scene && this.camera && !this.isContextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private applyBudgetAndPixelRatio(): void {
    if (this.isDisposed || !this.renderer) {
      return;
    }

    const safeW = Math.max(1, this.resolutionWidth || this.container.clientWidth);
    const nextDpr = getEffectivePixelRatio(
      safeW,
      this.performanceQuality,
      this.autoReducedQuality,
    );

    if (Math.abs(nextDpr - this.effectivePixelRatio) > 0.01) {
      this.effectivePixelRatio = nextDpr;
      this.renderer.setPixelRatio(nextDpr);
      this.renderer.setSize(safeW, Math.max(1, this.resolutionHeight), false);
      this.particleMaterial?.setPixelRatio(nextDpr);
      this.trailSystem?.setPixelRatio(nextDpr);
      this.ambientSystem?.setPixelRatio(nextDpr);
    }

    const nextBudgetCount = getEffectiveParticleBudget(
      this.currentSettings.particleCount,
      this.performanceQuality,
      this.autoReducedQuality,
    );
    if (nextBudgetCount !== this.effectiveParticleCount) {
      this.effectiveParticleCount = nextBudgetCount;
      this.particleGeometry?.updateCount(
        this.fromPreset,
        this.targetPreset,
        nextBudgetCount,
      );
    }
  }

  private readonly tick = (timestamp: number): void => {
    if (
      this.isDisposed ||
      this.isPausedByVisibility ||
      this.isPausedByUser ||
      this.isContextLost
    ) {
      this.rafId = null;
      return;
    }

    const rawDelta = (timestamp - this.lastFrameTimestamp) / 1000;
    this.lastFrameTimestamp = timestamp;
    const delta = Math.min(Math.max(rawDelta, 0), 0.1);
    this.elapsedSeconds += delta;

    // Update FPS window using real performance timestamps
    this.fpsFrameCount += 1;
    const fpsElapsed = timestamp - this.fpsWindowStart;
    if (fpsElapsed >= FPS_REPORT_INTERVAL_MS) {
      const measuredFps = Math.round((this.fpsFrameCount * 1000) / fpsElapsed);
      this.lastMeasuredFps = measuredFps;
      this.fpsHistory.push(measuredFps);
      if (this.fpsHistory.length > FPS_HISTORY_LIMIT) {
        this.fpsHistory.shift();
      }
      this.minMeasuredFps =
        this.minMeasuredFps === null
          ? measuredFps
          : Math.min(this.minMeasuredFps, measuredFps);

      // Adaptive performance scaling in 'auto' mode if sustained FPS drops low
      if (this.performanceQuality === 'auto' && this.fpsHistory.length >= 6) {
        const recentAvg =
          this.fpsHistory.reduce((acc, v) => acc + v, 0) /
          this.fpsHistory.length;
        if (!this.autoReducedQuality && recentAvg < 30) {
          this.autoReducedQuality = true;
          this.applyBudgetAndPixelRatio();
        } else if (this.autoReducedQuality && recentAvg > 52) {
          this.autoReducedQuality = false;
          this.applyBudgetAndPixelRatio();
        }
      }

      this.onFpsUpdate?.(measuredFps);
      this.onTelemetryUpdate?.(this.getPerformanceTelemetry());
      this.fpsFrameCount = 0;
      this.fpsWindowStart = timestamp;
    }

    if (this.morphProgress < 1) {
      this.morphProgress = Math.min(
        1,
        this.morphProgress + delta / MORPH_DURATION_SECONDS,
      );
      if (this.morphProgress >= 1) {
        this.fromPreset = this.targetPreset;
        this.particleMaterial?.setModes(this.fromPreset, this.targetPreset);
      }
    }

    // Smooth two-hand expansion factor
    const expLerp = 1 - Math.exp(-delta * 8.0);
    this.currentExpansion += (this.targetExpansion - this.currentExpansion) * expLerp;

    // Smooth ambient background intensity
    const ambLerp = 1 - Math.exp(-delta * 5.0);
    this.currentAmbientIntensity +=
      (this.targetAmbientIntensity - this.currentAmbientIntensity) * ambLerp;

    // Step explosion impulse envelope
    let explosionGlowBoost = 0;
    if (this.explosionProgress > 0) {
      this.explosionProgress += delta / EXPLOSION_DURATION_SECONDS;
      if (this.explosionProgress >= 1) {
        this.explosionProgress = 0;
        this.explosionIntensity = 0;
      } else {
        explosionGlowBoost =
          Math.sin(this.explosionProgress * Math.PI) *
          0.35 *
          Math.min(1.5, this.explosionIntensity);
      }
    }

    if (this.particleMaterial) {
      this.particleMaterial.setTime(this.elapsedSeconds);
      this.particleMaterial.setMorph(this.morphProgress);
      this.particleMaterial.setExpansionFactor(this.currentExpansion);
      this.particleMaterial.setExplosionState(
        this.explosionCenterX,
        this.explosionCenterY,
        this.explosionProgress,
        this.explosionIntensity,
        explosionGlowBoost,
      );
      this.particleMaterial.stepVisualTransitions(delta);
    }

    this.trailSystem?.step(delta);
    this.ambientSystem?.step(
      this.elapsedSeconds,
      this.currentAmbientIntensity + explosionGlowBoost * 0.7,
    );

    if (this.points && this.targetPreset !== 'text-formation') {
      const speedFactor = 0.065 * this.currentSettings.particleSpeed;
      this.points.rotation.y += delta * speedFactor;
      this.points.rotation.x = Math.sin(this.elapsedSeconds * 0.25) * 0.08;
    } else if (this.points) {
      this.points.rotation.y *= 1 - Math.min(1, delta * 3.5);
      this.points.rotation.x *= 1 - Math.min(1, delta * 3.5);
    }

    // Keep screen-space hand interaction X/Y aligned with the rendered particles despite formation rotation
    if (this.points && this.particleMaterial) {
      this.interactionWorldVec.set(
        this.interactionNdcX * 4.5,
        this.interactionNdcY * 3.2,
        0,
      );
      this.inversePointsQuat.copy(this.points.quaternion).invert();
      this.interactionWorldVec.applyQuaternion(this.inversePointsQuat);
      this.particleMaterial.setInteractionLocalPosition(this.interactionWorldVec);
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.isPausedByVisibility = true;
      this.stopLoop();
      this.onFpsUpdate?.(null);
    } else {
      this.isPausedByVisibility = false;
      this.startLoop();
    }
  };

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.isContextLost = true;
    this.stopLoop();
    this.onFpsUpdate?.(null);
    this.notifyStatus(
      'context-lost',
      'WebGL rendering context was lost. Attempting recovery...',
    );
  };

  private readonly handleContextRestored = (): void => {
    this.isContextLost = false;
    this.notifyStatus('ready');
    if (this.isPausedByUser) {
      this.renderCurrentFrame();
    } else {
      this.startLoop();
    }
  };

  public setPreset(nextPreset: PresetId): void {
    if (this.isDisposed || nextPreset === this.targetPreset) {
      return;
    }

    const easedT = easeInOutCubic(this.morphProgress);
    this.particleGeometry?.transitionTo(
      nextPreset,
      this.effectiveParticleCount || this.currentSettings.particleCount,
      easedT,
    );

    this.fromPreset = this.targetPreset;
    this.targetPreset = nextPreset;
    this.morphProgress = 0;

    this.particleMaterial?.setModes(this.fromPreset, this.targetPreset);
    this.particleMaterial?.setMorph(0);
    if (this.isPausedByUser) {
      this.morphProgress = 1;
      this.particleMaterial?.setMorph(1);
      this.renderCurrentFrame();
    }
  }

  public updateSettings(nextSettings: ParticleSettingsConfig): void {
    if (this.isDisposed) {
      return;
    }

    const prevBg = this.currentSettings.backgroundColor;
    const prevColorMode = this.currentSettings.colorMode;
    const prevColor = this.currentSettings.particleColor;
    const prevPalette = this.currentSettings.particlePalette;
    this.currentSettings = {
      ...nextSettings,
      particlePalette: [...nextSettings.particlePalette],
    };

    const targetBudgetCount = getEffectiveParticleBudget(
      nextSettings.particleCount,
      this.performanceQuality,
      this.autoReducedQuality,
    );
    if (targetBudgetCount !== this.effectiveParticleCount) {
      this.effectiveParticleCount = targetBudgetCount;
      this.particleGeometry?.updateCount(
        this.fromPreset,
        this.targetPreset,
        targetBudgetCount,
      );
    }

    const paletteChanged =
      prevColorMode !== nextSettings.colorMode ||
      prevColor !== nextSettings.particleColor ||
      prevPalette.length !== nextSettings.particlePalette.length ||
      prevPalette.some((hex, i) => hex !== nextSettings.particlePalette[i]);

    if (paletteChanged) {
      this.particleGeometry?.updateColorPalette(
        nextSettings.particlePalette,
        nextSettings.colorMode,
        nextSettings.particleColor,
      );
    }

    this.particleMaterial?.applySettings(nextSettings);

    if (nextSettings.backgroundColor !== prevBg && this.renderer) {
      this.bgColor.set(nextSettings.backgroundColor);
      this.renderer.setClearColor(this.bgColor, 1);
    }

    if (this.isPausedByUser) {
      this.renderCurrentFrame();
    }
    this.onTelemetryUpdate?.(this.getPerformanceTelemetry());
  }

  public setPaused(paused: boolean): void {
    if (this.isDisposed || this.isPausedByUser === paused) {
      return;
    }
    this.isPausedByUser = paused;
    if (paused) {
      this.stopLoop();
      this.renderCurrentFrame();
    } else {
      this.startLoop();
    }
    this.onTelemetryUpdate?.(this.getPerformanceTelemetry());
  }

  public setPerformanceQuality(quality: PerformanceQuality): void {
    if (this.isDisposed || this.performanceQuality === quality) {
      return;
    }
    this.performanceQuality = quality;
    if (quality !== 'auto') {
      this.autoReducedQuality = false;
    }
    this.fpsHistory = [];
    this.minMeasuredFps = null;
    this.applyBudgetAndPixelRatio();
    if (this.isPausedByUser) {
      this.renderCurrentFrame();
    }
    this.onTelemetryUpdate?.(this.getPerformanceTelemetry());
  }

  public resetFormationView(): void {
    if (this.isDisposed) {
      return;
    }
    if (this.points) {
      this.points.rotation.set(0, 0, 0);
    }
    this.resetGestureEffects();
    this.renderCurrentFrame();
  }

  public captureScreenshot(): ScreenshotCaptureResult {
    if (
      this.isDisposed ||
      this.isContextLost ||
      !this.renderer ||
      !this.scene ||
      !this.camera
    ) {
      return {
        ok: false,
        reason: 'WebGL stage is unavailable or context was lost.',
      };
    }

    try {
      // Render synchronously right before export so preserveDrawingBuffer:false captures a clean frame
      this.renderer.render(this.scene, this.camera);
      const dataUrl = this.renderer.domElement.toDataURL('image/png');
      if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
        return {
          ok: false,
          reason: 'Browser failed to encode WebGL canvas as PNG.',
        };
      }
      return { ok: true, dataUrl };
    } catch (error) {
      return {
        ok: false,
        reason:
          error instanceof Error
            ? error.message
            : 'Unable to capture WebGL canvas screenshot.',
      };
    }
  }

  public getPerformanceTelemetry(): EnginePerformanceTelemetry {
    const avgFps =
      this.fpsHistory.length > 0
        ? Math.round(
            this.fpsHistory.reduce((acc, val) => acc + val, 0) /
              this.fpsHistory.length,
          )
        : this.lastMeasuredFps;
    const rawDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

    const performanceWarning =
      !this.isPausedByUser &&
      !this.isPausedByVisibility &&
      this.fpsHistory.length >= 6 &&
      avgFps !== null &&
      avgFps < 22
        ? 'Frame rate is low. Try Low quality or fewer particles for smoother motion.'
        : null;

    return {
      fps: this.isPausedByUser ? 0 : this.lastMeasuredFps,
      avgFps,
      minFps: this.minMeasuredFps,
      particleCount: this.currentSettings.particleCount,
      effectiveParticleCount:
        this.effectiveParticleCount || this.currentSettings.particleCount,
      resolutionWidth: this.resolutionWidth,
      resolutionHeight: this.resolutionHeight,
      devicePixelRatio: Number(rawDpr.toFixed(2)),
      effectivePixelRatio: Number(this.effectivePixelRatio.toFixed(2)),
      performanceQuality: this.performanceQuality,
      isPaused: this.isPausedByUser,
      webglContextLost: this.isContextLost,
      webglRendererInfo: this.webglRendererInfo,
      performanceWarning,
    };
  }

  public resize(width: number, height: number): void {
    if (this.isDisposed || !this.renderer || !this.camera) {
      return;
    }

    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    this.resolutionWidth = safeW;
    this.resolutionHeight = safeH;

    const pixelRatio = getEffectivePixelRatio(
      safeW,
      this.performanceQuality,
      this.autoReducedQuality,
    );
    this.effectivePixelRatio = pixelRatio;
    const aspect = safeW / safeH;

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(safeW, safeH, false);
    this.particleMaterial?.setPixelRatio(pixelRatio);
    this.trailSystem?.setPixelRatio(pixelRatio);
    this.ambientSystem?.setPixelRatio(pixelRatio);

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.updateCameraDistance(aspect);

    if (this.isPausedByUser) {
      this.renderCurrentFrame();
    }
    this.onTelemetryUpdate?.(this.getPerformanceTelemetry());
  }

  // Phase 4 Hand-Tracking Interaction API
  public setInteractionPosition(x: number, y: number): void {
    this.interactionNdcX = Math.max(-1, Math.min(1, x));
    this.interactionNdcY = Math.max(-1, Math.min(1, y));
    this.particleMaterial?.setInteractionPosition(
      this.interactionNdcX,
      this.interactionNdcY,
    );
  }

  public setInteractionStrength(value: number): void {
    this.particleMaterial?.setInteractionStrength(value);
  }

  public setInteractionMode(mode: InteractionMode): void {
    this.particleMaterial?.setInteractionMode(mode);
  }

  public clearInteraction(): void {
    this.interactionNdcX = 0;
    this.interactionNdcY = 0;
    this.particleMaterial?.clearInteraction();
  }

  public getInteractionDebugState(): ParticleInteractionDebugState {
    const uniforms = this.particleMaterial?.getInteractionUniforms();
    return {
      engineReady: Boolean(
        !this.isDisposed && !this.isContextLost && this.renderer && uniforms,
      ),
      uniformMode: uniforms?.mode ?? 0,
      uniformStrength: uniforms?.strength ?? 0,
      uniformX: uniforms?.x ?? 0,
      uniformY: uniforms?.y ?? 0,
    };
  }

  // Phase 5 Advanced Effects API
  public setGestureColor(hexColor: string | null, intensityBoost = 0): void {
    this.particleMaterial?.setGestureColor(hexColor, intensityBoost);
  }

  public setTrailEnabled(enabled: boolean): void {
    this.trailSystem?.setEnabled(enabled);
  }

  public setTrailIntensity(intensity: number): void {
    this.trailSystem?.setIntensity(intensity);
  }

  public updateTrailPosition(x: number, y: number, speed: number): void {
    this.trailSystem?.updatePosition(x, y, speed);
  }

  public clearTrails(): void {
    this.trailSystem?.clear();
  }

  public triggerExplosion(x: number, y: number, intensity: number): void {
    this.explosionCenterX = Math.max(-1, Math.min(1, x));
    this.explosionCenterY = Math.max(-1, Math.min(1, y));
    this.explosionIntensity = Math.max(0.2, Math.min(2.0, intensity));
    this.explosionProgress = 0.005;
  }

  public setGestureParticleSize(size: number | null): void {
    this.particleMaterial?.setGestureParticleSize(size);
  }

  public setExpansionFactor(value: number): void {
    this.targetExpansion = Math.max(0.45, Math.min(2.2, value));
  }

  public setAmbientIntensity(value: number): void {
    this.targetAmbientIntensity = Math.max(0.1, Math.min(1.6, value));
  }

  public setAmbientOptions(options: AmbientVisualOptions): void {
    this.ambientSystem?.setVisible(options.backgroundParticlesEnabled);
  }

  public resetGestureEffects(): void {
    this.clearInteraction();
    this.setGestureColor(null, 0);
    this.setGestureParticleSize(null);
    this.targetExpansion = 1;
    this.targetAmbientIntensity = 0.55;
    this.trailSystem?.clear();
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;

    this.stopLoop();
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChange,
    );
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener(
        'webglcontextlost',
        this.handleContextLost,
        false,
      );
      canvas.removeEventListener(
        'webglcontextrestored',
        this.handleContextRestored,
        false,
      );
      if (canvas.parentNode === this.container) {
        this.container.removeChild(canvas);
      }
      this.renderer.dispose();
      this.renderer = null;
    }

    this.particleGeometry?.dispose();
    this.particleGeometry = null;

    this.particleMaterial?.dispose();
    this.particleMaterial = null;

    this.trailSystem?.dispose();
    this.trailSystem = null;

    this.ambientSystem?.dispose();
    this.ambientSystem = null;

    this.scene?.clear();
    this.scene = null;
    this.points = null;
    this.camera = null;
  }
}
