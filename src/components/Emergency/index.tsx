import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Box, Text, useInput, useStdin, useStdout } from 'ink';
import { useBeat, useTick } from '../../core/beat.js';
import { useTheme } from '../../theme/useTheme.js';
import { renderStyledRows, type Cell } from '../Waveform/index.js';

export type EmergencyFrom = 'scatter' | 'right' | 'left' | 'center';
export type EmergencyPulse = 'strobe' | 'steady' | 'breathe' | 'blink';

export interface EmergencyProps {
  /** показан ли захват экрана */
  open: boolean;
  /** зовётся при Escape или ACKNOWLEDGE (только когда dismissible) */
  onOpenChange: (open: boolean) => void;
  /** слово на плитках и в доке */
  label?: string;
  /** короткое сообщение оператору в доке */
  message?: ReactNode;
  /** код инцидента в доке, напр. "K4-ALM-0712" */
  code?: string;
  /** Escape и ENTER/ACKNOWLEDGE закрывают; false — закрывает только родитель */
  dismissible?: boolean;
  onAcknowledge?: () => void;
  /** терминальный звонок \a при открытии (замена sfx оригинала); по умолчанию выкл */
  bell?: boolean;
  /** seed джиттера зажигания */
  seed?: number;
  /** как заполняется стена: россыпь, со стороны или из центра */
  from?: EmergencyFrom;
  /** что делает заполненная стена */
  pulse?: EmergencyPulse;
  /** время заполнения стены, мс */
  igniteMs?: number;
  /** ширина/высота стены в ячейках; по умолчанию — размер терминала */
  width?: number;
  height?: number;
}

const IGNITE_MS = 2800;
const SETTLE_MS = 240;
/** суб-битовый тик зажигания: волна идёт плавным кольцом, а не кусками по биту 500 мс */
const IGNITE_TICK_MS = 100;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Tile {
  col: number;
  row: number;
  /** мс от открытия до зажигания */
  delay: number;
  /** изначально горящие «немногие на чёрном» */
  lit: boolean;
}

/** Порядок зажигания: кластеры из seeded PRNG — каждый раз одна и та же тревога. */
function layoutWall(cols: number, rows: number, seed: number, from: EmergencyFrom, ignite: number): Tile[] {
  const rand = mulberry32(seed);
  const tiles: Tile[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tiles.push({ col: c, row: r, delay: 0, lit: rand() < 0.3 });
    }
  }
  const seeds = Array.from({ length: 7 }, () => [rand(), rand()] as const);
  const aspect = rows / cols;
  const score = tiles.map((t) => {
    const nx = cols > 1 ? t.col / (cols - 1) : 0;
    const ny = rows > 1 ? t.row / (rows - 1) : 0;
    if (from === 'scatter') {
      const d = Math.min(...seeds.map(([sx, sy]) => Math.hypot(nx - sx, (ny - sy) * aspect)));
      return d * 2.4 + rand() * 0.35;
    }
    const along =
      from === 'left' ? nx : from === 'center' ? Math.hypot(nx - 0.5, (ny - 0.5) * 0.7) * 1.6 : 1 - nx;
    return along + ny * 0.12 + rand() * 0.22;
  });
  const order = tiles.map((_, i) => i).sort((a, b) => score[a]! - score[b]!);
  const n = order.length;
  order.forEach((ti, rank) => {
    tiles[ti]!.delay = Math.round(ignite * Math.pow(n > 1 ? rank / (n - 1) : 0, 0.62));
  });
  return tiles;
}

/**
 * Полноэкранный тревожный захват: плотная сотовая стена `⬡` (шаг 2 колонки,
 * чётные строки сдвинуты на полшага), зажигающаяся по seeded-расписанию
 * (scatter/right/left/center), затем пульс всей стены (strobe — инверсия
 * фона плиток по биту, 2 Гц). По центру поля — крупное стробящее слово с
 * трекингом. Док внизу: кандзи, заголовок, код, сообщение и подсказка клавиш.
 */
export function Emergency({
  open,
  onOpenChange,
  label = 'EMERGENCY',
  message,
  code,
  dismissible = true,
  onAcknowledge,
  bell = false,
  seed = 1995,
  from = 'scatter',
  pulse = 'strobe',
  igniteMs = IGNITE_MS,
  width: widthProp,
  height: heightProp,
}: EmergencyProps) {
  const { palette, reducedMotion } = useTheme();
  const { stdout } = useStdout();
  const { isRawModeSupported } = useStdin();
  const tty = stdout as NodeJS.WriteStream | undefined;
  const width = Math.max(12, widthProp ?? tty?.columns ?? 80);
  // плотная сота: шаг 2 колонки, чётные строки сдвинуты на полшага
  const cols = Math.max(4, Math.floor(width / 2));
  const rows = Math.max(2, heightProp ?? Math.max(3, (tty?.rows ?? 24) - 8));
  const ignite = Math.max(0, igniteMs);

  const beat = useBeat({ paused: !open || reducedMotion });
  const igniteTick = useTick(IGNITE_TICK_MS, { paused: !open || reducedMotion });
  // детерминированный старт: фазу считаем от кадра открытия, а не от глобального
  // счётчика тиков — иначе первый кадр рендерит случайное/половинчатое состояние
  const [startTick, setStartTick] = useState<number | null>(null);
  if (open && !reducedMotion && startTick === null) setStartTick(igniteTick);
  if ((!open || reducedMotion) && startTick !== null) setStartTick(null);
  const elapsed = reducedMotion
    ? Number.POSITIVE_INFINITY
    : Math.max(0, igniteTick - (startTick ?? igniteTick)) * IGNITE_TICK_MS;
  const settled = elapsed > ignite + SETTLE_MS;

  const tiles = useMemo(() => layoutWall(cols, rows, seed, from, ignite), [cols, rows, seed, from, ignite]);

  useEffect(() => {
    if (open && bell) stdout?.write('\a');
  }, [open, bell, stdout]);

  useInput(
    (_input, key) => {
      if (!dismissible) return;
      if (key.escape) onOpenChange(false);
      if (key.return) {
        onAcknowledge?.();
        onOpenChange(false);
      }
    },
    { isActive: open && isRawModeSupported },
  );

  if (!open) return null;

  // пульс заполненной стены; strobe/blink режут всю стену в dark-with-edges
  let litNow = true;
  let breatheDim = false;
  if (settled) {
    if (pulse === 'strobe') litNow = beat % 2 === 0;
    else if (pulse === 'blink') litNow = (beat * 500) % 800 < 400;
    else if (pulse === 'breathe') breatheDim = Math.floor(beat / 2) % 2 === 1;
  }
  const strobing = pulse === 'strobe' || pulse === 'blink';

  const grid: Cell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: width }, () => ({ ch: ' ' }) as Cell),
  );
  for (const t of tiles) {
    const x = t.col * 2 + (t.row % 2);
    const y = t.row;
    if (x >= width) continue;
    const ignited = t.lit || elapsed >= t.delay;
    if (!ignited) continue;
    const cell: Cell = !litNow
      ? { ch: '⬡', style: { color: palette.alertLift, dim: true } }
      : strobing
        ? // вспышка инверсией: тёмный сот на залитом alert-фоне
          { ch: '⬡', style: { color: palette.bg, bg: palette.alert, bold: true } }
        : { ch: '⬡', style: { color: palette.alert, bold: !breatheDim, dim: breatheDim } };
    grid[y]![x] = cell;
  }

  // крупное слово с трекингом по центру поля; в стробе вспыхивает inverse-фоном
  const word = label
    .toUpperCase()
    .split('')
    .join(' ')
    .slice(0, width);
  if (word !== '') {
    const wordRow = Math.floor(rows / 2);
    const wordX = Math.max(0, Math.floor((width - word.length) / 2));
    const wordStyle =
      settled && strobing
        ? litNow
          ? { color: palette.ink, bg: palette.alert, bold: true }
          : { color: palette.alertLift, dim: true }
        : { color: palette.ink, bg: palette.alertLift, bold: true };
    [...word].forEach((ch, i) => {
      const x = wordX + i;
      if (x >= width) return;
      // пробелы трекинга тоже перекрывают стену — иначе соты просвечивают между буквами
      grid[wordRow]![x] = { ch, style: wordStyle };
    });
  }

  return (
    <Box flexDirection="column" width={width}>
      {renderStyledRows(grid)}
      <Box flexDirection="column" borderStyle="single" borderColor={palette.alert} paddingX={1} width={width}>
        <Text>
          <Text color={palette.alert}>非常事態</Text>{' '}
          <Text bold color={palette.ink}>
            {label}
          </Text>
          {code ? <Text color={palette.muted}> {code}</Text> : null}
        </Text>
        {message ? <Text color={palette.ink}>{message}</Text> : null}
        {dismissible ? (
          <Text color={palette.muted}>
            <Text bold color={palette.accent}>
              [ ENTER ]
            </Text>{' '}
            ACKNOWLEDGE ·{' '}
            <Text bold color={palette.accent}>
              [ ESC ]
            </Text>{' '}
            DISMISS
          </Text>
        ) : null}
      </Box>
    </Box>
  );
}
