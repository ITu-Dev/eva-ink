import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useBeat } from '../../core/beat.js';
import { renderBraille, type BraillePoint } from '../../primitives/BrailleCanvas.js';
import { useTheme } from '../../theme/useTheme.js';

/* ---- shared cell painting (используют Scope/PhasePlot/OffsetStrips/HexField) -- */

export interface CellStyle {
  color?: string;
  bg?: string;
  bold?: boolean;
  dim?: boolean;
}

export interface Cell {
  ch: string;
  style?: CellStyle;
}

const sameStyle = (a: CellStyle, b: CellStyle) =>
  a.color === b.color && a.bg === b.bg && !!a.bold === !!b.bold && !!a.dim === !!b.dim;

/** Посимвольно стилизованные строки → <Text> с ранами одного стиля. */
export function renderStyledRows(rows: Cell[][]): ReactNode[] {
  return rows.map((cells, r) => {
    const spans: ReactNode[] = [];
    let run = '';
    let cur: CellStyle = {};
    let key = 0;
    const flush = () => {
      if (run === '') return;
      spans.push(
        <Text key={key++} color={cur.color} backgroundColor={cur.bg} bold={cur.bold} dimColor={cur.dim}>
          {run}
        </Text>,
      );
      run = '';
    };
    for (const cell of cells) {
      const style = cell.style ?? {};
      if (run !== '' && !sameStyle(style, cur)) flush();
      cur = style;
      run += cell.ch;
    }
    flush();
    return <Text key={r}>{spans}</Text>;
  });
}

export interface BrailleLayer {
  lines: string[];
  style: CellStyle;
}

/**
 * Сливает braille-слои в стилизованные строки: для каждой ячейки берётся
 * первый (по порядку массива) слой с непустым символом.
 */
export function mergeBrailleLayers(layers: BrailleLayer[]): Cell[][] {
  const h = Math.max(0, ...layers.map((l) => l.lines.length));
  const w = Math.max(0, ...layers.flatMap((l) => l.lines.map((s) => s.length)));
  const rows: Cell[][] = [];
  for (let y = 0; y < h; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < w; x++) {
      let cell: Cell = { ch: ' ' };
      for (const layer of layers) {
        const ch = layer.lines[y]?.[x];
        if (ch !== undefined && ch !== ' ') {
          cell = { ch, style: layer.style };
          break;
        }
      }
      row.push(cell);
    }
    rows.push(row);
  }
  return rows;
}

/* ---- waveform --------------------------------------------------------------- */

export type WaveformTone = 'signal' | 'offset' | 'carrier' | 'reference';

export interface WaveformLegendItem {
  label: ReactNode;
  /** какой «трубке» соответствует маркер; по умолчанию signal */
  tone?: WaveformTone;
}

export interface WaveformTicks {
  min?: number;
  max?: number;
  step?: number;
  format?: (n: number) => string;
}

export interface WaveformReadout {
  label?: ReactNode;
  value?: ReactNode;
  unit?: ReactNode;
}

export interface WaveformProps {
  /** отрыв offset-трубки от сигнала, -50..+50; по умолчанию 12 */
  phase?: number;
  /** |phase| выше предела красит offset-трубку в alert; по умолчанию 22 */
  tolerance?: number;
  /** одна неподвижная reference-трубка вместо signal+offset */
  reference?: boolean;
  /** высота волны как доля плота, 0..0.5; по умолчанию 0.36 */
  amplitude?: number;
  /** множитель скорости; 0 замораживает кадр; по умолчанию 1 */
  speed?: number;
  /** периодов волны на ширину; по умолчанию 1.25 */
  cycles?: number;
  paused?: boolean;
  /** метки оси под плотом; по умолчанию true */
  axis?: boolean;
  ticks?: WaveformTicks;
  /** перекрестия поверх плота; по умолчанию true */
  grid?: boolean;
  /** верхняя и нижняя рейки; по умолчанию true */
  rails?: boolean;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** бокс значения в шапке; true — signed phase */
  readout?: boolean | WaveformReadout;
  /** маркеры под плотом; true — видимые трубки */
  legend?: boolean | WaveformLegendItem[];
  header?: boolean;
  /** ширина плота в символах */
  width?: number;
  /** высота плота в строках (растр height*4 точки) */
  height?: number;
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/**
 * Двухфазная волна на braille-растре. Анимация — бит 500 мс: фаза волны =
 * функция от номера такта; paused/speed=0/reducedMotion замораживают кадр.
 */
export function Waveform({
  phase = 12,
  tolerance = 22,
  reference = false,
  amplitude = 0.36,
  speed = 1,
  cycles = 1.25,
  paused = false,
  axis = true,
  ticks,
  grid = true,
  rails = true,
  title,
  subtitle,
  readout,
  legend,
  header = true,
  width = 60,
  height = 8,
}: WaveformProps) {
  const { palette, reducedMotion } = useTheme();
  const still = paused || speed === 0 || reducedMotion;
  const beat = useBeat({ paused: still });
  const t = beat * 0.5 * Math.max(0, speed);

  const dotW = width * 2;
  const dotH = height * 4;
  const midY = dotH / 2;
  const amp = dotH * Math.max(0, Math.min(0.5, amplitude));
  const drift = reference ? 0 : (phase / 50) * 1.15;
  const span = Math.PI * 2 * cycles;
  const alert = !reference && Math.abs(phase) > tolerance;

  const wave = (off: number): BraillePoint[] => {
    const pts: BraillePoint[] = [];
    for (let x = 0; x < dotW; x++) {
      const u = x / (dotW - 1);
      pts.push([x, midY + Math.sin(u * span - t * 1.55 + off) * amp]);
    }
    return pts;
  };

  const layers: BrailleLayer[] = [];
  if (!reference) {
    layers.push({ lines: renderBraille(width, height, wave(0)), style: { color: palette.accent, bold: true } });
    layers.push({
      lines: renderBraille(width, height, wave(drift + 0.35)),
      style: alert ? { color: palette.alert, bold: true } : { color: palette.mint, dim: true },
    });
  } else {
    layers.push({ lines: renderBraille(width, height, wave(0)), style: { color: palette.mint, bold: true } });
  }
  layers.push({
    lines: renderBraille(width, height, wave(1.9 + drift * 0.7)),
    style: { color: palette.muted, dim: true },
  });
  if (grid) {
    // Тонкая фоновая сетка: одиночные точки растра регулярной решёткой.
    const dots: BraillePoint[] = [];
    for (let x = 3; x < dotW; x += 8) {
      for (let y = 1; y < dotH; y += 4) {
        dots.push([x, y]);
      }
    }
    layers.push({ lines: renderBraille(width, height, dots), style: { color: palette.muted, dim: true } });
  }

  const tickMin = ticks?.min ?? -5;
  const tickMax = ticks?.max ?? 5;
  const tickStep = ticks?.step ?? 1;
  const tickFormat = ticks?.format ?? signed;
  const axisRows: string[] = [];
  if (axis && tickStep > 0 && tickMax > tickMin) {
    const marks = Array.from({ length: width }, () => ' ');
    const nums = Array.from({ length: width }, () => ' ');
    let lastNumEnd = -1;
    const count = Math.min(200, Math.floor((tickMax - tickMin) / tickStep + 1e-9));
    for (let k = 0; k <= count; k++) {
      const n = +(tickMin + k * tickStep).toFixed(6);
      const rx = Math.round(width * (0.06 + ((n - tickMin) / (tickMax - tickMin)) * 0.88));
      marks[Math.min(width - 1, rx)] = n === 0 ? '┳' : '┬';
      const label = tickFormat(n);
      const start = Math.max(0, Math.min(width - label.length, rx - Math.floor(label.length / 2)));
      if (start > lastNumEnd) {
        for (let i = 0; i < label.length; i++) nums[start + i] = label[i]!;
        lastNumEnd = start + label.length;
      }
    }
    axisRows.push(marks.join(''), nums.join(''));
  }

  const readoutBox =
    readout === true
      ? { label: 'PHASE', value: signed(phase), unit: undefined }
      : readout
        ? { label: readout.label, value: readout.value ?? signed(phase), unit: readout.unit }
        : null;
  const showHeader = header && (title != null || subtitle != null || readoutBox != null);
  const legendItems: WaveformLegendItem[] =
    legend === true
      ? reference
        ? [{ label: 'REFERENCE', tone: 'reference' }, { label: 'CARRIER', tone: 'carrier' }]
        : [{ label: 'SIGNAL', tone: 'signal' }, { label: 'OFFSET', tone: 'offset' }, { label: 'CARRIER', tone: 'carrier' }]
      : Array.isArray(legend)
        ? legend
        : [];
  const toneColor = (tone: WaveformTone): string => {
    switch (tone) {
      case 'offset':
        return alert ? palette.alert : palette.mint;
      case 'carrier':
        return palette.muted;
      case 'reference':
        return palette.mint;
      default:
        return palette.accent;
    }
  };

  return (
    <Box flexDirection="column" width={width}>
      {showHeader && (
        <Box justifyContent="space-between">
          <Text>
            {title != null && (
              <Text bold color={palette.ink}>
                {title}
              </Text>
            )}
            {title != null && subtitle != null && '  '}
            {subtitle != null && <Text color={palette.muted}>{subtitle}</Text>}
          </Text>
          {readoutBox && (
            <Text>
              {readoutBox.label != null && <Text color={palette.muted}>{readoutBox.label} </Text>}
              <Text bold color={alert ? palette.alert : palette.ink}>
                {readoutBox.value}
              </Text>
              {readoutBox.unit != null && <Text color={palette.muted}> {readoutBox.unit}</Text>}
            </Text>
          )}
        </Box>
      )}
      {rails && <Text color={palette.muted}>{'─'.repeat(width)}</Text>}
      {renderStyledRows(mergeBrailleLayers(layers))}
      {rails && <Text color={palette.muted}>{'─'.repeat(width)}</Text>}
      {axisRows.map((row, i) => (
        <Text key={i} color={palette.muted}>
          {row}
        </Text>
      ))}
      {legendItems.length > 0 && (
        <Text>
          {legendItems.map((item, i) => (
            <Text key={i}>
              {i > 0 && '  '}
              <Text color={toneColor(item.tone ?? 'signal')}>■</Text>{' '}
              <Text color={palette.muted}>{item.label}</Text>
            </Text>
          ))}
        </Text>
      )}
    </Box>
  );
}
