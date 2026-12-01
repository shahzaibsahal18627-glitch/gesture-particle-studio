export type GestureProfileId = 'classic' | 'creative' | 'cinematic' | 'custom';

export type FingerGestureAction =
  | 'repel'
  | 'attract'
  | 'orbit'
  | 'next-formation'
  | 'color-react'
  | 'explosion'
  | 'pinch-size'
  | 'pinch-size-orbit'
  | 'expand'
  | 'contract'
  | 'ambient-glow'
  | 'none';

export type HandMovementAction =
  | 'move-point'
  | 'trails'
  | 'explosion'
  | 'none';

export interface GestureProfileMappings {
  'open-palm': FingerGestureAction;
  'closed-fist': FingerGestureAction;
  pinch: FingerGestureAction;
  'two-fingers': FingerGestureAction;
  'hand-movement': HandMovementAction;
}

export interface GestureProfileDefinition {
  id: GestureProfileId;
  name: string;
  description: string;
  mappings: GestureProfileMappings;
}

export interface PersistedProfileState {
  activeProfileId: GestureProfileId;
  customMappings: GestureProfileMappings;
}
