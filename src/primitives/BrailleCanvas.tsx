import { Text } from 'ink';
import { useTheme } from '../theme/useTheme.js';
import type { EvaPalette } from '../theme/tokens.js';

export type BraillePoint = readonly [number, number];
export type BrailleSource = ((x: number, y: number) => boolean) | Iterable<BraillePoint>;

// Биты точек брайля: колонка 0 — точки 1,2,3,7; колонка 1 — точки 4,5,6,8.
const DOT_BITS: readonly (readonly number[])[] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

const BRAILLE_BASE = 0x2800;

/**
 * Чистая функция braille-растра: 1 символ = 2×4 точки.
 * Растр точек — width*2 × height*4. Пустые ячейки — пробелы.
 */
export function renderBraille(width: number, height: number, source: BrailleSource): string[] {
  const w = Math.max(0, Math.floor(width));
  const h = Math.max(0, Math.floor(height));
  if (w === 0 || h === 0 || source == null) return [];

  const dotW = w * 2;
  const dotH = h * 4;
  const cells = new Uint8Array(w * h);

  const setDot = (x: number, y: number) => {
    const dx = Math.floor(x);
    const dy = Math.floor(y);
    if (dx < 0 || dy < 0 || dx >= dotW || dy >= dotH) return;
    cells[(dy >> 2) * w + (dx >> 1)]! |= DOT_BITS[dy & 3]![dx & 1]!;
  };

  if (typeof source === 'function') {
    for (let y = 0; y < dotH; y++) {
      for (let x = 0; x < dotW; x++) {
        if (source(x, y)) setDot(x, y);
      }
    }
  } else {
    for (const point of source) {
      if (!point) continue;
      setDot(point[0], point[1]);
    }
  }

  const lines: string[] = [];
  for (let row = 0; row < h; row++) {
    let line = '';
    for (let col = 0; col < w; col++) {
      const mask = cells[row * w + col]!;
      line += mask === 0 ? ' ' : String.fromCharCode(BRAILLE_BASE + mask);
    }
    lines.push(line);
  }
  return lines;
}

export interface BrailleCanvasProps {
  /** Ширина в символах (растр — width*2 точки). */
  width: number;
  /** Высота в строках (растр — height*4 точки). */
  height: number;
  /** Точки растра [x, y]. Игнорируется, если задан draw. */
  points?: Iterable<BraillePoint>;
  /** Предикат точки растра; приоритетнее points. */
  draw?: (x: number, y: number) => boolean;
  /** Ключ палитры темы. */
  tone?: keyof EvaPalette;
}

export function BrailleCanvas({ width, height, points, draw, tone = 'accent' }: BrailleCanvasProps) {
  const { palette } = useTheme();
  const lines = renderBraille(width, height, draw ?? points ?? []);
  return <Text color={palette[tone]}>{lines.join('\n')}</Text>;
}
