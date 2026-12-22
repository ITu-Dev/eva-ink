import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import TextInput from 'ink-text-input';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { Frame } from '../../primitives/Frame.js';
import { StatusHint } from '../../primitives/StatusHint.js';

export interface InputProps {
  /** Управляемое значение поля. */
  value?: string;
  /** Начальное значение для неконтролируемого режима. */
  defaultValue?: string;
  /** Вызывается при вводе текста. */
  onValueChange?: (value: string) => void;
  /** Текст-плейсхолдер пустого поля. */
  placeholder?: string;
  /** Отключает поле (фокус и ввод глушатся). */
  disabled?: boolean;
  /** Вызывается по Enter. */
  onSubmit?: (value: string) => void;
  /** Автофокус при монтировании. */
  autoFocus?: boolean;
}

interface FieldProps extends InputProps {
  /** Высота текстовой области в строках (только Textarea). */
  rows?: number;
}

function Field({ value, defaultValue, onValueChange, placeholder, disabled = false, onSubmit, autoFocus, rows }: FieldProps) {
  const { palette } = useTheme();
  const [inner, setInner] = useState(defaultValue ?? '');
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  const setValue = (next: string) => {
    if (!controlled) setInner(next);
    onValueChange?.(next);
  };
  const { isFocused } = useEvaFocus({ autoFocus, isDisabled: disabled });
  const active = isFocused && !disabled;

  // Очистка клавишами (Ctrl+U / Esc), а не кнопкой CLR из оригинала.
  useInput(
    (input, key) => {
      if ((key.ctrl && input === 'u') || key.escape) setValue('');
    },
    { isActive: active },
  );

  return (
    <Box flexDirection="column">
      <Frame tone={active ? 'accent' : 'muted'} borderStyle={active ? 'bold' : 'single'}>
        <Box minHeight={rows} columnGap={1}>
          <Text color={disabled ? palette.muted : palette.accent}>{'>'}</Text>
          {disabled ? (
            <Text color={palette.muted}>{current || placeholder || ' '}</Text>
          ) : (
            <TextInput
              value={current}
              onChange={setValue}
              placeholder={placeholder}
              focus={active}
              onSubmit={onSubmit}
            />
          )}
        </Box>
      </Frame>
      {active && (
        <StatusHint
          items={[
            { key: 'CTRL+U', label: 'очистить' },
            { key: 'ESC', label: 'очистить' },
          ]}
        />
      )}
    </Box>
  );
}

/** Однострочное поле ввода (API оригинального eu-input). */
export function Input(props: InputProps) {
  return <Field {...props} />;
}

export interface TextareaProps extends InputProps {
  /** Высота области в строках, по умолчанию 3. */
  rows?: number;
}

/** Многострочная область: тот же ink-text-input в высокой рамке. */
export function Textarea({ rows = 3, ...props }: TextareaProps) {
  return <Field {...props} rows={rows} />;
}
