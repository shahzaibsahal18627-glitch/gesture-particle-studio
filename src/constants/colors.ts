import type { ColorSwatchOption, ParticleColorMode } from '../types/studio';

export interface ColorCategoryGroup {
  id: string;
  label: string;
  colors: readonly ColorSwatchOption[];
}

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(value: string, fallback = '#f59e0b'): string {
  const trimmed = value.trim().toLowerCase();
  if (HEX_COLOR_REGEX.test(trimmed)) {
    return trimmed;
  }
  if (/^[0-9a-f]{6}$/.test(trimmed)) {
    return `#${trimmed}`;
  }
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function sanitizeColorPalette(
  rawPalette: unknown,
  fallbackColor = '#f59e0b',
): string[] {
  const safeFallback = normalizeHexColor(fallbackColor, '#f59e0b');
  if (!Array.isArray(rawPalette)) {
    return [safeFallback];
  }

  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawPalette) {
    if (typeof item !== 'string') {
      continue;
    }
    const candidate = item.trim().toLowerCase();
    if (!HEX_COLOR_REGEX.test(candidate)) {
      continue;
    }
    if (!seen.has(candidate)) {
      seen.add(candidate);
      cleaned.push(candidate);
    }
  }

  return cleaned.length > 0 ? cleaned : [safeFallback];
}

export function sanitizeColorMode(rawMode: unknown): ParticleColorMode {
  if (rawMode === 'single' || rawMode === 'random' || rawMode === 'gradient') {
    return rawMode;
  }
  return 'single';
}

export const FULL_COLOR_PALETTE_CATEGORIES: readonly ColorCategoryGroup[] = [
  {
    id: 'warm-gold',
    label: 'Gold, Amber & Orange',
    colors: [
      { label: 'Solar Amber', value: '#f59e0b' },
      { label: 'Champagne Gold', value: '#fbbf24' },
      { label: 'Pure Gold', value: '#ffd700' },
      { label: 'Pure Yellow', value: '#eab308' },
      { label: 'Bright Lemon', value: '#fde047' },
      { label: 'Molten Orange', value: '#f97316' },
      { label: 'Tangerine', value: '#fb923c' },
      { label: 'Burnished Copper', value: '#ea580c' },
    ],
  },
  {
    id: 'red-pink',
    label: 'Red, Rose & Pink',
    colors: [
      { label: 'Pure Red', value: '#ef4444' },
      { label: 'Crimson', value: '#dc2626' },
      { label: 'Scarlet', value: '#e11d48' },
      { label: 'Coral', value: '#fb7185' },
      { label: 'Hot Pink', value: '#ec4899' },
      { label: 'Blush Pink', value: '#f472b6' },
      { label: 'Deep Rose', value: '#be185d' },
      { label: 'Peach', value: '#fdba74' },
    ],
  },
  {
    id: 'green-lime',
    label: 'Green, Lime & Emerald',
    colors: [
      { label: 'Bright Lime', value: '#a3e635' },
      { label: 'Neon Lime', value: '#84cc16' },
      { label: 'Pure Green', value: '#22c55e' },
      { label: 'Emerald', value: '#10b981' },
      { label: 'Mint', value: '#34d399' },
      { label: 'Forest Green', value: '#15803d' },
      { label: 'Olive', value: '#65a30d' },
      { label: 'Jade', value: '#059669' },
    ],
  },
  {
    id: 'cyan-blue',
    label: 'Cyan, Teal & Blue',
    colors: [
      { label: 'Electric Cyan', value: '#22d3ee' },
      { label: 'Aqua Cyan', value: '#06b6d4' },
      { label: 'Teal', value: '#14b8a6' },
      { label: 'Sky Blue', value: '#38bdf8' },
      { label: 'Azure', value: '#0ea5e9' },
      { label: 'Cobalt Blue', value: '#3b82f6' },
      { label: 'Royal Blue', value: '#2563eb' },
      { label: 'Deep Navy', value: '#1e3a8a' },
    ],
  },
  {
    id: 'purple-magenta',
    label: 'Purple, Violet & Magenta',
    colors: [
      { label: 'Magenta', value: '#d946ef' },
      { label: 'Fuchsia', value: '#e879f9' },
      { label: 'Purple', value: '#a855f7' },
      { label: 'Violet', value: '#8b5cf6' },
      { label: 'Lavender', value: '#c084fc' },
      { label: 'Indigo', value: '#6366f1' },
      { label: 'Plum', value: '#7e22ce' },
      { label: 'Orchid', value: '#c026d3' },
    ],
  },
  {
    id: 'neutrals-earth',
    label: 'White, Black, Gray & Brown',
    colors: [
      { label: 'Pure White', value: '#ffffff' },
      { label: 'Warm Ivory', value: '#fef3c7' },
      { label: 'Silver', value: '#d4d4d8' },
      { label: 'Cool Gray', value: '#9ca3af' },
      { label: 'Slate Gray', value: '#71717a' },
      { label: 'Charcoal', value: '#3f3f46' },
      { label: 'Pure Black', value: '#000000' },
      { label: 'Saddle Brown', value: '#92400e' },
      { label: 'Chestnut Brown', value: '#78350f' },
      { label: 'Warm Bronze', value: '#b45309' },
    ],
  },
];

export const ALL_PRESET_COLOR_SWATCHES: readonly ColorSwatchOption[] =
  FULL_COLOR_PALETTE_CATEGORIES.flatMap((category) => category.colors);

export const DEFAULT_PARTICLE_PALETTE: readonly string[] = ['#f59e0b'];
