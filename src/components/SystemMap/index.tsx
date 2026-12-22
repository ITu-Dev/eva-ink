import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useBeat } from '../../core/beat.js';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { StatusHint } from '../../primitives/StatusHint.js';
import { groupSpans, Spans } from '../AreaChart/shared.js';

/**
 * SystemMap — терминальный порт EvaSystemMap: экран решений трёх компьютеров.
 * Плиты — рамки со скошенными углами, связи — бары `─│╱╲`, разрыв — два
 * обрубка с косыми концами, offline — пунктир. Раскладка (triad/clusters/ring)
 * — порт чистой геометрии оригинала; px переводятся в ячейки 7×14.
 * Пакеты на живых барах и фликер статуса шагают по биту (70 мс × бит оригинала
 * заменён битом пакета). Выбор узла — ←/→ + Enter.
 */

/* ---- публичные типы (совместимы с оригиналом) ---------------------------- */
export type SystemMapStatus = 'ok' | 'warn' | 'fail' | 'offline' | 'idle';
export type SystemMapVerdict = 'approve' | 'reject' | 'pending';
export type SystemMapLayout = 'auto' | 'triad' | 'clusters' | 'ring';
export type SystemMapAlert = 'standby' | 'contact' | 'critical' | 'berserk';

export interface SystemMapNode {
  id: string;
  label: string;
  code?: string;
  kind?: string;
  status?: SystemMapStatus;
  verdict?: SystemMapVerdict;
  group?: string;
  hub?: boolean;
  value?: string;
  meta?: string[];
}

export interface SystemMapLink {
  from: string;
  to: string;
  status?: SystemMapStatus;
  label?: string;
  weight?: 1 | 2 | 3;
}

export interface SystemMapGroup {
  id: string;
  label: string;
  code?: string;
}

export interface SystemMapPlate {
  code?: string;
  lines?: string[];
  title?: string;
  result?: { label: string; tone?: SystemMapStatus };
}

export interface EvaSystemMapData {
  nodes: SystemMapNode[];
  links?: SystemMapLink[];
  groups?: SystemMapGroup[];
  center?: string;
  plate?: SystemMapPlate;
  layout?: SystemMapLayout;
}

export interface SystemMapProps extends EvaSystemMapData {
  selected?: string | null;
  defaultSelected?: string | null;
  onSelect?: (node: SystemMapNode | null) => void;
  compact?: boolean;
  /** Пакеты на барах и фликер статуса (по умолчанию true). */
  animate?: boolean;
  /** Совместимость с API оригинала; в CLI карта не масштабируется. */
  minScale?: number;
  /** Ширина отрисовки в ячейках терминала (геометрия px сжимается под неё). */
  width?: number;
}

/* ---- геометрия (порт оригинала, DOM-free) --------------------------------- */
type Corner = 'tl' | 'tr' | 'br' | 'bl';
type Pt = { x: number; y: number };

type Placed = {
  node: SystemMapNode;
  status: SystemMapStatus;
  x: number;
  y: number;
  w: number;
  h: number;
  cuts: Corner[];
  core: boolean;
  verdictSide?: 'left' | 'right';
};

type GroupFrame = { id: string; label: string; x: number; y: number; w: number; h: number };

type Layout = {
  kind: Exclude<SystemMapLayout, 'auto'>;
  vb: { x: number; y: number; w: number; h: number };
  placed: Placed[];
  frames: GroupFrame[];
  fileMax: number;
};

function facing(dx: number, dy: number): Corner[] {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < 1e-6 && ay < 1e-6) return ['br'];
  if (ay > ax * 2.2) return dy > 0 ? ['bl', 'br'] : ['tl', 'tr'];
  if (ax > ay * 2.2) return dx > 0 ? ['tr', 'br'] : ['tl', 'bl'];
  if (dx > 0) return dy > 0 ? ['br'] : ['tr'];
  return dy > 0 ? ['bl'] : ['tl'];
}

function exitPoint(p: Placed, to: Pt): Pt {
  const dx = to.x - p.x;
  const dy = to.y - p.y;
  const tx = Math.abs(dx) > 1e-6 ? p.w / 2 / Math.abs(dx) : Infinity;
  const ty = Math.abs(dy) > 1e-6 ? p.h / 2 / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty, 1);
  return { x: p.x + dx * t, y: p.y + dy * t };
}

type BoxBounds = { l: number; t: number; r: number; b: number };
const boxOf = (p: { x: number; y: number; w: number; h: number }, pad = 0): BoxBounds => ({
  l: p.x - p.w / 2 - pad,
  t: p.y - p.h / 2 - pad,
  r: p.x + p.w / 2 + pad,
  b: p.y + p.h / 2 + pad,
});
const overlaps = (a: BoxBounds, b: BoxBounds) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const unionBox = (bs: BoxBounds[]): BoxBounds =>
  bs.reduce(
    (u, b) => ({ l: Math.min(u.l, b.l), t: Math.min(u.t, b.t), r: Math.max(u.r, b.r), b: Math.max(u.b, b.b) }),
    { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity },
  );

function resolveLayout(data: EvaSystemMapData): Exclude<SystemMapLayout, 'auto'> {
  if (data.layout && data.layout !== 'auto') return data.layout;
  const outer = data.nodes.filter((n) => n.id !== data.center);
  if (outer.length === 3 && outer.every((n) => !n.group)) return 'triad';
  if (outer.some((n) => n.group)) return 'clusters';
  return 'ring';
}

function layoutTriad(data: EvaSystemMapData, compact: boolean): Layout {
  const W = 720;
  const H = compact ? 244 : 400;
  const outer = data.nodes.filter((n) => n.id !== data.center).slice(0, 3);
  const core = data.nodes.find((n) => n.id === data.center);
  const cx = W / 2;
  const coreY = H * (compact ? 0.585 : 0.565);
  const lowY = H * (compact ? 0.775 : 0.76);
  const lowH = H * (compact ? 0.38 : 0.34);
  const topH = H * (compact ? 0.41 : 0.37);
  const topY = H * (compact ? 0.235 : 0.245);
  const slabW = W * 0.28;
  const lowX = W * 0.205;
  const slots: { x: number; y: number; w: number; h: number; cuts: Corner[]; side: 'left' | 'right' }[] = [
    { x: W - lowX, y: lowY, w: slabW, h: lowH, cuts: ['tl'], side: 'right' },
    { x: cx, y: topY, w: W * 0.33, h: topH, cuts: ['bl', 'br'], side: 'right' },
    { x: lowX, y: lowY, w: slabW, h: lowH, cuts: ['tr'], side: 'left' },
  ];
  const placed: Placed[] = outer.map((node, i) => {
    const s = slots[i]!;
    return { node, status: node.status ?? 'ok', x: s.x, y: s.y, w: s.w, h: s.h, cuts: s.cuts, core: false, verdictSide: s.side };
  });
  if (core) {
    placed.push({
      node: core,
      status: core.status ?? 'ok',
      x: cx,
      y: coreY,
      w: W * 0.17,
      h: compact ? 30 : 38,
      cuts: [],
      core: true,
    });
  }
  return {
    kind: 'triad',
    vb: { x: 0, y: 0, w: W, h: H },
    placed,
    frames: [],
    fileMax: compact ? 3 : 5,
  };
}

function slabSize(count: number) {
  if (count <= 12) return { w: 96, h: 40 };
  if (count <= 24) return { w: 84, h: 34 };
  return { w: 74, h: 30 };
}

/** члены группы на эллипсе вокруг хаба, дуга открыта от `away` */
function ringPts(hub: Pt & { w: number; h: number }, count: number, size: { w: number; h: number }, around: number, span: number): Pt[] {
  if (count === 0) return [];
  const angles = (r: number) =>
    Array.from({ length: count }, (_, i) =>
      count === 1 ? around : around - span / 2 + (span * i) / (span >= Math.PI * 1.99 ? count : count - 1),
    ).map((a) => ({ x: hub.x + Math.cos(a) * r * 1.35, y: hub.y + Math.sin(a) * r * 0.78 }));
  const hubBox = boxOf(hub, 10);
  for (let r = Math.max(hub.h, size.h) + 20; r < 900; r += 4) {
    const pts = angles(r);
    const boxes = pts.map((p) => boxOf({ ...p, ...size }, 6));
    let ok = boxes.every((b) => !overlaps(b, hubBox));
    for (let i = 0; ok && i < boxes.length; i += 1)
      for (let j = i + 1; ok && j < boxes.length; j += 1) if (overlaps(boxes[i]!, boxes[j]!)) ok = false;
    if (ok) return pts;
  }
  return angles(900);
}

function layoutClusters(data: EvaSystemMapData, compact: boolean, mode: 'clusters' | 'ring'): Layout {
  const core = data.nodes.find((n) => n.id === data.center);
  const outer = data.nodes.filter((n) => n.id !== data.center);
  const size = slabSize(outer.length);
  const hubSize = { w: Math.round(size.w * 1.22), h: Math.round(size.h * 1.22) };
  const coreBox = core ? { x: 0, y: 0, w: Math.max(150, core.label.length * 13 + 40), h: 44 } : null;
  const placed: Placed[] = [];
  const frames: GroupFrame[] = [];

  const mk = (node: SystemMapNode, p: Pt, s: { w: number; h: number }, toward: Pt): Placed => ({
    node,
    status: node.status ?? 'ok',
    x: p.x,
    y: p.y,
    w: s.w,
    h: s.h,
    cuts: facing(toward.x - p.x, toward.y - p.y),
    core: false,
  });

  if (mode === 'ring') {
    const centre = { x: 0, y: 0, w: coreBox?.w ?? 20, h: coreBox?.h ?? 20 };
    const pts = ringPts(centre, outer.length, size, -Math.PI / 2, Math.PI * 2);
    outer.forEach((n, i) => placed.push(mk(n, pts[i]!, size, { x: 0, y: 0 })));
  } else {
    const ids: string[] = [];
    for (const g of data.groups ?? []) ids.push(g.id);
    for (const n of outer) if (n.group && !ids.includes(n.group)) ids.push(n.group);
    const UNGROUPED = '\u0000';
    if (outer.some((n) => !n.group)) ids.push(UNGROUPED);
    const G = ids.length;
    const start = -Math.PI / 2 + (G % 2 === 0 ? Math.PI / G : 0);

    type Built = { id: string; dir: number; items: { node: SystemMapNode; p: Pt; hub: boolean }[]; box: BoxBounds };
    const built: Built[] = ids.map((gid, gi) => {
      const members = outer.filter((n) => (gid === UNGROUPED ? !n.group : n.group === gid));
      const hubNode = gid === UNGROUPED ? undefined : (members.find((n) => n.hub) ?? members[0]);
      const rest = members.filter((n) => n !== hubNode);
      const dir = G === 1 && !core ? -Math.PI / 2 : start + (gi * Math.PI * 2) / G;
      const hubP = { x: 0, y: 0, w: hubNode ? hubSize.w : 8, h: hubNode ? hubSize.h : 8 };
      const span = G === 1 && !core ? Math.PI * 2 : Math.min(Math.PI * 1.6, Math.max(0, rest.length - 1) * 0.62);
      const pts = ringPts(hubP, rest.length, size, dir, span);
      const items = [
        ...(hubNode ? [{ node: hubNode, p: { x: 0, y: 0 }, hub: true }] : []),
        ...rest.map((node, i) => ({ node, p: pts[i]!, hub: false })),
      ];
      const box = unionBox(items.map((it) => boxOf({ ...it.p, ...(it.hub ? hubSize : size) }, 10)));
      return { id: gid, dir, items, box };
    });

    const shifted = (b: Built, d: number) => {
      const ox = Math.cos(b.dir) * d * 1.45;
      const oy = Math.sin(b.dir) * d;
      return { ox, oy, box: { l: b.box.l + ox, r: b.box.r + ox, t: b.box.t + oy, b: b.box.b + oy } };
    };
    const coreHit = coreBox ? boxOf(coreBox, 26) : null;
    let d = G === 1 && !core ? 0 : 40;
    for (; d < 2000; d += 6) {
      const bs = built.map((b) => shifted(b, d).box);
      const pad = (x: BoxBounds): BoxBounds => ({ l: x.l - 14, t: x.t - 22, r: x.r + 14, b: x.b + 14 });
      let ok = !coreHit || bs.every((b) => !overlaps(pad(b), coreHit));
      for (let i = 0; ok && i < bs.length; i += 1)
        for (let j = i + 1; ok && j < bs.length; j += 1) if (overlaps(pad(bs[i]!), pad(bs[j]!))) ok = false;
      if (ok) break;
    }
    for (const b of built) {
      const { ox, oy, box } = shifted(b, d);
      const hubAt = { x: ox, y: oy };
      for (const it of b.items) {
        const p = { x: it.p.x + ox, y: it.p.y + oy };
        placed.push(
          it.hub
            ? mk(it.node, p, hubSize, coreBox ? { x: 0, y: 0 } : { x: p.x, y: p.y + 1 })
            : mk(it.node, p, size, hubAt),
        );
      }
      const g = data.groups?.find((x) => x.id === b.id);
      if (b.id !== UNGROUPED)
        frames.push({
          id: b.id,
          label: g ? (g.code ? `${g.label} · ${g.code}` : g.label) : b.id.toUpperCase(),
          x: box.l,
          y: box.t,
          w: box.r - box.l,
          h: box.b - box.t,
        });
    }
  }

  if (core && coreBox) {
    placed.push({ node: core, status: core.status ?? 'ok', ...coreBox, cuts: [], core: true });
  }

  const all = unionBox([...placed.map((p) => boxOf(p, 4)), ...frames.map((f) => ({ l: f.x, t: f.y - 16, r: f.x + f.w, b: f.y + f.h }))]);
  const fileMax = compact ? 3 : 5;
  const header = Math.round(11.5 * 1.45 + fileMax * 11.5 * 1.22 + 18);
  const pad = 18;
  const vb = { x: all.l - pad, y: all.t - pad - header, w: all.r - all.l + pad * 2, h: all.b - all.t + pad * 2 + header };
  if (vb.w < 640) {
    vb.x -= (640 - vb.w) / 2;
    vb.w = 640;
  }
  return { kind: mode, vb, placed, frames, fileMax };
}

/* ---- слова и хеш ----------------------------------------------------------- */
export const SYSTEM_MAP_STEP_MS = 70;
const PACKET_STEPS = 9;
const FLICKER_BEATS = 3;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const STATUS_WORD: Record<SystemMapStatus, string> = {
  ok: 'NOMINAL',
  warn: 'DEGRADED',
  fail: 'FAILED',
  offline: 'OFFLINE',
  idle: 'STANDBY',
};
const VERDICT_JP: Record<SystemMapVerdict, string> = { approve: '可決', reject: '否決', pending: '審議' };
const VERDICT_EN: Record<SystemMapVerdict, string> = { approve: 'APPROVE', reject: 'REJECT', pending: 'PENDING' };

const nameOf = (n: SystemMapNode) => (n.code ? `${n.label}·${n.code}` : n.label);
const fitText = (s: string, width: number) => {
  const max = Math.max(2, width);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/* ---- символьная канва ------------------------------------------------------- */
type Tone = keyof EvaPalette;
interface Cell {
  ch: string;
  tone: Tone;
  bold?: boolean;
}
type Canvas = Map<string, Cell>;
const keyOf = (row: number, col: number) => `${row}:${col}`;
const PX_COL = 7;
const PX_ROW = 14;

// CJK и широкие символы занимают две ячейки терминала.
const WIDE_RE = /[⺀-㫿぀-ヿ一-鿿가-힣豈-﫿︰-﹏＀-｠￠-￦]/;
const charWidth = (ch: string): number => (WIDE_RE.test(ch) ? 2 : 1);
const textWidth = (s: string): number => {
  let w = 0;
  for (const ch of s) w += charWidth(ch);
  return w;
};

interface RasterCtx {
  canvas: Canvas;
  vb: { x: number; y: number; w: number; h: number };
  pxCol: number;
}
const colOf = (ctx: RasterCtx, x: number) => Math.round((x - ctx.vb.x) / ctx.pxCol);
const rowOf = (ctx: RasterCtx, y: number) => Math.round((y - ctx.vb.y) / PX_ROW);

function put(ctx: RasterCtx, row: number, col: number, ch: string, tone: Tone, bold = false, overwrite = true): void {
  const k = keyOf(row, col);
  if (!overwrite && ctx.canvas.has(k)) return;
  ctx.canvas.set(k, { ch, tone, bold });
}

function putText(ctx: RasterCtx, row: number, col: number, text: string, tone: Tone, bold = false): void {
  let c = col;
  for (const ch of text) {
    put(ctx, row, c, ch, tone, bold);
    if (charWidth(ch) === 2) {
      // вторая половина широкого символа — пустая ячейка
      put(ctx, row, c + 1, '', tone, bold);
      c += 2;
    } else {
      c += 1;
    }
  }
}

/** линия между точками: символ по направлению, пунктир для offline */
function drawSeg(ctx: RasterCtx, a: Pt, b: Pt, tone: Tone, opts: { heavy?: boolean; dashed?: boolean } = {}): void {
  const c0 = colOf(ctx, a.x);
  const r0 = rowOf(ctx, a.y);
  const c1 = colOf(ctx, b.x);
  const r1 = rowOf(ctx, b.y);
  const steps = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0), 1);
  const dx = c1 - c0;
  const dy = r1 - r0;
  let ch: string;
  if (Math.abs(dx) > Math.abs(dy) * 2.2) ch = opts.heavy ? '═' : opts.dashed ? '┄' : '─';
  else if (Math.abs(dy) > Math.abs(dx) * 2.2) ch = opts.heavy ? '║' : opts.dashed ? '┆' : '│';
  else ch = dx * dy > 0 ? '╲' : '╱';
  for (let i = 0; i <= steps; i += 1) {
    if (opts.dashed && i % 2 === 1) continue;
    const c = Math.round(c0 + (dx * i) / steps);
    const r = Math.round(r0 + (dy * i) / steps);
    put(ctx, r, c, ch, tone, false, false);
  }
}

const STATUS_TONE: Record<SystemMapStatus, Tone> = {
  ok: 'mint',
  warn: 'accent',
  fail: 'alert',
  offline: 'muted',
  idle: 'blue',
};

/* ---- компонент -------------------------------------------------------------- */
export function SystemMap({
  nodes,
  links = [],
  groups,
  center,
  plate,
  layout = 'auto',
  selected,
  defaultSelected = null,
  onSelect,
  compact = false,
  animate = true,
  width = 88,
}: SystemMapProps) {
  const { palette, reducedMotion } = useTheme();
  const kind = resolveLayout({ nodes, center, layout });
  const L = useMemo(() => {
    const data = { nodes, links, groups, center, layout };
    return kind === 'triad' ? layoutTriad(data, compact) : layoutClusters(data, compact, kind);
  }, [nodes, links, groups, center, layout, kind, compact]);

  const [internalSel, setInternalSel] = useState<string | null>(defaultSelected);
  const sel = selected !== undefined ? selected : internalSel;
  const choose = (n: SystemMapNode | null) => {
    if (selected === undefined) setInternalSel(n?.id ?? null);
    onSelect?.(n);
  };

  const { isFocused } = useEvaFocus();
  const live = animate && !reducedMotion;
  const beat = useBeat({ paused: !live });

  // Фликер при смене статуса: несколько битов катаемся между старым и новым.
  const statusKey = nodes.map((n) => `${n.id}:${n.status ?? 'ok'}`).join('|');
  const [prev, setPrev] = useState<{ key: string; status: Record<string, SystemMapStatus>; at: number }>({
    key: statusKey,
    status: Object.fromEntries(nodes.map((n) => [n.id, n.status ?? 'ok'])),
    at: 0,
  });
  if (prev.key !== statusKey) {
    setPrev({
      key: statusKey,
      status: Object.fromEntries(nodes.map((n) => [n.id, n.status ?? 'ok'])),
      at: beat,
    });
  }
  const flickering = live && beat - prev.at < FLICKER_BEATS * 2;
  const statusOf = (p: Placed): SystemMapStatus => {
    if (!flickering) return p.status;
    const was = (prev.status as Record<string, SystemMapStatus>)[p.node.id];
    if (was && was !== p.status && (beat - prev.at) % 2 === 0) return was;
    return p.status;
  };

  const ordered = L.placed;
  const selIndex = sel ? ordered.findIndex((p) => p.node.id === sel) : -1;
  const cycle = (dir: 1 | -1) => {
    const next = ordered[(selIndex + dir + ordered.length) % ordered.length];
    if (next) choose(next.node);
  };

  useInput(
    (input, k) => {
      if (k.leftArrow || k.upArrow) cycle(-1);
      else if (k.rightArrow || k.downArrow) cycle(1);
      else if (k.return || input === ' ') {
        if (selIndex >= 0) choose(null);
        else if (ordered[0]) choose(ordered[0].node);
      } else if (k.escape) choose(null);
    },
    { isActive: isFocused },
  );

  /* ---- растеризация ---- */
  const byId = new Map(L.placed.map((p) => [p.node.id, p]));
  const pxCol = Math.max(PX_COL, Math.ceil(L.vb.w / width));
  const ctx: RasterCtx = { canvas: new Map(), vb: L.vb, pxCol };

  // рамки групп
  for (const f of L.frames) {
    const c0 = colOf(ctx, f.x);
    const c1 = colOf(ctx, f.x + f.w);
    const r0 = rowOf(ctx, f.y);
    const r1 = rowOf(ctx, f.y + f.h);
    for (let c = c0; c <= c1; c += 1) {
      if (c % 2 === 0) {
        put(ctx, r0, c, '┄', 'muted', false, false);
        put(ctx, r1, c, '┄', 'muted', false, false);
      }
    }
    for (let r = r0; r <= r1; r += 1) {
      if (r % 2 === 0) {
        put(ctx, r, c0, '┆', 'muted', false, false);
        put(ctx, r, c1, '┆', 'muted', false, false);
      }
    }
    putText(ctx, Math.max(0, r0 - 1), c0 + 1, fitText(f.label, c1 - c0 - 2), 'muted');
  }

  // бары
  type Bar = { link: SystemMapLink; state: 'ok' | 'warn' | 'severed' | 'offline'; heavy: boolean; vis: { a: Pt; b: Pt }; full: { a: Pt; b: Pt }; phase: number };
  const bars: Bar[] = [];
  links.forEach((link) => {
    const A = byId.get(link.from);
    const B = byId.get(link.to);
    if (!A || !B) return;
    const ends = [A.status, B.status];
    const state: Bar['state'] =
      link.status === 'fail' || ends.includes('fail')
        ? 'severed'
        : link.status === 'offline' || ends.includes('offline')
          ? 'offline'
          : link.status === 'warn'
            ? 'warn'
            : 'ok';
    bars.push({
      link,
      state,
      heavy: (link.weight ?? (A.core || B.core ? 3 : 2)) >= 3,
      full: { a: { x: A.x, y: A.y }, b: { x: B.x, y: B.y } },
      vis: { a: exitPoint(A, B), b: exitPoint(B, A) },
      phase: hash(`${link.from}>${link.to}`) % (PACKET_STEPS + 4),
    });
  });
  for (const bar of bars) {
    if (bar.state === 'offline') {
      drawSeg(ctx, bar.vis.a, bar.vis.b, 'muted', { dashed: true });
    } else if (bar.state === 'severed') {
      const mid = { x: (bar.vis.a.x + bar.vis.b.x) / 2, y: (bar.vis.a.y + bar.vis.b.y) / 2 };
      const qa = { x: bar.vis.a.x + (mid.x - bar.vis.a.x) * 0.7, y: bar.vis.a.y + (mid.y - bar.vis.a.y) * 0.7 };
      const qb = { x: bar.vis.b.x + (mid.x - bar.vis.b.x) * 0.7, y: bar.vis.b.y + (mid.y - bar.vis.b.y) * 0.7 };
      drawSeg(ctx, bar.vis.a, qa, 'alert', { heavy: bar.heavy });
      drawSeg(ctx, qb, bar.vis.b, 'alert', { heavy: bar.heavy });
      put(ctx, rowOf(ctx, mid.y), colOf(ctx, mid.x), '╳', 'alert', true, false);
    } else {
      drawSeg(ctx, bar.vis.a, bar.vis.b, bar.state === 'warn' ? 'accent' : 'mint', { heavy: bar.heavy });
    }
  }

  // пакеты: шаг вдоль живого бара by биту
  if (live) {
    for (const bar of bars) {
      if (bar.state !== 'ok' && bar.state !== 'warn') continue;
      const cycleLen = PACKET_STEPS + 4;
      const step = Math.floor(beat / 1) + bar.phase;
      const pos = step % cycleLen;
      if (pos >= PACKET_STEPS) continue;
      if (bar.state === 'warn' && Math.floor(step / cycleLen) % 2 === 1) continue;
      const t = (pos + 1) / (PACKET_STEPS + 1);
      const px = bar.vis.a.x + (bar.vis.b.x - bar.vis.a.x) * t;
      const py = bar.vis.a.y + (bar.vis.b.y - bar.vis.a.y) * t;
      put(ctx, rowOf(ctx, py), colOf(ctx, px), '◆', bar.state === 'warn' ? 'accent' : 'mint', true, false);
    }
  }

  // подписи связей
  for (const bar of bars) {
    if (!bar.link.label) continue;
    const mx = (bar.vis.a.x + bar.vis.b.x) / 2;
    const my = (bar.vis.a.y + bar.vis.b.y) / 2;
    const text = `[${bar.link.label}]`;
    putText(ctx, rowOf(ctx, my), colOf(ctx, mx) - Math.floor(text.length / 2), text, bar.state === 'severed' ? 'alert' : 'muted');
  }

  // плиты
  const cols = Math.ceil(L.vb.w / pxCol);
  for (const p of L.placed) {
    const n = p.node;
    const shown = statusOf(p);
    const tone = STATUS_TONE[shown];
    const isSel = sel === n.id;
    const c0 = colOf(ctx, p.x - p.w / 2);
    const c1 = colOf(ctx, p.x + p.w / 2);
    const r0 = rowOf(ctx, p.y - p.h / 2);
    const r1 = rowOf(ctx, p.y + p.h / 2);
    const dashed = shown === 'offline';
    const H = dashed ? '┄' : '─';
    const V = dashed ? '┆' : '│';
    const borderTone: Tone = isSel ? 'accent' : tone;
    for (let c = c0; c <= c1; c += 1) {
      put(ctx, r0, c, H, borderTone, isSel);
      put(ctx, r1, c, H, borderTone, isSel);
    }
    for (let r = r0; r <= r1; r += 1) {
      put(ctx, r, c0, V, borderTone, isSel);
      put(ctx, r, c1, V, borderTone, isSel);
    }
    if (dashed) {
      put(ctx, r0, c0, '┄', borderTone);
      put(ctx, r0, c1, '┄', borderTone);
      put(ctx, r1, c0, '┄', borderTone);
      put(ctx, r1, c1, '┄', borderTone);
    } else {
      put(ctx, r0, c0, p.cuts.includes('tl') ? '╱' : '┌', borderTone, isSel);
      put(ctx, r0, c1, p.cuts.includes('tr') ? '╲' : '┐', borderTone, isSel);
      put(ctx, r1, c0, p.cuts.includes('bl') ? '╲' : '└', borderTone, isSel);
      put(ctx, r1, c1, p.cuts.includes('br') ? '╱' : '┘', borderTone, isSel);
    }
    // fail: гребёнка breach-блоков над и под подписью
    if (shown === 'fail') {
      for (let i = 0; i < 6; i += 1) {
        const h = hash(`${n.id}/${i}`);
        const cc = c0 + 1 + ((h >>> 3) % Math.max(1, c1 - c0 - 2));
        const rr = i % 2 === 0 ? r0 + 1 : r1 - 1;
        if (rr > r0 && rr < r1) put(ctx, rr, cc, '▒', 'alert');
      }
    }
    // подпись и значение
    const midR = Math.round((r0 + r1) / 2);
    const hasValue = !!n.value && r1 - r0 >= 3;
    const labelRow = hasValue ? midR - 1 : midR;
    const name = fitText(nameOf(n), c1 - c0 - 2);
    putText(ctx, labelRow, Math.max(c0 + 1, Math.round((c0 + c1) / 2 - name.length / 2)), name, isSel ? 'accent' : 'ink', isSel || p.core);
    if (hasValue) {
      const value = fitText(n.value!, c1 - c0 - 2);
      putText(ctx, labelRow + 1, Math.max(c0 + 1, Math.round((c0 + c1) / 2 - value.length / 2)), value, 'muted');
    }
    // вердикт: плашка рядом в triad, метка над плитой иначе; у краёв канвы
    // плашка прижимается внутрь, чтобы `[可]` не обрезалось
    if (n.verdict) {
      const jp = Array.from(VERDICT_JP[n.verdict]);
      if (L.kind === 'triad' && !p.core && p.verdictSide) {
        const vc =
          p.verdictSide === 'right' ? Math.max(0, Math.min(c1 + 2, cols - 4)) : Math.max(0, c0 - 4);
        putText(ctx, r0 + 1, vc, `[${jp[0]}]`, tone);
        putText(ctx, r0 + 2, vc, `[${jp[1]}]`, tone);
      } else if (!p.core) {
        putText(ctx, Math.max(0, r0 - 1), Math.max(0, Math.min(c1 - 1, cols - 4)), VERDICT_JP[n.verdict], tone);
      }
    }
  }

  // файловый блок: выбранный узел или паспорт плиты
  const selNode = sel ? nodes.find((n) => n.id === sel) : undefined;
  const fileLines: { text: string; tone: Tone; bold?: boolean }[] = [];
  if (selNode) {
    fileLines.push({ text: `NODE : ${nameOf(selNode)}`, tone: 'ink', bold: true });
    if (selNode.kind) fileLines.push({ text: `KIND : ${selNode.kind.toUpperCase()}`, tone: 'muted' });
    fileLines.push({ text: `STATUS : ${STATUS_WORD[selNode.status ?? 'ok']}`, tone: STATUS_TONE[selNode.status ?? 'ok'] });
    if (selNode.verdict) fileLines.push({ text: `VERDICT : ${VERDICT_EN[selNode.verdict]}`, tone: 'muted' });
    if (selNode.value) fileLines.push({ text: `VALUE : ${selNode.value}`, tone: 'muted' });
    (selNode.meta ?? []).forEach((m) => fileLines.push({ text: m, tone: 'muted' }));
  } else {
    if (plate?.code) fileLines.push({ text: `CODE : ${plate.code}`, tone: 'ink', bold: true });
    (plate?.lines ?? []).forEach((m) => fileLines.push({ text: m, tone: 'muted' }));
  }
  fileLines.slice(0, L.fileMax + 1).forEach((l, i) => {
    putText(ctx, 1 + i, 2, l.text, l.tone, l.bold);
  });
  // титул и результат в противоположном углу
  if (plate?.title) {
    putText(ctx, 1, Math.max(0, cols - 6), plate.title, 'accent', true);
    if (plate.result) {
      const label = `[ ${plate.result.label} ]`;
      putText(ctx, 2, Math.max(0, cols - textWidth(label) - 2), label, STATUS_TONE[plate.result.tone ?? 'ok'], true);
    }
  }

  const rows = Math.ceil(L.vb.h / PX_ROW);
  const linesOut: { char: string; color: string; bold?: boolean }[][] = [];
  for (let r = 0; r < rows; r += 1) {
    const line: { char: string; color: string; bold?: boolean }[] = [];
    for (let c = 0; c < cols; c += 1) {
      const cell = ctx.canvas.get(keyOf(r, c));
      line.push({ char: cell?.ch ?? ' ', color: palette[cell?.tone ?? 'muted'], bold: cell?.bold });
    }
    linesOut.push(line);
  }

  return (
    <Box flexDirection="column">
      <Box flexDirection="column" borderStyle={isFocused ? 'bold' : undefined} borderColor={palette.accent}>
        {linesOut.map((cells, r) => (
          <Text key={r}>
            <Spans spans={groupSpans(cells)} />
          </Text>
        ))}
      </Box>
      {isFocused && (
        <StatusHint
          items={[
            { key: '←→', label: 'узел' },
            { key: 'ENTER', label: sel ? 'снять выбор' : 'выбрать' },
            { key: 'ESC', label: 'сброс' },
          ]}
        />
      )}
    </Box>
  );
}

/* ---- помощники данных (порт оригинала) -------------------------------------- */

/**
 * Падение узлов: каждый становится "fail" (вердикт → "reject"), а если это
 * хаб группы — остальные группы уходят в "offline".
 */
export function systemMapFail(data: EvaSystemMapData, ids: readonly string[]): EvaSystemMapData {
  if (!ids.length) return data;
  const failed = new Set(ids);
  const hubOf = new Map<string, string>();
  for (const n of data.nodes) {
    if (!n.group) continue;
    const members = data.nodes.filter((m) => m.group === n.group);
    const hub = members.find((m) => m.hub) ?? members[0]!;
    hubOf.set(n.id, hub.id);
  }
  const darkGroups = new Set(
    data.nodes.filter((n) => failed.has(n.id) && n.group && hubOf.get(n.id) === n.id).map((n) => n.group),
  );
  return {
    ...data,
    nodes: data.nodes.map((n) => {
      if (failed.has(n.id))
        return { ...n, status: 'fail' as const, verdict: n.verdict ? ('reject' as const) : undefined };
      if (n.group && darkGroups.has(n.group)) return { ...n, status: 'offline' as const };
      return n;
    }),
  };
}

const TRIAD_LOAD: Record<SystemMapAlert, [number, number, number]> = {
  standby: [22, 18, 26],
  contact: [48, 41, 57],
  critical: [71, 88, 79],
  berserk: [94, 97, 0],
};

/** Экран решения трёх камер для уровня тревоги. */
export function systemMapTriad(
  alert: SystemMapAlert = 'standby',
  failed: readonly string[] = [],
): EvaSystemMapData {
  const load = TRIAD_LOAD[alert];
  const rejectThird = alert === 'berserk';
  const base: SystemMapNode[] = [
    {
      id: 'thalamus',
      label: 'THALAMUS',
      code: '1',
      kind: 'chamber',
      status: 'ok',
      verdict: 'approve',
      value: `LOAD ${load[0]}%`,
      meta: ['ROLE : SENSORY RELAY', 'CYCLE : 4.1 MS'],
    },
    {
      id: 'cortex',
      label: 'CORTEX',
      code: '2',
      kind: 'chamber',
      status: alert === 'critical' ? 'warn' : 'ok',
      verdict: 'approve',
      value: `LOAD ${load[1]}%`,
      meta: ['ROLE : REASONING', 'CYCLE : 3.8 MS'],
    },
    {
      id: 'medulla',
      label: 'MEDULLA',
      code: '3',
      kind: 'chamber',
      status: rejectThird ? 'fail' : 'ok',
      verdict: rejectThird ? 'reject' : 'approve',
      value: rejectThird ? 'NO CARRIER' : `LOAD ${load[2]}%`,
      meta: ['ROLE : AUTONOMIC', 'CYCLE : 4.4 MS'],
    },
  ];
  const chambers = systemMapFail({ nodes: base }, failed).nodes.map((c) =>
    failed.includes(c.id) ? { ...c, value: 'NO CARRIER' } : c,
  );
  const approvals = chambers.filter((c) => c.verdict === 'approve').length;
  return {
    layout: 'triad',
    center: 'triad',
    nodes: [
      ...chambers,
      { id: 'triad', label: 'TRIAD', kind: 'core', meta: ['ARBITER : 2 OF 3', 'UNIT : KESTREL-04'] },
    ],
    links: chambers.map((c) => ({ from: c.id, to: 'triad', weight: 3 as const })),
    plate: {
      code: '204',
      lines: ['FILE : TRIAD_SYS', 'EXTENSION : 4004', `EX_MODE : ${alert === 'berserk' ? 'ON' : 'OFF'}`, 'PRIORITY : AAA'],
      title: '決議',
      result:
        approvals === 3
          ? { label: '可決 3/3', tone: 'ok' }
          : { label: `否決 ${3 - approvals}/3`, tone: 'fail' },
    },
  };
}

/** Кластер Kubernetes: control plane в центре, воркеры — хабы, поды вокруг. */
export function systemMapKubernetes(failed: readonly string[] = ['node-c']): EvaSystemMapData {
  const pods: Record<string, [string, string, SystemMapStatus?, string?][]> = {
    'node-a': [
      ['api', '7F9C', 'ok', 'CPU 41%'],
      ['api', '2B1D', 'ok', 'CPU 38%'],
      ['web', 'C4E0', 'ok', 'CPU 12%'],
      ['auth', '91AA', 'ok', 'CPU 9%'],
      ['dns', '0D3E', 'ok', 'CPU 3%'],
    ],
    'node-b': [
      ['api', '5E72', 'ok', 'CPU 44%'],
      ['worker', 'A13F', 'warn', 'RESTART 6'],
      ['worker', 'D920', 'ok', 'CPU 61%'],
      ['queue', '88B1', 'ok', 'LAG 40MS'],
    ],
    'node-c': [
      ['pg', '0', 'ok', 'PRIMARY'],
      ['cache', '4C2A', 'ok', 'HIT 97%'],
      ['web', '1F7B', 'ok', 'CPU 15%'],
      ['ingest', 'E05C', 'ok', '120/S'],
    ],
    'node-d': [
      ['pg', '1', 'ok', 'REPLICA'],
      ['cache', 'B7D3', 'ok', 'HIT 95%'],
      ['metrics', '3A90', 'ok', 'CPU 22%'],
      ['batch', '6612', 'idle', 'PENDING'],
    ],
  };
  const workers = Object.keys(pods);
  const nodes: SystemMapNode[] = [
    {
      id: 'cp',
      label: 'CONTROL PLANE',
      kind: 'control-plane',
      meta: ['API : 1.31', 'ETCD : 3 MEMBERS', 'REGION : K4-WEST'],
    },
  ];
  const links: SystemMapLink[] = [];
  workers.forEach((w, wi) => {
    nodes.push({
      id: w,
      label: w.toUpperCase(),
      kind: 'node',
      group: w,
      hub: true,
      value: `${pods[w]!.length} PODS`,
      meta: [`ZONE : K4-${String.fromCharCode(97 + wi).toUpperCase()}`, 'KUBELET : 1.31', 'CPU : 8 CORES'],
    });
    links.push({ from: 'cp', to: w, weight: 3 });
    pods[w]!.forEach(([app, code, status, value]) => {
      const id = `${w}/${app}-${code}`;
      nodes.push({
        id,
        label: app.toUpperCase(),
        code,
        kind: 'pod',
        group: w,
        status: status ?? 'ok',
        value,
        meta: [`NAMESPACE : ${app === 'dns' ? 'KUBE-SYSTEM' : 'PROD'}`, `NODE : ${w.toUpperCase()}`],
      });
      links.push({ from: w, to: id, weight: 1 });
    });
  });
  links.push({ from: 'node-c/pg-0', to: 'node-d/pg-1', weight: 1, label: 'REPL' });
  return systemMapFail(
    {
      layout: 'clusters',
      center: 'cp',
      nodes,
      links,
      groups: workers.map((w, i) => ({ id: w, label: w.toUpperCase(), code: `ZONE ${String.fromCharCode(65 + i)}` })),
      plate: {
        code: 'K8S-31',
        lines: ['CLUSTER : KESTREL-PROD', 'NODES : 4 · PODS : 17', 'SCHED : SPREAD'],
        title: '系統図',
      },
    },
    failed,
  );
}

/** Автопарк: хаб в центре, ретранслятор по региону, машины вокруг. */
export function systemMapFleet(failed: readonly string[] = [], size?: { regions?: number; units?: number }): EvaSystemMapData {
  const regions: [string, string, [string, SystemMapStatus, string, SystemMapStatus?][]][] = size
    ? fleetRegions(size.regions ?? 6, size.units ?? 40)
    : [
    ['north', 'NORTH', [
      ['K4-11', 'ok', '92 KM/H'],
      ['K4-12', 'ok', '88 KM/H'],
      ['K4-13', 'warn', 'LOW FUEL'],
      ['K4-14', 'ok', 'PARKED'],
      ['K4-15', 'ok', '64 KM/H', 'warn'],
    ]],
    ['east', 'EAST', [
      ['K4-21', 'ok', '71 KM/H'],
      ['K4-22', 'ok', 'PARKED'],
      ['K4-23', 'offline', 'NO SIGNAL', 'offline'],
      ['K4-24', 'ok', '58 KM/H'],
      ['K4-25', 'ok', '80 KM/H'],
      ['K4-26', 'ok', '44 KM/H'],
    ]],
    ['south', 'SOUTH', [
      ['K4-31', 'ok', '77 KM/H'],
      ['K4-32', 'ok', '93 KM/H'],
      ['K4-33', 'ok', 'PARKED'],
      ['K4-34', 'idle', 'DOCKED'],
    ]],
    ['west', 'WEST', [
      ['K4-41', 'ok', '66 KM/H'],
      ['K4-42', 'ok', '70 KM/H', 'warn'],
      ['K4-43', 'ok', '52 KM/H'],
      ['K4-44', 'ok', 'PARKED'],
      ['K4-45', 'ok', '81 KM/H'],
    ]],
  ];
  const nodes: SystemMapNode[] = [
    { id: 'hub', label: 'GROUND HUB', kind: 'hub', meta: ['SITE : K4 DEPOT', 'UPLINK : 2 × 10 GBIT'] },
  ];
  const links: SystemMapLink[] = [];
  regions.forEach(([rid, name, vehicles], ri) => {
    const relay = `relay-${rid}`;
    nodes.push({
      id: relay,
      label: `RELAY ${name.slice(0, 1)}`,
      code: String(ri + 1),
      kind: 'relay',
      group: rid,
      hub: true,
      value: `${vehicles.length} UNITS`,
      meta: [`REGION : ${name}`, 'BACKHAUL : FIBRE'],
    });
    links.push({ from: 'hub', to: relay, weight: 3, label: ri === 1 ? '38 MS' : undefined });
    vehicles.forEach(([vid, status, value, link]) => {
      nodes.push({
        id: vid,
        label: vid,
        kind: 'vehicle',
        group: rid,
        status,
        value,
        meta: [`REGION : ${name}`, `LINK : ${link === 'warn' ? 'DEGRADED' : link === 'offline' ? 'LOST' : 'LTE'}`],
      });
      links.push({ from: relay, to: vid, weight: 1, status: link });
    });
  });
  return systemMapFail(
    {
      layout: 'clusters',
      center: 'hub',
      nodes,
      links,
      groups: regions.map(([rid, name], i) => ({ id: rid, label: name, code: `R${i + 1}` })),
      plate: {
        code: `FLT-${nodes.length - 1 - regions.length}`,
        lines: [
          'FLEET : KESTREL GROUND',
          `UNITS : ${nodes.length - 1 - regions.length} · RELAYS : ${regions.length}`,
          'POLL : 1 S',
        ],
        title: '通信網',
      },
    },
    failed,
  );
}

const FLEET_REGIONS = ['NORTH', 'EAST', 'SOUTH', 'WEST', 'HARBOR', 'RIDGE', 'MESA', 'TUNDRA'];
const FLEET_VALUES = ['92 KM/H', '88 KM/H', 'PARKED', '71 KM/H', '64 KM/H', '58 KM/H', '80 KM/H', '44 KM/H', '77 KM/H'];

function fleetRegions(regions: number, units: number): [string, string, [string, SystemMapStatus, string][]][] {
  const n = Math.max(2, Math.min(FLEET_REGIONS.length, Math.round(regions)));
  const total = Math.max(n, Math.round(units));
  return FLEET_REGIONS.slice(0, n).map((name, ri) => {
    const count = Math.floor(total / n) + (ri < total % n ? 1 : 0);
    return [
      name.toLowerCase(),
      name,
      Array.from({ length: count }, (_, j) => [
        `K4-${ri + 1}${String(j + 1).padStart(2, '0')}`,
        'ok' as const,
        FLEET_VALUES[(ri * 5 + j * 3) % FLEET_VALUES.length]!,
      ]),
    ];
  });
}
/* ---- каскад (порт оригинала: rAF → setInterval 70 мс) ----------------------- */
export interface SystemMapCascadeOptions {
  /** узел-источник (по умолчанию: первый kind="relay", иначе первый узел) */
  origin?: string;
  /** мс от старта до полного красного (по умолчанию 2500) */
  duration?: number;
  /** мс в янтаре перед красным (по умолчанию 300) */
  stage?: number;
}

/**
 * Отказ, ползущий по связям от одного узла: каждый узел сперва янтарь, через
 * `stage` мс — красный, связи до красных рвутся. Возвращает данные для
 * SystemMap и start/reset; reducedMotion прыгает сразу в конец.
 */
export function useSystemMapCascade(data: EvaSystemMapData, opts: SystemMapCascadeOptions = {}) {
  const { reducedMotion } = useTheme();
  const { duration = 2500, stage = 300 } = opts;
  const origin = opts.origin ?? (data.nodes.find((n) => n.kind === 'relay') ?? data.nodes[0])?.id;

  const arrive = useMemo(() => {
    const nbr = new Map<string, { to: string; w: number }[]>();
    const add = (a: string, b: string, w: number) => nbr.set(a, [...(nbr.get(a) ?? []), { to: b, w }]);
    (data.links ?? []).forEach((l) => {
      const w = (l.weight ?? 2) >= 3 ? 3 : 1;
      add(l.from, l.to, w);
      add(l.to, l.from, w);
    });
    const at = new Map<string, number>();
    if (!origin) return at;
    at.set(origin, 0);
    const queue = [origin];
    while (queue.length) {
      queue.sort((a, b) => at.get(a)! - at.get(b)!);
      const id = queue.shift()!;
      const t = at.get(id)!;
      (nbr.get(id) ?? []).forEach((e, j) => {
        const next = t + (e.w === 3 ? 4 : 1.2) + j * 0.55;
        if (next < (at.get(e.to) ?? Infinity)) {
          at.set(e.to, next);
          queue.push(e.to);
        }
      });
    }
    const last = Math.max(1, ...at.values());
    const k = Math.max(0, duration - stage) / last;
    return new Map([...at].map(([id, t]) => [id, t * k]));
  }, [data.links, origin, duration, stage]);

  const [elapsed, setElapsed] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!run) return;
    const t0 = Date.now();
    timer.current = setInterval(() => {
      // ступенчато, как вся карта
      const e = Math.floor((Date.now() - t0) / SYSTEM_MAP_STEP_MS) * SYSTEM_MAP_STEP_MS;
      setElapsed(Math.min(duration, e));
      if (e >= duration && timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
    }, SYSTEM_MAP_STEP_MS);
    timer.current.unref?.();
    return () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
  }, [run, duration]);

  const start = useCallback(() => {
    if (reducedMotion) {
      setRun(0);
      setElapsed(duration);
      return;
    }
    setElapsed(0);
    setRun((r) => r + 1);
  }, [duration, reducedMotion]);
  const reset = useCallback(() => {
    setRun(0);
    setElapsed(null);
  }, []);
  const running = run > 0 && elapsed !== null && elapsed < duration;

  const out = useMemo<EvaSystemMapData>(() => {
    if (elapsed === null) return data;
    return {
      ...data,
      nodes: data.nodes.map((n) => {
        const a = arrive.get(n.id);
        if (a === undefined || elapsed < a) return n;
        if (elapsed < a + stage) return { ...n, status: 'warn' as const };
        return { ...n, status: 'fail' as const, verdict: n.verdict ? ('reject' as const) : undefined };
      }),
    };
  }, [data, arrive, elapsed, stage]);

  return { data: out, start, reset, running, done: elapsed !== null && elapsed >= duration };
}
