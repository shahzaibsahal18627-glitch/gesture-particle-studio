import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
  checkMediaDevicesSupport,
  enumerateVideoInputDevices,
  queryCameraPermissionState,
  subscribeCameraDeviceChanges,
} from './CameraDevices';
import { CameraManager } from './CameraManager';
import type {
  CameraConnectionState,
  CameraConnectOptions,
  CameraDeviceOption,
  CameraErrorInfo,
  CameraFacingMode,
  CameraPermissionState,
  CameraStreamInfo,
} from './CameraTypes';

export interface UseCameraResult {
  activeStream: MediaStream | null;
  connectionState: CameraConnectionState;
  permissionState: CameraPermissionState;
  devices: readonly CameraDeviceOption[];
  selectedDeviceId: string;
  facingMode: CameraFacingMode;
  streamInfo: CameraStreamInfo | null;
  error: CameraErrorInfo | null;
  isMirrored: boolean;
  isSupported: boolean;
  isSecureContext: boolean;
  connect: (override?: CameraConnectOptions) => Promise<void>;
  disconnect: () => void;
  selectDevice: (deviceId: string) => Promise<void>;
  switchFacingMode: (nextMode: CameraFacingMode) => Promise<void>;
  refreshDevices: () => Promise<void>;
}

function isCameraErrorInfo(value: unknown): value is CameraErrorInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    'message' in value
  );
}

export function useCamera(
  videoRef: RefObject<HTMLVideoElement | null>,
  preferredDeviceId: string | null = null,
): UseCameraResult {
  const managerRef = useRef<CameraManager | null>(null);
  const mountedRef = useRef<boolean>(true);
  const connectionStateRef = useRef<CameraConnectionState>('disconnected');
  const preferredDeviceIdRef = useRef<string | null>(preferredDeviceId);

  useEffect(() => {
    preferredDeviceIdRef.current = preferredDeviceId;
  }, [preferredDeviceId]);

  const support = checkMediaDevicesSupport();

  const [connectionState, setConnectionState] =
    useState<CameraConnectionState>('disconnected');
  const [permissionState, setPermissionState] =
    useState<CameraPermissionState>(() => {
      if (!support.isSecureContext) {
        return 'insecure-context';
      }
      return support.hasGetUserMedia ? 'prompt' : 'unsupported';
    });
  const [devices, setDevices] = useState<readonly CameraDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<CameraFacingMode>('user');
  const [streamInfo, setStreamInfo] = useState<CameraStreamInfo | null>(null);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<CameraErrorInfo | null>(null);

  useEffect(() => {
    connectionStateRef.current = connectionState;
  }, [connectionState]);

  const refreshDevices = useCallback(async () => {
    try {
      const list = await enumerateVideoInputDevices();
      if (!mountedRef.current) {
        return;
      }
      setDevices(list);
      setSelectedDeviceId((prev) => {
        if (prev && list.some((d) => d.deviceId === prev)) {
          return prev;
        }
        const preferred = preferredDeviceIdRef.current;
        if (preferred && list.some((d) => d.deviceId === preferred)) {
          return preferred;
        }
        return list[0]?.deviceId ?? '';
      });
    } catch {
      // Ignore enumeration errors cleanly
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const videoEl = videoRef.current;
    const manager = new CameraManager();
    managerRef.current = manager;

    void queryCameraPermissionState().then((perm) => {
      if (mountedRef.current) {
        setPermissionState(perm);
      }
    });

    void enumerateVideoInputDevices()
      .then((list) => {
        if (!mountedRef.current) {
          return;
        }
        setDevices(list);
        setSelectedDeviceId((prev) => {
          if (prev && list.some((d) => d.deviceId === prev)) {
            return prev;
          }
          return list[0]?.deviceId ?? '';
        });
      })
      .catch(() => {
        // Ignore initial enumeration errors
      });

    const unsubscribeDevices = subscribeCameraDeviceChanges(() => {
      void refreshDevices();
    });

    return () => {
      mountedRef.current = false;
      unsubscribeDevices();
      manager.detachFromVideo(videoEl);
      manager.disconnect();
      managerRef.current = null;
    };
  }, [refreshDevices, videoRef]);

  const disconnect = useCallback(() => {
    const manager = managerRef.current;
    manager?.detachFromVideo(videoRef.current);
    manager?.disconnect();
    setActiveStream(null);
    setConnectionState('disconnected');
    setStreamInfo(null);
    setError(null);
  }, [videoRef]);

  const connect = useCallback(
    async (override?: CameraConnectOptions) => {
      const manager = managerRef.current;
      if (!manager) {
        return;
      }

      setError(null);
      setConnectionState('connecting');

      const nextFacing = override?.facingMode ?? facingMode;
      const targetDeviceId =
        override?.deviceId !== undefined
          ? override.deviceId
          : override?.facingMode
            ? undefined
            : selectedDeviceId || undefined;

      try {
        const { stream, info } = await manager.connect(
          {
            deviceId: targetDeviceId,
            facingMode: nextFacing,
            idealWidth: override?.idealWidth,
            idealHeight: override?.idealHeight,
          },
          () => {
            if (!mountedRef.current) {
              return;
            }
            manager.detachFromVideo(videoRef.current);
            setActiveStream(null);
            setConnectionState('disconnected');
            setStreamInfo(null);
            setError({
              code: 'disconnected',
              message: 'The active camera device was disconnected.',
            });
            void refreshDevices();
          },
        );

        if (!mountedRef.current) {
          manager.disconnect();
          return;
        }

        let finalInfo = info;
        if (videoRef.current) {
          finalInfo = await manager.attachToVideo(videoRef.current, stream);
        }

        if (!mountedRef.current) {
          manager.detachFromVideo(videoRef.current);
          manager.disconnect();
          return;
        }

        setPermissionState('granted');
        setActiveStream(stream);
        setConnectionState('connected');
        setStreamInfo(finalInfo);

        if (finalInfo.deviceId) {
          setSelectedDeviceId(finalInfo.deviceId);
        }
        if (finalInfo.facingMode) {
          setFacingMode(finalInfo.facingMode);
        } else if (override?.facingMode) {
          setFacingMode(override.facingMode);
        }

        // Refresh devices after permission is granted so labels populate
        await refreshDevices();
      } catch (err) {
        if (!mountedRef.current) {
          return;
        }
        manager.detachFromVideo(videoRef.current);
        manager.disconnect();
        setActiveStream(null);
        setStreamInfo(null);

        const parsed: CameraErrorInfo = isCameraErrorInfo(err)
          ? err
          : {
              code: 'unknown',
              message: 'Failed to initialize camera capture.',
            };

        if (parsed.code === 'permission-denied') {
          setPermissionState('denied');
        } else if (parsed.code === 'insecure-context') {
          setPermissionState('insecure-context');
        } else if (parsed.code === 'unsupported') {
          setPermissionState('unsupported');
        }

        setConnectionState('error');
        setError(parsed);
      }
    },
    [facingMode, refreshDevices, selectedDeviceId, videoRef],
  );

  // When <video> mounts right after state switches or panel re-opens while connected, re-attach stream
  useEffect(() => {
    const manager = managerRef.current;
    const videoEl = videoRef.current;
    const activeStream = manager?.getActiveStream();
    if (
      connectionState === 'connected' &&
      activeStream &&
      videoEl &&
      videoEl.srcObject !== activeStream
    ) {
      void manager?.attachToVideo(videoEl, activeStream).then((updatedInfo) => {
        if (mountedRef.current) {
          setStreamInfo(updatedInfo);
        }
      });
    }
  });

  const selectDevice = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      if (connectionStateRef.current === 'connected') {
        await connect({ deviceId });
      }
    },
    [connect],
  );

  const switchFacingMode = useCallback(
    async (nextMode: CameraFacingMode) => {
      setFacingMode(nextMode);
      setSelectedDeviceId('');
      if (connectionStateRef.current === 'connected') {
        await connect({ deviceId: '', facingMode: nextMode });
      }
    },
    [connect],
  );

  // Mirror front-facing cameras and typical desktop webcams; do not mirror rear cameras
  const activeFacing = streamInfo?.facingMode ?? facingMode;
  const isMirrored = activeFacing !== 'environment';

  return {
    activeStream,
    connectionState,
    permissionState,
    devices,
    selectedDeviceId,
    facingMode,
    streamInfo,
    error,
    isMirrored,
    isSupported: support.supported,
    isSecureContext: support.isSecureContext,
    connect,
    disconnect,
    selectDevice,
    switchFacingMode,
    refreshDevices,
  };
}
