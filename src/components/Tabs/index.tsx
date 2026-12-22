import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import type { ReactNode } from 'react';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface TabsOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** Содержимое панели вкладки (TabsPanel оригинала). */
  content?: ReactNode;
}

export interface TabsProps {
  /** Вкладки (TabsTab оригинала). */
  options: TabsOption[];
  /** Controlled активная вкладка. */
  value?: string;
  /** Начальная активная вкладка. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Отключить весь контрол. */
  disabled?: boolean;
  autoFocus?: boolean;
}

function moveIndex(options: TabsOption[], from: number, delta: number): number {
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
 * Переключатель вкладок: активная — инверсией в accent, в фокусе ряд
 * обрамляется `‹ ›`. ←/→ переключают вкладку (disabled пропускаются),
 * панель активной вкладки рендерится под рядом.
 */
export function Tabs({
  options,
  value,
  defaultValue,
  onValueChange,
  disabled = false,
  autoFocus = false,
}: TabsProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const [inner, setInner] = useState<string | undefined>(defaultValue ?? options[0]?.value);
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

  const activeOption = options.find((o) => o.value === selected);

  return (
    <Box flexDirection="column">
      <Text>
        {isFocused ? <Text color={palette.accent}>‹ </Text> : null}
        {options.map((option, index) => {
          const off = disabled || option.disabled === true;
          const isActive = option.value === selected;
          const color = off ? palette.muted : isActive ? palette.accent : palette.ink;
          return (
            <Text key={option.value}>
              {index > 0 ? ' ' : ''}
              <Text color={color} inverse={isActive && !off} bold={isActive}>
                {` ${option.label} `}
              </Text>
            </Text>
          );
        })}
        {isFocused ? <Text color={palette.accent}> ›</Text> : null}
      </Text>
      {activeOption?.content !== undefined && activeOption?.content !== null ? (
        <Box>{activeOption.content}</Box>
      ) : null}
    </Box>
  );
}
