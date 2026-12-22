import type { ReactNode } from 'react';
import { Box, Text, useInput } from 'ink';
import { FocusScope } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { Frame } from '../../primitives/Frame.js';
import { StatusHint } from '../../primitives/StatusHint.js';
import { OverlayPanel, OverlayTrigger, useOverlayState } from '../Dialog/overlay.js';

export type AlertDialogVariant = 'default' | 'emergency';

export interface AlertDialogProps {
  /** Управляемое состояние открытия. */
  open?: boolean;
  /** Начальное состояние, по умолчанию false. */
  defaultOpen?: boolean;
  /** Вызывается при смене состояния. */
  onOpenChange?: (open: boolean) => void;
  /** default — обычная рамка; emergency — alert-рамка и hazard-полоса. */
  variant?: AlertDialogVariant;
  /** Если задан — рендерится кнопка-триггер, открывающая диалог. */
  triggerLabel?: string;
  title?: string;
  /** Пояснение под заголовком (AlertDialogDescription оригинала). */
  description?: string;
  /** Ширина окна в ячейках, по умолчанию 40. */
  width?: number;
  children?: ReactNode;
}

/**
 * Диалог подтверждения разрушительных действий (порт eu-alert-dialog):
 * слой + FocusScope, Esc закрывает, emergency-вариант с hazard-полосой.
 */
export function AlertDialog({
  open,
  defaultOpen,
  onOpenChange,
  variant = 'default',
  triggerLabel,
  title,
  description,
  width = 40,
  children,
}: AlertDialogProps) {
  const { palette } = useTheme();
  const overlay = useOverlayState({ open, defaultOpen, onOpenChange });
  const emergency = variant === 'emergency';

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
              <Frame
                borderStyle={emergency ? 'bold' : 'double'}
                tone={emergency ? 'alert' : 'accent'}
                hazard={emergency}
                width={width}
              >
                {title !== undefined && (
                  <Text bold color={emergency ? palette.alert : palette.accent}>
                    {title}
                  </Text>
                )}
                {description !== undefined && <Text color={palette.muted}>{description}</Text>}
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
