import { Box, Text } from 'ink';
import type { ReactElement, ReactNode } from 'react';
import { useTheme } from '../../theme/useTheme.js';
import {
  ChartFooter,
  ChartHeader,
  ChartLegend,
  formatYShort,
  groupSpans,
  niceMax,
  placeXLabels,
  toneOf,
  yAxisLabels,
  Spans,
  TONE_TO_PALETTE,
  type AreaDatum,
  type AreaSeries,
  type AreaTone,
  type ChartRange,
  type ChartStatus,
} from '../AreaChart/shared.js';

export type { ChartStatus as BarStatus } from '../AreaChart/shared.js';

export interface BarChartProps {
  data: AreaDatum[];
  /** Поле с подписью колонки. */
  xKey: string;
  /** Стекинг снизу вверх в порядке массива. */
  series: AreaSeries[];
  /** Индексы колонок, рисуемые стеками капсул. */
  highlight?: number[];
  /** Сумма колонки на этом уровне или выше — amber. */
  warn?: number;
  /** Сумма колонки на этом уровне или выше — red. */
  alert?: number;
  /**
   * Спайк оригинала (колонки влетают к потолку и дрожат). В ink анимации нет:
   * true рисует колонки сразу в приземлённом положении (94–106% шкалы,
   * за потолком — клип), false — спокойную шкалу с запасом под спайк.
   */
  spike?: boolean;
  /** Запас шкалы под спайк: высшая колонка покоя сидит на 1/spikeScale высоты. */
  spikeScale?: number;
  status?: ChartStatus[];
  /** Плашки-теги под графиком. */
  tags?: string[];
  /** Подписи y-оси. */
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
  footerNote?: string;
  ranges?: ChartRange[];
  formatX?: (v: number | string) => string;
  formatY?: (v: number) => string;
}

const FALLBACK_TONES: readonly AreaTone[] = ['mint', 'blue', 'amber', 'red'];
const EIGHTHS = '▁▂▃▄▅▆▇█';
const Y_TICKS = 4;

/** Приземление спайка: 94–106% шкалы по индексу колонки (как в оригинале). */
const reach = (i: number): number => 0.94 + ((i * 37) % 11) / 80;

interface BarCell {
  char: string;
  tone: AreaTone;
  bold: boolean;
}

/**
 * EvaBarChart → ink: столбцы из █ с градацией восьмых (▁…█),
 * «энергоплита» — наклонная база из ╱, highlight — стеки капсул ▬.
 */
export function BarChart({
  data,
  xKey,
  series,
  highlight = [],
  warn,
  alert,
  spike,
  spikeScale = 2.8,
  status,
  tags,
  axes = false,
  legend = false,
  height = 240,
  width = 60,
  title,
  titleJp,
  description,
  footer,
  footerNote,
  ranges,
  formatX = (v) => String(v),
  formatY = formatYShort,
}: BarChartProps) {
  const { palette, layer } = useTheme();
  const rows = ranges && ranges.length > 0 ? data.slice(-ranges[0]!.points) : data;
  const n = rows.length;
  const offset = data.length - rows.length;
  const hi = new Set(highlight.map((i) => i - offset));

  const totalRows = Math.max(6, Math.round(height / 16));
  const plotRows = totalRows - 2;

  const base0 = rows.map((r) => series.map((s) => Math.max(0, Number(r[s.key]) || 0)));
  const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
  const baseTot = base0.map(sum);
  const spiking = spike !== undefined;
  const ymax = spiking
    ? Math.max(1, ...baseTot) * Math.max(1.2, spikeScale)
    : niceMax(Math.max(1, ...baseTot) * 1.08);
  const shown = spike ? baseTot.map((_, i) => reach(i) * ymax) : baseTot;
  const level = (i: number): 'warn' | 'alert' | undefined =>
    alert != null && shown[i]! >= alert ? 'alert' : warn != null && shown[i]! >= warn ? 'warn' : undefined;

  const tickVals = Array.from({ length: Y_TICKS + 1 }, (_, i) => (ymax * i) / Y_TICKS);
  const axis = axes
    ? yAxisLabels(plotRows, tickVals, ymax, tickVals.map(formatY))
    : { lines: Array.from({ length: plotRows }, () => ''), labelW: 0 };
  const plotW = Math.max(8, width - axis.labelW - (axes ? 1 : 0));

  const band = plotW / Math.max(1, n);
  const H8 = plotRows * 8;
  const tones = series.map((s, k) => toneOf(s, k, FALLBACK_TONES));

  // Сетка ячеек: rows сверху вниз, каждая ячейка — символ + тон.
  const grid: BarCell[][] = Array.from({ length: plotRows }, () =>
    Array.from({ length: plotW }, () => ({ char: ' ', tone: 'grey' as AreaTone, bold: false })),
  );

  for (let i = 0; i < n; i += 1) {
    const x0 = Math.round(i * band);
    // Зазор в 1 колонку между столбцами — «капсулы» энергоплиты читаются.
    const x1 = Math.max(x0 + 1, Math.round((i + 1) * band) - (band >= 3 ? 1 : 0));
    const lv = level(i);

    if (hi.has(i)) {
      // Капсулы: ряд ▬ через пустой ряд, снизу вверх; оголовок ▀ над стеком.
      const count = Math.max(1, Math.round((shown[i]! / ymax) * (plotRows / 2)));
      for (let j = 0; j < count; j += 1) {
        const r = plotRows - 1 - j * 2;
        if (r < 0) break;
        for (let x = x0; x < x1 && x < plotW; x += 1) {
          grid[r]![x] = { char: '▬', tone: 'amber', bold: false };
        }
      }
      const capTop = plotRows - 1 - (count - 1) * 2 - 1;
      if (capTop >= 0) {
        for (let x = x0; x < x1 && x < plotW; x += 1) {
          grid[capTop]![x] = { char: '▀', tone: 'amber', bold: true };
        }
      }
      continue;
    }

    const total8 = Math.min(H8, (shown[i]! / ymax) * H8);
    // Цвет зоны по высоте (энергоплита оригинала): mint низ → accent → alert верх.
    const zoneTone = (r: number): AreaTone => {
      const fromBottom = (plotRows - 1 - r) / Math.max(1, plotRows - 1);
      if (fromBottom >= 0.67) return 'red';
      if (fromBottom >= 0.34) return 'amber';
      return 'mint';
    };
    const toneAtRow = (r: number): AreaTone => {
      if (lv === 'alert') return 'red';
      if (lv === 'warn') return 'amber';
      return zoneTone(r);
    };
    const bold = layer === 'mono' && lv != null;
    for (let r = 0; r < plotRows; r += 1) {
      const f = total8 / 8 - r;
      if (f <= 0) break;
      const n8 = Math.max(1, Math.min(8, Math.round(f * 8)));
      const char = f >= 1 ? '█' : EIGHTHS[n8 - 1]!;
      const cell = { char, tone: toneAtRow(r), bold };
      const y = plotRows - 1 - r;
      for (let x = x0; x < x1 && x < plotW; x += 1) {
        grid[y]![x] = cell;
      }
    }
  }

  const prefixW = axis.labelW + (axes ? 1 : 0);
  const xLabels = rows.map((r) => formatX(r[xKey]!));
  const maxXLen = Math.max(1, ...xLabels.map((l) => l.length));
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / (maxXLen + 1)))));
  const marks = xLabels
    .map((text, i) => ({ pos: (i + 0.5) * band - 0.5, text, i }))
    .filter((m) => m.i % every === 0);
  const xRow = placeXLabels(plotW, marks);

  const plotLines: ReactElement[] = grid.map((cells, r) => (
    <Text key={r}>
      {axes && (
        <Text color={palette.muted}>
          {(axis.lines[r] ?? '').padStart(axis.labelW)}│
        </Text>
      )}
      <Spans
        spans={groupSpans(
          cells.map((c) => ({ char: c.char, color: palette[TONE_TO_PALETTE[c.tone]], bold: c.bold })),
        )}
      />
    </Text>
  ));

  return (
    <Box flexDirection="column">
      <ChartHeader title={title} titleJp={titleJp} description={description} status={status} ranges={ranges} />
      {plotLines}
      <Text color={palette.mint}>
        {' '.repeat(prefixW)}
        {'╱'.repeat(plotW)}
      </Text>
      <Text color={palette.muted}>
        {' '.repeat(prefixW)}
        {xRow}
      </Text>
      {tags && tags.length > 0 && (
        <Text color={palette.muted}>{tags.map((t) => `[ ${t} ]`).join(' ')}</Text>
      )}
      {legend && <ChartLegend series={series} tones={tones} />}
      <ChartFooter footer={footer} footerNote={footerNote} />
    </Box>
  );
}

/** Пример данных: почасовая выработка смены, два источника в стеке. */
export const BAR_SHIFT: AreaDatum[] = [
  { hour: '00', core: 62, aux: 18 },
  { hour: '01', core: 70, aux: 22 },
  { hour: '02', core: 58, aux: 30 },
  { hour: '03', core: 84, aux: 24 },
  { hour: '04', core: 96, aux: 20 },
  { hour: '05', core: 74, aux: 26 },
  { hour: '06', core: 66, aux: 34 },
  { hour: '07', core: 104, aux: 28 },
  { hour: '08', core: 88, aux: 30 },
  { hour: '09', core: 78, aux: 22 },
  { hour: '10', core: 112, aux: 26 },
  { hour: '11', core: 98, aux: 34 },
  { hour: '12', core: 82, aux: 28 },
  { hour: '13', core: 120, aux: 24 },
];
