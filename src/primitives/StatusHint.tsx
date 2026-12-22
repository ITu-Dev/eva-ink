import { Text } from 'ink';
import { useTheme } from '../theme/useTheme.js';

export interface StatusHintItem {
  /** Клавиша, напр. "ENTER". */
  key: string;
  /** Пояснение действия, напр. "выполнить". */
  label: string;
}

export interface StatusHintProps {
  /** Список доступных клавиш у сфокусированного контрола. */
  items?: StatusHintItem[];
  /** Свободный текст после списка клавиш. */
  text?: string;
}

/**
 * Строка-подсказка под контролом или в статус-баре shell'а.
 * Терминальная замена Tooltip из оригинала (hover в CLI нет).
 */
export function StatusHint({ items = [], text }: StatusHintProps) {
  const { palette } = useTheme();
  if (items.length === 0 && text === undefined) return null;
  return (
    <Text color={palette.muted}>
      {items.map((item, index) => (
        <Text key={`${item.key}-${index}`}>
          <Text bold color={palette.accent}>
            [{item.key}]
          </Text>{' '}
          {item.label}
          {index < items.length - 1 || text !== undefined ? ' · ' : ''}
        </Text>
      ))}
      {text}
    </Text>
  );
}
