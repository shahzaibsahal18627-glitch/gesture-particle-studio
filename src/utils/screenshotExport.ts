import type { ScreenshotCaptureResult } from '../types/engine';

export interface DownloadScreenshotResult {
  ok: boolean;
  filename?: string;
  error?: string;
}

export function buildScreenshotFilename(
  presetLabel: string,
  now: Date = new Date(),
): string {
  const safeLabel = presetLabel
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Formation';
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const mins = String(now.getMinutes()).padStart(2, '0');
  const secs = String(now.getSeconds()).padStart(2, '0');

  return `Gesture-Particle-Studio-${safeLabel}-${year}-${month}-${day}-${hours}${mins}${secs}.png`;
}

export function exportStageScreenshot(
  captureFn: () => ScreenshotCaptureResult,
  presetLabel: string,
): DownloadScreenshotResult {
  const result = captureFn();
  if (!result.ok) {
    return {
      ok: false,
      error: result.reason,
    };
  }

  if (typeof document === 'undefined') {
    return {
      ok: false,
      error: 'Browser document is not available to download screenshot.',
    };
  }

  try {
    const filename = buildScreenshotFilename(presetLabel);
    const link = document.createElement('a');
    link.href = result.dataUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return {
      ok: true,
      filename,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Failed to export PNG screenshot.',
    };
  }
}
