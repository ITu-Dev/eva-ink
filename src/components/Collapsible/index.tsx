import { useState, type ReactNode } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface CollapsibleProps {
  /** Контролируемое состояние. */
  open?: boolean;
  /** Начальное состояние. */
  defaultOpen?: boolean;
  /** Вызывается при смене состояния. */
  onOpenChange?: (open: boolean) => void;
  /** Текст триггера. */
  label: ReactNode;
  disabled?: boolean;
  children?: ReactNode;
}

/** Раскрывающийся блок: Tab наводит на триггер, Enter/Space переключает. */
export function Collapsible({
  open,
  defaultOpen = false,
  onOpenChange,
  label,
  disabled = false,
  children,
}: CollapsibleProps) {
  const { palette } = useTheme();
  const [internal, setInternal] = useState(defaultOpen);
  const isOpen = open ?? internal;
  const { isFocused } = useEvaFocus({ isDisabled: disabled });
  useInput(
    (input, key) => {
      if (!key.return && input !== ' ') return;
      const next = !isOpen;
      if (open === undefined) setInternal(next);
      onOpenChange?.(next);
    },
    { isActive: isFocused && !disabled },
  );
  const active = isFocused && !disabled;
  return (
    <Box flexDirection="column">
      <Text
        color={disabled ? palette.muted : active ? palette.accent : palette.ink}
        bold={active}
        inverse={active}
      >
        {`${isOpen ? '▼' : '▶'} `}
        {label}
      </Text>
      {isOpen ? (
        <Box flexDirection="column" paddingLeft={2}>
          {children}
        </Box>
      ) : null}
    </Box>
  );
}
