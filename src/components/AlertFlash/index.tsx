import { useEffect } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import { useBeat, useTick } from '../../core/beat.js';
import { useTheme } from '../../theme/useTheme.js';

export type AlertFlashVariant = 'emergency' | 'danger' | 'alert';

export interface AlertFlashProps {
  variant?: AlertFlashVariant;
  /** показана или нет; переход в true перезапускает карточку */
  open?: boolean;
  /** большое слово; по умолчанию — имя варианта капсом */
  word?: string;
  /** кандзи на плашках */
  jp?: string;
  /** маленький тег (углы danger, плашка caution у alert) */
  tag?: string;
  /** скорость скролла ленты, слов в секунду; 0 держит слово на месте */
  speed?: number;
  /** marquee повторяет слово по ленте; center ставит его один раз по центру */
  align?: 'marquee' | 'center';
  /** миганий в секунду, не больше 3 */
  rate?: number;
  /** сама закрывается через столько мс; без неё висит, пока open не станет false */
  duration?: number;
  onDone?: () => void;
  /** в ink всё рисуется внутри родителя; флаг глушит только Esc-перехват */
  contained?: boolean;
  /** ширина карточки в символах; по умолчанию — ширина терминала */
  width?: number;
}

const DEFAULTS: Record<AlertFlashVariant, { word: string; jp: string; tag: string; speed: number; rate: number }> = {
  emergency: { word: 'EMERGENCY', jp: '非常事態', tag: 'EMERGENCY', speed: 0.55, rate: 2 },
  danger: { word: 'DANGER', jp: '危険', tag: 'ALERT', speed: 0.18, rate: 2 },
  alert: { word: 'ALERT', jp: '警報', tag: 'CAUTION', speed: 0.3, rate: 1 },
};

export const ALERT_FLASH_MAX_RATE = 3;

const track = (word: string) => `${word.split('').join(' ')}   `;

/** окно шириной width в зацикленную ленту, сдвинутую на off символов влево */
function bandView(unit: string, off: number, width: number): string {
  if (unit === '') return ''.padEnd(width);
  const shift = ((off % unit.length) + unit.length) % unit.length;
  const long = unit.repeat(Math.ceil((width + unit.length) / unit.length) + 1);
  return long.slice(shift, shift + width).padEnd(width);
}

/**
 * Тревожная карточка: огромное слово скроллится через ленту посимвольным
 * сдвигом, оформление (шевроны, кандзи-плашки, угловые теги) мигает полубитом
 * (250 мс, до 3 Гц). prefers-reduced-motion темы гасит и скролл, и строб.
 */
export function AlertFlash({
  variant = 'emergency',
  open = true,
  word,
  jp,
  tag,
  speed,
  align = 'marquee',
  rate,
  duration,
  onDone,
  contained = false,
  width: widthProp,
}: AlertFlashProps) {
  const { palette } = useTheme();
  const { stdout } = useStdout();
  const width = Math.max(10, widthProp ?? (stdout as NodeJS.WriteStream | undefined)?.columns ?? 80);

  const d = DEFAULTS[variant];
  const w = word ?? d.word;
  const j = jp ?? d.jp;
  const tg = tag ?? d.tag;
  const sp = Math.max(0, speed ?? d.speed);
  const hz = Math.min(ALERT_FLASH_MAX_RATE, Math.max(0.2, rate ?? d.rate));

  const beat = useBeat();
  const tick = useTick(250);
  // строб: фаза мигания; 4 Гц полубит, шаг по rate
  const phaseStep = Math.max(1, Math.round(500 / hz / 250));
  const phaseOn = Math.floor(tick / phaseStep) % 2 === 0;

  const centered = align === 'center';
  const unit = track(w);
  const scrollOff = centered || sp === 0 ? 0 : Math.floor(beat * sp * 0.5 * unit.length);
  const band = centered
    ? (() => {
        const text = track(w).trimEnd();
        const left = Math.max(0, Math.floor((width - text.length) / 2));
        return `${' '.repeat(left)}${text}`.slice(0, width).padEnd(width);
      })()
    : bandView(unit, scrollOff, width);

  useEffect(() => {
    if (!open || !duration) return;
    const id = setTimeout(() => onDone?.(), duration);
    return () => clearTimeout(id);
  }, [open, duration, onDone]);

  useInput(
    (_input, key) => {
      if (key.escape) onDone?.();
    },
    { isActive: open && !contained },
  );

  if (!open) return null;

  const plate = `【${j}】`;
  const platesLine = bandView(plate, -Math.floor(tick / 2), width);
  const chevron = '╱'.repeat(width);
  const tapeInward = Array.from({ length: width }, (_, i) => {
    const p = i < width / 2 ? i + tick : i - tick;
    return ((p % 2) + 2) % 2 === 0 ? '◆' : ' ';
  }).join('');

  if (variant === 'emergency') {
    return (
      <Box flexDirection="column" width={width}>
        <Text color={palette.alert} dimColor={!phaseOn}>
          {chevron}
        </Text>
        <Text color={palette.alert}>{platesLine}</Text>
        {phaseOn ? (
          <Text bold backgroundColor={palette.alert} color={palette.bg}>
            {band}
          </Text>
        ) : (
          <Text bold color={palette.accent}>
            {band}
          </Text>
        )}
        <Text color={palette.alert}>{platesLine}</Text>
        <Text color={palette.alert} dimColor={!phaseOn}>
          {chevron}
        </Text>
      </Box>
    );
  }

  if (variant === 'danger') {
    const tagLeft = `[ ${tg} ]`;
    const plateCentered = (() => {
      const left = Math.max(0, Math.floor((width - plate.length) / 2));
      return `${' '.repeat(left)}${plate}`.slice(0, width).padEnd(width);
    })();
    return (
      <Box flexDirection="column" width={width}>
        <Text color={palette.alert} dimColor={!phaseOn}>
          {tagLeft}
        </Text>
        <Text color={palette.alert}>{plateCentered}</Text>
        {phaseOn ? (
          <Text bold backgroundColor={palette.alert} color={palette.bg}>
            {band}
          </Text>
        ) : (
          <Text bold color={palette.alert}>
            {band}
          </Text>
        )}
        <Text color={palette.alert}>{plateCentered}</Text>
        <Box justifyContent="flex-end" width={width}>
          <Text color={palette.alert} dimColor={!phaseOn}>
            {tagLeft}
          </Text>
        </Box>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" width={width}>
      <Text color={palette.accent}>{tapeInward}</Text>
      {phaseOn ? (
        <Text bold backgroundColor={palette.accent} color={palette.bg}>
          {band}
        </Text>
      ) : (
        <Text color={palette.accent}>
          {(() => {
            const bar = `▬▬ [ ${tg} ] ▬▬`;
            const left = Math.max(0, Math.floor((width - bar.length) / 2));
            return `${' '.repeat(left)}${bar}`.slice(0, width).padEnd(width);
          })()}
        </Text>
      )}
      <Text color={palette.accent}>{tapeInward}</Text>
    </Box>
  );
}
