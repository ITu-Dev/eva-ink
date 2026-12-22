import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { Frame } from '../../primitives/Frame.js';
import { useTheme } from '../../theme/useTheme.js';
import {
  GAUGE_TONE_COLOR,
  clamp,
  defaultFormatValue,
  gaugePercent,
  renderGaugeBar,
  type EvaGaugeSize,
  type EvaGaugeTone,
  type EvaGaugeValueDetails,
} from '../Progress/index.js';

/** Где значение относительно low / high / optimum (как читает HTML <meter>). */
export type EvaMeterLevel = 'optimum' | 'suboptimal' | 'critical';

export interface MeterProps {
  /** Показание. Заполнение клампится в min..max. */
  value: number;
  min?: number;
  max?: number;
  /** Верхняя граница нижней зоны. */
  low?: number;
  /** Нижняя граница верхней зоны. */
  high?: number;
  /** Предпочтительное значение. По умолчанию середина шкалы. */
  optimum?: number;
  /** Текст над шкалой слева. Нет пропа — строка не резервируется. */
  label?: ReactNode;
  /** Показать форматированное значение над шкалой справа. */
  showValue?: boolean;
  /** Замена readout'а «62%» по умолчанию. */
  formatValue?: (value: number, details: EvaGaugeValueDetails) => ReactNode;
  /** Засечки под шкалой: true — 10 интервалов, либо число интервалов. */
  ticks?: boolean | number;
  /** Рисовать столькими ячейками вместо сплошной шкалы. */
  segments?: number;
  /** Фиксированный цвет, перекрывает вывод из low / high / optimum. */
  tone?: EvaGaugeTone;
  /** Отметить low и high маркерами на треке. По умолчанию — когда задан low или high. */
  marks?: boolean;
  size?: EvaGaugeSize;
  /** Обвести рамкой. */
  box?: boolean;
  /** Принят ради паритета API с web-оригиналом; в терминале игнорируется. */
  className?: string;
  /** Принят ради паритета API; экранных дикторов в терминале нет. */
  'aria-label'?: string;
}

/** Алгоритм зон HTML `<meter>`, порт дословно. */
export function meterLevel(
  value: number,
  {
    min = 0,
    max = 100,
    low,
    high,
    optimum,
  }: Pick<MeterProps, 'min' | 'max' | 'low' | 'high' | 'optimum'>,
): EvaMeterLevel {
  const v = clamp(value, min, max);
  const lo = clamp(low ?? min, min, max);
  const hi = clamp(high ?? max, lo, max);
  const opt = clamp(optimum ?? (min + max) / 2, min, max);
  if (opt < lo) return v <= lo ? 'optimum' : v <= hi ? 'suboptimal' : 'critical';
  if (opt > hi) return v >= hi ? 'optimum' : v >= lo ? 'suboptimal' : 'critical';
  return v >= lo && v <= hi ? 'optimum' : 'suboptimal';
}

const LEVEL_TONE: Record<EvaMeterLevel, EvaGaugeTone> = {
  optimum: 'mint',
  suboptimal: 'amber',
  critical: 'red',
};

const SIZE_WIDTH: Record<EvaGaugeSize, number> = { sm: 12, md: 20, lg: 28 };

interface RulerMark {
  pos: number;
  char: string;
  color: string;
}

/** Строка-линейка той же ширины, что и трек, с символами на позициях. */
function RulerRow({ width, marks }: { width: number; marks: RulerMark[] }) {
  const cells = Array.from({ length: width }, () => ({ char: ' ', color: undefined as string | undefined }));
  for (const mark of marks) {
    cells[clamp(mark.pos, 0, width - 1)] = { char: mark.char, color: mark.color };
  }
  return (
    <Text>
      {cells.map((cell, i) => (
        <Text key={i} color={cell.color}>
          {cell.char}
        </Text>
      ))}
    </Text>
  );
}

/** Шкала-прибор с зонами low/high/optimum, маркерами и засечками. Порт EvaMeter. */
export function Meter({
  value,
  min = 0,
  max = 100,
  low,
  high,
  optimum,
  label,
  showValue = false,
  formatValue,
  ticks = false,
  segments,
  tone,
  marks,
  size = 'md',
  box = false,
}: MeterProps) {
  const { palette } = useTheme();
  const level = meterLevel(value, { min, max, low, high, optimum });
  const resolvedTone = tone ?? LEVEL_TONE[level];
  const span = max - min || 1;
  const percent = gaugePercent(value, min, max);
  const hasLabel = label !== undefined && label !== null && label !== false;
  const head = hasLabel || showValue;
  const cells = segments !== undefined && segments > 0 ? Math.round(segments) : 0;
  const width = cells > 0 ? cells : SIZE_WIDTH[size];
  const lit = cells > 0 ? Math.round(clamp((value - min) / span, 0, 1) * cells) : 0;
  const fillColor = palette[GAUGE_TONE_COLOR[resolvedTone]];

  const showMarks = marks ?? (low !== undefined || high !== undefined);
  const position = (n: number) => Math.round(clamp((n - min) / span, 0, 1) * (width - 1));
  const markList: RulerMark[] = [];
  if (showMarks) {
    if (low !== undefined && low > min && low < max) {
      markList.push({ pos: position(low), char: '╽', color: palette.blue });
    }
    if (high !== undefined && high > min && high < max) {
      markList.push({ pos: position(high), char: '╽', color: palette.alert });
    }
  }

  const tickCount =
    ticks === true ? 10 : typeof ticks === 'number' ? Math.max(1, Math.round(ticks)) : 0;
  const tickMarks: RulerMark[] = Array.from({ length: tickCount + 1 }, (_, i) => ({
    pos: Math.round((i / tickCount) * (width - 1)),
    char: '┬',
    color: palette.muted,
  }));

  const valueText = showValue
    ? (formatValue ?? defaultFormatValue)(value, { min, max, percent })
    : null;

  const body = (
    <Box flexDirection="column">
      {head ? (
        <Box width={width} justifyContent="space-between">
          {hasLabel ? <Text color={palette.muted}>{label}</Text> : <Text> </Text>}
          {showValue ? <Text color={palette.ink}>{valueText}</Text> : null}
        </Box>
      ) : null}
      {cells > 0 ? (
        <Text>
          {Array.from({ length: cells }, (_, i) => (
            <Text key={i} color={i < lit ? fillColor : palette.surface}>
              {i < lit ? '█' : '░'}
            </Text>
          ))}
        </Text>
      ) : (
        <Text>
          {renderGaugeBar(width, percent / 100).map((segment, i) => (
            <Text key={i} color={segment.filled ? fillColor : palette.surface}>
              {segment.text}
            </Text>
          ))}
        </Text>
      )}
      {markList.length > 0 ? <RulerRow width={width} marks={markList} /> : null}
      {tickCount > 0 ? <RulerRow width={width} marks={tickMarks} /> : null}
    </Box>
  );
  return box ? <Frame tone="muted">{body}</Frame> : body;
}
