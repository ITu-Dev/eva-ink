import { useMemo, type ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useBeat } from '../../core/beat.js';
import { HazardRow } from '../../primitives/HazardRow.js';
import { Frame } from '../../primitives/Frame.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { renderStyledRows, type Cell, type CellStyle } from '../Waveform/index.js';

export type HexFieldMode = 'operation' | 'breach' | 'spread';
/** как продвигается фронт spread: функция мапит 0..1 времени в 0..1 охвата */
export type HexFieldCurve = 'linear' | 'exponential' | 'logistic' | 'ease-out' | ((t: number) => number);

export interface HexFieldTag {
  code: string;
  label: string;
}

export interface HexFieldProps {
  /** operation — спокойный кластер; breach — зафиксированное тело; spread — растущий фронт */
  mode?: HexFieldMode;
  /** 0..100: сила поля */
  intensity?: number;
  /** показывать подписи (плашку, теги, тревогу); false убирает все */
  label?: boolean;
  /** малая строка над заголовком */
  eyebrow?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** текст в центре верхней полосы; без него полоса простая */
  nameplate?: ReactNode;
  /** аварийные полосы: обе, ни одной или одна из */
  bands?: boolean | 'top' | 'bottom';
  frame?: boolean;
  /** pointer-эффектов в терминале нет; проп принимается для совместимости */
  interactive?: boolean;
  tags?: HexFieldTag[];
  alarm?: { line?: ReactNode; word: ReactNode } | null;
  /** spread: секунд до покрытия всего поля */
  spreadDuration?: number;
  spreadCurve?: HexFieldCurve;
  /** spread: после покрытия недолго держать и начать с семени снова */
  spreadLoop?: boolean;
  /** spread: вести фронт самому, 0..1; перекрывает часы */
  spreadProgress?: number;
  /** статичный кадр */
  paused?: boolean;
  /** ширина поля в ячейках (1 ячейка = 1 символ `⬡`) */
  width?: number;
  /** высота поля в строках */
  height?: number;
}

/* value noise для фронта spread — порт hash2/vnoise/fbm оригинала */
const hash2 = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const vnoise2 = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number) =>
  0.55 * vnoise2(x, y) + 0.3 * vnoise2(x * 2.1 + 7.3, y * 2.1 - 3.1) + 0.15 * vnoise2(x * 4.3 - 1.7, y * 4.3 + 5.9);

const CURVES: Record<Exclude<HexFieldCurve, (t: number) => number>, (t: number) => number> = {
  linear: (t) => t,
  exponential: (t) => (Math.pow(2, 6 * t) - 1) / 63,
  logistic: (t) => {
    const f = (x: number) => 1 / (1 + Math.exp(-10 * (x - 0.5)));
    return (f(t) - f(0)) / (f(1) - f(0));
  },
  'ease-out': (t) => 1 - Math.pow(1 - t, 3),
};
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const SPREAD_HOLD_S = 1.6;

const SEED_X = 0.62;
const SEED_Y = 0.34;

/** порог захвата ячейки фронтом: расстояние от семени, взлохмаченное шумом */
const cellThreshold = (nx: number, ny: number) =>
  Math.hypot((nx - SEED_X) * 1.2, (ny - SEED_Y) * 0.9) * 1.35 - (fbm(nx * 5, ny * 4) - 0.5) * 0.9;

const hasLine = (v: ReactNode) => v !== undefined && v !== null && v !== false && v !== '';

/**
 * Живая гекс-решётка из символов `⬡`: статусная поверхность (щит держится,
 * зона пробита, инцидент растёт по парку). Анимация — бит 500 мс; в spread
 * фронт только продвигается: reach от тактов либо от spreadProgress.
 */
export function HexField({
  mode = 'operation',
  intensity = 74,
  label,
  eyebrow,
  title = 'FIELD ACTIVE',
  subtitle,
  nameplate,
  bands = true,
  frame = true,
  interactive: _interactive,
  tags = [],
  alarm = null,
  spreadDuration = 8,
  spreadCurve = 'linear',
  spreadLoop = false,
  spreadProgress,
  paused = false,
  width = 56,
  height = 12,
}: HexFieldProps) {
  const { palette, reducedMotion } = useTheme();
  const beat = useBeat({ paused: paused || reducedMotion });
  const t = beat * 0.5;
  const strength = Math.max(0.15, Math.min(1, intensity / 100));

  const cols = width;
  const rowsN = height;

  // spread: reach вперёд только; часы = номер такта
  let reach = 0;
  if (mode === 'spread') {
    if (spreadProgress !== undefined) {
      reach = clamp01(spreadProgress);
    } else if (reducedMotion) {
      reach = 1;
    } else {
      const cycle = Math.max(0.1, spreadDuration) + (spreadLoop ? SPREAD_HOLD_S : 0);
      const m = spreadLoop ? t % cycle : t;
      const tt = Math.min(1, m / Math.max(0.1, spreadDuration));
      const curve = typeof spreadCurve === 'function' ? spreadCurve : CURVES[spreadCurve] ?? CURVES.linear;
      reach = clamp01(curve(tt));
    }
  }

  const spreadSorted = useMemo(() => {
    if (mode !== 'spread') return null;
    const th: number[] = [];
    for (let r = 0; r < rowsN; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = (c + (r % 2) * 0.5) / cols;
        const ny = rowsN > 1 ? r / (rowsN - 1) : 0;
        th.push(cellThreshold(nx, ny));
      }
    }
    return Float64Array.from(th).sort();
  }, [mode, cols, rowsN]);

  const cover = 0.006 + 0.994 * reach;
  const cutoff = spreadSorted
    ? spreadSorted[Math.min(spreadSorted.length - 1, Math.floor(cover * (spreadSorted.length - 1)))]! +
      1e-4 +
      0.3 * reach ** 4
    : 0;

  const cellAt = (c: number, r: number): { e: number; boil: boolean } => {
    const nx = (c + (r % 2) * 0.5) / cols;
    const ny = rowsN > 1 ? r / (rowsN - 1) : 0;
    if (mode === 'spread') {
      const e = cutoff - cellThreshold(nx, ny);
      const boil = Math.floor(t * 9 + hash2(c + 99, r + 7) * 5) % 7 === 0;
      return { e, boil };
    }
    if (mode === 'operation') {
      const dist = Math.hypot((nx - 0.5) * 1.05, (ny - 0.43) * 1.05);
      const pulse = 0.012 * Math.sin(t * 2.6 + nx * 6 + ny * 5);
      const radius = 0.08 + strength * 0.065 + pulse;
      return { e: Math.max(0, 1 - dist / radius), boil: false };
    }
    // breach: несимметричное тело + спутник + лёгкая россыпь слева
    const swayX = 0.018 * Math.sin(t * 1.4);
    const swayY = 0.015 * Math.cos(t * 1.1);
    const d1 = Math.hypot((nx - (0.43 + swayX)) * 1.15, (ny - (0.48 + swayY)) * 0.92);
    const d2 = Math.hypot((nx - (0.37 - swayX * 0.6)) * 1.35, (ny - 0.3) * 1.15);
    const d3 = Math.hypot((nx - (0.55 + swayX * 0.5)) * 1.15, (ny - 0.56) * 1.2);
    const dSat = Math.hypot((nx - 0.77) * 1.25, (ny - 0.73) * 1.25);
    const dScat = Math.hypot((nx - 0.16) * 1.5, (ny - 0.36) * 1.1);
    const warp = 0.032 * Math.sin(nx * 14 + t * 1.8) * Math.cos(ny * 12 - t * 1.3);
    const s = 0.68 + strength * 0.56;
    const eMain = Math.max(1 - (d1 + warp) / (0.29 * s), 1 - (d2 + warp) / (0.22 * s), 1 - (d3 + warp) / (0.22 * s));
    const eSat = (1 - dSat / (0.125 * s)) * 0.94;
    const eScat = (1 - dScat / (0.12 * s)) * 0.38;
    return { e: Math.max(0, eMain, eSat, eScat), boil: false };
  };

  // Градация символом: горячее ядро — `⬢`, средний пояс — `⬡`, фон — dim `⬡`.
  const paintCell = (e: number, boil: boolean): { ch: string; style: CellStyle; hot: boolean } => {
    if (mode === 'spread') {
      if (e > 0.22 && !boil) return { ch: '⬢', style: { color: palette.alert, bold: true }, hot: true };
      if (e > 0.08) return { ch: '⬡', style: { color: palette.alert }, hot: false };
      if (e > 0) return { ch: '⬡', style: { color: palette.alertLift }, hot: false };
      return { ch: '⬡', style: { color: palette.muted, dim: true }, hot: false };
    }
    if (mode === 'operation') {
      if (e > 0.68) return { ch: '⬢', style: { color: palette.accent, bold: true }, hot: true };
      if (e > 0.36) return { ch: '⬡', style: { color: palette.accent }, hot: false };
      if (e > 0.08) return { ch: '⬡', style: { color: palette.muted }, hot: false };
      return { ch: '⬡', style: { color: palette.surface, dim: true }, hot: false };
    }
    if (e > 0.52) return { ch: '⬢', style: { color: palette.alert, bold: true }, hot: true };
    if (e > 0.28) return { ch: '⬡', style: { color: palette.alert }, hot: false };
    if (e > 0.08) return { ch: '⬡', style: { color: palette.alertLift }, hot: false };
    return { ch: '⬡', style: { color: palette.muted, dim: true }, hot: false };
  };

  const grid: Cell[][] = [];
  const hotGrid: boolean[][] = [];
  for (let r = 0; r < rowsN; r++) {
    const row: Cell[] = r % 2 === 1 ? [{ ch: ' ' }] : [];
    const hotRow: boolean[] = [];
    for (let c = 0; c < cols; c++) {
      const { e, boil } = cellAt(c, r);
      const p = paintCell(e, boil);
      row.push({ ch: p.ch, style: p.style });
      hotRow.push(p.hot);
    }
    grid.push(row);
    hotGrid.push(hotRow);
  }

  // breach: яркий rim вокруг пятна (эмуляция bloom) — соседи горячих ячеек
  // в offset-гексагональной решётке (нечётные строки сдвинуты вправо).
  if (mode === 'breach') {
    for (let r = 0; r < rowsN; r++) {
      const odd = r % 2 === 1;
      for (let c = 0; c < cols; c++) {
        if (hotGrid[r]![c]) continue;
        const near: Array<[number, number]> = [
          [c - 1, r],
          [c + 1, r],
          [odd ? c : c - 1, r - 1],
          [odd ? c + 1 : c, r - 1],
          [odd ? c : c - 1, r + 1],
          [odd ? c + 1 : c, r + 1],
        ];
        if (near.some(([nc, nr]) => hotGrid[nr]?.[nc] === true)) {
          const cell = grid[r]![c + (odd ? 1 : 0)]!;
          cell.style = { color: palette.accent, bold: true };
        }
      }
    }
  }

  const overlayVisible = label ?? true;
  const showTop = bands === true || bands === 'top';
  const showBot = bands === true || bands === 'bottom';
  const innerW = cols + 1;

  const body = (
    <Box flexDirection="column" width={innerW}>
      {showTop && (
        <>
          {hasLine(nameplate) && (
            <Box justifyContent="center" width={innerW}>
              <Text color={palette.ink} bold>
                {` ${nameplate} `}
              </Text>
            </Box>
          )}
          <HazardRow width={innerW} tone="accent" />
        </>
      )}
      {overlayVisible && (tags.length > 0 || alarm) && (
        <Box justifyContent="space-between" width={innerW}>
          <Text color={palette.muted}>
            {tags.map((tg) => `${tg.code} ${tg.label}`).join('  ')}
          </Text>
          {alarm && (
            <Text>
              {hasLine(alarm.line) && <Text color={palette.muted}>{alarm.line} </Text>}
              <Text bold color={palette.alert}>
                {alarm.word}
              </Text>
            </Text>
          )}
        </Box>
      )}
      {renderStyledRows(grid)}
      {overlayVisible && (hasLine(eyebrow) || hasLine(title) || hasLine(subtitle)) && (
        <Box flexDirection="column" width={innerW}>
          {hasLine(eyebrow) && <Text color={palette.muted}>{eyebrow}</Text>}
          {hasLine(title) && (
            <Text bold color={palette.ink}>
              {title}
            </Text>
          )}
          {hasLine(title) && hasLine(subtitle) && <Text color={palette.muted}>{'─'.repeat(Math.min(24, innerW))}</Text>}
          {hasLine(subtitle) && <Text color={palette.muted}>{subtitle}</Text>}
        </Box>
      )}
      {showBot && <HazardRow width={innerW} tone="accent" />}
    </Box>
  );

  if (!frame) return body;
  return (
    <Frame borderStyle="single" tone="muted" width={innerW + 2}>
      {body}
    </Frame>
  );
}
