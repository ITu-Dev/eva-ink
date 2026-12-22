import { Text, useInput } from 'ink';
import type { ReactNode } from 'react';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

export type ButtonVariant = 'primary' | 'secondary' | 'nominal' | 'emergency' | 'monolith';

export interface ButtonProps {
  /** Визуальный вариант (data-variant оригинала). */
  variant?: ButtonVariant;
  /** Отключить взаимодействие. */
  disabled?: boolean;
  /** Активация по Enter/Space (onClick оригинала). */
  onClick?: () => void;
  autoFocus?: boolean;
  /** Текст кнопки (альтернатива children). */
  label?: string;
  children?: ReactNode;
}

const VARIANT_COLOR: Record<ButtonVariant, keyof EvaPalette> = {
  primary: 'accent',
  secondary: 'ink',
  nominal: 'mint',
  emergency: 'alert',
  monolith: 'ink',
};

/**
 * Кнопка действия: `[ LABEL ]`. Enter/Space → onClick.
 * primary/emergency — залитая плашка accent/alert с тёмным текстом,
 * secondary — контур ink, nominal — контур mint, monolith — сплошная
 * плашка (инверсия всегда). Фокус — инверсия в accent (у плашек — светлый
 * текст); disabled — muted и не получает фокус.
 */
export function Button({
  variant = 'secondary',
  disabled = false,
  onClick,
  autoFocus = false,
  label,
  children,
}: ButtonProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  useInput(
    (input, key) => {
      if (key.return || input === ' ') onClick?.();
    },
    { isActive: isFocused },
  );

  const active = isFocused && !disabled;
  const filled = !disabled && (variant === 'primary' || variant === 'emergency');
  const backgroundColor = filled ? palette[VARIANT_COLOR[variant]] : undefined;
  const color = disabled
    ? palette.muted
    : filled
      ? active
        ? palette.ink
        : palette.bg
      : active
        ? palette.accent
        : palette[VARIANT_COLOR[variant]];
  const inverse = (!filled && active) || (variant === 'monolith' && !disabled);
  return (
    <Text
      color={color}
      backgroundColor={backgroundColor}
      inverse={inverse}
      bold={active || variant === 'primary' || variant === 'emergency'}
    >
      {`[ ${label ?? children} ]`}
    </Text>
  );
}
