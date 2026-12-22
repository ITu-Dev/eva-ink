import { useState } from 'react';
import { Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface ToggleGroupOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ToggleGroupProps {
  /** Тумблеры группы (Toggle оригинала). */
  options: ToggleGroupOption[];
  /** Разрешить несколько активных тумблеров. */
  multiple?: boolean;
  /** Controlled нажатые значения. */
  value?: string[];
  /** Начальные нажатые значения. */
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Отключить всю группу. */
  disabled?: boolean;
  autoFocus?: boolean;
}

function moveCursor(options: ToggleGroupOption[], from: number, delta: number): number {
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
 * Группа тумблеров: `[ LABEL ]`, нажатый — инверсией в accent.
 * ←/→ — курсор (disabled пропускаются), Enter/Space — переключить.
 * Без multiple активен максимум один тумблер.
 */
export function ToggleGroup({
  options,
  multiple = false,
  value,
  defaultValue = [],
  onValueChange,
  disabled = false,
  autoFocus = false,
}: ToggleGroupProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const [inner, setInner] = useState<string[]>(defaultValue);
  const [cursor, setCursor] = useState(() => moveCursor(options, -1, 1));
  const selected = value ?? inner;

  const toggle = (optionValue: string) => {
    let next: string[];
    if (selected.includes(optionValue)) {
      next = selected.filter((v) => v !== optionValue);
    } else {
      next = multiple ? [...selected, optionValue] : [optionValue];
    }
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };

  useInput(
    (input, key) => {
      if (key.leftArrow) {
        setCursor((c) => moveCursor(options, c, -1));
      } else if (key.rightArrow) {
        setCursor((c) => moveCursor(options, c, 1));
      } else if (key.return || input === ' ') {
        const option = options[cursor];
        if (option && !option.disabled) toggle(option.value);
      }
    },
    { isActive: isFocused },
  );

  return (
    <Text>
      {options.map((option, index) => {
        const off = disabled || option.disabled === true;
        const pressed = selected.includes(option.value);
        const isCursor = isFocused && index === cursor;
        const color = off ? palette.muted : pressed || isCursor ? palette.accent : palette.ink;
        return (
          <Text key={option.value}>
            {index > 0 ? ' ' : ''}
            <Text color={color} inverse={pressed && !off} bold={pressed || isCursor}>
              {`[ ${option.label} ]`}
            </Text>
          </Text>
        );
      })}
    </Text>
  );
}
