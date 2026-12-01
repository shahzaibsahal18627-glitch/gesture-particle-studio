uniform float uTime;
uniform float uMorph;
uniform float uFromMode;
uniform float uTargetMode;
uniform float uSpeed;
uniform float uParticleSize;
uniform float uPixelRatio;
uniform vec3 uInteractionPos;
uniform float uInteractionStrength;
uniform float uInteractionMode;
uniform float uExpansionFactor;
uniform vec3 uExplosionCenter;
uniform float uExplosionProgress;
uniform float uExplosionIntensity;

attribute vec3 aFrom;
attribute vec3 aTarget;
attribute vec4 aMotionFrom;
attribute vec4 aMotionTarget;
attribute float aColorFrom;
attribute float aColorTarget;
attribute float aScaleFrom;
attribute float aScaleTarget;
attribute vec4 aSeed;
attribute vec3 aPaletteColor;

varying float vColorMix;
varying float vAlpha;
varying float vDepth;
varying vec3 vPaletteColor;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float easeInOutCubic(float t) {
  return t < 0.5
    ? 4.0 * t * t * t
    : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

vec3 rotateY3D(vec3 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
}

void computeFormationState(
  float mode,
  vec3 basePos,
  vec4 motion,
  vec4 seed,
  float timeVal,
  out vec3 outPos,
  out float outAlpha
) {
  outPos = basePos;
  outAlpha = 1.0;

  // Subtle shared organic drift scaled per mode
  float driftAmp = 0.055;
  vec3 organicDrift = vec3(
    sin(timeVal * 0.9 + seed.x * TAU) * driftAmp,
    cos(timeVal * 0.75 + seed.y * TAU) * driftAmp,
    sin(timeVal * 0.85 + seed.z * TAU) * driftAmp
  );

  if (mode < 0.5) {
    // 0: Galaxy — differential orbital rotation + gentle vertical wave
    float orbitalAngle = timeVal * motion.x;
    outPos = rotateY3D(basePos, orbitalAngle);
    outPos.y += sin(timeVal * 1.1 + seed.w * TAU) * motion.y;
    outPos += organicDrift * 0.45;
  } else if (mode < 1.5) {
    // 1: Sphere — harmonic breathing shell + slow spin
    float pulse = 1.0 + 0.055 * sin(timeVal * 1.3 + seed.x * 2.5);
    outPos = rotateY3D(basePos * pulse, timeVal * 0.22);
    outPos += organicDrift * 0.6;
  } else if (mode < 2.5) {
    // 2: Heart — double-beat rhythmic pulse + gentle sway
    float beatPhase = fract(timeVal * 0.55);
    float beat1 = exp(-pow((beatPhase - 0.14) * 14.0, 2.0));
    float beat2 = 0.65 * exp(-pow((beatPhase - 0.30) * 16.0, 2.0));
    float heartScale = 1.0 + 0.11 * (beat1 + beat2);
    outPos = rotateY3D(basePos * heartScale, sin(timeVal * 0.35) * 0.28);
    outPos += organicDrift * 0.35;
  } else if (mode < 3.5) {
    // 3: Explosion — continuous radial expansion from core with smooth cycle fade
    float life = fract(timeVal * 0.32 + motion.w);
    float easedLife = 1.0 - pow(1.0 - life, 2.2);
    float radius = 0.35 + easedLife * (6.4 + seed.w * 2.6);
    vec3 dir = normalize(motion.xyz + vec3(0.0001));
    vec3 swirl = vec3(-dir.z, dir.y * 0.25, dir.x) * (easedLife * 0.55);
    outPos = dir * radius + swirl + organicDrift * 0.5;
    outAlpha = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.62, 1.0, life));
  } else if (mode < 4.5) {
    // 4: Spiral — ascending helical vortex
    float spin = timeVal * 0.65 + motion.y * 0.35;
    outPos = rotateY3D(basePos, spin);
    float bob = sin(timeVal * 1.2 + motion.w * TAU) * 0.16;
    outPos.y += bob;
    outPos += organicDrift * 0.5;
  } else if (mode < 5.5) {
    // 5: Waves — mathematical multi-frequency interference surface
    float w1 = sin(basePos.x * 0.95 + timeVal * 1.65) * 0.55;
    float w2 = cos(basePos.z * 1.05 - timeVal * 1.25) * 0.48;
    float w3 = sin((basePos.x + basePos.z) * 0.65 + timeVal * 1.1) * 0.28;
    outPos = vec3(basePos.x, basePos.y + w1 + w2 + w3, basePos.z);
    outPos = rotateY3D(outPos, timeVal * 0.08);
    outAlpha = 0.72 + 0.28 * clamp((w1 + w2 + 1.0) * 0.5, 0.0, 1.0);
  } else if (mode < 6.5) {
    // 6: Fireworks — multi-center aerial bursts with ballistic gravity & fade
    float cycle = fract(timeVal * 0.28 + motion.w);
    float burstT = cycle * 2.4;
    vec3 vel = motion.xyz;
    vec3 gravity = vec3(0.0, -0.78 * burstT * burstT, 0.0);
    // Air drag curve
    float drag = 1.0 - exp(-burstT * 1.65);
    outPos = basePos + vel * (drag * 2.55) + gravity * 0.42;
    outAlpha = smoothstep(0.0, 0.06, cycle) * (1.0 - smoothstep(0.55, 0.98, cycle));
  } else {
    // 7: Text Formation — legible luminous typography with delicate shimmer
    outPos = basePos + organicDrift * 0.22;
    outPos = rotateY3D(outPos, sin(timeVal * 0.3) * 0.12);
    outAlpha = 0.86 + 0.14 * sin(timeVal * 2.0 + seed.x * TAU);
  }
}

void main() {
  float t = easeInOutCubic(clamp(uMorph, 0.0, 1.0));
  float timeVal = uTime * uSpeed;

  vec3 posA;
  float alphaA;
  computeFormationState(
    uFromMode,
    aFrom,
    aMotionFrom,
    aSeed,
    timeVal,
    posA,
    alphaA
  );

  vec3 posB;
  float alphaB;
  computeFormationState(
    uTargetMode,
    aTarget,
    aMotionTarget,
    aSeed,
    timeVal,
    posB,
    alphaB
  );

  vec3 finalPos = mix(posA, posB, t) * uExpansionFactor;
  float finalAlpha = mix(alphaA, alphaB, t);

  // Phase 4 & 5 interaction forces (inactive when uInteractionMode < 0.5 or uInteractionStrength == 0)
  if (uInteractionMode > 0.5 && uInteractionStrength > 0.001) {
    vec3 toCenter = finalPos - uInteractionPos;
    float dist = max(length(toCenter), 0.12);
    float falloff = exp(-dist * 0.24) * uInteractionStrength;
    vec3 radialDir = toCenter / dist;

    if (uInteractionMode < 1.5) {
      // Attract smoothly toward interaction center without overshooting past it
      float pullDist = min(dist * 0.88, falloff * 2.35);
      finalPos -= radialDir * pullDist;
    } else if (uInteractionMode < 2.5) {
      // Repel outward with broad volumetric push
      finalPos += radialDir * (falloff * 2.65);
    } else {
      // Continuous orbital swirl around pinch position
      float swirlAngle = falloff * (1.85 + sin(uTime * 1.6) * 0.25) + uTime * 0.9 * clamp(falloff, 0.0, 1.0);
      vec3 rel = finalPos - uInteractionPos;
      finalPos = rotateY3D(rel, swirlAngle) + uInteractionPos;
      // Slight gentle inward pull to highlight the orbital ring
      finalPos -= radialDir * min(dist * 0.25, falloff * 0.45);
    }
  }

  // Phase 5 gesture-triggered non-destructive radial explosion impulse
  float explosionGlow = 0.0;
  if (uExplosionProgress > 0.001 && uExplosionIntensity > 0.001) {
    float impulse = sin(uExplosionProgress * PI) * pow(1.0 - uExplosionProgress, 0.55);
    vec3 radial = finalPos - uExplosionCenter;
    vec3 jitterDir = (aSeed.xyz - vec3(0.5)) * 2.2;
    vec3 burstDir = normalize(radial + jitterDir + vec3(0.0001));
    float burstReach = 2.6 + aSeed.w * 2.4;
    finalPos += burstDir * (impulse * uExplosionIntensity * burstReach);
    explosionGlow = impulse * 0.45;
  }

  vColorMix = mix(aColorFrom, aColorTarget, t);
  vAlpha = clamp(finalAlpha + explosionGlow, 0.0, 1.0);
  vPaletteColor = aPaletteColor;

  vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float pointScale = mix(aScaleFrom, aScaleTarget, t);
  float distToCam = max(-mvPosition.z, 1.2);
  vDepth = clamp(1.0 - (distToCam - 4.0) / 18.0, 0.35, 1.15);

  float computedSize =
    uParticleSize * (1.0 + explosionGlow * 0.6) * pointScale * uPixelRatio * (9.2 / distToCam);
  gl_PointSize = clamp(computedSize, 1.25, 48.0);
}
