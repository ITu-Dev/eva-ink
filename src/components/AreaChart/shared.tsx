import { Text } from 'ink';
import type { ReactElement, ReactNode } from 'react';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

export type AreaTone = 'amber' | 'red' | 'blue' | 'mint' | 'grey';
export type AreaCurve = 'natural' | 'linear' | 'step';

export interface AreaSeries {
  key: string;
  label: string;
  tone?: AreaTone;
}

export type AreaDatum = Record<string, number | string>;

export interface ChartStatus {
  label: string;
  value: string;
  tone?: 'amber' | 'red' | 'mint';
}

export interface ChartRange {
  label: string;
  points: number;
}

export const TONE_TO_PALETTE: Record<AreaTone, keyof EvaPalette> = {
  amber: 'accent',
  red: 'alert',
  blue: 'blue',
  mint: 'mint',
  grey: 'muted',
};

export const toneOf = (s: AreaSeries, k: number, fallback: readonly AreaTone[]): AreaTone =>
  s.tone ?? fallback[k % fallback.length]!;

/** Маркеры легенды: в mono-теме цвет не различает серии, различает форма. */
export const SERIES_MARKERS = ['●', '◆', '■', '▲', '○', '◇', '□', '△'] as const;

export const niceMax = (v: number): number => {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
};

export const formatYShort = (v: number): string =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : Number.isInteger(v) ? String(v) : v.toFixed(1);

/**
 * Интерполятор значений серии. u — непрерывный индекс точки (0..n-1).
 * natural — монотонная кубика Фритша–Карлсона (как linePath оригинала):
 * гладко и без перелёта за данные.
 */
export function makeInterpolator(values: readonly number[], curve: AreaCurve): (u: number) => number {
  const n = values.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => values[0]!;
  const clamp = (u: number) => Math.min(Math.max(u, 0), n - 1);
  if (curve === 'linear' || curve === 'step') {
    return (u) => {
      const c = clamp(u);
      const i = Math.min(Math.floor(c), n - 2);
      if (curve === 'step') return values[i]!;
      const s = c - i;
      return values[i]! + (values[i + 1]! - values[i]!) * s;
    };
  }
  const m: number[] = [];
  for (let i = 0; i < n - 1; i += 1) m.push(values[i + 1]! - values[i]!);
  const t: number[] = [m[0]!];
  for (let i = 1; i < n - 1; i += 1) {
    t.push(m[i - 1]! * m[i]! <= 0 ? 0 : (m[i - 1]! + m[i]!) / 2);
  }
  t.push(m[n - 2]!);
  for (let i = 0; i < n - 1; i += 1) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i]! / m[i]!;
    const b = t[i + 1]! / m[i]!;
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      t[i] = k * a * m[i]!;
      t[i + 1] = k * b * m[i]!;
    }
  }
  return (u) => {
    const c = clamp(u);
    const i = Math.min(Math.floor(c), n - 2);
    const s = c - i;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * values[i]! +
      (s3 - 2 * s2 + s) * t[i]! +
      (-2 * s3 + 3 * s2) * values[i + 1]! +
      (s3 - s2) * t[i + 1]!
    );
  };
}

// Биты точек брайля (как в primitives/BrailleCanvas): колонка 0 — 1,2,3,7; колонка 1 — 4,5,6,8.
const DOT_BITS: readonly (readonly number[])[] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];
const BRAILLE_BASE = 0x2800;

export interface RasterLayer {
  tone: AreaTone;
  dots: Iterable<readonly [number, number]>;
}

export interface RasterCell {
  mask: number;
  tone: AreaTone;
}

/**
 * Слияние braille-слоёв серий в одну сетку ячеек: маски объединяются,
 * тон ячейки — от верхней (последней) серии, занявшей ячейку.
 * Растр точек — width*2 × height*4, ось y вниз.
 */
export function mergeRaster(width: number, height: number, layers: readonly RasterLayer[]): RasterCell[][] {
  const w = Math.max(0, Math.floor(width));
  const h = Math.max(0, Math.floor(height));
  const grid: RasterCell[][] = Array.from({ length: h }, () =>
    Array.from({ length: w }, () => ({ mask: 0, tone: 'grey' as AreaTone })),
  );
  const dotW = w * 2;
  const dotH = h * 4;
  for (const layer of layers) {
    for (const point of layer.dots) {
      if (!point) continue;
      const dx = Math.floor(point[0]);
      const dy = Math.floor(point[1]);
      if (dx < 0 || dy < 0 || dx >= dotW || dy >= dotH) continue;
      const cell = grid[dy >> 2]![dx >> 1]!;
      cell.mask |= DOT_BITS[dy & 3]![dx & 1]!;
      cell.tone = layer.tone;
    }
  }
  return grid;
}

export const cellChar = (mask: number): string =>
  mask === 0 ? ' ' : String.fromCharCode(BRAILLE_BASE + mask);

export interface CellSpan {
  text: string;
  color: string;
  bold: boolean;
}

/** Группировка соседних ячеек одного цвета в один спан — меньше ANSI-мусора. */
export function groupSpans(cells: readonly { char: string; color: string; bold?: boolean }[]): CellSpan[] {
  const spans: CellSpan[] = [];
  for (const cell of cells) {
    const bold = cell.bold ?? false;
    const last = spans[spans.length - 1];
    if (last && last.color === cell.color && last.bold === bold) {
      last.text += cell.char;
    } else {
      spans.push({ text: cell.char, color: cell.color, bold });
    }
  }
  return spans;
}

export function Spans({ spans }: { spans: readonly CellSpan[] }): ReactElement {
  return (
    <>
      {spans.map((s, i) => (
        <Text key={i} color={s.color} bold={s.bold}>
          {s.text}
        </Text>
      ))}
    </>
  );
}

/** Подписи y-оси: строки длиной labelW, подпись на строке своего тика. */
export function yAxisLabels(
  plotRows: number,
  values: readonly number[],
  max: number,
  labels: readonly string[],
): { lines: string[]; labelW: number } {
  const labelW = Math.max(1, ...labels.map((l) => l.length));
  const lines: string[] = Array.from({ length: plotRows }, () => '');
  values.forEach((v, i) => {
    const r = plotRows - 1 - Math.round((Math.min(Math.max(v, 0), max) / max) * (plotRows - 1));
    if (r >= 0 && r < plotRows && !lines[r]) lines[r] = (labels[i] ?? '').padStart(labelW);
  });
  return { lines, labelW };
}

export interface XMark {
  pos: number;
  text: string;
}

/** Раскладка x-подписей в строку шириной width без наложений. */
export function placeXLabels(width: number, marks: readonly XMark[]): string {
  if (width <= 0 || marks.length === 0) return '';
  const chars: string[] = Array.from({ length: width }, () => ' ');
  let lastEnd = 0;
  marks.forEach((m, i) => {
    if (!m.text) return;
    let start = Math.round(m.pos - m.text.length / 2);
    if (i === 0) start = Math.round(m.pos);
    start = Math.min(Math.max(0, start), Math.max(0, width - m.text.length));
    if (start < lastEnd) return;
    for (let j = 0; j < m.text.length && start + j < width; j += 1) {
      chars[start + j] = m.text[j]!;
    }
    lastEnd = start + m.text.length + 1;
  });
  return chars.join('');
}

export interface ChartHeaderProps {
  title?: string;
  titleJp?: string;
  description?: string;
  status?: readonly ChartStatus[];
  ranges?: readonly ChartRange[];
  /** Активный диапазон (в ink переключателя нет — всегда первый). */
  activeRange?: number;
}

export function ChartHeader({ title, titleJp, description, status, ranges, activeRange = 0 }: ChartHeaderProps) {
  const { palette } = useTheme();
  if (!title && !description && !status?.length && !ranges?.length) return null;
  return (
    <>
      {(title || (status && status.length > 0)) && (
        <Text>
          {title && (
            <Text bold color={palette.accent}>
              {title.toUpperCase().split('').join(' ')}
            </Text>
          )}
          {titleJp && <Text color={palette.muted}> {titleJp}</Text>}
          {status?.map((s) => (
            <Text key={s.label}>
              {'   '}
              <Text color={palette.muted}>[ </Text>
              <Text color={palette.muted}>{s.label} </Text>
              <Text bold color={palette[TONE_TO_PALETTE[s.tone ?? 'amber']]}>
                {s.value}
              </Text>
              <Text color={palette.muted}> ]</Text>
            </Text>
          ))}
        </Text>
      )}
      {description && <Text color={palette.muted}>{description}</Text>}
      {ranges && ranges.length > 0 && (
        <Text>
          {ranges.map((r, i) => (
            <Text key={r.label}>
              {i > 0 && ' '}
              <Text inverse={i === activeRange} color={i === activeRange ? palette.accent : palette.muted}>
                {' '}
                {r.label}{' '}
              </Text>
            </Text>
          ))}
        </Text>
      )}
    </>
  );
}

export function ChartLegend({ series, tones }: { series: readonly AreaSeries[]; tones: readonly AreaTone[] }) {
  const { palette } = useTheme();
  return (
    <Text>
      {series.map((s, k) => (
        <Text key={s.key}>
          {k > 0 && '  '}
          <Text color={palette[TONE_TO_PALETTE[tones[k]!]]}>{SERIES_MARKERS[k % SERIES_MARKERS.length]}</Text>
          <Text> {s.label}</Text>
        </Text>
      ))}
    </Text>
  );
}

export function ChartFooter({ footer, footerNote }: { footer?: ReactNode; footerNote?: ReactNode }) {
  const { palette } = useTheme();
  if (!footer && !footerNote) return null;
  return (
    <>
      {footer && <Text>{footer}</Text>}
      {footerNote && <Text color={palette.muted}>{footerNote}</Text>}
    </>
  );
}
