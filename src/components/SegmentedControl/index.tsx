import { useState } from 'react';
import { Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export type SegmentedTone = 'default' | 'mint' | 'alert';

export interface SegmentedControlOption {
  value: string;
  label: string;
  /** Цвет заливки активного сегмента (data-tone оригинала). */
  tone?: SegmentedTone;
  disabled?: boolean;
}

export interface SegmentedControlProps {
  /** Сегменты (SegmentedControlItem оригинала). */
  options: SegmentedControlOption[];
  /** Controlled активный сегмент. */
  value?: string;
  /** Начальный активный сегмент. */
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  /** Тон активного сегмента по умолчанию. */
  tone?: SegmentedTone;
  /** Отключить весь контрол. */
  disabled?: boolean;
  autoFocus?: boolean;
}

function moveIndex(options: SegmentedControlOption[], from: number, delta: number): number {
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
 * Переключатель режимов сегментами: активный — инверсией в цвете тона.
 * ←/→ переключают активный сегмент (disabled пропускаются).
 */
export function SegmentedControl({
  options,
  value,
  defaultValue,
  onValueChange,
  tone = 'default',
  disabled = false,
  autoFocus = false,
}: SegmentedControlProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const [inner, setInner] = useState<string | undefined>(defaultValue);
  const selected = value ?? inner;

  const select = (optionValue: string) => {
    if (value === undefined) setInner(optionValue);
    onValueChange?.(optionValue);
  };

  useInput(
    (_input, key) => {
      if (!key.leftArrow && !key.rightArrow) return;
      const current = options.findIndex((o) => o.value === selected);
      const from = current >= 0 ? current : key.rightArrow ? -1 : 0;
      const option = options[moveIndex(options, from, key.rightArrow ? 1 : -1)];
      if (option && option.value !== selected) select(option.value);
    },
    { isActive: isFocused },
  );

  const toneColor = (t: SegmentedTone) =>
    t === 'mint' ? palette.mint : t === 'alert' ? palette.alert : palette.accent;

  return (
    <Text>
      <Text color={isFocused ? palette.accent : palette.muted}>[</Text>
      {options.map((option, index) => {
        const off = disabled || option.disabled === true;
        const isActive = option.value === selected;
        const color = off ? palette.muted : isActive ? toneColor(option.tone ?? tone) : palette.ink;
        return (
          <Text key={option.value}>
            {index > 0 ? <Text color={palette.muted}>│</Text> : null}
            <Text color={color} inverse={isActive && !off} bold={isActive}>
              {` ${option.label} `}
            </Text>
          </Text>
        );
      })}
      <Text color={isFocused ? palette.accent : palette.muted}>]</Text>
    </Text>
  );
}
