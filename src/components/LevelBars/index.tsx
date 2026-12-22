import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { Frame } from '../../primitives/Frame.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { GAUGE_TONE_COLOR, clamp, type EvaGaugeTone } from '../Progress/index.js';

export interface LevelBarsColumn {
  key: string;
  /** Подпись под колонкой. */
  label?: ReactNode;
  value: number;
  /** Верх шкалы этой колонки. По умолчанию — `max` компонента. */
  max?: number;
  /** Фиксированный цвет. Без него колонка ниже threshold краснеет. */
  tone?: EvaGaugeTone;
}

export interface LevelBarsProps {
  columns: LevelBarsColumn[];
  /** Ячеек в колонке. */
  segments?: number;
  /** Верх шкалы для колонок без собственного max. */
  max?: number;
  /** Уровень в единицах max. Колонки ниже него красные, на графике — линия. */
  threshold?: number;
  /** Рисовать линию порога. false оставляет только красные колонки. */
  thresholdLine?: boolean;
  /** Текст справа в строке заголовка, напр. "MIN 55%". */
  thresholdLabel?: ReactNode;
  /** Заголовок сверху слева. Нет пропа — строка не резервируется. */
  label?: ReactNode;
  /** Показывать строку подписей колонок. */
  labels?: boolean;
  /** Обвести рамкой. */
  box?: boolean;
  /** Принят ради паритета API с web-оригиналом; в терминале игнорируется. */
  className?: string;
  /** Принят ради паритета API; экранных дикторов в терминале нет. */
  'aria-label'?: string;
}

const clamp01 = (n: number) => clamp(n, 0, 1);
const asText = (n: ReactNode): string =>
  typeof n === 'string' || typeof n === 'number' ? String(n) : '';

interface ColumnView {
  key: string;
  lit: number;
  bad: boolean;
  color: keyof EvaPalette;
  label: string;
}

/** Колонки уровней блок-символами с линией порога. Порт EvaLevelBars. */
export function LevelBars({
  columns,
  segments = 8,
  max = 100,
  threshold,
  thresholdLine = true,
  thresholdLabel,
  label,
  labels = true,
  box = false,
}: LevelBarsProps) {
  const { palette } = useTheme();
  const n = Math.max(1, Math.round(segments));
  const limit = threshold === undefined ? undefined : clamp01(threshold / (max || 1));
  const hasLabel = label !== undefined && label !== null && label !== false;
  const hasThresholdLabel =
    thresholdLabel !== undefined && thresholdLabel !== null && thresholdLabel !== false;
  const showLabels = labels && columns.some((c) => c.label !== undefined && c.label !== null);

  const colWidth = showLabels
    ? clamp(Math.max(2, ...columns.map((c) => asText(c.label).length)), 2, 8)
    : 2;
  const plotWidth = columns.length * colWidth + Math.max(0, columns.length - 1);

  const views: ColumnView[] = columns.map((c) => {
    const colMax = c.max ?? max;
    const frac = clamp01(c.value / (colMax || 1));
    const lit = c.value <= 0 ? 0 : Math.max(1, Math.round(frac * n));
    const below = limit !== undefined && frac < limit;
    const bad = c.tone === 'red' || (c.tone === undefined && below);
    return {
      key: c.key,
      lit,
      bad,
      color: bad ? 'alert' : GAUGE_TONE_COLOR[c.tone ?? 'mint'],
      label: asText(c.label),
    };
  });

  // Линия порога вставляется между рядами: insertAt — сколько рядов сверху до неё.
  const insertAt =
    limit !== undefined && thresholdLine && threshold! > 0
      ? clamp(n - Math.round(limit * n), 0, n)
      : undefined;
  const line = (
    <Text color={palette.alert}>{'╌'.repeat(Math.max(1, plotWidth))}</Text>
  );

  const rows: ReactNode[] = [];
  for (let r = n - 1; r >= 0; r -= 1) {
    if (insertAt !== undefined && r === insertAt) rows.push(<Text key="line">{line}</Text>);
    rows.push(
      <Text key={`row-${r}`}>
        {views.map((col, i) => (
          <Text key={col.key}>
            {i > 0 ? ' ' : ''}
            <Text color={r < col.lit ? palette[col.color] : palette.surface}>
              {(r < col.lit ? '█' : '░').repeat(colWidth)}
            </Text>
          </Text>
        ))}
      </Text>,
    );
  }
  if (insertAt === n) rows.push(<Text key="line">{line}</Text>);

  const body = (
    <Box flexDirection="column">
      {hasLabel || hasThresholdLabel ? (
        <Box
          // min-gap между label и thresholdLabel: строка не уже суммы текстов + зазор
          width={Math.max(
            plotWidth,
            asText(label).length + asText(thresholdLabel).length + (hasLabel && hasThresholdLabel ? 2 : 0),
          )}
          justifyContent="space-between"
        >
          {hasLabel ? <Text color={palette.muted}>{label}</Text> : <Text> </Text>}
          {hasThresholdLabel ? <Text color={palette.alert}>{thresholdLabel}</Text> : null}
        </Box>
      ) : null}
      {rows}
      {showLabels ? (
        <Text>
          {views.map((col, i) => (
            <Text key={col.key} color={col.bad ? palette.alert : palette.muted}>
              {i > 0 ? ' ' : ''}
              {col.label.slice(0, colWidth).padEnd(colWidth)}
            </Text>
          ))}
        </Text>
      ) : null}
    </Box>
  );
  return box ? <Frame tone="muted">{body}</Frame> : body;
}
