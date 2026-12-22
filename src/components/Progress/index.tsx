import type { ReactNode } from 'react';
import { Box, Text, useStdout } from 'ink';
import { useBeat } from '../../core/beat.js';
import { Frame } from '../../primitives/Frame.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

/** Цвет шкалы. Mono-тема мапит его на серые. */
export type EvaGaugeTone = 'mint' | 'amber' | 'red' | 'grey';
/** Толщина трека: lg рисуется в две строки. */
export type EvaGaugeSize = 'sm' | 'md' | 'lg';

/** Что получает `formatValue` вместе со значением. */
export interface EvaGaugeValueDetails {
  min: number;
  max: number;
  /** Положение значения между min и max, от 0 до 100. */
  percent: number;
}

export const GAUGE_TONE_COLOR: Record<EvaGaugeTone, keyof EvaPalette> = {
  mint: 'mint',
  amber: 'accent',
  red: 'alert',
  grey: 'muted',
};

export const clamp = (n: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, n));

export function gaugePercent(value: number, min: number, max: number): number {
  return clamp((value - min) / (max - min || 1), 0, 1) * 100;
}

export function defaultFormatValue(_value: number, { percent }: EvaGaugeValueDetails): string {
  return `${Math.round(percent)}%`;
}

// Горизонтальные восьмые блоки — дробная часть заполнения трека.
const EIGHTHS = ['▏', '▎', '▍', '▌', '▋', '▊', '▉'];

export interface GaugeBarSegment {
  text: string;
  filled: boolean;
}

/** Линейная шкала шириной width: целые `█`, дробный блок, пустой хвост `░`. */
export function renderGaugeBar(width: number, fraction: number): GaugeBarSegment[] {
  const w = Math.max(1, Math.round(width));
  const exact = clamp(fraction, 0, 1) * w;
  const full = Math.floor(exact);
  const rem = exact - full;
  const partial = full < w && rem > 0 ? Math.min(8, Math.max(1, Math.round(rem * 8))) : 0;
  const filledText =
    '█'.repeat(full) + (partial > 0 ? (partial === 8 ? '█' : EIGHTHS[partial - 1]) : '');
  const used = full + (partial > 0 ? 1 : 0);
  const parts: GaugeBarSegment[] = [];
  if (filledText) parts.push({ text: filledText, filled: true });
  if (w - used > 0) parts.push({ text: '░'.repeat(w - used), filled: false });
  return parts;
}

/** Бегущее окно для indeterminate-шкалы (по тактам бита, туда-обратно). */
export function renderSweepBar(width: number, tact: number): GaugeBarSegment[] {
  const w = Math.max(4, Math.round(width));
  const win = Math.max(2, Math.round(w / 4));
  const span = w - win;
  const cycle = span * 2 || 1;
  const phase = ((tact % cycle) + cycle) % cycle;
  const start = phase <= span ? phase : cycle - phase;
  const parts: GaugeBarSegment[] = [];
  if (start > 0) parts.push({ text: '░'.repeat(start), filled: false });
  parts.push({ text: '█'.repeat(win), filled: true });
  if (w - start - win > 0) parts.push({ text: '░'.repeat(w - start - win), filled: false });
  return parts;
}

const SIZE_TRACK: Record<EvaGaugeSize, { width: number; rows: number }> = {
  sm: { width: 12, rows: 1 },
  md: { width: 20, rows: 1 },
  lg: { width: 28, rows: 2 },
};

export interface ProgressProps {
  /** Сколько сделано, между min и max. null — неопределённое состояние (бегущая шкала). */
  value?: number | null;
  min?: number;
  max?: number;
  /** Текст над шкалой слева. Нет пропа — строка не резервируется. */
  label?: ReactNode;
  /** Показать форматированное значение над шкалой справа. */
  showValue?: boolean;
  /** Замена readout'а «62%» по умолчанию. */
  formatValue?: (value: number, details: EvaGaugeValueDetails) => ReactNode;
  tone?: EvaGaugeTone;
  /** Бегущая шкала неизвестной длины (равносильно value={null}). Статична при reducedMotion. */
  indeterminate?: boolean;
  size?: EvaGaugeSize;
  /** Обвести рамкой. */
  box?: boolean;
  /** Принят ради паритета API с web-оригиналом; в терминале игнорируется. */
  className?: string;
  /** Принят ради паритета API; экранных дикторов в терминале нет. */
  'aria-label'?: string;
}

/** Шкала прогресса блок-символами. Порт EvaProgress (api-tables.json → progress). */
export function Progress({
  value = null,
  min = 0,
  max = 100,
  label,
  showValue = false,
  formatValue,
  tone = 'mint',
  indeterminate = false,
  size = 'md',
  box = false,
}: ProgressProps) {
  const { palette, reducedMotion } = useTheme();
  const { stdout } = useStdout();
  const v = indeterminate ? null : value;
  const sweep = v === null;
  // Подписка на бит только у бегущей шкалы; при reducedMotion — статичный кадр.
  const tact = useBeat({ paused: !sweep });
  const { width: sizeWidth, rows } = SIZE_TRACK[size];
  // lg в рамке: бар на всю внутреннюю ширину (рамка тянется на всю колонку).
  const width =
    box && size === 'lg'
      ? Math.max(8, ((stdout as NodeJS.WriteStream | undefined)?.columns ?? 80) - 2)
      : sizeWidth;
  const percent = v === null ? 0 : gaugePercent(v, min, max);
  const bar = sweep
    ? renderSweepBar(width, reducedMotion ? 2 : tact)
    : renderGaugeBar(width, percent / 100);
  const hasLabel = label !== undefined && label !== null && label !== false;
  const head = hasLabel || showValue;
  const valueText =
    showValue && v !== null
      ? (formatValue ?? defaultFormatValue)(v, { min, max, percent })
      : null;
  const fillColor = palette[GAUGE_TONE_COLOR[tone]];
  const body = (
    <Box flexDirection="column">
      {head ? (
        <Box width={width} justifyContent="space-between">
          {hasLabel ? <Text color={palette.muted}>{label}</Text> : <Text> </Text>}
          {showValue ? <Text color={palette.ink}>{valueText ?? ''}</Text> : null}
        </Box>
      ) : null}
      {Array.from({ length: rows }, (_, row) => (
        <Text key={row}>
          {bar.map((segment, i) => (
            <Text key={i} color={segment.filled ? fillColor : palette.surface}>
              {segment.text}
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  );
  return box ? <Frame tone="muted">{body}</Frame> : body;
}
