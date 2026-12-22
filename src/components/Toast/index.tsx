import { useEffect, useRef, useState } from 'react';
import { Box, Text } from 'ink';
import { BEAT_MS, useTick } from '../../core/beat.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';

export type ToastVariant = 'amber' | 'mint' | 'emergency';
export type ToastRole = 'status' | 'alert';

export interface ToastData {
  /** Уникальный id тоста (ключ списка). */
  id: string;
  /** Текст сообщения, напр. "SYNC EXCEEDS 400%". */
  message: string;
  /** Японский глосс слева, напр. 非常事態. */
  jp?: string;
  /** Тон рамки и глосса, по умолчанию amber. */
  variant?: ToastVariant;
  /** ARIA-роль оригинала; сохраняется в API, на рендер не влияет. */
  role?: ToastRole;
  /** Время жизни в битах (1 бит = 500 мс); 0 — не исчезает. По умолчанию 8. */
  ttl?: number;
}

export interface ToastProps extends Omit<ToastData, 'id'> {
  /** Вызывается по истечении ttl. */
  onDismiss?: () => void;
}

const DEFAULT_TTL = 8;

const variantColor = (palette: EvaPalette, variant: ToastVariant): string => {
  switch (variant) {
    case 'mint':
      return palette.mint;
    case 'emergency':
      return palette.alert;
    default:
      return palette.accent;
  }
};

/**
 * Уведомление-баннер (порт eu-toast). Исчезает по бит-таймеру через ttl
 * тактов; emergency-вариант стробит по битам (гасится reducedMotion темы).
 */
export function Toast({
  message,
  jp,
  variant = 'amber',
  ttl = DEFAULT_TTL,
  onDismiss,
}: ToastProps) {
  const { palette } = useTheme();
  // Таймаут — не анимация: бит тикает даже при reducedMotion.
  const beat = useTick(BEAT_MS, { paused: false });
  // Строб emergency идёт по обычному биту темы (уважает reducedMotion).
  const strobe = useTick(BEAT_MS);
  const startRef = useRef<number | null>(null);
  startRef.current ??= beat;
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!expired && ttl > 0 && beat - (startRef.current ?? beat) >= ttl) {
      setExpired(true);
      onDismiss?.();
    }
  }, [beat, expired, ttl, onDismiss]);

  if (expired) return null;
  const color = variantColor(palette, variant);
  const flash = variant === 'emergency' && strobe % 2 === 1;
  return (
    <Box columnGap={1}>
      <Text color={color}>▌</Text>
      {jp !== undefined && (
        <Text bold color={color} inverse={flash}>
          {jp}
        </Text>
      )}
      <Text color={flash ? color : palette.ink} bold={variant === 'emergency'}>
        {message}
      </Text>
    </Box>
  );
}

export interface ToastStackProps {
  /** Активные тосты. */
  toasts: ToastData[];
  /** Вызывается при авто-закрытии тоста по ttl. */
  onDismiss?: (id: string) => void;
}

/** Колонка тостов, прижатая вправо («в углу» экрана). */
export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;
  return (
    <Box flexDirection="column" alignItems="flex-end">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          jp={toast.jp}
          variant={toast.variant}
          role={toast.role}
          ttl={toast.ttl}
          onDismiss={onDismiss ? () => onDismiss(toast.id) : undefined}
        />
      ))}
    </Box>
  );
}
