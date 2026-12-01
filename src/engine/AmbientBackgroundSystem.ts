import * as THREE from 'three';

const AMBIENT_MOTE_COUNT = 160;

const AMBIENT_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute float aSeed;
varying float vSeed;

void main() {
  vSeed = aSeed;
  vec3 pos = position;
  pos.x += sin(uTime * 0.22 + aSeed * 6.2831) * 0.35;
  pos.y += cos(uTime * 0.18 + aSeed * 12.566) * 0.28;
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(-mvPosition.z, 2.0);
  gl_PointSize = clamp((2.2 + aSeed * 2.4) * uPixelRatio * (11.0 / dist), 1.0, 14.0);
}
`;

const AMBIENT_FRAG = /* glsl */ `
uniform float uAmbientIntensity;
uniform vec3 uTintColor;
varying float vSeed;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float dist = length(uv);
  if (dist > 0.5) {
    discard;
  }
  float soft = pow(1.0 - dist * 2.0, 2.2);
  float alpha = soft * (0.12 + uAmbientIntensity * 0.18) * (0.5 + vSeed * 0.5);
  gl_FragColor = vec4(uTintColor, clamp(alpha, 0.0, 0.45));
}
`;

function hashMote(i: number, ch: number): number {
  let x = (i + 17) * 374761393 + ch * 668265263;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

/**
 * Lightweight 160-particle background depth layer rendered in the existing scene.
 */
export class AmbientBackgroundSystem {
  public readonly points: THREE.Points;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  constructor(pixelRatio: number) {
    this.geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(AMBIENT_MOTE_COUNT * 3);
    const seeds = new Float32Array(AMBIENT_MOTE_COUNT);

    for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
      const idx3 = i * 3;
      positions[idx3] = (hashMote(i, 1) - 0.5) * 18;
      positions[idx3 + 1] = (hashMote(i, 2) - 0.5) * 11;
      positions[idx3 + 2] = -3.5 - hashMote(i, 3) * 11;
      seeds[i] = hashMote(i, 4);
    }

    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3),
    );
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: AMBIENT_VERT,
      fragmentShader: AMBIENT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uAmbientIntensity: { value: 0.55 },
        uTintColor: { value: new THREE.Color('#fbbf24') },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = -1;
  }

  public setVisible(visible: boolean): void {
    this.points.visible = visible;
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  public step(elapsedSeconds: number, ambientIntensity: number): void {
    this.material.uniforms.uTime.value = elapsedSeconds;
    this.material.uniforms.uAmbientIntensity.value = ambientIntensity;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
