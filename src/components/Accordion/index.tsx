import { createContext, useContext, useState, type ReactNode } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';

interface AccordionContextValue {
  open: string[];
  toggle: (value: string) => void;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

export interface AccordionProps {
  /** Контролируемый список открытых value. */
  value?: string[];
  /** Начальный список открытых value. */
  defaultValue?: string[];
  /** Разрешить несколько открытых панелей сразу. */
  multiple?: boolean;
  /** Вызывается при изменении открытых панелей. */
  onValueChange?: (value: string[]) => void;
  children?: ReactNode;
};

/** Аккордеон: Tab наводит на заголовок, Enter/Space раскрывает панель. */
export function Accordion({
  value,
  defaultValue = [],
  multiple = false,
  onValueChange,
  children,
}: AccordionProps) {
  const [internal, setInternal] = useState<string[]>(defaultValue);
  const open = value ?? internal;
  const toggle = (itemValue: string) => {
    const next = open.includes(itemValue)
      ? open.filter((v) => v !== itemValue)
      : multiple
        ? [...open, itemValue]
        : [itemValue];
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };
  return (
    <AccordionContext.Provider value={{ open, toggle }}>
      <Box flexDirection="column">{children}</Box>
    </AccordionContext.Provider>
  );
}

export interface AccordionItemProps {
  /** Значение панели, участвует в value/defaultValue аккордеона. */
  value: string;
  /** Текст заголовка-триггера. */
  label: ReactNode;
  disabled?: boolean;
  children?: ReactNode;
}

export function AccordionItem({ value, label, disabled = false, children }: AccordionItemProps) {
  const ctx = useContext(AccordionContext);
  // Валидация до хуков: вне Accordion падаем синхронно и сразу.
  if (!ctx) throw new Error('AccordionItem должен рендериться внутри <Accordion>');
  const { palette } = useTheme();
  const { isFocused } = useEvaFocus({ isDisabled: disabled });
  const isOpen = ctx.open.includes(value);
  useInput(
    (input, key) => {
      if (key.return || input === ' ') ctx.toggle(value);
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
