import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { renderSevenSeg } from '../../primitives/SevenSeg.js';

export type StatTileTone = 'default' | 'ok' | 'warn' | 'alert';

export interface StatTileProps {
  /** Строка ключа, напр. "SYNC RATIO". Нет пропа — строка не выводится. */
  label?: ReactNode;
  /** Вторичный текст ключа после label, мельче и приглушённее. */
  labelJp?: ReactNode;
  /** Значение, уже отформатированное. */
  value?: ReactNode;
  /** Единица после значения. */
  unit?: ReactNode;
  /** Мелкая строка под значением. "" держит высоту без текста. */
  caption?: ReactNode;
  /** Цвет значения. */
  tone?: StatTileTone;
  /** Крупное значение цифрами 3×5 (SevenSeg, двойная высота) — дисплей League Gothic
   *  оригинала. Работает для строк из 0-9, '-', ':', '.', пробела; иное — обычный текст. */
  hero?: boolean;
}

const TONE_COLOR: Record<StatTileTone, keyof EvaPalette> = {
  default: 'ink',
  ok: 'mint',
  warn: 'accent',
  alert: 'alert',
};

const HERO_RE = /^[-0-9.: ]+$/;

/** Одна подписанная метрика: ключ, значение с единицей, подпись снизу. Порт EvaStatTile. */
export function StatTile({ label, labelJp, value, unit, caption, tone = 'default', hero = false }: StatTileProps) {
  const { palette } = useTheme();
  const valueColor = palette[TONE_COLOR[tone]];
  const heroValue = hero && typeof value === 'string' && value.length > 0 && HERO_RE.test(value);
  return (
    <Box flexDirection="column">
      {label !== undefined && label !== null || labelJp !== undefined && labelJp !== null ? (
        <Text color={palette.muted}>
          {label}
          {labelJp !== undefined && labelJp !== null ? (
            <Text dimColor>
              {label !== undefined && label !== null ? ' ' : ''}
              {labelJp}
            </Text>
          ) : null}
        </Text>
      ) : null}
      {heroValue ? (
        <Box flexDirection="column">
          {renderSevenSeg(value as string, true).map((row, i, rows) => (
            <Text key={i} bold color={valueColor}>
              {row}
              {i === rows.length - 1 && unit !== undefined && unit !== null ? (
                <Text color={palette.muted}>{` ${unit}`}</Text>
              ) : null}
            </Text>
          ))}
        </Box>
      ) : value !== undefined && value !== null || unit !== undefined && unit !== null ? (
        <Text>
          {value !== undefined && value !== null ? (
            <Text bold color={valueColor}>
              {value}
            </Text>
          ) : null}
          {unit !== undefined && unit !== null ? (
            <Text color={palette.muted}>{` ${unit}`}</Text>
          ) : null}
        </Text>
      ) : null}
      {caption !== undefined && caption !== null ? (
        <Text color={palette.muted}>{caption === '' ? ' ' : caption}</Text>
      ) : null}
    </Box>
  );
}
