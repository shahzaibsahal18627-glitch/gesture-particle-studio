import { PARTICLE_PRESETS } from '../../constants/presets';
import type { SavedVisualPreset } from '../../presets/VisualPresetsStore';
import type { ParticlePreset, PresetId } from '../../types/studio';
import { PresetCard } from './PresetCard';
import { SavedPresetsSection } from './SavedPresetsSection';

interface PresetGalleryProps {
  selectedPreset: ParticlePreset;
  onSelectPreset: (id: PresetId) => void;
  visualPresets: readonly SavedVisualPreset[];
  previewingPresetId: string | null;
  onSaveCurrentPreset: (name: string) => void;
  onApplyVisualPreset: (preset: SavedVisualPreset) => void;
  onPreviewVisualPreset: (preset: SavedVisualPreset) => void;
  onCancelPreview: () => void;
  onRenameVisualPreset: (id: string, name: string) => void;
  onDuplicateVisualPreset: (id: string) => void;
  onDeleteVisualPreset: (id: string) => void;
  onRestoreDefaultVisualPresets: () => void;
}

export function PresetGallery({
  selectedPreset,
  onSelectPreset,
  visualPresets,
  previewingPresetId,
  onSaveCurrentPreset,
  onApplyVisualPreset,
  onPreviewVisualPreset,
  onCancelPreview,
  onRenameVisualPreset,
  onDuplicateVisualPreset,
  onDeleteVisualPreset,
  onRestoreDefaultVisualPresets,
}: PresetGalleryProps) {
  return (
    <section className="panel-section" aria-labelledby="presets-panel-title">
      <div className="panel-header">
        <div>
          <h2 id="presets-panel-title" className="panel-title">
            Particle Presets
          </h2>
          <p className="panel-description">
            Select a 3D formation to smoothly morph particles in real time.
          </p>
        </div>
        <span className="phase-badge phase-badge--ready">8 Formations</span>
      </div>

      <div className="preset-grid" role="group" aria-label="Particle formation presets">
        {PARTICLE_PRESETS.map((preset) => (
          <PresetCard
            key={preset.id}
            preset={preset}
            isSelected={preset.id === selectedPreset.id}
            onSelect={onSelectPreset}
          />
        ))}
      </div>

      <div className="studio-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 6,
          }}
        >
          <strong style={{ fontSize: '0.82rem' }}>{selectedPreset.name}</strong>
          <span className="phase-badge phase-badge--ready">
            {selectedPreset.particleHint}
          </span>
        </div>
        <p className="panel-description" style={{ margin: 0 }}>
          {selectedPreset.description}
        </p>
      </div>

      <SavedPresetsSection
        visualPresets={visualPresets}
        previewingPresetId={previewingPresetId}
        onSaveCurrentPreset={onSaveCurrentPreset}
        onApplyVisualPreset={onApplyVisualPreset}
        onPreviewVisualPreset={onPreviewVisualPreset}
        onCancelPreview={onCancelPreview}
        onRenameVisualPreset={onRenameVisualPreset}
        onDuplicateVisualPreset={onDuplicateVisualPreset}
        onDeleteVisualPreset={onDeleteVisualPreset}
        onRestoreDefaultVisualPresets={onRestoreDefaultVisualPresets}
      />
    </section>
  );
}
