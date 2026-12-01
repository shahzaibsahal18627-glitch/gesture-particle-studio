import { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { SavedVisualPreset } from '../../presets/VisualPresetsStore';

interface SavedPresetsSectionProps {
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

export function SavedPresetsSection({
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
}: SavedPresetsSectionProps) {
  const [newName, setNewName] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      return;
    }
    onSaveCurrentPreset(trimmed);
    setNewName('');
  };

  const commitRename = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameVisualPreset(id, trimmed);
    }
    setEditingId(null);
    setEditingName('');
  };

  const previewPreset = previewingPresetId
    ? visualPresets.find((p) => p.id === previewingPresetId) ?? null
    : null;

  return (
    <div className="studio-card gps-saved-presets">
      <div className="gps-saved-presets-head">
        <div>
          <strong style={{ fontSize: '0.84rem' }}>Visual Presets Library</strong>
          <p className="panel-description" style={{ margin: '2px 0 0' }}>
            Save, preview non-destructively, duplicate, or manage curated looks.
          </p>
        </div>
        <button
          type="button"
          className="gps-mini-btn"
          onClick={onRestoreDefaultVisualPresets}
          title="Restore built-in amber presets"
        >
          <RotateCcw size={12} />
          <span>Defaults</span>
        </button>
      </div>

      <form className="gps-preset-save-form" onSubmit={handleSave}>
        <input
          type="text"
          className="gps-text-input"
          value={newName}
          maxLength={48}
          placeholder="Name current look..."
          aria-label="New preset name"
          onChange={(event) => setNewName(event.target.value)}
        />
        <button
          type="submit"
          className="gps-btn-primary gps-btn-compact"
          disabled={!newName.trim()}
        >
          <BookmarkPlus size={14} />
          <span>Save</span>
        </button>
      </form>

      {previewPreset && (
        <div className="gps-preview-banner" role="status">
          <div>
            <strong>Previewing: {previewPreset.name}</strong>
            <span>Your previous settings are preserved until you apply.</span>
          </div>
          <div className="gps-preview-banner-actions">
            <button
              type="button"
              className="gps-mini-btn gps-mini-btn--accent"
              onClick={() => onApplyVisualPreset(previewPreset)}
            >
              <Check size={12} />
              <span>Apply</span>
            </button>
            <button
              type="button"
              className="gps-mini-btn"
              onClick={onCancelPreview}
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      <div className="gps-visual-preset-list">
        {visualPresets.map((preset) => {
          const isEditing = editingId === preset.id;
          const isPreviewing = previewingPresetId === preset.id;

          return (
            <div
              key={preset.id}
              className={`gps-visual-preset-row ${
                isPreviewing ? 'is-previewing' : ''
              }`}
            >
              <div className="gps-visual-preset-meta">
                <span
                  className="gps-color-dot"
                  style={{ backgroundColor: preset.settings.particleColor }}
                  aria-hidden="true"
                />
                {isEditing ? (
                  <div className="gps-inline-rename">
                    <input
                      type="text"
                      className="gps-text-input gps-text-input--sm"
                      value={editingName}
                      maxLength={48}
                      aria-label={`Rename preset ${preset.name}`}
                      onChange={(event) => setEditingName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          commitRename(preset.id);
                        } else if (event.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="gps-icon-btn-sm"
                      onClick={() => commitRename(preset.id)}
                      aria-label="Save name"
                    >
                      <Check size={12} />
                    </button>
                    <button
                      type="button"
                      className="gps-icon-btn-sm"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel rename"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="gps-visual-preset-title">
                      <span>{preset.name}</span>
                      {preset.isBuiltin && (
                        <span className="gps-tag-pill">Built-in</span>
                      )}
                    </div>
                    <span className="gps-visual-preset-sub">
                      {preset.formationId} ·{' '}
                      {(preset.settings.particleCount / 1000).toFixed(0)}k pts
                    </span>
                  </div>
                )}
              </div>

              {!isEditing && (
                <div className="gps-visual-preset-actions">
                  <button
                    type="button"
                    className={`gps-icon-btn-sm ${
                      isPreviewing ? 'is-active' : ''
                    }`}
                    onClick={() =>
                      isPreviewing
                        ? onCancelPreview()
                        : onPreviewVisualPreset(preset)
                    }
                    title={isPreviewing ? 'Stop preview' : 'Preview look'}
                    aria-label={`Preview ${preset.name}`}
                  >
                    <Eye size={13} />
                  </button>
                  <button
                    type="button"
                    className="gps-mini-btn gps-mini-btn--accent"
                    onClick={() => onApplyVisualPreset(preset)}
                    title="Apply preset"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="gps-icon-btn-sm"
                    onClick={() => {
                      setEditingId(preset.id);
                      setEditingName(preset.name);
                    }}
                    title="Rename preset"
                    aria-label={`Rename ${preset.name}`}
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    className="gps-icon-btn-sm"
                    onClick={() => onDuplicateVisualPreset(preset.id)}
                    title="Duplicate preset"
                    aria-label={`Duplicate ${preset.name}`}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    className="gps-icon-btn-sm"
                    onClick={() => onDeleteVisualPreset(preset.id)}
                    title="Delete preset"
                    aria-label={`Delete ${preset.name}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
