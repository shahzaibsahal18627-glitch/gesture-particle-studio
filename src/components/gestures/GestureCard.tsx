import { Hand, Lock, Move, Pointer, ZoomIn } from 'lucide-react';
import type { GestureDefinition, GestureId } from '../../types/studio';

interface GestureCardProps {
  gesture: GestureDefinition;
  isActive?: boolean;
  isDisabled?: boolean;
}

function renderGestureIcon(id: GestureId) {
  switch (id) {
    case 'open-palm':
      return <Hand size={18} strokeWidth={1.85} />;
    case 'closed-fist':
      return <Lock size={17} strokeWidth={1.85} />;
    case 'pinch':
      return <ZoomIn size={18} strokeWidth={1.85} />;
    case 'two-fingers':
      return <Pointer size={18} strokeWidth={1.85} />;
    case 'hand-movement':
      return <Move size={18} strokeWidth={1.85} />;
  }
}

export function GestureCard({
  gesture,
  isActive = false,
  isDisabled = false,
}: GestureCardProps) {
  return (
    <article
      className={`gesture-card ${isActive ? 'gesture-card--active' : ''} ${
        isDisabled ? 'gesture-card--muted' : ''
      }`}
    >
      <div className="gesture-icon-box" aria-hidden="true">
        {renderGestureIcon(gesture.id)}
      </div>

      <div className="gesture-card-body">
        <div className="gesture-card-head">
          <h3 className="gesture-name">{gesture.name}</h3>
          <span
            className={`phase-badge ${
              isActive
                ? 'phase-badge--ready'
                : isDisabled
                  ? 'phase-badge--pending'
                  : 'phase-badge--pending'
            }`}
          >
            {isActive ? 'Active' : isDisabled ? 'Paused' : 'Ready'}
          </span>
        </div>

        <p className="gesture-explanation">{gesture.shortExplanation}</p>

        <div className="gesture-effect-meta">
          {gesture.name} → {gesture.particleAction}
        </div>
      </div>
    </article>
  );
}
