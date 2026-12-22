import { useEffect, useMemo, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useBeat, useTick } from '../../core/beat.js';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import { renderStyledRows, type Cell } from '../Waveform/index.js';

/* ---- геометрия оригинала (connectors.tsx): колонки, коды, порядок sweep ---- */

interface Column {
  id: string;
  n: number;
  /** порядок в sweep (слева направо) */
  step: number;
  code: (i: number) => string;
  /** слот плашки BORDER-LINE (занят, бара нет) */
  plateAt?: number;
}

const pad = (n: number, w: number) => String(n).padStart(w, '0');

const COLUMNS: Column[] = [
  { id: 'a', n: 13, step: 0, code: (i) => `R-${pad(301 + i, 4)}` },
  { id: 'b', n: 10, step: 1, code: (i) => `E${13 + i}` },
  { id: 'c', n: 12, step: 2, code: (i) => `F${21 + i}`, plateAt: 6 },
  { id: 'd', n: 8, step: 3, code: (i) => `C${40 + i}` },
  { id: 'e', n: 8, step: 4, code: (i) => `C${48 + i}` },
  { id: 'f', n: 2, step: 5, code: (i) => `MTA-${pad(31 + i, 3)}` },
  { id: 'g', n: 2, step: 5, code: (i) => `MTA-${pad(41 + i, 3)}` },
  { id: 'h', n: 10, step: 6, code: (i) => `KS-${pad(2351 + i, 5)}` },
  { id: 'i', n: 8, step: 7, code: (i) => `KS-${pad(2451 + i, 5)}` },
  { id: 'j', n: 12, step: 8, code: (i) => `G${22 + i}` },
  { id: 'k', n: 12, step: 9, code: (i) => `G${40 + i}` },
];

const COL_STEP = 230;
const ROW_STEP = 16;

interface Bar {
  id: string;
  col: Column;
  index: number;
  code: string;
  delay: number;
}

function barsOf(col: Column): Bar[] {
  const out: Bar[] = [];
  for (let i = 0; i < col.n; i++) {
    if (col.plateAt !== undefined && (i === col.plateAt || i === col.plateAt + 1)) continue;
    out.push({ id: `${col.id}${i}`, col, index: i, code: col.code(i), delay: col.step * COL_STEP + i * ROW_STEP });
  }
  return out;
}

const BARS: Bar[] = COLUMNS.flatMap(barsOf);
const ALL_IDS = BARS.map((b) => b.id);
const LAST_STEP = Math.max(...COLUMNS.map((c) => c.step));
/** весь sweep, мс */
export const CONNECTORS_SWEEP_MS = (LAST_STEP + 1) * COL_STEP + 12 * ROW_STEP + 160;

export const CONNECTORS_TOTAL = BARS.length;

/** Все id в порядке стены: колонка за колонкой слева, внутри — сверху вниз. */
export const CONNECTORS_ORDER: readonly string[] = [...BARS]
  .sort((p, q) => p.col.step - q.col.step || p.index - q.index)
  .map((b) => b.id);
const ORDER_INDEX = new Map(CONNECTORS_ORDER.map((id, n) => [id, n]));

const BAR_BY_ID = new Map(BARS.map((b) => [b.id, b]));

export type ConnectorsLevel = 'standby' | 'contact' | 'critical' | 'berserk';

const where = (test: (col: string, i: number) => boolean) =>
  ALL_IDS.filter((id) => test(id[0]!, Number(id.slice(1))));

/** Какие коннекторы посажены на каждом уровне тревоги. Правый банк — враждебный. */
export function connectorsPreset(level: ConnectorsLevel): string[] {
  if (level === 'standby') return [...ALL_IDS];
  if (level === 'contact')
    return where((c, i) => !(c === 'j' && i >= 8) && !(c === 'k' && i >= 9) && !(c === 'i' && i === 7) && !(c === 'c' && i >= 9));
  if (level === 'critical')
    return where((c, i) => c !== 'j' && c !== 'k' && !(c === 'i' && i >= 4) && !(c === 'c' && i > 6) && !(c === 'g' && i === 1));
  return where((c, i) => c === 'a' || c === 'b' || (c === 'c' && i < 6) || (c === 'd' && i < 3));
}

/* ---- autoplay ---------------------------------------------------------------- */

export interface ConnectorsAutoplayOptions {
  /** остановить цикл и показать target как есть */
  running?: boolean;
  /** время между двумя коннекторами, мс */
  stepMs?: number;
  /** пауза полностью посаженной стены, мс */
  holdMs?: number;
  /** пауза полностью снятой стены, мс */
  severedHoldMs?: number;
}

/**
 * Играет стену сама: снимает коннекторы по одному в порядке стены, держит
 * паузу, сажает обратно в том же порядке и крутит цикл. Возвращает id,
 * посаженные прямо сейчас, — их передают в `value`. Под reducedMotion стоит.
 */
export function useConnectorsAutoplay(
  target: readonly string[],
  { running = true, stepMs = 60, holdMs = 2600, severedHoldMs = 900 }: ConnectorsAutoplayOptions = {},
): string[] {
  const { reducedMotion } = useTheme();
  const active = running && !reducedMotion;
  const tick = useTick(stepMs, { paused: !active });

  return useMemo(() => {
    const seq = [...target].sort((p, q) => (ORDER_INDEX.get(p) ?? 0) - (ORDER_INDEX.get(q) ?? 0));
    if (!active || tick === 0) return seq;
    const n = seq.length;
    const rest = Math.max(1, Math.round(holdMs / stepMs));
    const dark = Math.max(1, Math.round(severedHoldMs / stepMs));
    const at = tick % (rest + n + dark + n);
    if (at < rest) return seq;
    if (at < rest + n) return seq.slice(at - rest + 1);
    if (at < rest + n + dark) return [];
    return seq.slice(0, at - rest - n - dark + 1);
  }, [target, active, tick, stepMs, holdMs, severedHoldMs]);
}

/* ---- component --------------------------------------------------------------- */

export type ConnectorsVariant = 'slab' | 'coupling';

export interface ConnectorsProps {
  /** id посаженных коннекторов; без пропа — неконтролируемый режим */
  value?: string[];
  /** посаженные id при неконтролируемом режиме */
  defaultValue?: string[];
  onValueChange?: (ids: string[]) => void;
  /** смена ключа проигрывает sweep заново */
  sweepKey?: string | number;
  /** проиграть sweep при монтировании */
  sweepOnMount?: boolean;
  /** клавиатурный перебор: ←/→/↑/↓ — курсор, Enter/Space — посадить/снять */
  interactive?: boolean;
  /** slab — одна планка, меняющая цвет; coupling — вилка и розетка */
  variant?: ConnectorsVariant;
  /** accepted for API parity; трассы SVG в терминал не переносятся */
  traces?: boolean;
  /** плашка BORDER-LINE поперёк колонки c */
  borderLine?: boolean;
  /** красные подписи ABSOLUTE-LINE */
  absoluteLines?: boolean;
  /** какой текст печатать: весь, только коды или никакой */
  labels?: 'all' | 'codes' | 'none';
}

const GLYPHS: Record<ConnectorsVariant, { on: string; off: string }> = {
  slab: { on: '═╪═', off: '═> ' },
  coupling: { on: '╞╪╡', off: '> <' },
};

const MAX_ROWS = Math.max(...COLUMNS.map((c) => c.n));

/**
 * Стена нервных коннекторов: колонки планок `═╪═` (посажен, mint) /
 * `═> ` (снят, alert). Sweep при монтировании или смене sweepKey сажает
 * колонки слева направо по тактам (COL_STEP 230 мс); коннектор, тронутый
 * после sweep, мигнёт один такт кадром `═>`.
 */
export function Connectors({
  value,
  defaultValue,
  onValueChange,
  sweepKey = 0,
  sweepOnMount = false,
  interactive = true,
  variant = 'slab',
  traces: _traces,
  borderLine = true,
  absoluteLines = true,
  labels = 'all',
}: ConnectorsProps) {
  const { palette, reducedMotion } = useTheme();
  const [internal, setInternal] = useState<string[]>(() => defaultValue ?? connectorsPreset('critical'));
  const seated = value ?? internal;
  const seatedSet = useMemo(() => new Set(seated), [seated]);

  const [phase, setPhase] = useState<'sweep' | 'done'>(sweepOnMount && !reducedMotion ? 'sweep' : 'done');
  const [lastKey, setLastKey] = useState(sweepKey);
  // тронутые после sweep: id → такт бита, в который переключили
  const [touched, setTouched] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [cursor, setCursor] = useState(0);

  const sweeping = phase === 'sweep';
  const tick = useTick(COL_STEP, { paused: !sweeping });
  const [tickStart, setTickStart] = useState<number | null>(null);
  const beat = useBeat();

  if (lastKey !== sweepKey) {
    setLastKey(sweepKey);
    setTouched(new Map());
    if (reducedMotion) {
      setPhase('done');
    } else {
      setTickStart(null);
      setPhase('sweep');
    }
  }

  const elapsed = sweeping && tickStart !== null ? Math.max(0, (tick - tickStart) * COL_STEP) : 0;
  useEffect(() => {
    if (sweeping && tickStart === null) setTickStart(tick);
    else if (sweeping && elapsed >= CONNECTORS_SWEEP_MS) setPhase('done');
  }, [sweeping, tickStart, tick, elapsed]);

  const { isFocused } = useEvaFocus({ isDisabled: !interactive });
  useInput(
    (input, key) => {
      if (!interactive) return;
      if (key.leftArrow) setCursor((c) => Math.max(0, c - 1));
      else if (key.rightArrow) setCursor((c) => Math.min(CONNECTORS_ORDER.length - 1, c + 1));
      else if (key.upArrow) setCursor((c) => Math.max(0, c - 1));
      else if (key.downArrow) setCursor((c) => Math.min(CONNECTORS_ORDER.length - 1, c + 1));
      else if (key.return || input === ' ') {
        const id = CONNECTORS_ORDER[cursor]!;
        const on = seatedSet.has(id);
        const next = on ? seated.filter((x) => x !== id) : [...seated, id];
        if (value === undefined) setInternal(next);
        setTouched((m) => new Map(m).set(id, beat));
        onValueChange?.(next);
      }
    },
    { isActive: isFocused },
  );

  const glyph = GLYPHS[variant];
  const focusedId = isFocused ? CONNECTORS_ORDER[cursor] : undefined;

  // сетка: колонка = 4 ячейки шириной, строка = слот бара в колонке
  const grid: Cell[][] = [];
  if (labels !== 'none') {
    grid.push(
      COLUMNS.flatMap((c) => {
        const tag = c.id.toUpperCase().padEnd(4).slice(0, 4);
        return [...tag].map((ch) => ({ ch, style: { color: palette.muted, dim: true } }) as Cell);
      }),
    );
  }
  for (let r = 0; r < MAX_ROWS; r++) {
    const row: Cell[] = [];
    for (const col of COLUMNS) {
      const bar = col.n > r && !(col.plateAt !== undefined && (r === col.plateAt || r === col.plateAt + 1))
        ? BAR_BY_ID.get(`${col.id}${r}`)
        : undefined;
      if (!bar) {
        row.push(...[...'    '].map((ch) => ({ ch }) as Cell));
        continue;
      }
      const on = seatedSet.has(bar.id) && (!sweeping || elapsed >= bar.delay);
      const touchBeat = touched.get(bar.id);
      const flicker = !sweeping && touchBeat !== undefined && beat - touchBeat < 1;
      const shownOn = flicker ? false : on;
      const text = shownOn ? glyph.on : glyph.off;
      const focused = focusedId === bar.id;
      const style = focused
        ? { color: palette.bg, bg: on ? palette.mint : palette.alert, bold: true }
        : { color: shownOn ? palette.mint : palette.alert, dim: !shownOn && !flicker };
      row.push(...[...`${text} `].map((ch) => ({ ch, style }) as Cell));
    }
    grid.push(row);
  }

  const seatedNow = ALL_IDS.filter((id) => seatedSet.has(id) && (!sweeping || elapsed >= (BAR_BY_ID.get(id)?.delay ?? 0)));

  return (
    <Box flexDirection="column">
      {renderStyledRows(grid)}
      {borderLine && (
        <Text color={palette.accent}>
          {'─'.repeat(8)}▓ BORDER-LINE ▓{'─'.repeat(8)}
        </Text>
      )}
      {labels === 'all' && (
        <Text color={palette.muted}>
          {`${seatedNow.length}/${CONNECTORS_TOTAL} SEATED`}
          {focusedId ? ` · ${BAR_BY_ID.get(focusedId)?.code} ${seatedSet.has(focusedId) ? 'seated' : 'severed'}` : ''}
          {absoluteLines ? <Text color={palette.alert}> · ABSOLUTE-LINE</Text> : null}
        </Text>
      )}
    </Box>
  );
}
