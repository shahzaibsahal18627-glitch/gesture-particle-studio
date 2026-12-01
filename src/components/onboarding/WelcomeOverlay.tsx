import { useEffect, useState } from 'react';
import {
  Camera,
  Compass,
  Hand,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';

interface WelcomeOverlayProps {
  isOpen: boolean;
  onStartCreating: (dontShowAgain: boolean) => void;
  onExploreGestures: (dontShowAgain: boolean) => void;
}

export function WelcomeOverlay({
  isOpen,
  onStartCreating,
  onExploreGestures,
}: WelcomeOverlayProps) {
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onStartCreating(dontShowAgain);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, dontShowAgain, onStartCreating]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="gps-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-dialog-title"
    >
      <div className="gps-welcome-card">
        <button
          type="button"
          className="gps-icon-btn gps-welcome-close"
          onClick={() => onStartCreating(dontShowAgain)}
          aria-label="Skip welcome screen"
          title="Skip welcome"
        >
          <X size={16} />
        </button>

        <div className="gps-welcome-badge">
          <Sparkles size={13} />
          <span>Interactive WebGL Studio · Phase 6</span>
        </div>

        <h2 id="welcome-dialog-title" className="gps-welcome-title">
          Gesture Particle Studio
        </h2>

        <p className="gps-welcome-subtitle">
          Sculpt thousands of real-time 3D GPU particles with natural hand
          gestures or precision studio controls—rendered live right behind this
          panel.
        </p>

        <div className="gps-welcome-highlights">
          <div className="gps-welcome-highlight">
            <Wand2 size={16} className="gps-accent-icon" />
            <div>
              <strong>8 GPU Formations &amp; Presets</strong>
              <span>Galaxy, Sphere, Heart, Explosion, Spiral, Waves, Fireworks &amp; Text.</span>
            </div>
          </div>

          <div className="gps-welcome-highlight">
            <Hand size={16} className="gps-accent-icon" />
            <div>
              <strong>Two-Hand Gesture Engine</strong>
              <span>Repel, attract, orbit, pinch-resize, burst, and expand in real time.</span>
            </div>
          </div>

          <div className="gps-welcome-highlight">
            <Camera size={16} className="gps-accent-icon" />
            <div>
              <strong>Private Local Processing</strong>
              <span>Camera frames stay in your browser—never auto-requested or uploaded.</span>
            </div>
          </div>
        </div>

        <label className="gps-welcome-checkbox">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(event) => setDontShowAgain(event.target.checked)}
          />
          <span>Don&apos;t show this welcome screen on startup</span>
        </label>

        <div className="gps-welcome-actions">
          <button
            type="button"
            className="gps-btn-primary"
            onClick={() => onStartCreating(dontShowAgain)}
          >
            <Sparkles size={15} />
            <span>Start Creating</span>
          </button>

          <button
            type="button"
            className="gps-btn-secondary"
            onClick={() => onExploreGestures(dontShowAgain)}
          >
            <Compass size={15} />
            <span>Explore Gestures</span>
          </button>
        </div>
      </div>
    </div>
  );
}
