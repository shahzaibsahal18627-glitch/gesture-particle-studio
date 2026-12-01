import {
  Disc,
  Flame,
  Globe,
  Heart,
  Orbit,
  Sparkles,
  Type,
  Waves,
} from 'lucide-react';
import type { ParticlePreset, PresetId } from '../../types/studio';

interface PresetCardProps {
  preset: ParticlePreset;
  isSelected: boolean;
  onSelect: (id: PresetId) => void;
}

function renderPresetIcon(id: PresetId) {
  switch (id) {
    case 'galaxy':
      return <Orbit size={17} strokeWidth={1.85} />;
    case 'sphere':
      return <Globe size={17} strokeWidth={1.85} />;
    case 'heart':
      return <Heart size={17} strokeWidth={1.85} />;
    case 'explosion':
      return <Flame size={17} strokeWidth={1.85} />;
    case 'spiral':
      return <Disc size={17} strokeWidth={1.85} />;
    case 'waves':
      return <Waves size={17} strokeWidth={1.85} />;
    case 'fireworks':
      return <Sparkles size={17} strokeWidth={1.85} />;
    case 'text-formation':
      return <Type size={17} strokeWidth={1.85} />;
  }
}

export function PresetCard({ preset, isSelected, onSelect }: PresetCardProps) {
  return (
    <button
      type="button"
      className={`preset-card ${isSelected ? 'preset-card--selected' : ''}`}
      onClick={() => onSelect(preset.id)}
      aria-pressed={isSelected}
      title={`${preset.name} — ${preset.description}`}
    >
      <div className="preset-card-top">
        <div className="preset-icon-wrap" aria-hidden="true">
          {renderPresetIcon(preset.id)}
        </div>
        {isSelected ? (
          <span className="preset-selected-tag">Active</span>
        ) : (
          <span className="phase-badge phase-badge--pending">
            {preset.targetPhase}
          </span>
        )}
      </div>

      <div>
        <h3 className="preset-name">{preset.name}</h3>
        <div className="preset-subtitle">{preset.subtitle}</div>
      </div>
    </button>
  );
}
