import { Box, Text } from 'ink';
import type { ReactElement, ReactNode } from 'react';
import { useTheme } from '../../theme/useTheme.js';
import {
  ChartFooter,
  ChartHeader,
  ChartLegend,
  cellChar,
  formatYShort,
  groupSpans,
  makeInterpolator,
  mergeRaster,
  niceMax,
  placeXLabels,
  toneOf,
  yAxisLabels,
  Spans,
  TONE_TO_PALETTE,
  type AreaCurve,
  type AreaDatum,
  type AreaSeries,
  type AreaTone,
  type ChartRange,
  type RasterLayer,
} from './shared.js';

export type { AreaCurve, AreaDatum, AreaSeries, AreaTone, ChartRange, ChartStatus } from './shared.js';
export { makeInterpolator, mergeRaster, niceMax } from './shared.js';

export interface AreaChartProps {
  data: AreaDatum[];
  /** Поле с подписью x. */
  xKey: string;
  series: AreaSeries[];
  curve?: AreaCurve;
  /** Области друг на друге. */
  stacked?: boolean;
  /** Стекинг с нормировкой до 100% в каждой точке. */
  expanded?: boolean;
  /** Подписи y-оси; подписи x показываются всегда. */
  axes?: boolean;
  legend?: boolean;
  /** В оригинале — px; в ink высота переводится в строки: round(height/16). */
  height?: number;
  /** Ширина всего графика в ячейках терминала. */
  width?: number;
  title?: string;
  titleJp?: string;
  description?: string;
  footer?: ReactNode;
  footerNote?: ReactNode;
  /** Переключатель диапазона оригинала; в ink — индикатор, применяется первый диапазон. */
  ranges?: ChartRange[];
  formatX?: (v: number | string) => string;
  formatY?: (v: number) => string;
}

const FALLBACK_TONES: readonly AreaTone[] = ['amber', 'blue', 'red', 'mint'];
const Y_TICKS = 4;

/**
 * EvaAreaChart → ink: области рисуются braille-заливкой (2×4 точки на ячейку),
 * стекинг/expanded — как в оригинале, оси и легенда — символами.
 */
export function AreaChart({
  data,
  xKey,
  series,
  curve = 'natural',
  stacked = false,
  expanded = false,
  axes = false,
  legend = false,
  height = 220,
  width = 60,
  title,
  titleJp,
  description,
  footer,
  footerNote,
  ranges,
  formatX = (v) => String(v),
  formatY = formatYShort,
}: AreaChartProps) {
  const { palette } = useTheme();
  const rows = ranges && ranges.length > 0 ? data.slice(-ranges[0]!.points) : data;
  const n = rows.length;
  const stack = stacked || expanded;

  const vals = rows.map((r) => series.map((s) => Math.max(0, Number(r[s.key]) || 0)));
  const totals = vals.map((v) => v.reduce((a, b) => a + b, 0));
  let maxV = 0;
  vals.forEach((v, i) => {
    maxV = Math.max(maxV, stack ? totals[i]! : Math.max(0, ...v));
  });
  const ymax = expanded ? 1 : niceMax(maxV * 1.05);

  const totalRows = Math.max(5, Math.round(height / 16));
  const plotRows = totalRows - 1;

  const tickVals = Array.from({ length: Y_TICKS + 1 }, (_, i) => (ymax * i) / Y_TICKS);
  const tickLabels = tickVals.map((t) => (expanded ? `${Math.round(t * 100)}%` : formatY(t)));
  const axis = axes
    ? yAxisLabels(plotRows, tickVals, ymax, tickLabels)
    : { lines: Array.from({ length: plotRows }, () => ''), labelW: 0 };
  const plotW = Math.max(8, width - axis.labelW - (axes ? 1 : 0));

  const dotW = plotW * 2;
  const dotH = plotRows * 4;
  const interps = series.map((_, k) =>
    makeInterpolator(
      vals.map((v) => v[k]!),
      curve,
    ),
  );

  const areaDots = function* (k: number): Generator<readonly [number, number]> {
    for (let x = 0; x < dotW; x += 1) {
      const u = n > 1 ? (x / (dotW - 1)) * (n - 1) : 0;
      const raw = interps.map((f) => Math.max(0, f(u)));
      const tot = raw.reduce((a, b) => a + b, 0);
      const scale = expanded ? 1 / (tot || 1) : 1;
      let below = 0;
      for (let j = 0; j < k; j += 1) below += raw[j]!;
      const base = stack ? below * scale : 0;
      const top = base + raw[k]! * scale;
      const yTop = dotH - 1 - Math.round((Math.min(top, ymax) / ymax) * (dotH - 1));
      const yBase = dotH - 1 - Math.round((Math.min(base, ymax) / ymax) * (dotH - 1));
      for (let y = Math.max(0, yTop); y <= Math.min(dotH - 1, yBase); y += 1) {
        yield [x, y] as const;
      }
    }
  };

  const tones = series.map((s, k) => toneOf(s, k, FALLBACK_TONES));
  const layers: RasterLayer[] = n > 0 ? series.map((_, k) => ({ tone: tones[k]!, dots: areaDots(k) })) : [];
  const grid = mergeRaster(plotW, plotRows, layers);

  const prefixW = axis.labelW + (axes ? 1 : 0);
  const xLabels = rows.map((r) => formatX(r[xKey]!));
  const maxXLen = Math.max(1, ...xLabels.map((l) => l.length));
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / (maxXLen + 2)))));
  const marks = xLabels
    .map((text, i) => ({ pos: n > 1 ? (i / (n - 1)) * (plotW - 1) : plotW / 2, text, i }))
    .filter((m) => m.i % every === 0);
  const xRow = placeXLabels(plotW, marks);

  const plotLines: ReactElement[] = grid.map((cells, r) => (
    <Text key={r}>
      {axes && (
        <Text color={palette.muted}>
          {(axis.lines[r] ?? '').padStart(axis.labelW)}│
        </Text>
      )}
      <Spans spans={groupSpans(cells.map((c) => ({ char: cellChar(c.mask), color: palette[TONE_TO_PALETTE[c.tone]] })))} />
    </Text>
  ));

  return (
    <Box flexDirection="column">
      <ChartHeader title={title} titleJp={titleJp} description={description} ranges={ranges} />
      {plotLines}
      {axes && (
        <Text color={palette.muted}>
          {' '.repeat(axis.labelW)}└{'─'.repeat(plotW)}
        </Text>
      )}
      <Text color={palette.muted}>
        {' '.repeat(prefixW)}
        {xRow}
      </Text>
      {legend && <ChartLegend series={series} tones={tones} />}
      <ChartFooter footer={footer} footerNote={footerNote} />
    </Box>
  );
}

/* ---------------------------------------------------------------------------
   Пример данных: телеметрия юнита, детерминированная — стиллы совпадают.
   --------------------------------------------------------------------------- */
export const AREA_MONTHS: AreaDatum[] = [
  { month: 'JAN', sync: 186, field: 80, load: 42 },
  { month: 'FEB', sync: 305, field: 200, load: 66 },
  { month: 'MAR', sync: 237, field: 120, load: 51 },
  { month: 'APR', sync: 73, field: 190, load: 88 },
  { month: 'MAY', sync: 209, field: 130, load: 57 },
  { month: 'JUN', sync: 214, field: 140, load: 73 },
];

export function areaDays(n = 90, seed = 7): AreaDatum[] {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: AreaDatum[] = [];
  let i1 = 220;
  let e1 = 160;
  for (let d = 0; d < n; d += 1) {
    i1 = Math.max(60, i1 + (rnd() - 0.48) * 90 + Math.sin(d / 6) * 25);
    e1 = Math.max(40, e1 + (rnd() - 0.5) * 70 + Math.cos(d / 9) * 18);
    out.push({ day: `D-${String(n - d).padStart(2, '0')}`, internal: Math.round(i1), external: Math.round(e1) });
  }
  return out;
}
