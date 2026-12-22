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
  type ChartStatus,
  type RasterLayer,
} from '../AreaChart/shared.js';

export interface LineChartProps {
  data: AreaDatum[];
  /** Поле с подписью x. */
  xKey: string;
  series: AreaSeries[];
  curve?: AreaCurve;
  /** Линия-лимит; при достижении показываются alarm-плашки. */
  limit?: number;
  /** Слова тревоги, пока хотя бы одно значение на лимите или выше. */
  alarm?: string[];
  /** Статусные строки в шапке. */
  status?: ChartStatus[];
  /** Число подписанных y-отметок (интервалов). */
  ticks?: number;
  /** Фиксированный максимум y; иначе — круглое число над данными. */
  max?: number;
  /** Маркеры на каждой точке. */
  dots?: boolean;
  legend?: boolean;
  /** В оригинале — px; в ink высота переводится в строки: round(height/16). */
  height?: number;
  /** Ширина всего графика в ячейках терминала. */
  width?: number;
  title?: string;
  titleJp?: string;
  description?: string;
  footer?: ReactNode;
  footerNote?: string;
  formatX?: (v: number | string) => string;
  formatY?: (v: number) => string;
}

const FALLBACK_TONES: readonly AreaTone[] = ['amber', 'mint', 'blue', 'red'];

/**
 * EvaLineChart → ink: кривые — braille-точки, слева линейка с подписями,
 * лимит — пунктир, тревога — плашки под графиком.
 */
export function LineChart({
  data,
  xKey,
  series,
  curve = 'natural',
  limit,
  alarm = ['NEAR LIMIT', 'DANGER'],
  status,
  ticks = 6,
  max,
  dots = false,
  legend = false,
  height = 260,
  width = 60,
  title,
  titleJp,
  description,
  footer,
  footerNote,
  formatX = (v) => String(v),
  formatY = formatYShort,
}: LineChartProps) {
  const { palette } = useTheme();
  const n = data.length;

  const vals = data.map((r) => series.map((s) => Math.max(0, Number(r[s.key]) || 0)));
  const top = max ?? niceMax(Math.max(1, limit ?? 0, ...vals.flat()) * 1.05);
  const tripped = limit != null && vals.some((v) => v.some((q) => q >= limit));

  const totalRows = Math.max(5, Math.round(height / 16));
  const plotRows = totalRows - 1;

  const tickVals = Array.from({ length: ticks + 1 }, (_, i) => (top * i) / ticks);
  const axis = yAxisLabels(plotRows, tickVals, top, tickVals.map(formatY));
  const plotW = Math.max(8, width - axis.labelW - 1);

  const dotW = plotW * 2;
  const dotH = plotRows * 4;
  const interps = series.map((_, k) =>
    makeInterpolator(
      vals.map((v) => v[k]!),
      curve,
    ),
  );

  const lineDots = function* (k: number): Generator<readonly [number, number]> {
    for (let x = 0; x < dotW; x += 1) {
      const u = n > 1 ? (x / (dotW - 1)) * (n - 1) : 0;
      const v = Math.min(Math.max(interps[k]!(u), 0), top);
      const y = dotH - 1 - Math.round((v / top) * (dotH - 1));
      yield [x, y] as const;
    }
    if (dots) {
      for (let i = 0; i < n; i += 1) {
        const px = n > 1 ? Math.round((i / (n - 1)) * (dotW - 1)) : Math.floor(dotW / 2);
        const v = Math.min(vals[i]![k]!, top);
        const py = dotH - 1 - Math.round((v / top) * (dotH - 1));
        yield [px - 1, py] as const;
        yield [px + 1, py] as const;
        yield [px, py - 1] as const;
        yield [px, py + 1] as const;
      }
    }
  };

  const limitDots = function* (): Generator<readonly [number, number]> {
    if (limit == null || limit < 0 || limit > top) return;
    const y = dotH - 1 - Math.round((limit / top) * (dotH - 1));
    for (let x = 0; x < dotW; x += 1) {
      if (x % 6 < 3) yield [x, y] as const;
    }
  };

  const tones = series.map((s, k) => toneOf(s, k, FALLBACK_TONES));
  const layers: RasterLayer[] = [{ tone: 'red', dots: limitDots() }];
  if (n > 0) {
    series.forEach((_, k) => layers.push({ tone: tones[k]!, dots: lineDots(k) }));
  }
  const grid = mergeRaster(plotW, plotRows, layers);
  // Хвосты кривой у нулевой линии засоряют нижний ряд одиночными точками
  // (маска из одного бита) — гасим их, настоящие участки кривой шире точки.
  for (const cell of grid[plotRows - 1] ?? []) {
    if (cell.mask !== 0 && (cell.mask & (cell.mask - 1)) === 0) cell.mask = 0;
  }

  const prefixW = axis.labelW + 1;
  const xLabels = data.map((r) => formatX(r[xKey]!));
  const maxXLen = Math.max(1, ...xLabels.map((l) => l.length));
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / (maxXLen + 2)))));
  const marks = xLabels
    .map((text, i) => ({ pos: n > 1 ? (i / (n - 1)) * (plotW - 1) : plotW / 2, text, i }))
    .filter((m) => m.i % every === 0);
  const xRow = placeXLabels(plotW, marks);

  const plotLines: ReactElement[] = grid.map((cells, r) => (
    <Text key={r}>
      <Text color={palette.muted}>
        {(axis.lines[r] ?? '').padStart(axis.labelW)}│
      </Text>
      <Spans spans={groupSpans(cells.map((c) => ({ char: cellChar(c.mask), color: palette[TONE_TO_PALETTE[c.tone]] })))} />
    </Text>
  ));

  return (
    <Box flexDirection="column">
      <ChartHeader title={title} titleJp={titleJp} description={description} status={status} />
      {plotLines}
      <Text color={palette.muted}>
        {' '.repeat(axis.labelW)}└{'─'.repeat(plotW)}
      </Text>
      <Text color={palette.muted}>
        {' '.repeat(prefixW)}
        {xRow}
      </Text>
      {tripped && (
        <Text>
          {alarm.map((a, i) => (
            <Text key={a}>
              {i > 0 && ' '}
              <Text bold color={palette.alert}>
                [ {a} ]
              </Text>
            </Text>
          ))}
        </Text>
      )}
      {legend && <ChartLegend series={series} tones={tones} />}
      <ChartFooter footer={footer} footerNote={footerNote} />
    </Box>
  );
}

/* ---------------------------------------------------------------------------
   Пример данных: трасса линка, детерминированная.
   --------------------------------------------------------------------------- */
export const LINE_MONTHS: AreaDatum[] = [
  { month: 'JAN', sync: 41, field: 28 },
  { month: 'FEB', sync: 52, field: 34 },
  { month: 'MAR', sync: 47, field: 39 },
  { month: 'APR', sync: 63, field: 36 },
  { month: 'MAY', sync: 58, field: 44 },
  { month: 'JUN', sync: 71, field: 49 },
];

export function lineTrace(n = 64, seed = 4): AreaDatum[] {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: AreaDatum[] = [];
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    let v: number;
    if (u < 0.28) v = 0.3 + 10.5 * Math.pow(u / 0.28, 2.2);
    else if (u < 0.5) v = 9.2 + rnd() * 2.6;
    else if (u < 0.62) v = 10.6;
    else if (u < 0.72) v = 6.4;
    else if (u < 0.78) v = 6.1;
    else v = 0.6 + rnd() * 1.8 * (u < 0.92 ? 1 : 0.4);
    const ref = 4 + Math.sin(u * 9) * 1.4 + u * 1.5;
    out.push({ t: `T+${String(i).padStart(2, '0')}`, link: +v.toFixed(2), ref: +ref.toFixed(2) });
  }
  return out;
}
