import { useState } from 'react';
import {
  Check,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_PRESET_COLOR_SWATCHES,
  DEFAULT_PARTICLE_PALETTE,
  FULL_COLOR_PALETTE_CATEGORIES,
  HEX_COLOR_REGEX,
  normalizeHexColor,
} from '../../constants/colors';
import type { ParticleColorMode } from '../../types/studio';

interface ParticlePalettePickerProps {
  particleColor: string;
  palette: readonly string[];
  colorMode: ParticleColorMode;
  onUpdateColors: (next: {
    particleColor: string;
    particlePalette: string[];
    colorMode: ParticleColorMode;
  }) => void;
}

const COLOR_MODE_OPTIONS: ReadonlyArray<{
  id: ParticleColorMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'single',
    label: 'Single Color',
    hint: 'Uniform primary particle color',
  },
  {
    id: 'random',
    label: 'Random Multi-Color',
    hint: 'Distributes every selected color evenly across all particles',
  },
  {
    id: 'gradient',
    label: 'Smooth Gradient',
    hint: 'Blends continuously across your selected color stops in 3D space',
  },
];

export function ParticlePalettePicker({
  particleColor,
  palette,
  colorMode,
  onUpdateColors,
}: ParticlePalettePickerProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [customHexInput, setCustomHexInput] = useState<string>(particleColor);
  const [hexDraft, setHexDraft] = useState<string | null>(null);

  const displayedPickerHex = hexDraft ?? customHexInput;
  const activeHexSet = new Set(palette.map((c) => c.toLowerCase()));

  const visibleSwatches =
    activeCategoryId === 'all'
      ? ALL_PRESET_COLOR_SWATCHES
      : FULL_COLOR_PALETTE_CATEGORIES.find((cat) => cat.id === activeCategoryId)
          ?.colors ?? ALL_PRESET_COLOR_SWATCHES;

  const commitColorUpdate = (
    nextPalette: string[],
    nextMode: ParticleColorMode = colorMode,
  ) => {
    const primary = nextPalette[0] ?? particleColor ?? '#f59e0b';
    onUpdateColors({
      particleColor: primary,
      particlePalette: nextPalette,
      colorMode: nextMode,
    });
  };

  const handleModeChange = (nextMode: ParticleColorMode) => {
    // If switching to multi-color while only 1 color is chosen, keep it cleanly; user can add/select more
    const nextPalette =
      palette.length > 0 ? [...palette] : [particleColor || '#f59e0b'];
    commitColorUpdate(nextPalette, nextMode);
  };

  const handleAddCustomColor = () => {
    const normalized = normalizeHexColor(displayedPickerHex, '');
    if (!HEX_COLOR_REGEX.test(normalized)) {
      return;
    }
    setHexDraft(null);
    setCustomHexInput(normalized);

    if (activeHexSet.has(normalized)) {
      // Promote to front if single or focus
      if (colorMode === 'single') {
        commitColorUpdate([normalized], 'single');
      }
      return;
    }

    const basePalette = palette.length > 0 ? [...palette] : [];
    const nextPalette = [...basePalette, normalized];
    const nextMode =
      colorMode === 'single' && nextPalette.length > 1 ? 'random' : colorMode;
    commitColorUpdate(nextPalette, nextMode);
  };

  const handleCatalogSwatchClick = (swatchHex: string) => {
    const normalized = swatchHex.toLowerCase();
    setCustomHexInput(normalized);
    setHexDraft(null);

    if (colorMode === 'single') {
      commitColorUpdate([normalized], 'single');
      return;
    }

    if (activeHexSet.has(normalized)) {
      const filtered = palette.filter((c) => c.toLowerCase() !== normalized);
      commitColorUpdate(filtered, colorMode);
    } else {
      commitColorUpdate([...palette, normalized], colorMode);
    }
  };

  const handleRemovePaletteSwatch = (hexToRemove: string) => {
    const lower = hexToRemove.toLowerCase();
    const nextPalette = palette.filter((c) => c.toLowerCase() !== lower);
    commitColorUpdate(nextPalette, colorMode);
  };

  const handleSelectSingleSwatchFromTray = (hex: string) => {
    const lower = hex.toLowerCase();
    setCustomHexInput(lower);
    setHexDraft(null);
    if (colorMode === 'single') {
      commitColorUpdate([lower], 'single');
    } else {
      // Move selected color to primary index 0 cleanly
      const reordered = [
        lower,
        ...palette.filter((c) => c.toLowerCase() !== lower),
      ];
      commitColorUpdate(reordered, colorMode);
    }
  };

  const handleSelectAll = () => {
    const allHexes = Array.from(
      new Set(ALL_PRESET_COLOR_SWATCHES.map((s) => s.value.toLowerCase())),
    );
    const nextMode = colorMode === 'single' ? 'random' : colorMode;
    commitColorUpdate(allHexes, nextMode);
  };

  const handleClearAll = () => {
    commitColorUpdate([], colorMode);
  };

  const handleResetDefault = () => {
    setCustomHexInput(DEFAULT_PARTICLE_PALETTE[0]);
    setHexDraft(null);
    commitColorUpdate([...DEFAULT_PARTICLE_PALETTE], 'single');
  };

  const currentModeMeta =
    COLOR_MODE_OPTIONS.find((opt) => opt.id === colorMode) ??
    COLOR_MODE_OPTIONS[0];

  return (
    <div className="control-block gps-palette-picker">
      <div className="control-header">
        <span
          className="control-label"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Palette size={14} color="#fbbf24" aria-hidden="true" />
          <span>Particle Colors &amp; Spectrum</span>
        </span>
        <span className="phase-badge phase-badge--ready">
          {palette.length} Selected
        </span>
      </div>

      {/* Color Distribution Mode */}
      <div
        className="gps-color-mode-group"
        role="group"
        aria-label="Color distribution mode"
      >
        {COLOR_MODE_OPTIONS.map((opt) => {
          const isActive = colorMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`gps-color-mode-btn ${isActive ? 'is-active' : ''}`}
              onClick={() => handleModeChange(opt.id)}
              aria-pressed={isActive}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <p className="panel-description" style={{ margin: '2px 0 4px' }}>
        {currentModeMeta.hint}
      </p>

      {/* Full RGB / HEX Spectrum Native Color Input */}
      <div className="gps-spectrum-picker-row">
        <label
          htmlFor="ctrl-particle-spectrum-color"
          className="native-color-wrap"
          title="Pick any RGB color from the full spectrum"
        >
          <input
            id="ctrl-particle-spectrum-color"
            type="color"
            className="native-color-input"
            value={normalizeHexColor(displayedPickerHex, particleColor)}
            onChange={(event) => {
              const nextHex = event.target.value.toLowerCase();
              setCustomHexInput(nextHex);
              setHexDraft(null);
              if (colorMode === 'single') {
                commitColorUpdate([nextHex], 'single');
              }
            }}
            aria-label="Full spectrum particle color picker"
          />
          <input
            type="text"
            className="gps-hex-inline-input"
            value={displayedPickerHex}
            maxLength={7}
            aria-label="Custom particle HEX value"
            onChange={(event) => {
              const raw = event.target.value;
              setHexDraft(raw);
              if (HEX_COLOR_REGEX.test(raw.trim())) {
                const lower = raw.trim().toLowerCase();
                setCustomHexInput(lower);
                if (colorMode === 'single') {
                  commitColorUpdate([lower], 'single');
                }
              }
            }}
            onBlur={() => {
              const normalized = normalizeHexColor(displayedPickerHex, '');
              if (HEX_COLOR_REGEX.test(normalized)) {
                setCustomHexInput(normalized);
              }
              setHexDraft(null);
            }}
          />
        </label>

        <button
          type="button"
          className="gps-mini-btn gps-mini-btn--accent gps-add-color-btn"
          onClick={handleAddCustomColor}
          title="Add this custom color to your active particle palette"
        >
          <Plus size={13} aria-hidden="true" />
          <span>Add Color</span>
        </button>
      </div>

      {/* Selected Palette Visual Swatches + Bulk Controls */}
      <div className="gps-selected-palette-box">
        <div className="gps-selected-palette-head">
          <span className="gps-selected-palette-title">
            Selected Palette ({palette.length})
          </span>
          <div className="gps-palette-bulk-actions">
            <button
              type="button"
              className="gps-mini-btn"
              onClick={handleSelectAll}
              title="Select all organized preset colors"
            >
              <Sparkles size={11} aria-hidden="true" />
              <span>Select All</span>
            </button>
            <button
              type="button"
              className="gps-mini-btn"
              disabled={palette.length === 0}
              onClick={handleClearAll}
              title="Clear all selected colors"
            >
              <Trash2 size={11} aria-hidden="true" />
              <span>Clear All</span>
            </button>
            <button
              type="button"
              className="gps-mini-btn"
              onClick={handleResetDefault}
              title="Reset default Solar Amber color"
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {palette.length === 0 ? (
          <p className="gps-palette-empty-hint">
            No custom colors selected. Click any preset color below or use{' '}
            <strong>Add Color</strong> (currently displaying fallback tint).
          </p>
        ) : (
          <div
            className="gps-selected-swatch-tray"
            role="list"
            aria-label="Selected particle color swatches"
          >
            {palette.map((hex, index) => (
              <div
                key={`${hex}-${index}`}
                className={`gps-selected-chip ${
                  index === 0 ? 'is-primary' : ''
                }`}
                role="listitem"
              >
                <button
                  type="button"
                  className="gps-selected-chip-main"
                  onClick={() => handleSelectSingleSwatchFromTray(hex)}
                  title={
                    colorMode === 'single'
                      ? `Select ${hex}`
                      : `Make ${hex} primary stop`
                  }
                >
                  <span
                    className="gps-selected-chip-dot"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                  <span>{hex}</span>
                </button>
                <button
                  type="button"
                  className="gps-selected-chip-remove"
                  onClick={() => handleRemovePaletteSwatch(hex)}
                  aria-label={`Remove ${hex}`}
                  title={`Remove ${hex}`}
                >
                  <X size={11} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Large Organized Preset Color Catalog */}
      <div className="gps-catalog-block">
        <div
          className="gps-catalog-tabs"
          role="tablist"
          aria-label="Color categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategoryId === 'all'}
            className={`gps-catalog-tab ${
              activeCategoryId === 'all' ? 'is-active' : ''
            }`}
            onClick={() => setActiveCategoryId('all')}
          >
            All ({ALL_PRESET_COLOR_SWATCHES.length})
          </button>
          {FULL_COLOR_PALETTE_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={activeCategoryId === category.id}
              className={`gps-catalog-tab ${
                activeCategoryId === category.id ? 'is-active' : ''
              }`}
              onClick={() => setActiveCategoryId(category.id)}
            >
              {category.label.split(',')[0]}
            </button>
          ))}
        </div>

        <div
          className="gps-catalog-grid"
          role="group"
          aria-label="Organized preset color swatches"
        >
          {visibleSwatches.map((swatch) => {
            const isSelected = activeHexSet.has(swatch.value.toLowerCase());
            return (
              <button
                key={`${swatch.label}-${swatch.value}`}
                type="button"
                className={`swatch-btn gps-catalog-swatch ${
                  isSelected ? 'swatch-btn--active' : ''
                }`}
                style={{ backgroundColor: swatch.value }}
                onClick={() => handleCatalogSwatchClick(swatch.value)}
                aria-label={`${swatch.label} (${swatch.value})`}
                aria-pressed={isSelected}
                title={`${swatch.label} (${swatch.value})`}
              >
                {isSelected && (
                  <Check
                    size={12}
                    className="gps-swatch-check"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
