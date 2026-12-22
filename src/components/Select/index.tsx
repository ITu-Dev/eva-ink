import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { StatusHint } from '../../primitives/StatusHint.js';

export interface SelectOption {
  value: string;
  /** Отображаемый текст; по умолчанию — value. */
  label?: string;
}

export interface SelectProps {
  /** Управляемое выбранное значение. */
  value?: string | null;
  /** Начальное выбранное значение. */
  defaultValue?: string;
  /** Вызывается при смене выбора. */
  onValueChange?: (value: string | null) => void;
  /** Варианты списка. */
  options: SelectOption[];
  /** Текст триггера, пока ничего не выбрано. */
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

const optionLabel = (option: SelectOption): string => option.label ?? option.value;

/**
 * Раскрывающийся список (порт eu-select): Enter/Space раскрывает,
 * ↑/↓ двигают подсветку, Enter выбирает, Esc закрывает.
 * В закрытом состоянии ←/→ циклически меняют значение.
 */
export function Select({
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder = 'SELECT',
  disabled = false,
  autoFocus = false,
}: SelectProps) {
  const { palette } = useTheme();
  const [inner, setInner] = useState<string | null>(defaultValue ?? null);
  const controlled = value !== undefined;
  const current = controlled ? (value ?? null) : inner;
  const [open, setOpen] = useState(false);
  const currentIndex = options.findIndex((option) => option.value === current);
  const [highlight, setHighlight] = useState(currentIndex >= 0 ? currentIndex : 0);

  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const active = isFocused && !disabled;

  const commit = (next: string | null) => {
    if (!controlled) setInner(next);
    onValueChange?.(next);
  };

  const stepValue = (delta: number) => {
    if (options.length === 0) return;
    const next = (currentIndex + delta + options.length) % options.length;
    commit(options[next]!.value);
  };

  useInput(
    (input, key) => {
      if (!open) {
        if (key.return || input === ' ' || key.downArrow) {
          setHighlight(currentIndex >= 0 ? currentIndex : 0);
          setOpen(true);
        } else if (key.leftArrow) {
          stepValue(-1);
        } else if (key.rightArrow) {
          stepValue(1);
        }
        return;
      }
      if (key.escape) {
        setOpen(false);
      } else if (key.upArrow) {
        setHighlight((prev) => (prev - 1 + options.length) % options.length);
      } else if (key.downArrow) {
        setHighlight((prev) => (prev + 1) % options.length);
      } else if (key.return || input === ' ') {
        const chosen = options[highlight];
        if (chosen) commit(chosen.value);
        setOpen(false);
      }
    },
    { isActive: active },
  );

  const selected = currentIndex >= 0 ? options[currentIndex] : undefined;
  return (
    <Box flexDirection="column">
      <Text
        color={disabled ? palette.muted : active ? palette.accent : palette.ink}
        inverse={active}
        bold={active}
      >
        {`[ ${selected ? optionLabel(selected) : placeholder} ${open ? '▴' : '▾'} ]`}
      </Text>
      {open && active && (
        <Box flexDirection="column" paddingLeft={2}>
          {options.map((option, index) => {
            const lit = index === highlight;
            return (
              <Text key={option.value} color={lit ? palette.accent : palette.ink} bold={lit}>
                {lit ? '▸ ' : '  '}
                {optionLabel(option)}
                {option.value === current ? ' ●' : ''}
              </Text>
            );
          })}
        </Box>
      )}
      {active && (
        <StatusHint
          items={
            open
              ? [
                  { key: '↑↓', label: 'выбор' },
                  { key: 'ENTER', label: 'подтвердить' },
                  { key: 'ESC', label: 'закрыть' },
                ]
              : [
                  { key: '←→', label: 'значение' },
                  { key: 'ENTER', label: 'раскрыть' },
                ]
          }
        />
      )}
    </Box>
  );
}
