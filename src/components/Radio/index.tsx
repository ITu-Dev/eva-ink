import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface RadioOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface RadioProps {
  /** Строки одновыборного списка (Radio + label оригинала). */
  options: RadioOption[];
  /** Controlled выбранное значение (RadioGroup value). */
  value?: string;
  /** Начальное выбранное значение. */
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  /** Отключить всю группу. */
  disabled?: boolean;
  autoFocus?: boolean;
}

function moveCursor(options: RadioOption[], from: number, delta: number): number {
  const n = options.length;
  if (n === 0) return 0;
  let i = from;
  for (let step = 0; step < n; step += 1) {
    i = (i + delta + n) % n;
    if (!options[i]?.disabled) return i;
  }
  return from;
}

/**
 * Одновыборный список: `(●)`/`( )`, курсор `▸`.
 * ↑/↓ — двигают курсор и сразу выбирают (disabled пропускаются),
 * Enter/Space — выбрать строку под курсором.
 */
export function Radio({
  options,
  value,
  defaultValue,
  onValueChange,
  disabled = false,
  autoFocus = false,
}: RadioProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const [inner, setInner] = useState<string | undefined>(defaultValue);
  const selected = value ?? inner;
  const [cursor, setCursor] = useState(() => {
    const selectedIndex = options.findIndex((o) => o.value === (value ?? defaultValue));
    return selectedIndex >= 0 ? selectedIndex : moveCursor(options, -1, 1);
  });

  const select = (optionValue: string) => {
    if (value === undefined) setInner(optionValue);
    onValueChange?.(optionValue);
  };

  useInput(
    (input, key) => {
      if (key.upArrow || key.downArrow) {
        const next = moveCursor(options, cursor, key.upArrow ? -1 : 1);
        setCursor(next);
        const option = options[next];
        if (option && option.value !== selected) select(option.value);
      } else if (key.return || input === ' ') {
        const option = options[cursor];
        if (option && !option.disabled) select(option.value);
      }
    },
    { isActive: isFocused },
  );

  return (
    <Box flexDirection="column">
      {options.map((option, index) => {
        const off = disabled || option.disabled === true;
        const isSelected = option.value === selected;
        const isCursor = isFocused && index === cursor;
        const color = off ? palette.muted : isCursor ? palette.accent : palette.ink;
        return (
          <Text key={option.value} color={color} bold={isCursor}>
            {isCursor ? '▸' : ' '}
            <Text color={isSelected && !off ? palette.mint : color}>{isSelected ? '(●)' : '( )'}</Text>{' '}
            {option.label}
          </Text>
        );
      })}
    </Box>
  );
}
