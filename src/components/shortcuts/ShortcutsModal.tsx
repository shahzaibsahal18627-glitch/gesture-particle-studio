import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { STUDIO_SHORTCUTS } from '../../hooks/useKeyboardShortcuts';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="studio-modal gps-shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-emblem" aria-hidden="true">
              <Keyboard size={16} />
            </div>
            <div>
              <h2 id="shortcuts-modal-title" className="modal-title">
                Keyboard Shortcuts
              </h2>
              <span className="brand-subtitle">
                Fast studio navigation · disabled while typing
              </span>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close keyboard shortcuts dialog"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="gps-shortcuts-list">
          {STUDIO_SHORTCUTS.map((item) => (
            <div key={item.key} className="gps-shortcut-row">
              <span className="gps-shortcut-desc">{item.description}</span>
              <kbd className="gps-kbd">{item.label}</kbd>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
