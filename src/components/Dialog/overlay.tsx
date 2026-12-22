import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Text, measureElement, useFocus, useFocusManager, useInput, type DOMElement } from 'ink';
import { useFocusTrapped } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

export interface OverlayStateOptions {
  /** Управляемое состояние открытия. */
  open?: boolean;
  /** Начальное состояние для неконтролируемого режима. */
  defaultOpen?: boolean;
  /** Вызывается при смене состояния. */
  onOpenChange?: (open: boolean) => void;
}

export interface OverlayState {
  open: boolean;
  /** Открыть слой. */
  show: () => void;
  /** Закрыть слой; при наличии триггера фокус возвращается на него. */
  close: () => void;
  /** Стабильный id триггера для возврата фокуса. */
  triggerId: string;
}

/**
 * Общая механика overlay-компонентов (Dialog/AlertDialog/Popover):
 * controlled/uncontrolled open и возврат фокуса на триггер после закрытия.
 * Возврат выполняется эффектом, когда focus-ловушка уже снята и триггер
 * снова активен в FocusManager.
 */
export function useOverlayState({ open, defaultOpen = false, onOpenChange }: OverlayStateOptions): OverlayState {
  const [inner, setInner] = useState(defaultOpen);
  const controlled = open !== undefined;
  const isOpen = controlled ? open : inner;
  const triggerId = useId();
  const { focus } = useFocusManager();
  const trapped = useFocusTrapped();
  const pendingReturn = useRef(false);

  const setOpen = (next: boolean) => {
    if (!controlled) setInner(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!isOpen && !trapped && pendingReturn.current) {
      pendingReturn.current = false;
      focus(triggerId);
    }
  }, [isOpen, trapped, triggerId, focus]);

  return {
    open: isOpen,
    show: () => setOpen(true),
    close: () => {
      pendingReturn.current = true;
      setOpen(false);
    },
    triggerId,
  };
}

export interface OverlayTriggerProps {  /** id из useOverlayState — цель возврата фокуса. */
  id: string;
  label: string;
  onPress: () => void;
}

/**
 * Кнопка-триггер overlay-слоя. Фокусируется по id (нужен возврат фокуса),
 * поэтому использует ink useFocus напрямую; фоновое глушение при активной
 * ловушке повторяет useEvaFocus через useFocusTrapped.
 */
export function OverlayTrigger({ id, label, onPress }: OverlayTriggerProps) {
  const { palette } = useTheme();
  const trapped = useFocusTrapped();
  const { isFocused } = useFocus({ id, isActive: !trapped });
  const active = isFocused && !trapped;
  useInput(
    (input, key) => {
      if (key.return || input === ' ') onPress();
    },
    { isActive: active },
  );
  return (
    <Text color={active ? palette.accent : palette.ink} inverse={active} bold={active}>
      {`[ ${label} ]`}
    </Text>
  );
}

export interface OverlayPanelProps {
  children?: ReactNode;
}

/**
 * Оболочка overlay-панели (Dialog/AlertDialog/Popover): подложка surface под
 * содержимым + символьная тень `▒` справа и `░` снизу (dim) — в потоковом
 * терминале это доступная эмуляция затемнения фона и drop-shadow оригинала.
 * Размер тени снимается measureElement после первого кадра.
 */
export function OverlayPanel({ children }: OverlayPanelProps) {
  const { palette } = useTheme();
  const ref = useRef<DOMElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    const m = measureElement(ref.current);
    setSize((prev) => (prev.w === m.width && prev.h === m.height ? prev : { w: m.width, h: m.height }));
  });
  return (
    <Box flexDirection="column" alignSelf="flex-start">
      <Box flexDirection="row">
        <Box ref={ref} flexDirection="column" backgroundColor={palette.surface}>
          {children}
        </Box>
        {size.h > 1 && (
          <Box flexDirection="column" paddingTop={1}>
            <Text color={palette.muted} dimColor>
              {Array.from({ length: size.h - 1 }, () => '▒').join('\n')}
            </Text>
          </Box>
        )}
      </Box>
      {size.w > 0 && (
        <Text color={palette.muted} dimColor>
          {` ${'░'.repeat(size.w)}`}
        </Text>
      )}
    </Box>
  );
}
