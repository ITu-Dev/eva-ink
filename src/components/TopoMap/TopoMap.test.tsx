import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { TopoMap, generateCustomElevation, resolveTopoSurface } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const SURFACE = {
  type: 'custom' as const,
  seed: 7,
  range: [0, 1200] as [number, number],
  features: [
    { kind: 'peak' as const, x: -0.3, z: -0.2, height: 900 },
    { kind: 'caldera' as const, x: 0.45, z: 0.35, height: 700, radius: 0.4 },
  ],
};

const MARKERS = [
  { id: 'a', label: 'GEO-2', x: -0.3, z: -0.2, tone: 'amber' as const, detail: 'UPLINK 2GB/S' },
  { id: 'b', label: 'K4-07', x: 0.5, z: 0.4, tone: 'mint' as const },
];

describe('TopoMap', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('рельеф с шипом, зоной и маркерами', () => {
      const app = renderIn(
        layer,
        <TopoMap
          surface={SURFACE}
          contourLevels={14}
          spikes={[{ x: 0.1, z: -0.4, amplitude: 1.6 }]}
          zones={[{ shape: 'circle', x: -0.5, z: 0.5, radius: 0.3, tone: 'red' }]}
          markers={MARKERS}
          header={{ title: 'GEOGRID-3', jp: '地形', badge: 'LIVE', badgeTone: 'mint' }}
          elevationRuler
          telemetry
          height={288}
          width={56}
        />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('изолинии есть; flat-поверхность — пустое поле', () => {
    const relief = renderIn('ansi', <TopoMap surface={SURFACE} height={288} width={56} />);
    expect(stripAnsi(relief.lastFrame()!)).toMatch(/[\u2801-\u28FF]/);
    relief.unmount();
    const flat = renderIn('ansi', <TopoMap surface="flat" height={288} width={56} />);
    const frame = stripAnsi(flat.lastFrame()!);
    expect(frame.replace(/[\s\n]/g, '')).toBe('');
    flat.unmount();
  });

  it('вода отсекает низины до береговой линии', () => {
    const app = renderIn('ansi', <TopoMap surface={SURFACE} waterLevel={300} height={288} width={56} />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toMatch(/[\u2801-\u28FF]/);
    app.unmount();
  });

  it('маркеры выбираются стрелками, деталь раскрывается', () => {
    const app = renderIn('ansi', <TopoMap surface={SURFACE} markers={MARKERS} height={288} width={56} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\x1b[C')); // →
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('◈ GEO-2');
    expect(frame).toContain('UPLINK 2GB/S');
    app.unmount();
  });

  it('onSurfaceLoad получает мету поверхности', () => {
    const onSurfaceLoad = vi.fn();
    const app = renderIn('ansi', <TopoMap surface={SURFACE} onSurfaceLoad={onSurfaceLoad} height={160} width={40} />);
    expect(onSurfaceLoad).toHaveBeenCalledWith({ min: 0, max: 1200, width: 40, height: 10 });
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn('mono', <TopoMap surface={SURFACE} markers={MARKERS} height={288} width={56} />);
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });

  it('generateCustomElevation: детерминизм и диапазон', () => {
    const a = generateCustomElevation(SURFACE, 32);
    const b = generateCustomElevation(SURFACE, 32);
    expect(a.data).toEqual(b.data);
    expect(a.range).toEqual([0, 1200]);
    let min = Infinity;
    let max = -Infinity;
    for (const row of a.data) for (const v of row) { if (v < min) min = v; if (v > max) max = v; }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(1200);
  });

  it('resolveTopoSurface: матрица и функция', () => {
    const grid = resolveTopoSurface([[0, 0], [0, 100]]);
    expect(grid.range).toEqual([0, 100]);
    const fn = resolveTopoSurface((x, z) => x + z);
    expect(fn.isFlat).toBe(false);
    const flat = resolveTopoSurface('flat');
    expect(flat.isFlat).toBe(true);
  });
});
