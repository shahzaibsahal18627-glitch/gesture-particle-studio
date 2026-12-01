import { useCallback, useEffect, useState } from 'react';
import type { RefObject } from 'react';

interface SafariDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface SafariElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface UseFullscreenResult {
  isFullscreen: boolean;
  isSupported: boolean;
  errorMessage: string | null;
  toggleFullscreen: () => Promise<void>;
  clearError: () => void;
}

function getFullscreenElement(): Element | null {
  const doc = document as SafariDocument;
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function checkFullscreenSupport(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const doc = document as SafariDocument;
  const el = document.documentElement as SafariElement;
  return Boolean(
    document.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      el.requestFullscreen ||
      el.webkitRequestFullscreen,
  );
}

export function useFullscreen(
  targetRef: RefObject<HTMLElement | null>,
): UseFullscreenResult {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(getFullscreenElement()) : false,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isSupported = checkFullscreenSupport();

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener(
        'webkitfullscreenchange',
        handleFullscreenChange,
      );
    };
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    setErrorMessage(null);
    if (!isSupported) {
      setErrorMessage(
        'Fullscreen mode is not supported in this browser environment.',
      );
      return;
    }

    const doc = document as SafariDocument;
    const target = (targetRef.current ?? document.documentElement) as SafariElement;

    try {
      if (getFullscreenElement()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else if (target.webkitRequestFullscreen) {
        await target.webkitRequestFullscreen();
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to enter fullscreen mode.';
      setErrorMessage(message);
    }
  }, [isSupported, targetRef]);

  return {
    isFullscreen,
    isSupported,
    errorMessage,
    toggleFullscreen,
    clearError,
  };
}
