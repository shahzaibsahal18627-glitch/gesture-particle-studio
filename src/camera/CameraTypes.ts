export type CameraFacingMode = 'user' | 'environment';

export type CameraConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export type CameraPermissionState =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'insecure-context';

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
  groupId: string;
}

export interface CameraStreamInfo {
  width: number;
  height: number;
  frameRate: number | null;
  deviceId: string | null;
  label: string;
  facingMode: CameraFacingMode | null;
}

export type CameraErrorCode =
  | 'permission-denied'
  | 'not-found'
  | 'in-use'
  | 'overconstrained'
  | 'unsupported'
  | 'insecure-context'
  | 'playback-failed'
  | 'disconnected'
  | 'unknown';

export interface CameraErrorInfo {
  code: CameraErrorCode;
  message: string;
}

export interface CameraConnectOptions {
  deviceId?: string;
  facingMode?: CameraFacingMode;
  idealWidth?: number;
  idealHeight?: number;
}
