import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../theme/useTheme.js';
import type { EvaColorLayer, EvaPalette } from '../theme/tokens.js';

// Битовая маска сегментов из source/components/evangelion/seven-seg.tsx:
// a=0 b=1 c=2 d=3 e=4 f=5 g=6.
const DIGIT_MAP: Record<string, number> = {
  '0': 0b0111111,
  '1': 0b0000110,
  '2': 0b1011011,
  '3': 0b1001111,
  '4': 0b1100110,
  '5': 0b1101101,
  '6': 0b1111101,
  '7': 0b0000111,
  '8': 0b1111111,
  '9': 0b1101111,
  '-': 0b1000000,
  ' ': 0b0000000,
};

const ROWS = 5;

/** Фрагмент строки ячейки: текст + зажжён ли сегмент. */
export interface SegSpan {
  text: string;
  lit: boolean;
}

/** Ячейка символа 3×5 как спаны: погашенные сегменты сохраняют глиф (ghost). */
export function renderDigitSpans(ch: string, bold = false): SegSpan[][] {
  const dots = (rows: string[]): SegSpan[][] =>
    rows.map((row) => [{ text: row, lit: row.trim() !== '' }]);
  if (ch === ':') return dots(['   ', ' • ', '   ', ' • ', '   ']);
  if (ch === '.') return dots(['   ', '   ', '   ', '   ', ' • ']);
  const mask = DIGIT_MAP[ch] ?? 0;
  const hChar = bold ? '═' : '─';
  const vChar = bold ? '║' : '│';
  const on = (bit: number) => (mask & (1 << bit)) !== 0;
  const hRow = (lit: boolean): SegSpan[] => [{ text: ` ${hChar} `, lit }];
  const vRow = (left: boolean, right: boolean): SegSpan[] => [
    { text: vChar, lit: left },
    { text: ' ', lit: false },
    { text: vChar, lit: right },
  ];
  return [
    hRow(on(0)),
    vRow(on(5), on(1)),
    hRow(on(6)),
    vRow(on(4), on(2)),
    hRow(on(3)),
  ];
}

/** Один символ 3×5 из сегментов. Погашенные сегменты — пробелы. */
export function renderDigit(ch: string, bold = false): string[] {
  return renderDigitSpans(ch, bold).map((row) =>
    row.map((span) => (span.lit ? span.text : ' '.repeat(span.text.length))).join(''),
  );
}

/** Строка цифр: пять строк, ячейки склеены одиночным пробелом. */
export function renderSevenSeg(value: string, bold = false): string[] {
  const rows: string[] = [];
  for (const ch of value ?? '') {
    const cell = renderDigit(ch, bold);
    for (let i = 0; i < ROWS; i++) {
      rows[i] = rows[i] === undefined ? cell[i]! : `${rows[i]} ${cell[i]}`;
    }
  }
  while (rows.length < ROWS) rows.push('');
  return rows;
}

// Погашенный сегмент оригинала: .eu-7seg-off { fill: #150909 }.
const GHOST_TRUECOLOR = '#150909';

function ghostColor(layer: EvaColorLayer, palette: EvaPalette): string {
  if (layer === 'truecolor') return GHOST_TRUECOLOR;
  if (layer === 'ansi') return 'red';
  return palette.muted;
}

export interface SevenSegProps {
  /** Строка символов: 0-9, '-', ' ', ':', '.'. */
  value: string;
  /** Двойные линии сегментов (═/║). */
  bold?: boolean;
  /** Ключ палитры темы для зажжённых сегментов. */
  tone?: keyof EvaPalette;
}

/** 7-сегментный индикатор: погашенные сегменты видны тёмно-красными (ghost). */
export function SevenSeg({ value, bold = false, tone = 'accent' }: SevenSegProps) {
  const { palette, layer } = useTheme();
  const cells = [...(value ?? '')].map((ch) => renderDigitSpans(ch, bold));
  const ghost = ghostColor(layer, palette);
  const lines: ReactNode[] = [];
  for (let r = 0; r < ROWS; r += 1) {
    lines.push(
      <Text key={r}>
        {cells.map((cell, i) => (
          <Text key={i}>
            {i > 0 ? ' ' : ''}
            {cell[r]!.map((span, j) => (
              <Text
                key={j}
                color={span.lit ? palette[tone] : ghost}
                dimColor={!span.lit && layer !== 'truecolor'}
              >
                {span.text}
              </Text>
            ))}
          </Text>
        ))}
      </Text>,
    );
  }
  return <Box flexDirection="column">{lines}</Box>;
}
