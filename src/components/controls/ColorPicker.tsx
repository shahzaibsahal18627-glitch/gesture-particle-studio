import { useState } from 'react';
import { HEX_COLOR_REGEX, normalizeHexColor } from '../../constants/colors';
import type { ColorSwatchOption } from '../../types/studio';

interface ColorPickerProps {
  id: string;
  label: string;
  value: string;
  swatches: readonly ColorSwatchOption[];
  onChange: (nextColor: string) => void;
  statusTag?: string;
}

export function ColorPicker({
  id,
  label,
  value,
  swatches,
  onChange,
  statusTag = 'Live UI',
}: ColorPickerProps) {
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const displayedHex = hexDraft ?? value;

  const commitHexDraft = (raw: string) => {
    const normalized = normalizeHexColor(raw, '');
    if (HEX_COLOR_REGEX.test(normalized)) {
      onChange(normalized);
    }
    setHexDraft(null);
  };

  return (
    <div className="control-block">
      <div className="control-header">
        <label htmlFor={id} className="control-label">
          {label}
        </label>
        <span className="phase-badge phase-badge--ready">{statusTag}</span>
      </div>

      <div className="color-picker-row">
        <div className="swatch-list" role="group" aria-label={`${label} presets`}>
          {swatches.map((swatch) => {
            const isActive =
              swatch.value.toLowerCase() === value.toLowerCase();
            return (
              <button
                key={swatch.value}
                type="button"
                className={`swatch-btn ${isActive ? 'swatch-btn--active' : ''}`}
                style={{ backgroundColor: swatch.value }}
                onClick={() => {
                  setHexDraft(null);
                  onChange(swatch.value);
                }}
                aria-label={`${swatch.label} (${swatch.value})`}
                aria-pressed={isActive}
                title={swatch.label}
              />
            );
          })}
        </div>

        <div className="native-color-wrap">
          <input
            id={id}
            type="color"
            className="native-color-input"
            value={normalizeHexColor(value, '#09090b')}
            onChange={(event) => {
              setHexDraft(null);
              onChange(event.target.value.toLowerCase());
            }}
            aria-label={`Custom ${label.toLowerCase()}`}
          />
          <input
            type="text"
            className="gps-hex-inline-input"
            value={displayedHex}
            maxLength={7}
            aria-label={`${label} HEX code`}
            onChange={(event) => {
              const raw = event.target.value;
              setHexDraft(raw);
              if (HEX_COLOR_REGEX.test(raw.trim())) {
                onChange(raw.trim().toLowerCase());
              }
            }}
            onBlur={() => commitHexDraft(displayedHex)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                commitHexDraft(displayedHex);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
