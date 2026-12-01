import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type {
  HandednessLabel,
  HandLandmarkPoint,
  HandTrackingConfig,
  HandTrackingDelegate,
  HandTrackingErrorInfo,
  HandTrackingFrameSnapshot,
  TrackedHand,
} from './HandLandmarkTypes';
import {
  DEFAULT_HAND_TRACKING_CONFIG,
  MEDIAPIPE_WASM_CDN_FALLBACK,
  MEDIAPIPE_WASM_LOCAL_PATH,
  OFFICIAL_HAND_LANDMARKER_MODEL_URL,
} from './HandTrackingConfig';

export interface HandTrackingInitResult {
  delegate: HandTrackingDelegate;
  delegateNote: string | null;
}

function parseHandedness(rawCategory?: string): HandednessLabel {
  if (rawCategory === 'Left' || rawCategory === 'Right') {
    return rawCategory;
  }
  return 'Unknown';
}

function mapResultToTrackedHands(result: HandLandmarkerResult): TrackedHand[] {
  const hands: TrackedHand[] = [];
  const total = result.landmarks.length;

  for (let i = 0; i < total; i++) {
    const rawLandmarks = result.landmarks[i];
    if (!rawLandmarks || rawLandmarks.length < 21) {
      continue;
    }

    const landmarks: HandLandmarkPoint[] = rawLandmarks.map((pt) => ({
      x: pt.x,
      y: pt.y,
      z: pt.z,
      visibility: pt.visibility,
      presence: pt.presence,
    }));

    const category = result.handedness[i]?.[0];
    const handedness = parseHandedness(category?.categoryName);
    const confidence =
      typeof category?.score === 'number' ? category.score : null;

    hands.push({
      index: i,
      handedness,
      confidence,
      landmarks,
      wrist: landmarks[0],
      indexTip: landmarks[8],
    });
  }

  return hands;
}

export class HandTrackingManager {
  private landmarker: HandLandmarker | null = null;
  private config: HandTrackingConfig;
  private activeDelegate: HandTrackingDelegate | null = null;
  private lastProcessedVideoTime = -1;
  private lastTimestampMs = -1;
  private isDisposed = false;

  constructor(initialConfig: HandTrackingConfig = DEFAULT_HAND_TRACKING_CONFIG) {
    this.config = { ...initialConfig };
  }

  public isReady(): boolean {
    return this.landmarker !== null && !this.isDisposed;
  }

  public getActiveDelegate(): HandTrackingDelegate | null {
    return this.activeDelegate;
  }

  public async initialize(): Promise<HandTrackingInitResult> {
    if (this.landmarker && !this.isDisposed) {
      return {
        delegate: this.activeDelegate ?? 'GPU',
        delegateNote: null,
      };
    }

    this.isDisposed = false;

    let visionFileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
    try {
      visionFileset = await FilesetResolver.forVisionTasks(
        MEDIAPIPE_WASM_LOCAL_PATH,
      );
    } catch {
      try {
        visionFileset = await FilesetResolver.forVisionTasks(
          MEDIAPIPE_WASM_CDN_FALLBACK,
        );
      } catch (cdnError) {
        const message =
          cdnError instanceof Error ? cdnError.message : 'WASM fetch failed.';
        throw {
          code: 'wasm-load-failed',
          message: `Failed to load MediaPipe WASM runtime: ${message}`,
        } satisfies HandTrackingErrorInfo;
      }
    }

    if (this.isDisposed) {
      return { delegate: 'GPU', delegateNote: null };
    }

    // Attempt GPU delegate first; gracefully fall back to CPU delegate if unavailable
    try {
      this.landmarker = await HandLandmarker.createFromOptions(visionFileset, {
        baseOptions: {
          modelAssetPath: OFFICIAL_HAND_LANDMARKER_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: this.config.numHands,
        minHandDetectionConfidence: this.config.minHandDetectionConfidence,
        minHandPresenceConfidence: this.config.minHandPresenceConfidence,
        minTrackingConfidence: this.config.minTrackingConfidence,
      });
      this.activeDelegate = 'GPU';
      return { delegate: 'GPU', delegateNote: null };
    } catch (gpuError) {
      try {
        this.landmarker = await HandLandmarker.createFromOptions(
          visionFileset,
          {
            baseOptions: {
              modelAssetPath: OFFICIAL_HAND_LANDMARKER_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands: this.config.numHands,
            minHandDetectionConfidence: this.config.minHandDetectionConfidence,
            minHandPresenceConfidence: this.config.minHandPresenceConfidence,
            minTrackingConfidence: this.config.minTrackingConfidence,
          },
        );
        this.activeDelegate = 'CPU';
        const gpuDetail =
          gpuError instanceof Error ? gpuError.message : 'GPU delegate unavailable';
        return {
          delegate: 'CPU',
          delegateNote: `Running on CPU fallback (${gpuDetail}).`,
        };
      } catch (cpuError) {
        if (this.landmarker) {
          this.landmarker.close();
          this.landmarker = null;
        }
        this.activeDelegate = null;
        const detail =
          cpuError instanceof Error
            ? cpuError.message
            : 'Unable to load hand_landmarker.task.';
        throw {
          code: 'model-load-failed',
          message: `Failed to load official MediaPipe HandLandmarker model: ${detail}`,
        } satisfies HandTrackingErrorInfo;
      }
    }
  }

  public async updateConfig(nextConfig: HandTrackingConfig): Promise<void> {
    this.config = { ...nextConfig };
    if (!this.landmarker || this.isDisposed) {
      return;
    }
    await this.landmarker.setOptions({
      numHands: nextConfig.numHands,
      minHandDetectionConfidence: nextConfig.minHandDetectionConfidence,
      minHandPresenceConfidence: nextConfig.minHandPresenceConfidence,
      minTrackingConfidence: nextConfig.minTrackingConfidence,
    });
  }

  public resetFrameClock(): void {
    this.lastProcessedVideoTime = -1;
    this.lastTimestampMs = -1;
  }

  public processVideoFrame(
    video: HTMLVideoElement,
    timestampMs: number,
    trackingFps: number | null,
  ): HandTrackingFrameSnapshot | null {
    if (
      this.isDisposed ||
      !this.landmarker ||
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0 ||
      video.paused ||
      video.ended
    ) {
      return null;
    }

    // Skip inference if video frame has not advanced
    if (video.currentTime === this.lastProcessedVideoTime) {
      return null;
    }
    this.lastProcessedVideoTime = video.currentTime;

    // MediaPipe VIDEO mode requires strictly increasing integer/float timestamps
    const safeTimestamp =
      timestampMs > this.lastTimestampMs
        ? timestampMs
        : this.lastTimestampMs + 1;
    this.lastTimestampMs = safeTimestamp;

    const result = this.landmarker.detectForVideo(video, safeTimestamp);
    const hands = mapResultToTrackedHands(result);

    return {
      timestamp: safeTimestamp,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      hands,
      detectedCount: hands.length,
      trackingFps,
    };
  }

  public dispose(): void {
    this.isDisposed = true;
    this.lastProcessedVideoTime = -1;
    this.lastTimestampMs = -1;
    this.activeDelegate = null;

    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
