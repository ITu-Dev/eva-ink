import { createContext, useContext, type ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';
import { StatusHint } from '../../primitives/StatusHint.js';

/**
 * Tooltip — терминальная замена Tooltip из ui-sdk (hover в CLI нет):
 * составной API оригинала (Tooltip / TooltipTrigger / TooltipContent),
 * содержимое подсказки рисуется строкой StatusHint под триггером.
 * `delay` и `sideOffset` принимаются для совместимости, но не влияют
 * на рендер — строка видна сразу.
 */

interface TooltipContextValue {
  open: boolean;
}

const TooltipContext = createContext<TooltipContextValue>({ open: true });

export interface TooltipProps {
  /** В оригинале — задержка показа при hover, мс (по умолчанию 300). */
  delay?: number;
  /** Показывать строку-подсказку. По умолчанию true (hover-эквивалент). */
  defaultOpen?: boolean;
  /** Управляемая видимость подсказки. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}

export function Tooltip({ defaultOpen = true, open, children }: TooltipProps) {
  const shown = open ?? defaultOpen;
  return (
    <TooltipContext.Provider value={{ open: shown }}>
      <Box flexDirection="column">{children}</Box>
    </TooltipContext.Provider>
  );
}

export interface TooltipTriggerProps {
  children?: ReactNode;
}

export function TooltipTrigger({ children }: TooltipTriggerProps) {
  // сырой текст ink принимает только внутри <Text>
  return typeof children === 'string' ? <Text>{children}</Text> : <>{children}</>;
}

export interface TooltipContentProps {
  /** Сторона показа в оригинале; в CLI подсказка всегда строкой снизу. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Отступ от триггера в px в оригинале (по умолчанию 8). */
  sideOffset?: number;
  /** Подсказка неймит безтекстовый триггер ("label") или описывает ("description"). */
  type?: 'label' | 'description';
  children?: ReactNode;
}

export function TooltipContent({ children }: TooltipContentProps) {
  const { palette } = useTheme();
  const { open } = useContext(TooltipContext);
  if (!open || children === undefined || children === null) return null;
  if (typeof children === 'string') return <StatusHint text={children} />;
  return <Text color={palette.muted}>{children}</Text>;
}
