import * as THREE from 'three';

const TRAIL_CAPACITY = 260;

const TRAIL_VERT = /* glsl */ `
uniform float uPixelRatio;
uniform float uTrailIntensity;
attribute float aLife;
attribute float aSize;
varying float vLife;

void main() {
  vLife = aLife;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float distToCam = max(-mvPosition.z, 1.2);
  float ptSize = aSize * (0.55 + aLife * 0.95) * uPixelRatio * (8.5 / distToCam);
  gl_PointSize = clamp(ptSize * step(0.01, aLife), 0.0, 36.0);
}
`;

const TRAIL_FRAG = /* glsl */ `
uniform vec3 uPrimaryColor;
uniform vec3 uHighlightColor;
uniform float uTrailIntensity;
varying float vLife;

void main() {
  if (vLife <= 0.01) {
    discard;
  }
  vec2 uv = gl_PointCoord - vec2(0.5);
  float dist = length(uv);
  if (dist > 0.5) {
    discard;
  }
  float norm = dist * 2.0;
  float halo = pow(1.0 - norm, 2.3);
  float core = smoothstep(0.45, 0.0, norm);
  float alpha = (halo * 0.52 + core * 0.65) * vLife * uTrailIntensity;
  vec3 tint = mix(uPrimaryColor, uHighlightColor, core * 0.75 + vLife * 0.25);
  gl_FragColor = vec4(tint, clamp(alpha, 0.0, 1.0));
}
`;

/**
 * Fixed-buffer GPU particle trail system hosted inside the main Three.js scene.
 * Reuses pre-allocated Float32Arrays in a ring buffer to avoid per-frame allocations.
 */
export class ParticleTrailSystem {
  public readonly points: THREE.Points;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly positions = new Float32Array(TRAIL_CAPACITY * 3);
  private readonly velocities = new Float32Array(TRAIL_CAPACITY * 3);
  private readonly lives = new Float32Array(TRAIL_CAPACITY);
  private readonly sizes = new Float32Array(TRAIL_CAPACITY);

  private readonly attrPos: THREE.BufferAttribute;
  private readonly attrLife: THREE.BufferAttribute;
  private readonly attrSize: THREE.BufferAttribute;

  private cursor = 0;
  private enabled = true;
  private intensity = 0.85;
  private hasEmitter = false;
  private emitterX = 0;
  private emitterY = 0;
  private pendingSpawnCount = 0;
  private pendingSpeed = 0;

  constructor(pixelRatio: number) {
    this.geometry = new THREE.BufferGeometry();
    this.attrPos = new THREE.BufferAttribute(this.positions, 3);
    this.attrLife = new THREE.BufferAttribute(this.lives, 1);
    this.attrSize = new THREE.BufferAttribute(this.sizes, 1);

    this.geometry.setAttribute('position', this.attrPos);
    this.geometry.setAttribute('aLife', this.attrLife);
    this.geometry.setAttribute('aSize', this.attrSize);

    this.material = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uTrailIntensity: { value: this.intensity },
        uPrimaryColor: { value: new THREE.Color('#f59e0b') },
        uHighlightColor: { value: new THREE.Color('#fef3c7') },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clear();
    }
  }

  public setIntensity(intensity: number): void {
    this.intensity = Math.max(0, Math.min(1.5, intensity));
    this.material.uniforms.uTrailIntensity.value = this.intensity;
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  public updatePosition(ndcX: number, ndcY: number, speed: number): void {
    if (!this.enabled) {
      return;
    }
    const worldX = Math.max(-1, Math.min(1, ndcX)) * 4.5;
    const worldY = Math.max(-1, Math.min(1, ndcY)) * 3.2;

    if (!this.hasEmitter) {
      this.emitterX = worldX;
      this.emitterY = worldY;
      this.hasEmitter = true;
    } else {
      this.emitterX += (worldX - this.emitterX) * 0.55;
      this.emitterY += (worldY - this.emitterY) * 0.55;
    }

    const clampedSpeed = Math.max(0, Math.min(8, speed));
    this.pendingSpeed = clampedSpeed;
    // Emit subtle idle ember + stronger trail burst when moving hand rapidly
    const spawnCount = Math.min(8, Math.max(1, Math.round(1 + clampedSpeed * 2.4)));
    this.pendingSpawnCount = Math.max(this.pendingSpawnCount, spawnCount);
  }

  public step(deltaSeconds: number): void {
    let anyAlive = false;

    if (this.enabled && this.hasEmitter && this.pendingSpawnCount > 0) {
      for (let s = 0; s < this.pendingSpawnCount; s++) {
        this.spawnParticle(this.emitterX, this.emitterY, this.pendingSpeed);
      }
      this.pendingSpawnCount = 0;
    }

    const decayRate = 1.45;
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      const life = this.lives[i];
      if (life <= 0) {
        continue;
      }
      anyAlive = true;
      const nextLife = Math.max(0, life - deltaSeconds * decayRate);
      this.lives[i] = nextLife;

      const idx3 = i * 3;
      this.positions[idx3] += this.velocities[idx3] * deltaSeconds;
      this.positions[idx3 + 1] += this.velocities[idx3 + 1] * deltaSeconds;
      this.positions[idx3 + 2] += this.velocities[idx3 + 2] * deltaSeconds;

      // Gentle drag for motion-blur feel
      this.velocities[idx3] *= 0.94;
      this.velocities[idx3 + 1] *= 0.94;
      this.velocities[idx3 + 2] *= 0.94;
    }

    if (anyAlive || this.hasEmitter) {
      this.attrPos.needsUpdate = true;
      this.attrLife.needsUpdate = true;
      this.attrSize.needsUpdate = true;
    }
    this.points.visible = anyAlive;
  }

  public clear(): void {
    this.hasEmitter = false;
    this.pendingSpawnCount = 0;
    this.lives.fill(0);
    this.attrLife.needsUpdate = true;
    this.points.visible = false;
  }

  private spawnParticle(x: number, y: number, speed: number): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % TRAIL_CAPACITY;

    const jitterAngle = (idx * 2.39996) % (Math.PI * 2);
    const jitterRadius = 0.04 + (idx % 5) * 0.025;
    const idx3 = idx * 3;

    this.positions[idx3] = x + Math.cos(jitterAngle) * jitterRadius;
    this.positions[idx3 + 1] = y + Math.sin(jitterAngle) * jitterRadius;
    this.positions[idx3 + 2] = 0.35 + ((idx % 7) - 3) * 0.06;

    const spread = 0.35 + speed * 0.35;
    this.velocities[idx3] = Math.cos(jitterAngle) * spread;
    this.velocities[idx3 + 1] = Math.sin(jitterAngle) * spread + 0.12;
    this.velocities[idx3 + 2] = ((idx % 3) - 1) * 0.18;

    this.lives[idx] = 1.0;
    this.sizes[idx] = 2.6 + (idx % 4) * 0.75 + Math.min(2.0, speed * 0.35);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
