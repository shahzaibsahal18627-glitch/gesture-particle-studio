import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { CameraConnectionState } from '../camera/CameraTypes';
import {
  detectMobileClient,
  resolveDefaultTrackingFps,
} from '../utils/deviceCapabilities';
import {
  clearHandSkeletonOverlay,
  drawHandSkeletonOverlay,
} from './HandSkeletonRenderer';
import { DEFAULT_HAND_TRACKING_CONFIG } from './HandTrackingConfig';
import type {
  HandTrackingAPI,
  HandTrackingConfig,
  HandTrackingErrorInfo,
  HandTrackingFrameSnapshot,
  HandTrackingSubscriber,
  HandTrackingTelemetry,
} from './HandLandmarkTypes';
import { HandTrackingManager } from './HandTrackingManager';

const TELEMETRY_THROTTLE_MS = 200;
const FPS_WINDOW_MS = 600;

const INITIAL_TELEMETRY: HandTrackingTelemetry = {
  status: 'offline',
  delegate: null,
  delegateNote: null,
  detectedHands: 0,
  trackingFps: null,
  frameWidth: 0,
  frameHeight: 0,
  handsSummary: [],
  error: null,
};

function isHandTrackingErrorInfo(
  value: unknown,
): value is HandTrackingErrorInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    'message' in value
  );
}

export interface UseHandTrackingOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: RefObject<HTMLCanvasElement | null>;
  cameraState: CameraConnectionState;
  isMirrored: boolean;
  config?: HandTrackingConfig;
}

export interface UseHandTrackingResult extends HandTrackingAPI {
  telemetry: HandTrackingTelemetry;
  config: HandTrackingConfig;
  updateConfig: (partial: Partial<HandTrackingConfig>) => void;
  retryTracking: () => void;
}

export function useHandTracking({
  videoRef,
  overlayCanvasRef,
  cameraState,
  isMirrored,
  config: externalConfig,
}: UseHandTrackingOptions): UseHandTrackingResult {
  const [config, setConfig] = useState<HandTrackingConfig>(() =>
    externalConfig ?? {
      ...DEFAULT_HAND_TRACKING_CONFIG,
      targetFps: resolveDefaultTrackingFps(detectMobileClient()),
    },
  );
  const [retryNonce, setRetryNonce] = useState<number>(0);
  const [telemetry, setTelemetry] =
    useState<HandTrackingTelemetry>(INITIAL_TELEMETRY);

  const managerRef = useRef<HandTrackingManager | null>(null);
  const lastRetryNonceRef = useRef<number>(0);
  const latestSnapshotRef = useRef<HandTrackingFrameSnapshot | null>(null);
  const subscribersRef = useRef<Set<HandTrackingSubscriber>>(new Set());
  const configRef = useRef<HandTrackingConfig>(config);
  const isMirroredRef = useRef<boolean>(isMirrored);

  const retryTracking = useCallback(() => {
    setRetryNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    configRef.current = config;
    void managerRef.current?.updateConfig(config);
  }, [config]);

  useEffect(() => {
    isMirroredRef.current = isMirrored;
  }, [isMirrored]);

  const updateConfig = useCallback((partial: Partial<HandTrackingConfig>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  }, []);

  const getLatestSnapshot = useCallback(() => latestSnapshotRef.current, []);

  const subscribeFrames = useCallback((subscriber: HandTrackingSubscriber) => {
    subscribersRef.current.add(subscriber);
    return () => {
      subscribersRef.current.delete(subscriber);
    };
  }, []);

  useEffect(() => {
    const canvasEl = overlayCanvasRef.current;

    if (cameraState !== 'connected') {
      latestSnapshotRef.current = null;
      clearHandSkeletonOverlay(canvasEl);
      return;
    }

    let cancelled = false;
    let rafHandle: number | null = null;
    let rvfcHandle: number | null = null;
    let isPaused = typeof document !== 'undefined' && document.hidden;

    if (lastRetryNonceRef.current !== retryNonce) {
      lastRetryNonceRef.current = retryNonce;
      managerRef.current?.dispose();
      managerRef.current = null;
    }

    const manager = managerRef.current ?? new HandTrackingManager(configRef.current);
    managerRef.current = manager;

    let delegateUsed = manager.getActiveDelegate();
    let delegateNote: string | null = null;

    let lastInferenceAt = 0;
    let fpsFrameCount = 0;
    let fpsWindowStart = performance.now();
    let currentTrackingFps: number | null = null;
    let lastTelemetryEmit = 0;

    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      setTelemetry((prev) => ({
        ...prev,
        status: manager.isReady() ? 'ready' : 'loading-model',
        error: null,
      }));
    });

    const stopScheduledLoop = () => {
      const video = videoRef.current;
      if (
        rvfcHandle !== null &&
        video &&
        typeof video.cancelVideoFrameCallback === 'function'
      ) {
        video.cancelVideoFrameCallback(rvfcHandle);
        rvfcHandle = null;
      }
      if (rafHandle !== null) {
        cancelAnimationFrame(rafHandle);
        rafHandle = null;
      }
    };

    const runStep = (timestampMs: number) => {
      if (cancelled || isPaused) {
        return;
      }

      const video = videoRef.current;
      if (!video || !manager.isReady()) {
        scheduleNext();
        return;
      }

      const minIntervalMs = Math.max(
        0,
        1000 / Math.max(5, configRef.current.targetFps) - 4,
      );
      if (timestampMs - lastInferenceAt >= minIntervalMs) {
        try {
          const snapshot = manager.processVideoFrame(
            video,
            timestampMs,
            currentTrackingFps,
          );

          if (snapshot) {
            lastInferenceAt = timestampMs;

            // Measure actual MediaPipe tracking FPS
            fpsFrameCount += 1;
            const fpsElapsed = timestampMs - fpsWindowStart;
            if (fpsElapsed >= FPS_WINDOW_MS) {
              currentTrackingFps = Math.round(
                (fpsFrameCount * 1000) / fpsElapsed,
              );
              fpsFrameCount = 0;
              fpsWindowStart = timestampMs;
            }

            const enrichedSnapshot: HandTrackingFrameSnapshot = {
              ...snapshot,
              trackingFps: currentTrackingFps,
            };

            latestSnapshotRef.current = enrichedSnapshot;

            // Draw skeleton overlay directly on canvas without React re-renders
            const canvas = overlayCanvasRef.current;
            if (canvas) {
              drawHandSkeletonOverlay(canvas, enrichedSnapshot.hands, {
                mirrored: isMirroredRef.current,
                videoWidth: enrichedSnapshot.videoWidth,
                videoHeight: enrichedSnapshot.videoHeight,
                objectFit: 'contain',
              });
            }

            // Notify Phase 4 consumers synchronously via ref subscription
            for (const sub of subscribersRef.current) {
              sub(enrichedSnapshot);
            }

            // Throttle UI telemetry state updates
            if (timestampMs - lastTelemetryEmit >= TELEMETRY_THROTTLE_MS) {
              lastTelemetryEmit = timestampMs;
              setTelemetry({
                status:
                  enrichedSnapshot.detectedCount > 0 ? 'tracking' : 'no-hand',
                delegate: delegateUsed,
                delegateNote,
                detectedHands: enrichedSnapshot.detectedCount,
                trackingFps: currentTrackingFps,
                frameWidth: enrichedSnapshot.videoWidth,
                frameHeight: enrichedSnapshot.videoHeight,
                handsSummary: enrichedSnapshot.hands.map((hand) => ({
                  index: hand.index,
                  handedness: hand.handedness,
                  confidence: hand.confidence,
                  wrist: hand.wrist,
                  indexTip: hand.indexTip,
                })),
                error: null,
              });
            }
          }
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Hand tracking inference failed.';
          setTelemetry((prev) => ({
            ...prev,
            status: 'error',
            error: {
              code: 'inference-error',
              message,
            },
          }));
        }
      }

      scheduleNext();
    };

    const scheduleNext = () => {
      if (cancelled || isPaused) {
        return;
      }

      const video = videoRef.current;
      if (video && typeof video.requestVideoFrameCallback === 'function') {
        rvfcHandle = video.requestVideoFrameCallback((now) => {
          rvfcHandle = null;
          runStep(now);
        });
      } else {
        rafHandle = requestAnimationFrame((now) => {
          rafHandle = null;
          runStep(now);
        });
      }
    };

    const handleVisibilityChange = () => {
      isPaused = document.hidden;
      if (isPaused) {
        stopScheduledLoop();
      } else if (!cancelled && manager.isReady()) {
        fpsFrameCount = 0;
        fpsWindowStart = performance.now();
        scheduleNext();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    void manager
      .initialize()
      .then((initResult) => {
        if (cancelled) {
          return;
        }
        delegateUsed = initResult.delegate;
        delegateNote = initResult.delegateNote;
        manager.resetFrameClock();
        setTelemetry((prev) => ({
          ...prev,
          status: 'no-hand',
          delegate: delegateUsed,
          delegateNote,
          error: null,
        }));
        scheduleNext();
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        const parsedError: HandTrackingErrorInfo = isHandTrackingErrorInfo(err)
          ? err
          : {
              code: 'unknown',
              message: 'Failed to initialize MediaPipe HandLandmarker.',
            };
        setTelemetry({
          status: 'error',
          delegate: null,
          delegateNote: null,
          detectedHands: 0,
          trackingFps: null,
          frameWidth: 0,
          frameHeight: 0,
          handsSummary: [],
          error: parsedError,
        });
      });

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopScheduledLoop();
      clearHandSkeletonOverlay(canvasEl);
      latestSnapshotRef.current = null;
    };
  }, [cameraState, overlayCanvasRef, retryNonce, videoRef]);

  // Dispose MediaPipe HandLandmarker completely when hook unmounts
  useEffect(() => {
    return () => {
      managerRef.current?.dispose();
      managerRef.current = null;
    };
  }, []);

  const effectiveTelemetry = useMemo(
    () => (cameraState === 'connected' ? telemetry : INITIAL_TELEMETRY),
    [cameraState, telemetry],
  );

  return useMemo(
    () => ({
      telemetry: effectiveTelemetry,
      config,
      updateConfig,
      retryTracking,
      getLatestSnapshot,
      subscribeFrames,
    }),
    [
      config,
      effectiveTelemetry,
      getLatestSnapshot,
      retryTracking,
      subscribeFrames,
      updateConfig,
    ],
  );
}
