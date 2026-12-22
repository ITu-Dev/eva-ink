import { Text, useInput } from 'ink';
import { useEvaFocus } from '../core/focus.js';
import { useTheme } from '../theme/useTheme.js';

export interface KeyButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * Базовый фокусируемый контрол (§6 фокус-контракта): Enter/Space → onPress.
 * Визуал `[ LABEL ]`: фокус — инверсия в accent, disabled — muted.
 */
export function KeyButton({ label, onPress, disabled = false, autoFocus = false }: KeyButtonProps) {
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  useInput(
    (input, key) => {
      if (key.return || input === ' ') onPress?.();
    },
    { isActive: isFocused },
  );
  const active = isFocused && !disabled;
  return (
    <Text color={disabled ? palette.muted : active ? palette.accent : palette.ink} inverse={active} bold={active}>
      {`[ ${label} ]`}
    </Text>
  );
}
