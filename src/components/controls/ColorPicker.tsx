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
                onClick={() => onChange(swatch.value)}
                aria-label={`${swatch.label} (${swatch.value})`}
                aria-pressed={isActive}
                title={swatch.label}
              />
            );
          })}
        </div>

        <label className="native-color-wrap" htmlFor={id}>
          <input
            id={id}
            type="color"
            className="native-color-input"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-label={`Custom ${label.toLowerCase()}`}
          />
          <span className="native-color-hex">{value}</span>
        </label>
      </div>
    </div>
  );
}
