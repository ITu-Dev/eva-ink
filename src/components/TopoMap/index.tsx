import { useEffect, useMemo, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useEvaFocus } from '../../core/focus.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { StatusHint } from '../../primitives/StatusHint.js';
import { renderBraille } from '../../primitives/BrailleCanvas.js';
import { groupSpans, Spans } from '../AreaChart/shared.js';

/**
 * TopoMap — терминальная замена EvaTopoMap (three.js/WebGL): ASCII-изолинии
 * по полю высот. Поверхность — синхронные источники оригинала ("flat",
 * матрица, sampler-функция, { type: "grid" | "custom" }); geo/heightmap/tiles
 * требуют сети и в CLI не поддерживаются. Изолинии рисуются символами
 * `─│╱╲` по градиенту, мажорные линии — жирные; вода отсекает низины,
 * шипы — gauss-пики из оригинальной GLSL-формулы. three в зависимостях нет.
 */

/* ---- публичные типы (совместимое подмножество оригинала) ------------------- */
export type TopoViewPreset = '3d' | 'top' | 'low' | 'stack';
export type TopoTone = 'red' | 'blue' | 'yellow' | 'amber' | 'mint';
export type TopoMarkerShape = 'octahedron' | 'diamond' | 'pin' | 'ring';
export type TopoLayerKind = 'heatmap' | 'grid' | 'contours';
export type TopoZoneShape = 'polygon' | 'circle' | 'radial';
export type TopoTerrainFeatureKind = 'peak' | 'ridge' | 'caldera' | 'basin' | 'plateau';

export interface TopoTerrainFeature {
  kind: TopoTerrainFeatureKind;
  x: number;
  z: number;
  height: number;
  radius?: number;
  angle?: number;
  aspect?: number;
  rim?: number;
}

export interface TopoCustomSurface {
  type: 'custom';
  seed?: number;
  radiusKm?: number;
  range?: [number, number];
  roughness?: number;
  octaves?: number;
  features?: TopoTerrainFeature[];
  data?: number[][];
  sample?: (x: number, z: number) => number;
}

export interface TopoGridSurface {
  type: 'grid';
  data: number[][];
  range?: [number, number];
}

export type TopoSurface = TopoCustomSurface | TopoGridSurface | 'flat' | number[][] | ((x: number, z: number) => number);

export interface EvaTopoMarker {
  id: string;
  label: string;
  detail?: string;
  x?: number;
  z?: number;
  altitude?: number;
  tone?: TopoTone;
  shape?: TopoMarkerShape;
  locked?: boolean;
}

export interface EvaTopoSpike {
  id?: string;
  x?: number;
  z?: number;
  amplitude?: number;
  radius?: number;
  sharpness?: number;
  harmonics?: boolean;
  tone?: TopoTone;
  label?: string;
}

export type EvaTopoZoneVertex = [number, number] | { x?: number; z?: number };

export interface EvaTopoZone {
  id?: string;
  label?: string;
  points?: EvaTopoZoneVertex[];
  shape?: TopoZoneShape;
  x?: number;
  z?: number;
  radius?: number;
  sectors?: number;
  opacity?: number;
  tone?: TopoTone;
}

export interface EvaTopoLayer {
  id: string;
  kind: TopoLayerKind;
  label?: string;
  density?: number;
  visible?: boolean;
  tone?: TopoTone;
}

export interface EvaTopoReadout {
  label: string;
  value: string;
  progress?: number;
  tone?: TopoTone;
}

export interface EvaTopoHeader {
  title?: string;
  jp?: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: TopoTone;
}

export interface TopoSurfaceMeta {
  min: number;
  max: number;
  width: number;
  height: number;
}

export interface TopoMapProps {
  surface: TopoSurface;
  elevationRange?: [number, number];
  unit?: string;
  /** Число изолиний по диапазону высот (по умолчанию 22). */
  contourLevels?: number;
  /** Физический шаг изолиний в unit; переопределяет contourLevels. */
  step?: number;
  relief?: number;
  waterLevel?: number;
  spikes?: EvaTopoSpike[];
  zones?: EvaTopoZone[];
  showZones?: boolean;
  markers?: EvaTopoMarker[];
  showMarkers?: boolean;
  showLabels?: boolean;
  /** В оригинале — hover/click; в CLI подсказка маркера — строка под картой. */
  tooltip?: 'hover' | 'click' | false;
  selectedMarkerId?: string | null;
  defaultSelectedMarkerId?: string | null;
  onSelectMarker?: (id: string | null) => void;
  layers?: EvaTopoLayer[];
  layerGap?: number;
  frame?: boolean;
  onSurfaceLoad?: (meta: TopoSurfaceMeta) => void;
  view?: TopoViewPreset;
  defaultView?: TopoViewPreset;
  onViewChange?: (view: TopoViewPreset) => void;
  yaw?: number;
  interactive?: boolean;
  header?: false | EvaTopoHeader;
  controls?: boolean;
  elevationRuler?: boolean;
  readouts?: EvaTopoReadout[];
  telemetry?: boolean;
  footer?: string;
  /** В оригинале — px; в ink высота поля: round(height/16) строк. */
  height?: number;
  /** Ширина поля в ячейках терминала. */
  width?: number;
}

/* ---- поверхность (порт чистой математики оригинала) ------------------------- */
const DEG = Math.PI / 180;

function hash2D(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * valueNoise2D(x * freq, z * freq, seed + i * 31);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function ridgedFbm2D(x: number, z: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.15;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    const n = valueNoise2D(x * freq, z * freq, seed + i * 53) * 2 - 1;
    let signal = 1 - Math.abs(n);
    signal *= signal * weight;
    weight = Math.max(0.15, Math.min(1, signal * 1.85));
    sum += signal * amp;
    norm += amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return norm > 0 ? sum / norm : 0;
}

/** Детерминированная сетка высот для custom-поверхности (порт оригинала). */
export function generateCustomElevation(
  spec: TopoCustomSurface,
  sampleSize = 128,
): { data: number[][]; range: [number, number] } {
  if (spec.data && spec.data.length > 0) {
    let minV = Infinity;
    let maxV = -Infinity;
    for (const row of spec.data) {
      for (const v of row) {
        if (Number.isFinite(v)) {
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
      }
    }
    const range: [number, number] =
      spec.range ?? [Math.round(Number.isFinite(minV) ? minV : 0), Math.round(Number.isFinite(maxV) ? maxV : 1000)];
    return { data: spec.data, range };
  }

  const [rMin, rMax] = spec.range ?? [0, 1600];
  const rSpan = Math.max(1, rMax - rMin);

  if (spec.sample) {
    const data: number[][] = [];
    let minV = Infinity;
    let maxV = -Infinity;
    for (let row = 0; row < sampleSize; row++) {
      const nz = (row / (sampleSize - 1)) * 2 - 1;
      const line: number[] = [];
      for (let col = 0; col < sampleSize; col++) {
        const nx = (col / (sampleSize - 1)) * 2 - 1;
        const v = spec.sample(nx, nz);
        const safe = Number.isFinite(v) ? v : rMin;
        if (safe < minV) minV = safe;
        if (safe > maxV) maxV = safe;
        line.push(safe);
      }
      data.push(line);
    }
    const range: [number, number] = spec.range ?? [Math.round(minV), Math.round(maxV || rMax)];
    return { data, range };
  }

  const seed = Math.round(spec.seed ?? 1);
  const roughness = Math.max(0, Math.min(1, spec.roughness ?? 0.48));
  const octaves = Math.max(1, Math.min(6, Math.round(spec.octaves ?? 5)));
  const features = spec.features ?? [];
  const hasFeatures = features.length > 0;

  const data: number[][] = [];
  let minV = Infinity;
  let maxV = -Infinity;

  for (let row = 0; row < sampleSize; row++) {
    const nz = (row / (sampleSize - 1)) * 2 - 1;
    const line: number[] = [];
    for (let col = 0; col < sampleSize; col++) {
      const nx = (col / (sampleSize - 1)) * 2 - 1;
      const wx = (fbm2D(nx * 1.9 + 3.1, nz * 1.9 - 1.7, seed + 17, 3) - 0.5) * 0.42;
      const wz = (fbm2D(nx * 1.9 - 2.4, nz * 1.9 + 4.3, seed + 41, 3) - 0.5) * 0.42;
      const ridgeNoise = ridgedFbm2D((nx + wx) * 2.15, (nz + wz) * 2.15, seed, octaves);
      const broadNoise = fbm2D((nx + wx * 0.5) * 1.3, (nz + wz * 0.5) * 1.3, seed + 97, 3);

      let normH = hasFeatures
        ? (0.14 + ridgeNoise * 0.46 + broadNoise * 0.16) * (0.35 + roughness * 0.9)
        : ridgeNoise * (0.55 + roughness * 0.45) + broadNoise * 0.25;

      for (const f of features) {
        const dx = nx - f.x;
        const dz = nz - f.z;
        const rad = Math.max(0.05, f.radius ?? 0.35);
        const hNorm = Math.abs(f.height) <= 1.5 ? f.height : f.height / rSpan;
        const edgeJitter = 1 + (broadNoise - 0.5) * 0.24 * roughness;

        if (f.kind === 'caldera') {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          const rimW = Math.max(0.12, Math.min(0.75, f.rim ?? 0.32));
          const rimRing = Math.exp(-(((r - 1.0) / rimW) ** 2));
          const innerBowl = Math.exp(-((r / 0.62) ** 2.4));
          const outerApron = Math.exp(-((Math.max(0, r - 1.0) / 0.95) ** 1.5)) * 0.42;
          normH += hNorm * (rimRing * 0.95 + outerApron - innerBowl * 0.52);
        } else if (f.kind === 'ridge') {
          const radAng = (f.angle ?? 0) * DEG;
          const ca = Math.cos(radAng);
          const sa = Math.sin(radAng);
          const lx = dx * ca + dz * sa;
          const lz = -dx * sa + dz * ca;
          const aspect = Math.max(1.2, f.aspect ?? 2.8);
          const along = lx / (rad * aspect);
          const perp = lz / (rad * 0.48 * edgeJitter);
          const spine = Math.exp(-(Math.abs(perp) ** 1.25)) * Math.exp(-along * along * 1.15);
          normH += hNorm * spine * (0.78 + 0.36 * ridgeNoise);
        } else if (f.kind === 'peak') {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          normH += hNorm * Math.exp(-(r ** 1.35)) * (0.82 + 0.3 * ridgeNoise);
        } else if (f.kind === 'basin') {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          normH -= Math.abs(hNorm) * Math.exp(-(r ** 2.1));
        } else {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          const t = Math.max(0, Math.min(1, (r - 0.62) / 0.38));
          normH += hNorm * (1 - t * t * (3 - 2 * t));
        }
      }

      if (normH < minV) minV = normH;
      if (normH > maxV) maxV = normH;
      line.push(normH);
    }
    data.push(line);
  }

  const rawSpan = Math.max(1e-4, maxV - minV);
  for (let row = 0; row < sampleSize; row++) {
    for (let col = 0; col < sampleSize; col++) {
      data[row]![col] = rMin + ((data[row]![col]! - minV) / rawSpan) * rSpan;
    }
  }
  return { data, range: [rMin, rMax] };
}

interface ResolvedSurface {
  normAt: (nx: number, nz: number) => number;
  valueAt: (nx: number, nz: number) => number;
  range: [number, number];
  isFlat: boolean;
}

function buildGridSurface(grid: number[][], explicitRange?: [number, number]): ResolvedSurface {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0]!.length : 0;
  if (rows < 2 || cols < 2) {
    return { normAt: () => 0, valueAt: () => 0, range: explicitRange ?? [0, 500], isFlat: true };
  }
  let dataMin = Infinity;
  let dataMax = -Infinity;
  for (const row of grid) {
    for (const val of row) {
      if (Number.isFinite(val)) {
        if (val < dataMin) dataMin = val;
        if (val > dataMax) dataMax = val;
      }
    }
  }
  if (!Number.isFinite(dataMin)) {
    dataMin = 0;
    dataMax = 0;
  }
  const range: [number, number] = explicitRange ?? [Math.round(dataMin), Math.round(dataMax)];
  const normMin = explicitRange ? Math.min(explicitRange[0], dataMin) : dataMin;
  const normMax = explicitRange ? Math.max(explicitRange[1], dataMax) : dataMax;
  const normSpan = Math.max(1, normMax - normMin);
  const isFlat = dataMax - dataMin < 0.001;

  const sampleRaw = (nx: number, nz: number) => {
    const u = Math.max(0, Math.min(1, (nx + 1) * 0.5)) * (cols - 1);
    const v = Math.max(0, Math.min(1, (nz + 1) * 0.5)) * (rows - 1);
    const c0 = Math.floor(u);
    const r0 = Math.floor(v);
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);
    const tx = u - c0;
    const tz = v - r0;
    const a = grid[r0]![c0]!;
    const b = grid[r0]![c1]!;
    const c = grid[r1]![c0]!;
    const d = grid[r1]![c1]!;
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  };

  return {
    valueAt: sampleRaw,
    normAt: (nx, nz) => Math.max(0, (sampleRaw(nx, nz) - normMin) / normSpan),
    range,
    isFlat,
  };
}

function buildFnSurface(fn: (x: number, z: number) => number, explicitRange?: [number, number]): ResolvedSurface {
  let minV = Infinity;
  let maxV = -Infinity;
  for (let r = 0; r <= 16; r++) {
    const nz = (r / 16) * 2 - 1;
    for (let c = 0; c <= 16; c++) {
      const nx = (c / 16) * 2 - 1;
      const v = fn(nx, nz);
      if (Number.isFinite(v)) {
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
  }
  if (!Number.isFinite(minV)) {
    minV = 0;
    maxV = 0;
  }
  const span = Math.max(1e-4, maxV - minV);
  const isFlat = span < 1e-4;
  const range: [number, number] = explicitRange ?? [Math.round(minV), Math.round(maxV || 500)];
  return {
    isFlat,
    range,
    normAt: (nx, nz) => {
      const v = fn(nx, nz);
      if (!Number.isFinite(v) || isFlat) return 0;
      return (v - minV) / span;
    },
    valueAt: (nx, nz) => {
      const v = fn(nx, nz);
      return Number.isFinite(v) ? v : range[0];
    },
  };
}

export function resolveTopoSurface(surface: TopoSurface, elevationRange?: [number, number]): ResolvedSurface {
  if (surface === 'flat') {
    return { normAt: () => 0, valueAt: () => 0, range: elevationRange ?? [0, 500], isFlat: true };
  }
  if (typeof surface === 'function') return buildFnSurface(surface, elevationRange);
  if (Array.isArray(surface)) return buildGridSurface(surface, elevationRange);
  if (surface.type === 'grid') return buildGridSurface(surface.data, elevationRange ?? surface.range);
  if (surface.type === 'custom') {
    const gen = generateCustomElevation(surface, 96);
    return buildGridSurface(gen.data, elevationRange ?? gen.range);
  }
  return { normAt: () => 0, valueAt: () => 0, range: elevationRange ?? [0, 1000], isFlat: true };
}

/* ---- шипы: GLSL-формула оригинала ------------------------------------------- */
interface NormalizedSpike {
  wx: number;
  wz: number;
  amplitude: number;
  radiusWorld: number;
  sharpness: number;
  harmonics: number;
}

function evalSpikesAt(wx: number, wz: number, spikes: NormalizedSpike[]): number {
  let total = 0;
  for (const sp of spikes) {
    const amp = sp.amplitude;
    if (amp <= 0.0001) continue;
    const sig = Math.max(0.12, sp.radiusWorld);
    const sharp = Math.max(0.45, Math.min(1.4, sp.sharpness));
    const dx = wx - sp.wx;
    const dz = wz - sp.wz;
    const rMain = Math.hypot(dx * 2.25, dz * 1.15);
    let h = Math.exp(-((rMain / (sig * 0.22)) ** sharp));
    h += 0.12 * Math.exp(-Math.hypot(dx, dz) / (sig * 0.78));
    if (sp.harmonics > 0.5) {
      const r1 = Math.hypot((dx + sig * 0.34) * 2.25, (dz - sig * 0.24) * 1.35);
      const r2 = Math.hypot((dx - sig * 0.3) * 2.25, (dz - sig * 0.14) * 1.35);
      const r3 = Math.hypot((dx + sig * 0.18) * 2.15, (dz + sig * 0.26) * 1.35);
      const r4 = Math.hypot((dx - sig * 0.46) * 2.1, (dz + sig * 0.12) * 1.35);
      h += 0.54 * Math.exp(-((r1 / (sig * 0.15)) ** sharp));
      h += 0.44 * Math.exp(-((r2 / (sig * 0.14)) ** sharp));
      h += 0.34 * Math.exp(-((r3 / (sig * 0.14)) ** sharp));
      h += 0.22 * Math.exp(-((r4 / (sig * 0.13)) ** sharp));
    }
    total += amp * h;
  }
  return total;
}

/* ---- зоны: SDF оригинала ----------------------------------------------------- */
function sdPolygon2D(px: number, pz: number, pts: [number, number][]): number {
  const n = pts.length;
  let minDistSq = Infinity;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = pts[i]![0];
    const az = pts[i]![1];
    const bx = pts[j]![0];
    const bz = pts[j]![1];
    if ((az > pz) !== (bz > pz) && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside;
    const ex = bx - ax;
    const ez = bz - az;
    const wx = px - ax;
    const wz = pz - az;
    const denom = ex * ex + ez * ez;
    const t = denom > 1e-10 ? Math.max(0, Math.min(1, (wx * ex + wz * ez) / denom)) : 0;
    const dx = wx - ex * t;
    const dz = wz - ez * t;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  return inside ? -Math.sqrt(minDistSq) : Math.sqrt(minDistSq);
}

function sdRadial2D(px: number, pz: number, cx: number, cz: number, rad: number, sectors: number, seed: number): number {
  const dx = px - cx;
  const dz = pz - cz;
  const dist = Math.hypot(dx, dz);
  const theta = Math.atan2(dz, dx);
  const normA = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
  const secIdx = Math.floor(normA * sectors);
  const hRaw = Math.sin(secIdx * 12.9898 + seed * 78.233) * 43758.5453;
  const hStep = hRaw - Math.floor(hRaw);
  return dist - rad * (0.76 + 0.3 * hStep);
}

function zoneSd(zone: EvaTopoZone, px: number, pz: number): number {
  const cx = zone.x ?? 0;
  const cz = zone.z ?? 0;
  const rad = zone.radius ?? 0.3;
  if (zone.points && zone.points.length >= 3) {
    const pts = zone.points.map((v): [number, number] => (Array.isArray(v) ? v : [v.x ?? 0, v.z ?? 0]));
    return sdPolygon2D(px, pz, pts);
  }
  if (zone.shape === 'radial') return sdRadial2D(px, pz, cx, cz, rad, zone.sectors ?? 12, hashStr(zone.id ?? zone.label ?? 'z'));
  return Math.hypot(px - cx, pz - cz) - rad;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % 1000;
}

const TONE_TO_PALETTE: Record<TopoTone, keyof EvaPalette> = {
  red: 'alert',
  blue: 'blue',
  yellow: 'accent',
  amber: 'accent',
  mint: 'mint',
};

/* ---- компонент ---------------------------------------------------------------- */
export function TopoMap({
  surface,
  elevationRange,
  unit = 'M',
  contourLevels = 22,
  step,
  waterLevel,
  spikes = [],
  zones = [],
  showZones = true,
  markers = [],
  showMarkers = true,
  showLabels = true,
  selectedMarkerId,
  defaultSelectedMarkerId,
  onSelectMarker,
  layers = [],
  frame = false,
  onSurfaceLoad,
  defaultView = '3d',
  yaw = 22,
  interactive = true,
  header = false,
  controls = true,
  elevationRuler = false,
  readouts,
  telemetry = false,
  footer,
  height = 520,
  width = 64,
}: TopoMapProps) {
  const { palette } = useTheme();
  const rows = Math.max(6, Math.round(height / 16));
  const cols = Math.max(16, width);

  const resolved = useMemo(() => resolveTopoSurface(surface, elevationRange), [surface, elevationRange]);

  const normSpikes = useMemo<NormalizedSpike[]>(
    () =>
      spikes.slice(0, 6).map((s) => ({
        wx: s.x ?? 0,
        wz: s.z ?? 0,
        amplitude: s.amplitude ?? 1.35,
        radiusWorld: (s.radius ?? 0.24) * 10,
        sharpness: s.sharpness ?? 0.78,
        harmonics: s.harmonics === false ? 0 : 1,
      })),
    [spikes],
  );

  useEffect(() => {
    onSurfaceLoad?.({ min: resolved.range[0], max: resolved.range[1], width: cols, height: rows });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved, cols, rows]);

  const [innerSel, setInnerSel] = useState<string | null>(defaultSelectedMarkerId ?? null);
  const selId = selectedMarkerId !== undefined ? selectedMarkerId : innerSel;
  const selectMarker = (id: string | null) => {
    if (selectedMarkerId === undefined) setInnerSel(id);
    onSelectMarker?.(id);
  };

  const { isFocused } = useEvaFocus({ isDisabled: !interactive });
  const markerIds = showMarkers ? markers.map((m) => m.id) : [];
  const selIndex = selId ? markerIds.indexOf(selId) : -1;
  useInput(
    (input, k) => {
      if (k.leftArrow || k.rightArrow) {
        if (markerIds.length === 0) return;
        const dir = k.rightArrow ? 1 : -1;
        const next = markerIds[(selIndex + dir + markerIds.length) % markerIds.length]!;
        selectMarker(next);
      } else if (k.return || input === ' ') {
        selectMarker(selId ? null : (markerIds[0] ?? null));
      } else if (k.escape) selectMarker(null);
    },
    { isActive: isFocused && interactive },
  );

  // Поле высот: изолинии рисуются на braille-растре (2×4 точки на ячейку) —
  // разрешения ячейки для чистых колец не хватает, как показал marching squares.
  const dotW = cols * 2;
  const dotH = rows * 4;
  const nx = (c: number) => (c / (cols - 1)) * 2 - 1;
  const nz = (r: number) => (r / (rows - 1)) * 2 - 1;
  const nxD = (d: number) => (d / (dotW - 1)) * 2 - 1;
  const nzD = (d: number) => (d / (dotH - 1)) * 2 - 1;

  const levels = step && step > 0 ? 0 : contourLevels;
  const levelAtDot = (dx: number, dy: number) => {
    const x = nxD(dx);
    const z = nzD(dy);
    const v = resolved.valueAt(x, z) + evalSpikesAt(x, z, normSpikes) * (resolved.range[1] - resolved.range[0]) * 0.4;
    if (step && step > 0) return v / step;
    return resolved.normAt(x, z) * levels + evalSpikesAt(x, z, normSpikes) * levels * 0.4;
  };
  const isWaterDot = (dx: number, dy: number) =>
    waterLevel !== undefined && !resolved.isFlat && resolved.valueAt(nxD(dx), nzD(dy)) < waterLevel;

  // Сетка уровней по точкам растра + один проход сглаживания.
  const lv: number[][] = (() => {
    const raw = Array.from({ length: dotH }, (_, y) =>
      Array.from({ length: dotW }, (_, x) => levelAtDot(x, y)),
    );
    const out: number[][] = Array.from({ length: dotH }, () => Array.from({ length: dotW }, () => 0));
    for (let y = 0; y < dotH; y += 1) {
      for (let x = 0; x < dotW; x += 1) {
        let sum = 0;
        let n = 0;
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const yy = y + dr;
            const xx = x + dc;
            if (yy < 0 || yy >= dotH || xx < 0 || xx >= dotW) continue;
            sum += raw[yy]![xx]!;
            n += 1;
          }
        }
        out[y]![x] = sum / n;
      }
    }
    return out;
  })();

  const crosses = (a: number, b: number) => Math.floor(a) !== Math.floor(b);
  const contourAt = (x: number, y: number, scale: number): boolean => {
    if (isWaterDot(x, y)) return false;
    const v = lv[y]![x]! * scale;
    if (x + 1 < dotW && crosses(lv[y]![x + 1]! * scale, v)) return true;
    if (y + 1 < dotH && crosses(lv[y + 1]![x]! * scale, v)) return true;
    if (x > 0 && crosses(lv[y]![x - 1]! * scale, v)) return true;
    if (y > 0 && crosses(lv[y - 1]![x]! * scale, v)) return true;
    return false;
  };
  const minorLines = renderBraille(cols, rows, (x, y) => contourAt(x, y, 1));
  const majorLines = renderBraille(cols, rows, (x, y) => contourAt(x, y, 0.2));

  interface Cell {
    ch: string;
    color: string;
    bold?: boolean;
  }
  const grid: (Cell | null)[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const major = majorLines[r]?.[c];
      const minor = minorLines[r]?.[c];
      if (major && major !== ' ') return { ch: major, color: palette.ink, bold: true };
      if (minor && minor !== ' ') return { ch: minor, color: palette.mint };
      return null;
    }),
  );

  // Зоны: контур + редкая заливка.
  if (showZones) {
    const cellW = 2 / (cols - 1);
    for (const zone of zones) {
      const tone = TONE_TO_PALETTE[zone.tone ?? 'red'];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const sd = zoneSd(zone, nx(c), nz(r));
          if (Math.abs(sd) < cellW * 1.2) {
            grid[r]![c] = { ch: '+', color: palette[tone], bold: true };
          } else if (sd < 0 && (zone.opacity ?? 0.34) > 0 && (c + r * 2) % 5 === 0 && !grid[r]![c]) {
            grid[r]![c] = { ch: '·', color: palette[tone] };
          }
        }
      }
    }
  }

  // Маркеры поверх.
  if (showMarkers) {
    for (const m of markers) {
      const c = Math.round(((m.x ?? 0) + 1) * 0.5 * (cols - 1));
      const r = Math.round(((m.z ?? 0) + 1) * 0.5 * (rows - 1));
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const selected = m.id === selId;
      grid[r]![c] = {
        ch: selected ? '◈' : '◆',
        color: palette[selected ? 'accent' : TONE_TO_PALETTE[m.tone ?? 'amber']],
        bold: true,
      };
    }
  }

  const formatElev = (v: number) => `${Math.round(v)}${unit}`;
  const visibleLayers = layers.filter((l) => l.visible !== false);

  const rulerTicks = elevationRuler
    ? (r: number): string => {
        if (r === 0) return formatElev(resolved.range[1]);
        if (r === rows - 1) return formatElev(resolved.range[0]);
        return r % 4 === 0 ? '┤' : '';
      }
    : () => '';

  return (
    <Box flexDirection="column">
      {header && (
        <Text>
          <Text bold color={palette.accent}>
            {header.title}
          </Text>
          {header.jp ? <Text color={palette.muted}>{` ${header.jp}`}</Text> : null}
          {header.subtitle ? <Text color={palette.muted}>{` · ${header.subtitle}`}</Text> : null}
          {header.badge ? (
            <Text bold color={palette[TONE_TO_PALETTE[header.badgeTone ?? 'amber']]}>{` [ ${header.badge} ]`}</Text>
          ) : null}
        </Text>
      )}
      {grid.map((cells, r) => (
        <Text key={r}>
          <Spans
            spans={groupSpans(cells.map((cell) => ({ char: cell?.ch ?? ' ', color: cell?.color ?? palette.muted, bold: cell?.bold })))}
          />
          {elevationRuler ? <Text color={palette.muted}>{` ${rulerTicks(r)}`}</Text> : null}
        </Text>
      ))}
      {frame && <Text color={palette.muted}>{`+${'─'.repeat(cols - 2)}+`}</Text>}
      {telemetry && (
        <Text color={palette.muted}>{`AZM ${String(Math.round(yaw)).padStart(3, '0')}° · VIEW ${defaultView.toUpperCase()} · GRID ${cols}×${rows}`}</Text>
      )}
      {readouts?.map((ro) => (
        <Text key={ro.label}>
          <Text color={palette.muted}>{ro.label.padEnd(14)}</Text>
          {ro.progress !== undefined && (
            <Text color={palette[TONE_TO_PALETTE[ro.tone ?? 'mint']]}>
              {'█'.repeat(Math.round(Math.max(0, Math.min(1, ro.progress)) * 10)).padEnd(10, '─')}{' '}
            </Text>
          )}
          <Text color={palette.ink}>{ro.value}</Text>
        </Text>
      ))}
      {showLabels && visibleLayers.length > 0 && (
        <Text color={palette.muted}>
          {`LAYERS : ${visibleLayers.map((l) => (l.label ? `${l.label} (${l.kind})` : l.kind)).join(' · ')}`}
        </Text>
      )}
      {showMarkers && markers.length > 0 && (
        <Text color={palette.muted}>
          {markers
            .map((m) => {
              const selected = m.id === selId;
              const text = `${selected ? '◈' : '◆'} ${m.label}${selected && m.detail ? ` — ${m.detail}` : ''}`;
              return text;
            })
            .join('  ')}
        </Text>
      )}
      {footer && <Text color={palette.muted}>{footer}</Text>}
      {isFocused && interactive && controls && (
        <StatusHint
          items={[
            { key: '←→', label: 'маркер' },
            { key: 'ENTER', label: selId ? 'открепить' : 'закрепить' },
            { key: 'ESC', label: 'сброс' },
          ]}
        />
      )}
    </Box>
  );
}
