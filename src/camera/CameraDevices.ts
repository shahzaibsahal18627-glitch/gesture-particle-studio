import type {
  CameraDeviceOption,
  CameraPermissionState,
} from './CameraTypes';

export interface MediaSupportCheck {
  supported: boolean;
  isSecureContext: boolean;
  hasMediaDevices: boolean;
  hasGetUserMedia: boolean;
  hasEnumerateDevices: boolean;
}

export function checkMediaDevicesSupport(): MediaSupportCheck {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      isSecureContext: false,
      hasMediaDevices: false,
      hasGetUserMedia: false,
      hasEnumerateDevices: false,
    };
  }

  const isSecureContext = Boolean(window.isSecureContext);
  const hasMediaDevices =
    'mediaDevices' in navigator && Boolean(navigator.mediaDevices);
  const hasGetUserMedia =
    hasMediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';
  const hasEnumerateDevices =
    hasMediaDevices &&
    typeof navigator.mediaDevices.enumerateDevices === 'function';

  return {
    supported: isSecureContext && hasGetUserMedia,
    isSecureContext,
    hasMediaDevices,
    hasGetUserMedia,
    hasEnumerateDevices,
  };
}

export async function queryCameraPermissionState(): Promise<CameraPermissionState> {
  const support = checkMediaDevicesSupport();
  if (!support.isSecureContext) {
    return 'insecure-context';
  }
  if (!support.hasGetUserMedia) {
    return 'unsupported';
  }

  if (
    typeof navigator.permissions === 'undefined' ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return 'prompt';
  }

  try {
    const status = await navigator.permissions.query({
      name: 'camera' as PermissionName,
    });
    if (
      status.state === 'granted' ||
      status.state === 'denied' ||
      status.state === 'prompt'
    ) {
      return status.state;
    }
    return 'prompt';
  } catch {
    // Safari and some browsers do not support Permissions API for 'camera'
    return 'prompt';
  }
}

export async function enumerateVideoInputDevices(): Promise<
  CameraDeviceOption[]
> {
  const support = checkMediaDevicesSupport();
  if (!support.hasEnumerateDevices) {
    return [];
  }

  const allDevices = await navigator.mediaDevices.enumerateDevices();
  const videoInputs = allDevices.filter(
    (device) => device.kind === 'videoinput',
  );

  return videoInputs.map((device, index) => ({
    deviceId: device.deviceId,
    groupId: device.groupId,
    label: device.label.trim() || `Camera ${index + 1}`,
  }));
}

export function subscribeCameraDeviceChanges(
  onDeviceChange: () => void,
): () => void {
  const support = checkMediaDevicesSupport();
  if (!support.hasMediaDevices) {
    return () => {};
  }

  const mediaDevices = navigator.mediaDevices;
  if (typeof mediaDevices.addEventListener !== 'function') {
    return () => {};
  }

  mediaDevices.addEventListener('devicechange', onDeviceChange);
  return () => {
    mediaDevices.removeEventListener('devicechange', onDeviceChange);
  };
}
