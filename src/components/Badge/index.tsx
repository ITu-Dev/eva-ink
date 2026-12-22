import type { ReactNode } from 'react';
import { Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

/** Визуальный статус-вариант плашки (data-variant оригинала). */
export type BadgeVariant = 'amber' | 'blue' | 'mint' | 'emergency' | 'red-plate' | 'monolith';

export interface BadgeProps {
  variant?: BadgeVariant;
  children?: ReactNode;
}

const VARIANT_COLOR: Record<BadgeVariant, keyof EvaPalette> = {
  amber: 'accent',
  blue: 'blue',
  mint: 'mint',
  emergency: 'alert',
  'red-plate': 'alert',
  monolith: 'ink',
};

/** Статусная плашка `[ LABEL ]`. red-plate и monolith — залитые (инверсия). */
export function Badge({ variant = 'amber', children }: BadgeProps) {
  const { palette } = useTheme();
  const filled = variant === 'red-plate' || variant === 'monolith';
  return (
    <Text
      color={palette[VARIANT_COLOR[variant]]}
      bold={variant === 'emergency' || filled}
      inverse={filled}
    >
      {`[ ${children} ]`}
    </Text>
  );
}
