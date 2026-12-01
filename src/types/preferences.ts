import type { GestureProfileId } from '../gestures/GestureProfileTypes';
import type { PresetId } from './studio';

export type PerformanceQuality = 'auto' | 'low' | 'balanced' | 'high';

export interface UserPreferences {
  schemaVersion: 1;
  showWelcome: boolean;
  onboardingCompleted: boolean;
  defaultCameraDeviceId: string | null;
  defaultProfileId: GestureProfileId;
  defaultPresetId: PresetId;
  performanceQuality: PerformanceQuality;
  reducedMotion: boolean;
  showPresentationFps: boolean;
}
