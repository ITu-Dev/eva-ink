import { Box, Text } from 'ink';
import {
  clamp,
  pickSource,
  tickLabel,
  usePartModel,
  type SyncSourceProps,
  type SyncState,
} from '../../sync/model.js';
import { useTheme } from '../../theme/useTheme.js';
import { renderStyledRows, type Cell, type CellStyle } from '../Waveform/index.js';

export interface PhasePlotProps extends SyncSourceProps {
  /** подпись слева сверху; null/"" скрывает */
  caption?: string | null;
  captionJp?: string | null;
  /** единицы справа сверху */
  unit?: string | null;
  /** подписи каналов слева от лида */
  showLabels?: boolean;
  /** тики и числа под осью */
  showScale?: boolean;
  /** полоса предела и её края */
  showLimit?: boolean;
  /** ширина плота в символах */
  width?: number;
}

const stateStyle = (state: SyncState, palette: ReturnType<typeof useTheme>['palette']): CellStyle =>
  state === 'out'
    ? { color: palette.alert, bold: true }
    : state === 'drift'
      ? { color: palette.accent, bold: true }
      : { color: palette.accent };

/**
 * Сходимость фаз: строка на канал — горизонтальный лид, изгибающийся к
 * офсету канала на знаковой шкале. В фазе все линии сходятся на ±0;
 * за пределом — веер за полосой лимита.
 */
export function PhasePlot(props: PhasePlotProps) {
  const { model: given, channels, options, rest } = pickSource(props);
  const {
    caption = 'PHASE CONVERGENCE',
    captionJp = '位相収束',
    unit = 'OFFSET Δφ °',
    showLabels = true,
    showScale = true,
    showLimit = true,
    width = 56,
  } = rest;
  const model = usePartModel(given, channels, options);
  const { palette } = useTheme();
  const { reading, range, threshold, channels: ch } = model;

  const n = ch.length;
  const labelW = showLabels ? 9 : 0;
  const fx0 = labelW;
  const fx1 = width - 1;
  const center = (fx0 + fx1) / 2;
  const halfW = (fx1 - fx0) / 2;
  const fx = (deg: number) => center + (clamp(deg, -range, range) / range) * halfW;

  const axisRow = n;
  const height = n + 2; // каналы + ось + числа
  const rows: Cell[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ ch: ' ' }) as Cell),
  );
  const put = (x: number, y: number, ch_: string, style?: CellStyle) => {
    const xi = Math.round(x);
    if (xi < 0 || xi >= width || y < 0 || y >= height) return;
    rows[y]![xi] = { ch: ch_, style };
  };

  const limL = fx(-threshold);
  const limR = fx(threshold);

  for (let k = 0; k < n; k++) {
    const c = ch[k]!;
    const state = reading.states[c.id] ?? 'lock';
    const style = stateStyle(state, palette);
    if (showLabels) {
      const label = c.label.slice(0, 8).padStart(8);
      for (let i = 0; i < label.length; i++) {
        rows[k]![i] = { ch: label[i]!, style: { color: palette.muted } };
      }
    }
    const bend = fx0 + 6 + k;
    const target = fx(reading.offsets[c.id] ?? 0);
    for (let x = fx0; x <= Math.min(bend, fx1); x++) put(x, k, '─', style);
    const span = axisRow - k;
    for (let r = k + 1; r < axisRow; r++) {
      const x = bend + (target - bend) * ((r - k) / span);
      const prev = bend + (target - bend) * ((r - 1 - k) / span);
      const dx = x - prev;
      put(x, r, dx > 0.4 ? '╲' : dx < -0.4 ? '╱' : '│', style);
    }
    put(target, axisRow, '█', style);
  }

  // ось: ─, полоса лимита ═, края ┃, ноль ┼; маркеры каналов (█) сохраняются
  for (let x = fx0; x <= fx1; x++) {
    if (rows[axisRow]![x]?.ch === '█') continue;
    const inBand = showLimit && x >= limL && x <= limR;
    put(x, axisRow, inBand ? '═' : '─', { color: palette.muted });
  }
  if (showLimit) {
    if (rows[axisRow]![Math.round(limL)]?.ch !== '█') put(limL, axisRow, '┃', { color: palette.alert });
    if (rows[axisRow]![Math.round(limR)]?.ch !== '█') put(limR, axisRow, '┃', { color: palette.alert });
  }
  if (rows[axisRow]![Math.round(center)]?.ch !== '█') put(center, axisRow, '┼', { color: palette.muted });

  if (showScale) {
    const step = range <= 60 ? 10 : range <= 120 ? 15 : 30;
    const numRow = axisRow + 1;
    let lastEnd = -1;
    for (let v = -range; v <= range + 1e-9; v += step) {
      const r = Math.round(v);
      const major = r % (step * 2) === 0;
      const x = fx(r);
      if (!major) continue;
      const label = tickLabel(r);
      const start = Math.max(fx0, Math.min(width - label.length, Math.round(x) - Math.floor(label.length / 2)));
      if (start <= lastEnd) continue;
      for (let i = 0; i < label.length; i++) {
        rows[numRow]![start + i] = { ch: label[i]!, style: { color: palette.muted, bold: r === 0 } };
      }
      lastEnd = start + label.length;
    }
  }

  return (
    <Box flexDirection="column" width={width}>
      {(caption || unit) && (
        <Box justifyContent="space-between">
          <Text>
            {caption ? <Text color={palette.ink}>{caption}</Text> : null}
            {caption && captionJp ? <Text color={palette.muted}> {captionJp}</Text> : null}
          </Text>
          {unit ? <Text color={palette.muted}>{unit}</Text> : null}
        </Box>
      )}
      {renderStyledRows(rows)}
    </Box>
  );
}
