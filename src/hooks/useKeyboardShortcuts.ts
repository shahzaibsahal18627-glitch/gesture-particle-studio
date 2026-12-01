import { useEffect } from 'react';

export interface StudioShortcutDescriptor {
  key: string;
  label: string;
  description: string;
}

export const STUDIO_SHORTCUTS: readonly StudioShortcutDescriptor[] = [
  { key: 'F', label: 'F', description: 'Toggle Fullscreen Presentation Mode' },
  { key: 'Space', label: 'Space', description: 'Pause / Resume Particle Simulation' },
  { key: 'R', label: 'R', description: 'Reset Formation View & Effects' },
  { key: 'N', label: 'N', description: 'Next Particle Formation' },
  { key: 'P', label: 'P', description: 'Previous Particle Formation' },
  { key: 'S', label: 'S', description: 'Capture & Download PNG Screenshot' },
  { key: 'H', label: 'H', description: 'Hide / Show Studio Chrome' },
  { key: 'G', label: 'G', description: 'Enable / Disable Hand Gestures' },
  { key: '?', label: '?', description: 'Show Keyboard Shortcuts Help' },
];

export interface UseKeyboardShortcutsOptions {
  enabled: boolean;
  onToggleFullscreen: () => void;
  onTogglePause: () => void;
  onResetFormation: () => void;
  onNextFormation: () => void;
  onPreviousFormation: () => void;
  onCaptureScreenshot: () => void;
  onToggleUiHidden: () => void;
  onToggleGestures: () => void;
  onOpenShortcutsHelp: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tagName = target.tagName.toLowerCase();
  if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
    return true;
  }
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function useKeyboardShortcuts({
  enabled,
  onToggleFullscreen,
  onTogglePause,
  onResetFormation,
  onNextFormation,
  onPreviousFormation,
  onCaptureScreenshot,
  onToggleUiHidden,
  onToggleGestures,
  onOpenShortcutsHelp,
}: UseKeyboardShortcutsOptions): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (isEditableElement(event.target)) {
        return;
      }

      const key = event.key;
      const lower = key.toLowerCase();

      if (key === '?' || (key === '/' && event.shiftKey)) {
        event.preventDefault();
        onOpenShortcutsHelp();
        return;
      }

      if (key === ' ' || event.code === 'Space') {
        // Only intercept Space when focus isn't already on a button/link
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName.toLowerCase() === 'button' ||
            target.tagName.toLowerCase() === 'a')
        ) {
          return;
        }
        event.preventDefault();
        onTogglePause();
        return;
      }

      switch (lower) {
        case 'f':
          event.preventDefault();
          onToggleFullscreen();
          break;
        case 'r':
          event.preventDefault();
          onResetFormation();
          break;
        case 'n':
          event.preventDefault();
          onNextFormation();
          break;
        case 'p':
          event.preventDefault();
          onPreviousFormation();
          break;
        case 's':
          event.preventDefault();
          onCaptureScreenshot();
          break;
        case 'h':
          event.preventDefault();
          onToggleUiHidden();
          break;
        case 'g':
          event.preventDefault();
          onToggleGestures();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    enabled,
    onToggleFullscreen,
    onTogglePause,
    onResetFormation,
    onNextFormation,
    onPreviousFormation,
    onCaptureScreenshot,
    onToggleUiHidden,
    onToggleGestures,
    onOpenShortcutsHelp,
  ]);
}
