import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';

export interface TableColumn {
  /** Ключ ячеек в rows. */
  key: string;
  /** Текст шапки. */
  header: ReactNode;
  /** Выравнивание. Без пропа числовые колонки выравниваются вправо автоматически. */
  align?: 'left' | 'right';
}

export interface TableProps {
  columns: TableColumn[];
  rows: Array<Record<string, ReactNode>>;
  /** Подпись под таблицей. */
  caption?: ReactNode;
}

const asText = (n: ReactNode): string => {
  if (n === undefined || n === null || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  return '';
};

// Числа с единицами и суффиксами: "46.2°C", "86%", "-0.03", "1 024".
const NUMERIC_RE = /^[+-]?[\d\s.,]+%?(°\w*)?$/;

/** Hairline-таблица с табулярными числами: числовые колонки прижаты вправо. */
export function Table({ columns, rows, caption }: TableProps) {
  const { palette } = useTheme();
  const headers = columns.map((c) => asText(c.header));
  const cells = rows.map((row) => columns.map((c) => asText(row[c.key])));
  const widths = columns.map((_, i) =>
    Math.max(headers[i]!.length, ...cells.map((r) => r[i]!.length), 1),
  );
  const aligns = columns.map(
    (c, i) =>
      c.align ??
      (cells.every((r) => r[i] === '' || NUMERIC_RE.test(r[i]!)) && cells.some((r) => r[i] !== '')
        ? 'right'
        : 'left'),
  );
  const pad = (s: string, i: number) =>
    aligns[i] === 'right' ? s.padStart(widths[i]!) : s.padEnd(widths[i]!);

  const rule = (left: string, mid: string, right: string) =>
    left + widths.map((w) => '─'.repeat(w + 2)).join(mid) + right;

  const line = (parts: string[], bold: boolean) => (
    <Text>
      <Text color={palette.muted}>{'│'}</Text>
      {parts.map((part, i) => (
        <Text key={i}>
          {' '}
          <Text bold={bold} color={bold ? palette.muted : palette.ink}>
            {part}
          </Text>{' '}
          <Text color={palette.muted}>{'│'}</Text>
        </Text>
      ))}
    </Text>
  );

  return (
    <Box flexDirection="column">
      <Text color={palette.muted}>{rule('┌', '┬', '┐')}</Text>
      {line(headers.map((h, i) => pad(h, i)), true)}
      <Text color={palette.muted}>{rule('├', '┼', '┤')}</Text>
      {cells.map((row, r) => (
        <Box key={r}>{line(row.map((cell, i) => pad(cell, i)), false)}</Box>
      ))}
      <Text color={palette.muted}>{rule('└', '┴', '┘')}</Text>
      {caption !== undefined && caption !== null ? (
        <Text color={palette.muted}>{caption}</Text>
      ) : null}
    </Box>
  );
}
