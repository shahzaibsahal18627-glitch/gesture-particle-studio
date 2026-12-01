import type { GestureDefinition } from '../types/studio';

export const SUPPORTED_GESTURES: readonly GestureDefinition[] = [
  {
    id: 'open-palm',
    name: 'Open Palm',
    shortExplanation:
      'Spread your fingers toward the camera to push particles outward from your hand.',
    particleAction: 'Repel Particles',
    statusLabel: 'Active Ready',
    targetPhase: 'Phase 4',
  },
  {
    id: 'closed-fist',
    name: 'Closed Fist',
    shortExplanation:
      'Close your fingers into a fist to pull particles inward toward the hand anchor.',
    particleAction: 'Attract Particles',
    statusLabel: 'Active Ready',
    targetPhase: 'Phase 4',
  },
  {
    id: 'pinch',
    name: 'Pinch',
    shortExplanation:
      'Bring thumb tip and index fingertip together to orbit particles around your hand.',
    particleAction: 'Orbit Particles',
    statusLabel: 'Active Ready',
    targetPhase: 'Phase 4',
  },
  {
    id: 'two-fingers',
    name: 'Two Fingers',
    shortExplanation:
      'Raise index and middle fingers with ring and pinky folded to switch to the next formation.',
    particleAction: 'Next Formation',
    statusLabel: 'Active Ready',
    targetPhase: 'Phase 4',
  },
  {
    id: 'hand-movement',
    name: 'Hand Movement',
    shortExplanation:
      'Move your palm across the camera preview to steer the 3D particle interaction center.',
    particleAction: 'Move Interaction Point',
    statusLabel: 'Active Ready',
    targetPhase: 'Phase 4',
  },
];
