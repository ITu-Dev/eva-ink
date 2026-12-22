import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface CheckboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface CheckboxProps {
  /** Строки чеклиста (Checkbox + label оригинала). */
  options: CheckboxOption[];
  /** Controlled отмеченные значения (CheckboxGroup value). */
  value?: string[];
  /** Начальные отмеченные значения. */
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Отключить всю группу. */
  disabled?: boolean;
  autoFocus?: boolean;
}

function moveCursor(options: CheckboxOption[], from: number, delta: number): number {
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
 * Мультивыбор-чеклист: `[x]`/`[ ]`, курсор `▸`.
 * ↑/↓ — курсор (disabled-строки пропускаются), Enter/Space — переключить.
 */
export function Checkbox({
  options,
  value,
  defaultValue = [],
  onValueChange,
  disabled = false,
  autoFocus = false,
}: CheckboxProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const [inner, setInner] = useState<string[]>(defaultValue);
  const [cursor, setCursor] = useState(() => moveCursor(options, -1, 1));
  const selected = value ?? inner;

  const toggle = (optionValue: string) => {
    const next = selected.includes(optionValue)
      ? selected.filter((v) => v !== optionValue)
      : [...selected, optionValue];
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };

  useInput(
    (input, key) => {
      if (key.upArrow) {
        setCursor((c) => moveCursor(options, c, -1));
      } else if (key.downArrow) {
        setCursor((c) => moveCursor(options, c, 1));
      } else if (key.return || input === ' ') {
        const option = options[cursor];
        if (option && !option.disabled) toggle(option.value);
      }
    },
    { isActive: isFocused },
  );

  return (
    <Box flexDirection="column">
      {options.map((option, index) => {
        const off = disabled || option.disabled === true;
        const checked = selected.includes(option.value);
        const isCursor = isFocused && index === cursor;
        const color = off ? palette.muted : isCursor ? palette.accent : palette.ink;
        return (
          <Text key={option.value} color={color} bold={isCursor}>
            {isCursor ? '▸' : ' '}
            <Text color={checked && !off ? palette.mint : color}>{checked ? '[x]' : '[ ]'}</Text>{' '}
            {option.label}
          </Text>
        );
      })}
    </Box>
  );
}
