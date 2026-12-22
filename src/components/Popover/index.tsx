import type { ReactNode } from 'react';
import { Box, Text, useInput } from 'ink';
import { FocusScope } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { Frame } from '../../primitives/Frame.js';
import { StatusHint } from '../../primitives/StatusHint.js';
import { OverlayPanel, OverlayTrigger, useOverlayState } from '../Dialog/overlay.js';

export interface PopoverProps {
  /** Управляемое состояние открытия. */
  open?: boolean;
  /** Вызывается при смене состояния. */
  onOpenChange?: (open: boolean) => void;
  /** Если задан — рендерится кнопка-триггер, переключающая панель. */
  triggerLabel?: string;
  /** Заголовок панели (PopoverTitle оригинала). */
  title?: string;
  /** Отступ от триггера в px оригинала; в терминале — примерно в строки. */
  sideOffset?: number;
  children?: ReactNode;
}

/**
 * Плавающая панель у триггера (порт eu-popover): слой + FocusScope,
 * Esc закрывает, фокус возвращается на триггер.
 */
export function Popover({
  open,
  onOpenChange,
  triggerLabel,
  title,
  sideOffset = 8,
  children,
}: PopoverProps) {
  const { palette } = useTheme();
  const overlay = useOverlayState({ open, onOpenChange });

  useInput(
    (_input, key) => {
      if (key.escape) overlay.close();
    },
    { isActive: overlay.open },
  );

  // Пиксели оригинала переводятся в строки терминала (~8px на строку).
  const gap = Math.max(0, Math.round(sideOffset / 8));
  return (
    <Box flexDirection="column">
      {triggerLabel !== undefined && (
        <OverlayTrigger id={overlay.triggerId} label={triggerLabel} onPress={overlay.show} />
      )}
      {overlay.open && (
        <FocusScope>
          <Box flexDirection="column" marginTop={gap}>
            <OverlayPanel>
              <Frame borderStyle="single" tone="muted">
                {title !== undefined && (
                  <Text bold color={palette.accent}>
                    {title}
                  </Text>
                )}
                {children}
              </Frame>
            </OverlayPanel>
            <StatusHint items={[{ key: 'ESC', label: 'закрыть' }]} />
          </Box>
        </FocusScope>
      )}
    </Box>
  );
}
