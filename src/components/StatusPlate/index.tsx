import type { ReactNode } from 'react';
import { Text } from 'ink';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

export type StatusPlateTone = 'neutral' | 'ok' | 'warn' | 'alert';

export interface StatusPlateProps {
  /** Цвет; alert заливает плашку. */
  tone?: StatusPlateTone;
  /** Основной текст; по умолчанию — слово тона. null скрывает его. */
  label?: ReactNode;
  /** Вторичный текст после label. */
  labelJp?: ReactNode;
  /** Принят ради паритета API (role="status" + aria-live); в терминале игнорируется. */
  live?: boolean;
}

const DEFAULT_LABEL: Record<StatusPlateTone, string> = {
  neutral: 'STANDBY',
  ok: 'NOMINAL',
  warn: 'WARNING',
  alert: 'ALERT',
};

const TONE_COLOR: Record<StatusPlateTone, keyof EvaPalette> = {
  neutral: 'muted',
  ok: 'mint',
  warn: 'accent',
  alert: 'alert',
};

/** Плашка состояния `[ NOMINAL ]`: контур в цвете тона, alert — залитая. */
export function StatusPlate({ tone = 'neutral', label, labelJp }: StatusPlateProps) {
  const { palette } = useTheme();
  const text = label === undefined ? DEFAULT_LABEL[tone] : label;
  const filled = tone === 'alert';
  return (
    <Text color={palette[TONE_COLOR[tone]]} bold={filled} inverse={filled}>
      {'[ '}
      {text}
      {labelJp !== undefined && labelJp !== null ? (
        <Text dimColor={!filled}>
          {text !== undefined && text !== null ? ' ' : ''}
          {labelJp}
        </Text>
      ) : null}
      {' ]'}
    </Text>
  );
}
