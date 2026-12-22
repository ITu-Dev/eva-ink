import type { ReactNode } from 'react';
import { Box, Text, useInput } from 'ink';
import { FocusScope } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { Frame } from '../../primitives/Frame.js';
import { StatusHint } from '../../primitives/StatusHint.js';
import { OverlayPanel, OverlayTrigger, useOverlayState } from './overlay.js';

export interface DialogProps {
  /** Управляемое состояние открытия. */
  open?: boolean;
  /** Начальное состояние, по умолчанию false. */
  defaultOpen?: boolean;
  /** Вызывается при смене состояния. */
  onOpenChange?: (open: boolean) => void;
  /** Если задан — рендерится кнопка-триггер, открывающая диалог. */
  triggerLabel?: string;
  /** Заголовок окна. */
  title?: string;
  /** Ширина окна в ячейках. */
  width?: number;
  children?: ReactNode;
}

/**
 * Модальный диалог (порт eu-dialog): слой + FocusScope (фон не фокусируется),
 * Esc закрывает, фокус возвращается на триггер.
 */
export function Dialog({
  open,
  defaultOpen,
  onOpenChange,
  triggerLabel,
  title,
  width,
  children,
}: DialogProps) {
  const { palette } = useTheme();
  const overlay = useOverlayState({ open, defaultOpen, onOpenChange });

  useInput(
    (_input, key) => {
      if (key.escape) overlay.close();
    },
    { isActive: overlay.open },
  );

  return (
    <Box flexDirection="column">
      {triggerLabel !== undefined && (
        <OverlayTrigger id={overlay.triggerId} label={triggerLabel} onPress={overlay.show} />
      )}
      {overlay.open && (
        <FocusScope>
          <Box flexDirection="column">
            <OverlayPanel>
              <Frame borderStyle="double" tone="accent" width={width}>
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
