import { HandLandmarker } from '@mediapipe/tasks-vision';
import { FINGERTIP_LANDMARK_INDICES } from './HandTrackingConfig';
import type { TrackedHand } from './HandLandmarkTypes';

export interface SkeletonDrawOptions {
  mirrored: boolean;
  videoWidth: number;
  videoHeight: number;
  objectFit?: 'contain' | 'cover';
}

interface ProjectedRegion {
  offsetX: number;
  offsetY: number;
  renderWidth: number;
  renderHeight: number;
}

function computeProjectedRegion(
  canvasWidth: number,
  canvasHeight: number,
  videoWidth: number,
  videoHeight: number,
  objectFit: 'contain' | 'cover',
): ProjectedRegion {
  if (videoWidth <= 0 || videoHeight <= 0) {
    return {
      offsetX: 0,
      offsetY: 0,
      renderWidth: canvasWidth,
      renderHeight: canvasHeight,
    };
  }

  const canvasAspect = canvasWidth / canvasHeight;
  const videoAspect = videoWidth / videoHeight;

  let renderWidth: number;
  let renderHeight: number;

  if (objectFit === 'cover') {
    if (canvasAspect > videoAspect) {
      renderWidth = canvasWidth;
      renderHeight = canvasWidth / videoAspect;
    } else {
      renderHeight = canvasHeight;
      renderWidth = canvasHeight * videoAspect;
    }
  } else if (canvasAspect > videoAspect) {
    renderHeight = canvasHeight;
    renderWidth = canvasHeight * videoAspect;
  } else {
    renderWidth = canvasWidth;
    renderHeight = canvasWidth / videoAspect;
  }

  return {
    offsetX: (canvasWidth - renderWidth) * 0.5,
    offsetY: (canvasHeight - renderHeight) * 0.5,
    renderWidth,
    renderHeight,
  };
}

export function clearHandSkeletonOverlay(canvas: HTMLCanvasElement | null): void {
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

/**
 * Draws detected 21-point hand skeletons in studio amber/gold.
 * Mirroring is applied strictly at projection time so stored landmark data remains unmodified.
 */
export function drawHandSkeletonOverlay(
  canvas: HTMLCanvasElement,
  hands: readonly TrackedHand[],
  options: SkeletonDrawOptions,
): void {
  const displayWidth = canvas.clientWidth;
  const displayHeight = canvas.clientHeight;
  if (displayWidth <= 0 || displayHeight <= 0) {
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetWidth = Math.round(displayWidth * dpr);
  const targetHeight = Math.round(displayHeight * dpr);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, displayWidth, displayHeight);

  if (hands.length === 0) {
    ctx.restore();
    return;
  }

  const region = computeProjectedRegion(
    displayWidth,
    displayHeight,
    options.videoWidth,
    options.videoHeight,
    options.objectFit ?? 'contain',
  );

  const projectX = (normX: number) => {
    const displayNormX = options.mirrored ? 1 - normX : normX;
    return region.offsetX + displayNormX * region.renderWidth;
  };

  const projectY = (normY: number) => region.offsetY + normY * region.renderHeight;

  const connections = HandLandmarker.HAND_CONNECTIONS;

  for (const hand of hands) {
    const isSecondary = hand.index > 0;
    const boneColor = isSecondary
      ? 'rgba(251, 191, 36, 0.85)'
      : 'rgba(245, 158, 11, 0.9)';
    const nodeFill = isSecondary ? '#fde68a' : '#fbbf24';

    // Draw skeleton bone connections
    ctx.save();
    ctx.strokeStyle = boneColor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
    ctx.shadowBlur = 6;
    ctx.beginPath();

    for (const connection of connections) {
      const startPt = hand.landmarks[connection.start];
      const endPt = hand.landmarks[connection.end];
      if (!startPt || !endPt) {
        continue;
      }
      ctx.moveTo(projectX(startPt.x), projectY(startPt.y));
      ctx.lineTo(projectX(endPt.x), projectY(endPt.y));
    }
    ctx.stroke();
    ctx.restore();

    // Draw all 21 landmarks
    for (let i = 0; i < hand.landmarks.length; i++) {
      const lm = hand.landmarks[i];
      const cx = projectX(lm.x);
      const cy = projectY(lm.y);
      const isTip = FINGERTIP_LANDMARK_INDICES.has(i);
      const isWrist = i === 0;
      const radius = isTip ? 4.2 : isWrist ? 4.5 : 2.8;

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#fef3c7' : nodeFill;
      ctx.fill();

      ctx.lineWidth = isTip || isWrist ? 1.5 : 1;
      ctx.strokeStyle = '#09090b';
      ctx.stroke();
    }

    // Draw compact handedness pill near wrist
    const wristX = projectX(hand.wrist.x);
    const wristY = projectY(hand.wrist.y);
    const labelText =
      hand.confidence !== null
        ? `${hand.handedness} ${Math.round(hand.confidence * 100)}%`
        : hand.handedness;

    ctx.font = '600 11px "JetBrains Mono", monospace';
    const textWidth = ctx.measureText(labelText).width;
    const pillW = textWidth + 12;
    const pillH = 20;
    const pillX = Math.max(
      6,
      Math.min(displayWidth - pillW - 6, wristX - pillW / 2),
    );
    const pillY = Math.max(6, Math.min(displayHeight - pillH - 6, wristY + 12));

    ctx.fillStyle = 'rgba(12, 12, 16, 0.85)';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fcd34d';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, pillX + 6, pillY + pillH / 2 + 0.5);
  }

  ctx.restore();
}
