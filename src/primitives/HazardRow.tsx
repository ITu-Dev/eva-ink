import { Text } from 'ink';
import { useTheme } from '../theme/useTheme.js';
import type { EvaPalette } from '../theme/tokens.js';

export type HazardTone = 'alert' | 'accent' | 'muted';
export type HazardGlyph = 'slashes' | 'blocks';

export interface HazardRowProps {
  /** Ширина полосы в ячейках терминала. */
  width: number;
  /** Цвет полосы из палитры темы, по умолчанию alert. */
  tone?: HazardTone;
  /** slashes — сплошные `╱`; blocks — чередование `▓░` (▓ в цвете tone, ░ в surface). */
  glyph?: HazardGlyph;
}

const toneColor = (palette: EvaPalette, tone: HazardTone): string => palette[tone];

/** Аварийная полоса — терминальный аналог repeating-linear-gradient(-45deg, …) оригинала. */
export function HazardRow({ width, tone = 'alert', glyph = 'slashes' }: HazardRowProps) {
  const { palette } = useTheme();
  if (width <= 0) return null;
  if (glyph === 'slashes') {
    return <Text color={toneColor(palette, tone)}>{'╱'.repeat(width)}</Text>;
  }
  const cells = [];
  for (let i = 0; i < width; i += 1) {
    const filled = i % 2 === 0;
    cells.push(
      <Text key={i} color={filled ? toneColor(palette, tone) : palette.surface}>
        {filled ? '▓' : '░'}
      </Text>,
    );
  }
  return <Text>{cells}</Text>;
}
