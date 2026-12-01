import type { PerformanceQuality } from '../types/preferences';

export function detectMobileClient(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const narrowScreen = window.innerWidth > 0 && window.innerWidth < 768;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const lowCores =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4;

  return narrowScreen || (coarsePointer && lowCores) || coarsePointer;
}

export function resolveRecommendedCameraResolution(isMobile: boolean): {
  idealWidth: number;
  idealHeight: number;
} {
  if (isMobile) {
    return { idealWidth: 960, idealHeight: 540 };
  }
  return { idealWidth: 1280, idealHeight: 720 };
}

export function resolveDefaultTrackingFps(isMobile: boolean): number {
  return isMobile ? 24 : 30;
}

export function computeEffectivePixelRatio(
  width: number,
  quality: PerformanceQuality,
  autoReduced: boolean,
  rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  isMobileHint?: boolean,
): number {
  const safeDpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
  const isMobile = isMobileHint ?? width < 768;

  switch (quality) {
    case 'low':
      return Math.min(safeDpr, 1.0);
    case 'balanced':
      return Math.min(safeDpr, isMobile ? 1.25 : 1.5);
    case 'high':
      return Math.min(safeDpr, 2.0);
    case 'auto': {
      if (autoReduced) {
        return Math.min(safeDpr, 1.0);
      }
      return Math.min(safeDpr, isMobile ? 1.25 : 2.0);
    }
  }
}

export function computeEffectiveParticleBudget(
  requestedCount: number,
  quality: PerformanceQuality,
  autoReduced: boolean,
  isMobile = false,
): number {
  if (quality === 'low') {
    return Math.min(requestedCount, 15000);
  }
  if (quality === 'auto' && autoReduced) {
    return Math.min(requestedCount, isMobile ? 14000 : 22000);
  }
  return requestedCount;
}
