import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { StatusHint } from '../../primitives/StatusHint.js';

export interface SliderProps {
  /** Управляемое значение: число или диапазон [min, max]. */
  value?: number | number[];
  /** Начальное значение для неконтролируемого режима. */
  defaultValue?: number | number[];
  min?: number;
  max?: number;
  /** Шаг изменения стрелками. */
  step?: number;
  /** Вызывается при изменении значения стрелками. */
  onValueChange?: (value: number | number[]) => void;
  /** Ширина трека в ячейках терминала. */
  width?: number;
  /** Подпись слева от трека. */
  label?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/**
 * Шкала-ползунок (порт eu-slider): ←/→ меняют значение на step,
 * для диапазона ↑/↓ переключают активный бегунок.
 */
export function Slider({
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  onValueChange,
  width = 20,
  label,
  disabled = false,
  autoFocus = false,
}: SliderProps) {
  const { palette } = useTheme();
  const isRange = Array.isArray(value) || Array.isArray(defaultValue);
  const normalize = (v: number | number[] | undefined): number[] =>
    Array.isArray(v) ? [...v] : [v ?? min];
  const [inner, setInner] = useState<number[]>(() => normalize(value ?? defaultValue));
  const controlled = value !== undefined;
  const thumbs = controlled ? normalize(value) : inner;
  const [activeThumb, setActiveThumb] = useState(0);

  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const active = isFocused && !disabled;

  const commit = (next: number[]) => {
    if (!controlled) setInner(next);
    onValueChange?.(isRange ? next : next[0]!);
  };

  const move = (delta: number) => {
    const next = [...thumbs];
    const moved = clamp(next[activeThumb]! + delta, min, max);
    next[activeThumb] = moved;
    next.sort((a, b) => a - b);
    // После сортировки активный бегунок мог сменить индекс.
    setActiveThumb(next.indexOf(moved));
    commit(next);
  };

  useInput(
    (_input, key) => {
      if (key.leftArrow) move(-step);
      else if (key.rightArrow) move(step);
      else if (isRange && (key.upArrow || key.downArrow)) {
        setActiveThumb((prev) => (prev + 1) % thumbs.length);
      }
    },
    { isActive: active },
  );

  const span = max - min;
  const positionOf = (v: number): number =>
    span <= 0 ? 0 : Math.round(((clamp(v, min, max) - min) / span) * (width - 1));

  const cells: string[] = Array.from({ length: width }, () => '─');
  for (const thumb of thumbs) cells[positionOf(thumb)] = '◆';
  if (!isRange) {
    const pos = positionOf(thumbs[0]!);
    for (let i = 0; i < pos; i += 1) cells[i] = '█';
  } else {
    const from = positionOf(Math.min(...thumbs));
    const to = positionOf(Math.max(...thumbs));
    for (let i = from; i <= to; i += 1) if (cells[i] === '─') cells[i] = '█';
  }

  const shown = isRange ? thumbs.join('..') : String(thumbs[0]);
  return (
    <Box flexDirection="column">
      <Box columnGap={1}>
        {label !== undefined && (
          <Text color={active ? palette.accent : palette.muted}>{label}</Text>
        )}
        <Text color={disabled ? palette.muted : active ? palette.accent : palette.ink}>
          {cells.join('')}
        </Text>
        <Text color={palette.ink} bold={active}>
          {shown}
        </Text>
      </Box>
      {active && (
        <StatusHint
          items={[
            { key: '←→', label: `±${step}` },
            ...(isRange ? [{ key: '↑↓', label: 'бегунок' }] : []),
          ]}
        />
      )}
    </Box>
  );
}
