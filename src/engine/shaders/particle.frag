uniform vec3 uParticleColor;
uniform vec3 uSecondaryColor;
uniform float uGlowIntensity;
uniform float uUsePaletteAttribute;
uniform float uGestureColorActive;

varying float vColorMix;
varying float vAlpha;
varying float vDepth;
varying vec3 vPaletteColor;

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

  vec3 singleTint = mix(uParticleColor, uSecondaryColor, vColorMix);
  vec3 customTint = mix(singleTint, vPaletteColor, uUsePaletteAttribute);
  vec3 baseTint = mix(customTint, uParticleColor, uGestureColorActive);

  // Preserve faithful RGB color across full spectrum while adding subtle luminous center
  float coreWeight = mix(0.28, 0.16, uUsePaletteAttribute);
  vec3 coreGlowTarget = min(baseTint * 1.45 + vec3(0.22), vec3(1.0));
  vec3 hotCore = mix(baseTint, coreGlowTarget, core * (coreWeight + uGlowIntensity * 0.22));

  gl_FragColor = vec4(hotCore, clamp(alpha, 0.0, 1.0));
}
