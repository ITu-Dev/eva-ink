import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { Frame } from '../../primitives/Frame.js';
import { StatusHint } from '../../primitives/StatusHint.js';
import { groupSpans, Spans } from '../AreaChart/shared.js';

/**
 * LogicFlow — терминальный порт EvaFlow (React Flow на ff.bio):
 * ASCII-граф регистровых стеков и листингов. Узлы — рамки box-drawing,
 * связи — `─│┌┐`, «интрузия» красным (palette.alert). Zoom/drag невозможны
 * в терминале: panning = прокрутка вьюпорта стрелками.
 */

// ---------------------------------------------------------------------------
// Модель данных (совместима с оригиналом)
// ---------------------------------------------------------------------------

export type EvaFlowCellState = 'ok' | 'breach';

export interface EvaFlowCell {
  /** Уникален во всём графе: именует связи и breach-состояние. */
  id: string;
  label?: string;
  state?: EvaFlowCellState;
}

export interface EvaFlowTag {
  at: number;
  label: string;
}

export interface EvaFlowStackNode {
  id: string;
  type: 'stack';
  position: { x: number; y: number };
  name?: string;
  namePosition?: 'top' | 'bottom';
  size?: 'md' | 'lg';
  tags?: EvaFlowTag[];
  cells: EvaFlowCell[];
  banner?: { text: string; sub?: string[] };
  gutterWidth?: number;
  cellWidth?: number;
}

export interface EvaFlowListingSection {
  at: number;
  label: string;
  rows?: string[];
}

export interface EvaFlowListingNode {
  id: string;
  type: 'listing';
  position: { x: number; y: number };
  title?: string;
  lines?: number;
  seed?: number;
  width?: number;
  sections?: EvaFlowListingSection[];
  sideWidth?: number;
  ports?: { id: string; at: number }[];
  state?: EvaFlowCellState;
}

export type EvaFlowNodeSpec = EvaFlowStackNode | EvaFlowListingNode;

export interface EvaFlowLink {
  id: string;
  /** "nodeId.cellId" */
  from: string;
  /** "nodeId.cellId" ("nodeId.portId" для листинга) */
  to: string;
  fromSide?: 'left' | 'right';
  toSide?: 'left' | 'right';
  double?: boolean;
  weight?: 1 | 2 | 3;
}

export interface EvaFlowGraph {
  nodes: EvaFlowNodeSpec[];
  links: EvaFlowLink[];
}

// ---------------------------------------------------------------------------
// PRNG и сгенерированный листинг (порт оригинала)
// ---------------------------------------------------------------------------

/** mulberry32: маленький, быстрый, детерминированный. */
export function evaFlowRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OPS = [
  'mov.l', 'mov.w', 'ldq', 'stq', 'add', 'sub', 'cmp/eq', 'cmp/hs', 'bf', 'bt', 'jsr', 'rts', 'lds',
  'sts.l', 'shll2', 'and', 'or', 'xor', 'tst', 'nop', 'bra', 'mova', 'extu.b', 'dt', 'trapa',
];
const REGS = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r12', 'r14', 'r15', 'pr', 'gbr', 'mach'];
const SYMS = [
  'kq_vect', 'dmactl', 'sync_tab', 'rdbuf', 'irq_mask', 'kst_hdr', 'lp_cnt', 'vbr_base', 'frm_ofs',
  'kio_req', 'sem_wait', 'blk_tbl', 'trc_ptr', 'cfg_word', 'page_lo',
];

function listingLine(rng: () => number): string {
  const r = rng();
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]!;
  if (r < 0.08) return '';
  if (r < 0.16) return `${pick(SYMS)}:`;
  if (r < 0.26) return `  .data.l ${pick(SYMS)}, ${Math.floor(rng() * 0xffff).toString(16).padStart(4, '0')}`;
  if (r < 0.34) return `  ; ${pick(SYMS)} ${pick(['chk', 'save', 'init', 'wait', 'flush'])} ${Math.floor(rng() * 99)}`;
  const op = pick(OPS);
  const a = rng() < 0.3 ? `#${Math.floor(rng() * 64)}` : rng() < 0.5 ? `@(${Math.floor(rng() * 32) * 4},${pick(REGS)})` : pick(REGS);
  const b = rng() < 0.15 ? `${pick(SYMS)}` : pick(REGS);
  const tail = rng() < 0.22 ? `   ${pick(SYMS)}` : '';
  return `  ${op.padEnd(7, ' ')}${a},${b}${tail}`;
}

function makeListing(seed: number, count: number): string[] {
  const rng = evaFlowRng(seed);
  return Array.from({ length: count }, () => listingLine(rng));
}

// ---------------------------------------------------------------------------
// Растр: разреженная канва символов с тонами
// ---------------------------------------------------------------------------

type Tone = keyof EvaPalette;

interface Cell {
  ch: string;
  tone: Tone;
}

type Canvas = Map<string, Cell>;

const key = (row: number, col: number) => `${row}:${col}`;

function put(canvas: Canvas, row: number, col: number, ch: string, tone: Tone): void {
  canvas.set(key(row, col), { ch, tone });
}

function putText(canvas: Canvas, row: number, col: number, text: string, tone: Tone): void {
  for (let i = 0; i < text.length; i += 1) put(canvas, row, col + i, text[i]!, tone);
}

// Пиксели оригинала → ячейки терминала (моноширинная строка ~ 8×16 px).
const PX_PER_COL = 8;
const PX_PER_ROW = 16;
const toCol = (px: number) => Math.round(px / PX_PER_COL);
const toRow = (px: number) => Math.round(px / PX_PER_ROW);

const GEOMETRY = {
  md: { gutter: 34, cell: 70 },
  lg: { gutter: 36, cell: 82 },
} as const;

interface StackGeom {
  col: number;
  cellsRow: number;
  gutterCols: number;
  cellCols: number;
  cells: EvaFlowCell[];
}

interface ListingGeom {
  boxCol: number;
  boxRow: number;
  boxCols: number;
  boxRows: number;
  ports: { id: string; at: number }[];
}

/** Якорь связи: [col, row] на краю ячейки/порта. */
type Anchor = { col: number; row: number };

function drawStack(
  canvas: Canvas,
  spec: EvaFlowStackNode,
  isBreached: (id: string, state?: EvaFlowCellState) => boolean,
): { anchors: Map<string, { left: Anchor; right: Anchor }> } {
  const g = GEOMETRY[spec.size ?? 'md'];
  const gutterCols = Math.max(3, toCol(spec.gutterWidth ?? g.gutter));
  const cellCols = Math.max(4, toCol(spec.cellWidth ?? g.cell));
  const col0 = toCol(spec.position.x);
  const row0 = toRow(spec.position.y);
  const nameTop = spec.namePosition === 'top';
  const cellsRow = row0 + (spec.name && nameTop ? 1 : 0);

  if (spec.name) {
    putText(canvas, nameTop ? row0 : cellsRow + spec.cells.length, col0, `[ ${spec.name} ]`, 'muted');
  }
  for (const tag of spec.tags ?? []) {
    const label = tag.label;
    putText(canvas, cellsRow + tag.at, col0 + Math.max(0, gutterCols - label.length - 1), label, 'muted');
  }
  const cellCol = col0 + gutterCols;
  const anchors = new Map<string, { left: Anchor; right: Anchor }>();
  spec.cells.forEach((cell, i) => {
    const breach = isBreached(cell.id, cell.state);
    const tone: Tone = breach ? 'alert' : 'mint';
    const row = cellsRow + i;
    putText(canvas, row, cellCol, '▓'.repeat(cellCols), tone);
    let right = cellCol + cellCols;
    if (cell.label) {
      putText(canvas, row, right + 1, cell.label, breach ? 'alert' : 'ink');
      right += 1 + cell.label.length;
    }
    anchors.set(cell.id, {
      left: { col: cellCol - 1, row },
      right: { col: right, row },
    });
  });
  if (spec.banner) {
    const brow = cellsRow + spec.cells.length + (spec.name && !nameTop ? 1 : 0) + 1;
    putText(canvas, brow, col0, Array.from(spec.banner.text).join(' '), 'accent');
    spec.banner.sub?.forEach((line, i) => putText(canvas, brow + 1 + i, col0, line, 'muted'));
  }
  return { anchors };
}

function drawListing(
  canvas: Canvas,
  spec: EvaFlowListingNode,
  isBreached: (id: string, state?: EvaFlowCellState) => boolean,
  anyBreached: (ids: string[]) => boolean,
): { anchors: Map<string, { left: Anchor; right: Anchor }>; geom: ListingGeom } {
  const lines = spec.lines ?? 64;
  const sideCols = Math.max(0, toCol(spec.sideWidth ?? 96));
  const boxCols = Math.max(10, toCol(spec.width ?? 220));
  const col0 = toCol(spec.position.x);
  const row0 = toRow(spec.position.y);
  const boxRow = row0 + (spec.title ? 1 : 0);
  const boxCol = col0 + sideCols;
  const breach = isBreached(spec.id, spec.state) || anyBreached((spec.ports ?? []).map((p) => p.id));
  const tone: Tone = breach ? 'alert' : 'muted';
  const textTone: Tone = breach ? 'alert' : 'ink';

  if (spec.title) putText(canvas, row0, boxCol, spec.title, breach ? 'alert' : 'accent');
  for (const s of spec.sections ?? []) {
    putText(canvas, boxRow + s.at, col0, s.label, 'accent');
    s.rows?.forEach((r, i) => putText(canvas, boxRow + s.at + 1 + i, col0, r, 'muted'));
  }
  // Рамка листинга.
  put(canvas, boxRow, boxCol, '┌', tone);
  put(canvas, boxRow, boxCol + boxCols - 1, '┐', tone);
  put(canvas, boxRow + lines + 1, boxCol, '└', tone);
  put(canvas, boxRow + lines + 1, boxCol + boxCols - 1, '┘', tone);
  for (let c = 1; c < boxCols - 1; c += 1) {
    put(canvas, boxRow, boxCol + c, '─', tone);
    put(canvas, boxRow + lines + 1, boxCol + c, '─', tone);
  }
  for (let r = 1; r <= lines; r += 1) {
    put(canvas, boxRow + r, boxCol, '│', tone);
    put(canvas, boxRow + r, boxCol + boxCols - 1, '│', tone);
  }
  const listing = makeListing(spec.seed ?? 11, lines);
  listing.forEach((line, i) => {
    putText(canvas, boxRow + 1 + i, boxCol + 1, line.slice(0, boxCols - 2), textTone);
  });
  const anchors = new Map<string, { left: Anchor; right: Anchor }>();
  for (const p of spec.ports ?? []) {
    const pBreach = isBreached(p.id, undefined);
    const row = boxRow + 1 + p.at;
    put(canvas, row, boxCol, pBreach ? '◆' : '•', pBreach ? 'alert' : 'accent');
    anchors.set(p.id, {
      left: { col: boxCol, row },
      right: { col: boxCol + boxCols - 1, row },
    });
  }
  return {
    anchors,
    geom: { boxCol, boxRow, boxCols, boxRows: lines + 2, ports: spec.ports ?? [] },
  };
}

// ---------------------------------------------------------------------------
// Связи: маршрут «горизонталь–вертикаль–горизонталь»
// ---------------------------------------------------------------------------

const HEAVY = { h: '═', v: '║' };
const LIGHT = { h: '─', v: '│' };

function mergeLineChar(existing: string | undefined, incoming: string): string {
  if (!existing) return incoming;
  if (existing === incoming) return incoming;
  const isH = (c: string) => c === '─' || c === '═';
  const isV = (c: string) => c === '│' || c === '║';
  if (isH(existing) && isV(incoming)) return incoming === '║' ? '╪' : '┼';
  if (isV(existing) && isH(incoming)) return existing === '║' ? '╪' : '┼';
  return incoming;
}

function putLine(canvas: Canvas, row: number, col: number, ch: string, tone: Tone): void {
  const k = key(row, col);
  const prev = canvas.get(k);
  // Узлы важнее линий: не затираем ничего, кроме линий и углов.
  if (prev && !'─│═║┼╪┌┐└┘╔╗╚╝'.includes(prev.ch)) return;
  canvas.set(k, { ch: mergeLineChar(prev?.ch, ch), tone: prev && prev.tone === 'alert' ? 'alert' : tone });
}

function drawLink(canvas: Canvas, from: Anchor, to: Anchor, link: EvaFlowLink, tone: Tone): void {
  const heavy = (link.weight ?? 1) >= 2;
  const { h, v } = heavy ? HEAVY : LIGHT;
  const passes = link.double ? [0, 1] : [0];
  for (const dy of passes) {
    const y1 = from.row + dy;
    const y2 = to.row + dy;
    const x1 = from.col;
    const x2 = to.col;
    if (y1 === y2) {
      const [a, b] = x1 <= x2 ? [x1, x2] : [x2, x1];
      for (let c = a + 1; c < b; c += 1) putLine(canvas, y1, c, h, tone);
      continue;
    }
    const mid = Math.round((x1 + x2) / 2);
    if (x1 === x2) {
      const [a, b] = y1 <= y2 ? [y1, y2] : [y2, y1];
      for (let r = a + 1; r < b; r += 1) putLine(canvas, r, x1, v, tone);
      continue;
    }
    // горизонтали от концов к середине
    const [ha, hb] = x1 <= mid ? [x1, mid] : [mid, x1];
    for (let c = ha + 1; c < hb; c += 1) putLine(canvas, y1, c, h, tone);
    const [hc, hd] = mid <= x2 ? [mid, x2] : [x2, mid];
    for (let c = hc + 1; c < hd; c += 1) putLine(canvas, y2, c, h, tone);
    // вертикаль
    const [va, vb] = y1 <= y2 ? [y1, y2] : [y2, y1];
    for (let r = va + 1; r < vb; r += 1) putLine(canvas, r, mid, v, tone);
    // углы
    const down = y2 > y1;
    const right1 = mid > x1;
    const right2 = x2 > mid;
    const corner1 = down ? (right1 ? '┐' : '┌') : right1 ? '┘' : '└';
    const corner2 = down ? (right2 ? '└' : '┘') : right2 ? '┌' : '┐';
    putLine(canvas, y1, mid, corner1, tone);
    putLine(canvas, y2, mid, corner2, tone);
  }
}

function splitRef(ref: string): [string, string] {
  const i = ref.indexOf('.');
  return i < 0 ? [ref, ref] : [ref.slice(0, ref.indexOf('.')), ref.slice(ref.indexOf('.') + 1)];
}

// ---------------------------------------------------------------------------
// Компонент
// ---------------------------------------------------------------------------

export interface LogicFlowProps {
  graph: EvaFlowGraph;
  /** Управляемый список breached-ячеек/портов. */
  breached?: string[];
  /** Начальные breached-ids для неконтролируемого режима. */
  defaultBreached?: string[];
  /** Совместимость с API оригинала; в CLI ячейки не кликабельны. */
  onBreachedChange?: (ids: string[]) => void;
  /** Стрелки прокручивают вьюпорт. false — статичная картинка. По умолчанию true. */
  interactive?: boolean;
  /** Когда связь краснеет: оба конца пали / хотя бы один / источник. */
  edgeBreach?: 'both' | 'either' | 'source';
  /** Показывать подсказку клавиш под фокусом. По умолчанию = interactive. */
  controls?: boolean;
  /** В оригинале — px; в ink высота вьюпорта: round(height/16) строк. */
  height?: number;
  /** Ширина вьюпорта в ячейках терминала. */
  width?: number;
}

export function LogicFlow({
  graph,
  breached,
  defaultBreached,
  interactive = true,
  edgeBreach = 'both',
  controls,
  height = 560,
  width = 100,
}: LogicFlowProps) {
  const { palette } = useTheme();
  const [inner] = useState<string[]>(defaultBreached ?? []);
  const list = breached ?? inner;
  const breachSet = useMemo(() => {
    const set = new Set(list);
    for (const n of graph.nodes) {
      if (n.type === 'stack') {
        for (const c of n.cells) if (c.state === 'breach') set.add(c.id);
      } else if (n.state === 'breach') {
        set.add(n.id);
      }
    }
    return set;
  }, [list, graph]);

  // Полная канва графа: узлы поверх связей.
  const { canvas, bounds } = useMemo(() => {
    const cv: Canvas = new Map();
    const anchorMap = new Map<string, Map<string, { left: Anchor; right: Anchor }>>();
    const isBreached = (id: string, state?: EvaFlowCellState) => state === 'breach' || breachSet.has(id);
    const anyBreached = (ids: string[]) => ids.some((id) => breachSet.has(id));

    // Первый проход — геометрия (якоря связей) в черновые канвы.
    graph.nodes.forEach((n) => {
      const draft =
        n.type === 'stack'
          ? drawStack(new Map(), n, isBreached)
          : drawListing(new Map(), n, isBreached, anyBreached);
      anchorMap.set(n.id, draft.anchors);
    });

    for (const link of graph.links) {
      const [fn, fc] = splitRef(link.from);
      const [tn, tc] = splitRef(link.to);
      const fa = anchorMap.get(fn)?.get(fc);
      const ta = anchorMap.get(tn)?.get(tc);
      if (!fa || !ta) continue;
      const from = (link.fromSide ?? 'right') === 'right' ? fa.right : fa.left;
      const to = (link.toSide ?? 'left') === 'left' ? ta.left : ta.right;
      const hitA = breachSet.has(fc);
      const hitB = breachSet.has(tc);
      const hot =
        edgeBreach === 'source' ? hitA : edgeBreach === 'either' ? hitA || hitB : hitA && hitB;
      drawLink(cv, from, to, link, hot ? 'alert' : 'mint');
    }

    // Узлы поверх связей.
    graph.nodes.forEach((n) => {
      if (n.type === 'stack') drawStack(cv, n, isBreached);
      else drawListing(cv, n, isBreached, anyBreached);
    });

    let minRow = Infinity;
    let maxRow = -Infinity;
    let minCol = Infinity;
    let maxCol = -Infinity;
    for (const k of cv.keys()) {
      const [r, c] = k.split(':').map(Number) as [number, number];
      if (r < minRow) minRow = r;
      if (r > maxRow) maxRow = r;
      if (c < minCol) minCol = c;
      if (c > maxCol) maxCol = c;
    }
    if (!Number.isFinite(minRow)) {
      minRow = 0;
      maxRow = 0;
      minCol = 0;
      maxCol = 0;
    }
    return { canvas: cv, bounds: { minRow, maxRow, minCol, maxCol } };
  }, [graph, breachSet, edgeBreach]);

  const rows = Math.max(4, Math.round(height / PX_PER_ROW));
  const maxOffX = Math.max(0, bounds.maxCol - bounds.minCol + 2 - width);
  const maxOffY = Math.max(0, bounds.maxRow - bounds.minRow + 2 - rows);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const clampOff = (x: number, y: number) => ({
    x: Math.min(maxOffX, Math.max(0, x)),
    y: Math.min(maxOffY, Math.max(0, y)),
  });

  const { isFocused } = useEvaFocus({ isDisabled: !interactive });
  useInput(
    (_input, k) => {
      if (k.leftArrow) setOff((o) => clampOff(o.x - 4, o.y));
      else if (k.rightArrow) setOff((o) => clampOff(o.x + 4, o.y));
      else if (k.upArrow) setOff((o) => clampOff(o.x, o.y - 2));
      else if (k.downArrow) setOff((o) => clampOff(o.x, o.y + 2));
      else if (_input === 'g') setOff({ x: 0, y: 0 });
    },
    { isActive: isFocused && interactive },
  );

  const showHints = (controls ?? interactive) && isFocused;
  const panned = off.x > 0 || off.y > 0;
  return (
    <Box flexDirection="column">
      <Frame tone={isFocused ? 'accent' : 'muted'} width={width + 2}>
        {Array.from({ length: rows }, (_, r) => {
          const rowIdx = bounds.minRow + off.y + r;
          const cells = Array.from({ length: width }, (_, c) => {
            const cell = canvas.get(key(rowIdx, bounds.minCol + off.x + c));
            return { char: cell?.ch ?? ' ', color: palette[cell?.tone ?? 'muted'] };
          });
          // Клиппинг: контент, продолжающийся за правым краем вьюпорта,
          // не упирается в рамку — последняя ячейка становится «…».
          const beyond = canvas.get(key(rowIdx, bounds.minCol + off.x + width));
          const lastCell = cells[width - 1]!;
          if (beyond && beyond.ch.trim() !== '' && lastCell.char !== ' ') {
            cells[width - 1] = { char: '…', color: lastCell.color };
          }
          return (
            <Text key={r}>
              <Spans spans={groupSpans(cells)} />
            </Text>
          );
        })}
      </Frame>
      {panned && (
        <Text color={palette.muted}>
          {`pan +${off.x},+${off.y} · [g] к началу`}
        </Text>
      )}
      {showHints && <StatusHint items={[{ key: '←→↑↓', label: 'панорама' }, { key: 'g', label: 'к началу' }]} />}
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Интрузия: детерминированное ступенчатое распространение (порт оригинала;
// performance.now/setTimeout вместо window, reducedMotion из темы)
// ---------------------------------------------------------------------------

export interface EvaFlowIntrusionOptions {
  seed?: number;
  origin?: string;
  protect?: string[];
  interval?: number;
  extent?: number;
}

/** Время прохода пакета по связи, 150–250 мс, фиксировано для пары ячеек. */
export function evaFlowLinkTravel(from: string, to: string) {
  let h = 2166136261;
  for (const ch of `${from}>${to}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 150 + ((h >>> 0) % 101);
}

/** План: упорядоченные флипы, паузы и абсолютные времена тактов. */
export function planEvaFlowIntrusion(graph: EvaFlowGraph, opts: EvaFlowIntrusionOptions = {}) {
  const rng = evaFlowRng(opts.seed ?? 4);
  const interval = opts.interval ?? 66;
  const protect = new Set(opts.protect ?? []);
  const owner = new Map<string, string>();
  const order = new Map<string, string[]>();
  for (const n of graph.nodes) {
    if (protect.has(n.id)) continue;
    const ids =
      n.type === 'stack' ? n.cells.map((c) => c.id) : [...(n.ports ?? [])].sort((p, q) => p.at - q.at).map((p) => p.id);
    ids.forEach((c) => owner.set(c, n.id));
    order.set(n.id, ids);
  }
  const links = new Map<string, { to: string; travel: number }[]>();
  for (const l of graph.links) {
    const a = splitRef(l.from)[1];
    const b = splitRef(l.to)[1];
    const travel = evaFlowLinkTravel(a, b);
    links.set(a, [...(links.get(a) ?? []), { to: b, travel }]);
    links.set(b, [...(links.get(b) ?? []), { to: a, travel }]);
  }
  const all = [...owner.keys()];
  const originNode = opts.origin && !owner.has(opts.origin) ? opts.origin : undefined;
  const start =
    opts.origin && owner.has(opts.origin)
      ? opts.origin
      : (() => {
          const cells = all.filter((c) => owner.get(c) === (originNode ?? owner.get(all[0]!)));
          return cells[Math.floor(rng() * cells.length)] ?? all[0]!;
        })();
  const target = Math.max(1, Math.round(all.length * (opts.extent ?? 0.9)));

  const due = new Map<string, number>();
  const hitAt = new Map<string, number>();
  const cascading = new Set<string>();
  const queue: [number, string][] = [];
  const push = (t: number, c: string) => {
    if (!owner.has(c) || hitAt.has(c)) return;
    if ((due.get(c) ?? Infinity) <= t) return;
    due.set(c, t);
    queue.push([t, c]);
  };
  const lead = Math.round(interval * 0.5);
  push(lead, start);
  while (queue.length && hitAt.size < target) {
    queue.sort((p, q) => p[0] - q[0] || (p[1] < q[1] ? -1 : 1));
    const [t, c] = queue.shift()!;
    if (hitAt.has(c) || due.get(c) !== t) continue;
    hitAt.set(c, t);
    for (const l of links.get(c) ?? []) push(t + l.travel, l.to);
    const node = owner.get(c)!;
    if (!cascading.has(node)) {
      cascading.add(node);
      const ids = order.get(node)!;
      let tick = t;
      let lo = ids.indexOf(c);
      let hi = lo;
      while (lo > 0 || hi < ids.length - 1) {
        tick += Math.round(interval * (0.85 + rng() * 0.4));
        const nlo = Math.max(0, lo - 2 - (rng() < 0.5 ? 1 : 0));
        const nhi = Math.min(ids.length - 1, hi + 2 + (rng() < 0.5 ? 1 : 0));
        for (let j = nlo; j < lo; j++) push(tick, ids[j]!);
        for (let j = hi + 1; j <= nhi; j++) push(tick, ids[j]!);
        lo = nlo;
        hi = nhi;
      }
    }
  }
  const flips = [...hitAt].sort((p, q) => p[1] - q[1]);
  const steps: string[][] = [];
  const times: number[] = [];
  for (const [c, t] of flips) {
    if (times.length && t - times[times.length - 1]! < 16) steps[steps.length - 1]!.push(c);
    else {
      steps.push([c]);
      times.push(t);
    }
  }
  const delays = times.map((t, i) => t - (i ? times[i - 1]! : 0));
  return { steps, delays, times };
}

/**
 * Водит распространение по часам процесса. `start()` запускает (при
 * reducedMotion — сразу прыжок в конец), `purge()` сбрасывает.
 */
export function useEvaFlowIntrusion(graph: EvaFlowGraph, opts: EvaFlowIntrusionOptions = {}) {
  const { reducedMotion } = useTheme();
  const { seed, origin, interval, extent } = opts;
  const protectKey = (opts.protect ?? []).join('|');
  const plan = useMemo(
    () => planEvaFlowIntrusion(graph, { seed, origin, interval, extent, protect: protectKey ? protectKey.split('|') : [] }),
    [graph, seed, origin, interval, extent, protectKey],
  );
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const t0 = useRef(0);
  const total = plan.steps.length;
  const active = running && step < total;

  useEffect(() => {
    if (!active) return;
    const wait = Math.max(0, t0.current + plan.times[step]! - Date.now());
    const t = setTimeout(() => {
      const now = Date.now() - t0.current;
      let next = step + 1;
      while (next < total && plan.times[next]! <= now) next++;
      setStep(next);
    }, wait);
    t.unref?.();
    return () => clearTimeout(t);
  }, [active, step, total, plan]);

  const breached = useMemo(() => plan.steps.slice(0, step).flat(), [plan, step]);

  const start = useCallback(() => {
    if (reducedMotion) {
      setStep(total);
      setRunning(false);
      return;
    }
    t0.current = Date.now();
    setStep(0);
    setRunning(true);
  }, [total, reducedMotion]);
  const stop = useCallback(() => setRunning(false), []);
  const purge = useCallback(() => {
    setRunning(false);
    setStep(0);
  }, []);
  const complete = useCallback(() => {
    setRunning(false);
    setStep(total);
  }, [total]);

  return { breached, running: active, step, total, done: step >= total, start, stop, purge, complete };
}

// ---------------------------------------------------------------------------
// Пример: экран из сериала, переподписанный (порт EVA_FLOW_SAMPLE)
// ---------------------------------------------------------------------------

function column(prefix: string, labels: string[]): EvaFlowCell[] {
  return labels.map((label, i) => ({ id: `${prefix}${i}`, label: label || undefined }));
}

export const EVA_FLOW_SAMPLE: EvaFlowGraph = {
  nodes: [
    {
      id: 'main',
      type: 'stack',
      size: 'lg',
      position: { x: -60, y: -40 },
      tags: [
        { at: 0, label: 'A-4' },
        { at: 6, label: 'B-4' },
        { at: 15, label: 'C-4' },
        { at: 17, label: 'D-4' },
        { at: 19, label: 'E-4' },
      ],
      cells: column('m', [
        'pushq', 'pushq 2', '', 'clrw 0', 'rdblk', '', '', '', '',
        'fetch 1', 'pushq', 'mskint', 'lpcnt 3', '', '', '',
        'shfl', 'trap 2', '', '', 'ptr, q', 'movq', 'kbrk',
      ]),
      banner: { text: 'MAIN', sub: ['kmain', 'rv 4', 'op 1.3', 'k4 sys'] },
    },
    {
      id: 'dma',
      type: 'stack',
      position: { x: 236, y: -34 },
      name: 'DMAsys',
      namePosition: 'top',
      tags: [
        { at: 0, label: 'A-2' },
        { at: 3, label: 'B-2' },
        { at: 13, label: 'D-2' },
        { at: 15, label: 'E-2' },
      ],
      cells: column('d', [
        'ldwrd', 'bkslot', '', 'rdwr word', 'bkslot', 'dmaxfr', 'hndler', 'data', 'close', '',
        '', 'stbyte', 'header', '', 'xchg word', 'dmapr',
      ]),
    },
    {
      id: 'sync',
      type: 'stack',
      position: { x: 172, y: 300 },
      name: 'SYNCsys',
      gutterWidth: 40,
      cellWidth: 60,
      tags: [
        { at: 0, label: 'A-3' },
        { at: 6, label: 'B-3' },
        { at: 9, label: 'C-3' },
      ],
      cells: column('s', [
        'popq', 'popl', 'popdq', '', 'wrblk', 'flags', 'wrt-xchg', 'ofs write', 'wrtfl', '',
        '', 'flags', 'end of blk', '', '', 'pushq', 'write', 'jcnt_2', 'popcs', '',
        '', 'jzerr09', 'rts', 'wrt close', 'flags', 'close', '',
      ]),
    },
    {
      id: 'kr',
      type: 'stack',
      position: { x: 448, y: 150 },
      name: 'KRsys',
      tags: [
        { at: 0, label: 'A-1' },
        { at: 6, label: 'B-1' },
        { at: 7, label: 'C-1' },
        { at: 10, label: 'D-1' },
        { at: 12, label: 'E-1' },
      ],
      cells: column('k', [
        'cmpwrd', '', '', 'movl ofs', 'fetch time', '', '', '', '', 'loadq',
        'movxa', 'ldxw', 'movkey', 'movbmp', 'int2b', 'close 1', 'close 2', 'movkey', 'movb 1',
        'int2b', 'close 1', 'cmpwrd', 'restore', 'divq 2',
      ]),
    },
    {
      id: 'qprog',
      type: 'listing',
      position: { x: 650, y: 40 },
      title: 'Q-prog',
      lines: 70,
      seed: 23,
      width: 222,
      sideWidth: 120,
      sections: [
        { at: 0, label: 'regbl_0a', rows: ['jzpara_k_c', "rmbal. 'c'", 'jzpara_wsp', '', 'jzerr_11', 'lochl. 1:', "rmbal. 'q'"] },
        { at: 10, label: 'intsrv_ii', rows: ["rmbal. 'p'", 'jzpara_rs', 'lochl', "rmbal. 'f'", '', '', 'lochl', "rmbal. 's'"] },
        { at: 20, label: 'dmatx_pts', rows: ['lochl', 'lochl', "rmbal. 'k'", 'jzpara_rs', 'lochl', '', '', 'jzpara_rs', "rmbal. 't'", "'n'", 'w_s'] },
        { at: 39, label: 'vectr_1', rows: ["rmbal. 'r'", 'jzpara_i', '', 'jzpara_tag', '', '', 'jzerr_01', 'callrd_spare', 'callget_ntw'] },
      ],
      ports: [
        { id: 'q0', at: 9 },
        { id: 'q1', at: 10 },
        { id: 'q2', at: 37 },
      ],
    },
    {
      id: 'trace',
      type: 'listing',
      position: { x: 990, y: -60 },
      lines: 96,
      seed: 91,
      width: 250,
      sideWidth: 0,
      state: 'breach',
    },
  ],
  links: [
    { id: 'main-dma-a', from: 'main.m2', to: 'dma.d1', weight: 1 },
    { id: 'main-dma-b', from: 'main.m1', to: 'dma.d14', weight: 1 },
    { id: 'main-sync', from: 'main.m20', to: 'sync.s0', weight: 1 },
    { id: 'dma-kr', from: 'dma.d8', to: 'kr.k1', weight: 1 },
    { id: 'sync-kr', from: 'sync.s2', to: 'kr.k10', weight: 1 },
    { id: 'kr-q-a', from: 'kr.k0', to: 'qprog.q0', double: true, weight: 2 },
    { id: 'kr-q-b', from: 'kr.k4', to: 'qprog.q2', weight: 3 },
  ],
};
