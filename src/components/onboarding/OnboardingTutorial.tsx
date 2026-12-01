import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Expand,
  Grab,
  Hand,
  Layers,
  Minimize2,
  Move,
  Palette,
  Sparkles,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface OnboardingStep {
  title: string;
  badge: string;
  summary: string;
  tip: string;
  icon: LucideIcon;
}

const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    title: 'Welcome to the Creative Stage',
    badge: 'Overview',
    summary:
      'Your central viewport runs a live Three.js GPU particle simulation. Even without a webcam, you can explore every formation, color palette, and preset.',
    tip: 'Use the left navigation rail (or bottom drawer on mobile) to switch between Presets, Camera, Gestures, and Settings.',
    icon: Sparkles,
  },
  {
    title: 'Pick Formations & Visual Presets',
    badge: 'Formations',
    summary:
      'Switch smoothly between eight 3D formations—Galaxy, Sphere, Heart, Explosion, Spiral, Waves, Fireworks, and Text Formation—or save your own custom looks.',
    tip: 'Press N or P at any time to cycle through formations with keyboard shortcuts.',
    icon: Layers,
  },
  {
    title: 'Activate Camera When You Are Ready',
    badge: 'Camera & Privacy',
    summary:
      'The studio never requests camera access automatically. Open the Camera panel and click Start Camera whenever you want live hand tracking.',
    tip: 'All MediaPipe landmark detection runs locally inside your browser tab.',
    icon: Camera,
  },
  {
    title: 'Open Palm — Repel Force',
    badge: 'Gesture 1',
    summary:
      'Spread all five fingers toward the lens to push particles outward away from your hand position in 3D space.',
    tip: 'Customize whether Open Palm repels or triggers another effect under Interaction Profiles.',
    icon: Hand,
  },
  {
    title: 'Closed Fist — Attract Core',
    badge: 'Gesture 2',
    summary:
      'Curl your fingers into a relaxed fist to pull surrounding particles inward toward a dense focal point.',
    tip: 'Holding a steady pose for a fraction of a second triggers smooth stabilization.',
    icon: Grab,
  },
  {
    title: 'Pinch — Orbit & Dynamic Scale',
    badge: 'Gesture 3',
    summary:
      'Bring your thumb and index fingertips together to orbit the particle field and modulate particle size smoothly.',
    tip: 'Adjust pinch sensitivity anytime in Gesture Calibration if your hand size or lighting differs.',
    icon: Minimize2,
  },
  {
    title: 'Two Fingers — Switch Formations',
    badge: 'Gesture 4',
    summary:
      'Raise your index and middle fingers in a V-shape to morph smoothly into the next particle formation on cooldown.',
    tip: 'You can tune transition speed and cooldown inside the Controls and Gestures panels.',
    icon: Palette,
  },
  {
    title: 'Natural Hand Movement',
    badge: 'Spatial Tracking',
    summary:
      'Move your hand horizontally and vertically across the frame to guide the interaction focal point through the particle cloud.',
    tip: 'If lighting shifts, mirror flip or calibration ensures responsive tracking across laptops and phones.',
    icon: Move,
  },
  {
    title: 'Two-Hand Scale & Color FX',
    badge: 'Advanced Effects',
    summary:
      'Use both hands together to expand or compress the entire particle field, trigger shockwave bursts, and enable gesture-driven color shifts.',
    tip: 'Explore Classic, Creative, and Cinematic profiles in the Gestures tab.',
    icon: Expand,
  },
  {
    title: 'Presentation Mode & Shortcuts',
    badge: 'Ready to Create',
    summary:
      'Press F for distraction-free Fullscreen Presentation Mode, S to export crisp PNG snapshots, and H to toggle workspace chrome.',
    tip: 'You can reopen this tutorial or run Gesture Calibration anytime from Studio Settings.',
    icon: Sparkles,
  },
];

interface OnboardingTutorialProps {
  isOpen: boolean;
  onClose: (markCompleted?: boolean) => void;
  onOpenCalibration?: () => void;
}

export function OnboardingTutorial({
  isOpen,
  onClose,
  onOpenCalibration,
}: OnboardingTutorialProps) {
  const [stepIndex, setStepIndex] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const totalSteps = ONBOARDING_STEPS.length;
  const clampedIndex = Math.min(Math.max(stepIndex, 0), totalSteps - 1);
  const currentStep = ONBOARDING_STEPS[clampedIndex];
  const StepIcon = currentStep.icon;
  const progressPercent = Math.round(((clampedIndex + 1) / totalSteps) * 100);
  const isFirst = clampedIndex === 0;
  const isLast = clampedIndex === totalSteps - 1;

  return (
    <div
      className="gps-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-step-title"
    >
      <div className="gps-tutorial-card">
        <div className="gps-tutorial-header">
          <div className="gps-tutorial-step-meta">
            <span className="gps-status-badge gps-status-badge--active">
              {currentStep.badge}
            </span>
            <span className="gps-tutorial-counter">
              Step {clampedIndex + 1} of {totalSteps}
            </span>
          </div>

          <button
            type="button"
            className="gps-icon-btn"
            onClick={() => onClose(false)}
            aria-label="Skip tutorial"
            title="Close tutorial"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="gps-tutorial-progress-track"
          role="progressbar"
          aria-valuenow={clampedIndex + 1}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
        >
          <div
            className="gps-tutorial-progress-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="gps-tutorial-body">
          <div className="gps-tutorial-illustration" aria-hidden="true">
            <StepIcon size={30} />
          </div>

          <h3 id="onboarding-step-title" className="gps-tutorial-title">
            {currentStep.title}
          </h3>

          <p className="gps-tutorial-summary">{currentStep.summary}</p>

          <div className="gps-tutorial-tip">
            <strong>Studio Tip:</strong> {currentStep.tip}
          </div>
        </div>

        <div className="gps-tutorial-footer">
          <button
            type="button"
            className="gps-btn-ghost"
            onClick={() => onClose(false)}
          >
            Skip
          </button>

          <div className="gps-tutorial-nav">
            <button
              type="button"
              className="gps-btn-secondary"
              disabled={isFirst}
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            >
              <ChevronLeft size={15} />
              <span>Previous</span>
            </button>

            {isLast ? (
              <div className="gps-tutorial-finish-group">
                {onOpenCalibration && (
                  <button
                    type="button"
                    className="gps-btn-secondary"
                    onClick={() => {
                      onClose(true);
                      onOpenCalibration();
                    }}
                  >
                    <span>Calibrate Gestures</span>
                  </button>
                )}
                <button
                  type="button"
                  className="gps-btn-primary"
                  onClick={() => onClose(true)}
                >
                  <span>Finish</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="gps-btn-primary"
                onClick={() =>
                  setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))
                }
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
