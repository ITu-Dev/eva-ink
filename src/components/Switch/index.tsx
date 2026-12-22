import { useState } from 'react';
import { Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface SwitchProps {
  /** Controlled состояние вкл/выкл. */
  checked?: boolean;
  /** Начальное состояние. */
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Отключить взаимодействие. */
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * Бинарный тумблер: плашка `[ ON ]`/`[ OFF ]`.
 * Enter/Space — переключить, → — включить, ← — выключить.
 */
export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  autoFocus = false,
}: SwitchProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;

  const setOn = (next: boolean) => {
    if (next === on) return;
    if (checked === undefined) setInner(next);
    onCheckedChange?.(next);
  };

  useInput(
    (input, key) => {
      if (key.return || input === ' ') setOn(!on);
      else if (key.rightArrow) setOn(true);
      else if (key.leftArrow) setOn(false);
    },
    { isActive: isFocused },
  );

  const active = isFocused && !disabled;
  const color = disabled ? palette.muted : on ? palette.mint : active ? palette.accent : palette.ink;
  return (
    <Text>
      <Text color={active ? palette.accent : palette.muted}>[</Text>
      <Text color={color} inverse={on && !disabled} bold={on || active}>
        {on ? ' ON ' : ' OFF '}
      </Text>
      <Text color={active ? palette.accent : palette.muted}>]</Text>
    </Text>
  );
}
