import {
  detectMobileClient,
  resolveRecommendedCameraResolution,
} from '../utils/deviceCapabilities';
import { checkMediaDevicesSupport } from './CameraDevices';
import type {
  CameraConnectOptions,
  CameraErrorInfo,
  CameraFacingMode,
  CameraStreamInfo,
} from './CameraTypes';

function normalizeCameraError(error: unknown): CameraErrorInfo {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return {
          code: 'permission-denied',
          message:
            'Camera permission was denied. Allow camera access in your browser site settings and try again.',
        };
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return {
          code: 'not-found',
          message:
            'No compatible camera device was found. Connect a webcam or enable your device camera.',
        };
      case 'NotReadableError':
      case 'TrackStartError':
        return {
          code: 'in-use',
          message:
            'The selected camera is currently in use by another application or tab.',
        };
      case 'OverconstrainedError':
      case 'ConstraintNotSatisfiedError':
        return {
          code: 'overconstrained',
          message:
            'The requested camera configuration is not supported by this hardware.',
        };
      case 'SecurityError':
        return {
          code: 'insecure-context',
          message:
            'Camera access requires a secure HTTPS connection or localhost.',
        };
      default:
        return {
          code: 'unknown',
          message: error.message || 'Unable to start the camera stream.',
        };
    }
  }

  if (error instanceof Error) {
    return {
      code: 'unknown',
      message: error.message,
    };
  }

  return {
    code: 'unknown',
    message: 'An unexpected error occurred while accessing the camera.',
  };
}

export class CameraManager {
  private stream: MediaStream | null = null;
  private boundTrack: MediaStreamTrack | null = null;
  private onTrackEndedCallback: (() => void) | null = null;

  public getActiveStream(): MediaStream | null {
    return this.stream;
  }

  public async connect(
    options: CameraConnectOptions = {},
    onUnexpectedEnd?: () => void,
  ): Promise<{ stream: MediaStream; info: CameraStreamInfo }> {
    const support = checkMediaDevicesSupport();

    if (!support.isSecureContext) {
      throw {
        code: 'insecure-context',
        message:
          'Camera capture requires HTTPS or localhost. Serve the app over HTTPS when testing on mobile devices.',
      } satisfies CameraErrorInfo;
    }

    if (!support.hasGetUserMedia) {
      throw {
        code: 'unsupported',
        message:
          'This browser does not support navigator.mediaDevices.getUserMedia.',
      } satisfies CameraErrorInfo;
    }

    // Stop any previous stream before opening a new one (important on mobile front/rear switch)
    this.disconnect();
    this.onTrackEndedCallback = onUnexpectedEnd ?? null;

    const recommended = resolveRecommendedCameraResolution(
      detectMobileClient(),
    );
    const idealWidth = options.idealWidth ?? recommended.idealWidth;
    const idealHeight = options.idealHeight ?? recommended.idealHeight;

    const videoConstraints: MediaTrackConstraints = {
      width: { ideal: idealWidth },
      height: { ideal: idealHeight },
    };

    if (options.deviceId) {
      videoConstraints.deviceId = { exact: options.deviceId };
    } else if (options.facingMode) {
      videoConstraints.facingMode = { ideal: options.facingMode };
    } else {
      videoConstraints.facingMode = { ideal: 'user' };
    }

    let acquiredStream: MediaStream;
    try {
      acquiredStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });
    } catch (primaryError) {
      // Fallback without exact deviceId/resolution constraints if device rejected constraints
      if (
        primaryError instanceof DOMException &&
        (primaryError.name === 'OverconstrainedError' ||
          primaryError.name === 'ConstraintNotSatisfiedError')
      ) {
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            video: options.facingMode
              ? { facingMode: options.facingMode }
              : true,
            audio: false,
          });
        } catch (fallbackError) {
          throw normalizeCameraError(fallbackError);
        }
      } else {
        throw normalizeCameraError(primaryError);
      }
    }

    this.stream = acquiredStream;
    const [videoTrack] = acquiredStream.getVideoTracks();
    if (videoTrack) {
      this.boundTrack = videoTrack;
      videoTrack.addEventListener('ended', this.handleTrackEnded);
    }

    const settings = videoTrack?.getSettings();
    const rawFacing = settings?.facingMode;
    const resolvedFacing: CameraFacingMode | null =
      rawFacing === 'user' || rawFacing === 'environment'
        ? rawFacing
        : options.facingMode ?? null;

    const info: CameraStreamInfo = {
      width: settings?.width ?? 0,
      height: settings?.height ?? 0,
      frameRate:
        typeof settings?.frameRate === 'number'
          ? Math.round(settings.frameRate)
          : null,
      deviceId: settings?.deviceId ?? options.deviceId ?? null,
      label: videoTrack?.label || 'Active Camera',
      facingMode: resolvedFacing,
    };

    return { stream: acquiredStream, info };
  }

  public async attachToVideo(
    videoElement: HTMLVideoElement,
    stream: MediaStream,
  ): Promise<CameraStreamInfo> {
    videoElement.srcObject = stream;
    videoElement.playsInline = true;
    videoElement.muted = true;

    try {
      await videoElement.play();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to play the camera video stream.';
      throw {
        code: 'playback-failed',
        message: `Video playback failed: ${message}`,
      } satisfies CameraErrorInfo;
    }

    // Wait briefly if metadata dimensions aren't populated yet
    if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      await new Promise<void>((resolve) => {
        const onMeta = () => {
          videoElement.removeEventListener('loadedmetadata', onMeta);
          resolve();
        };
        videoElement.addEventListener('loadedmetadata', onMeta, { once: true });
        window.setTimeout(() => {
          videoElement.removeEventListener('loadedmetadata', onMeta);
          resolve();
        }, 1200);
      });
    }

    const [videoTrack] = stream.getVideoTracks();
    const settings = videoTrack?.getSettings();
    const rawFacing = settings?.facingMode;

    return {
      width: videoElement.videoWidth || settings?.width || 0,
      height: videoElement.videoHeight || settings?.height || 0,
      frameRate:
        typeof settings?.frameRate === 'number'
          ? Math.round(settings.frameRate)
          : null,
      deviceId: settings?.deviceId ?? null,
      label: videoTrack?.label || 'Active Camera',
      facingMode:
        rawFacing === 'user' || rawFacing === 'environment' ? rawFacing : null,
    };
  }

  public detachFromVideo(videoElement: HTMLVideoElement | null): void {
    if (!videoElement) {
      return;
    }
    videoElement.pause();
    videoElement.srcObject = null;
  }

  public disconnect(): void {
    if (this.boundTrack) {
      this.boundTrack.removeEventListener('ended', this.handleTrackEnded);
      this.boundTrack = null;
    }
    this.onTrackEndedCallback = null;

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
  }

  private readonly handleTrackEnded = (): void => {
    const callback = this.onTrackEndedCallback;
    this.disconnect();
    callback?.();
  };
}
