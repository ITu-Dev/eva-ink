import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

/** Цвет и hazard-оформление (data-variant оригинала). */
export type AlertVariant = 'nominal' | 'warning' | 'emergency';

export interface AlertProps {
  variant?: AlertVariant;
  /** Принят ради паритета API (ARIA live region); в терминале игнорируется. */
  role?: 'status' | 'alert';
  /** Заголовок баннера. */
  title?: ReactNode;
  /** Японский глосс перед заголовком; по умолчанию — слово варианта. */
  titleJp?: ReactNode;
  children?: ReactNode;
}

const VARIANT_COLOR: Record<AlertVariant, keyof EvaPalette> = {
  nominal: 'mint',
  warning: 'accent',
  emergency: 'alert',
};

const VARIANT_JP: Record<AlertVariant, string> = {
  nominal: '通常待機',
  warning: '警戒態勢',
  emergency: '非常事態',
};

/** Баннер состояния/тревоги: рамка в цвете варианта, emergency — жирная
 *  с подложкой alertLift под телом. */
export function Alert({ variant = 'warning', title, titleJp, children }: AlertProps) {
  const { palette } = useTheme();
  const color = palette[VARIANT_COLOR[variant]];
  const jp = titleJp === undefined ? VARIANT_JP[variant] : titleJp;
  return (
    <Box
      borderStyle={variant === 'emergency' ? 'bold' : 'single'}
      borderColor={color}
      backgroundColor={variant === 'emergency' ? palette.alertLift : undefined}
      flexDirection="column"
      paddingX={1}
    >
      {title !== undefined && title !== null ? (
        <Text>
          {jp !== null ? <Text color={color}>{`${jp} `}</Text> : null}
          <Text bold color={color}>
            {title}
          </Text>
        </Text>
      ) : null}
      {children !== undefined && children !== null ? (
        <Text color={palette.ink}>{children}</Text>
      ) : null}
    </Box>
  );
}
