uniform vec3 uParticleColor;
uniform vec3 uSecondaryColor;
uniform float uGlowIntensity;

varying float vColorMix;
varying float vAlpha;
varying float vDepth;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float dist = length(uv);

  if (dist > 0.5) {
    discard;
  }

  // Soft outer halo + crisp luminous core
  float normDist = dist * 2.0;
  float halo = pow(1.0 - normDist, 2.2);
  float core = smoothstep(0.42, 0.0, normDist);

  float glowBoost = 0.45 + uGlowIntensity * 1.15;
  float alpha = (halo * 0.58 + core * 0.72) * glowBoost * vAlpha * vDepth;

  vec3 baseTint = mix(uParticleColor, uSecondaryColor, vColorMix);
  // Warm incandescent highlight at particle center
  vec3 hotCore = mix(baseTint, vec3(1.0, 0.96, 0.88), core * (0.45 + uGlowIntensity * 0.35));

  gl_FragColor = vec4(hotCore, clamp(alpha, 0.0, 1.0));
}
