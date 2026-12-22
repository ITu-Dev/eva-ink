import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { AreaChart, AREA_MONTHS, makeInterpolator, mergeRaster } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const SERIES = [
  { key: 'sync', label: 'SYNC' },
  { key: 'field', label: 'FIELD' },
  { key: 'load', label: 'LOAD' },
];

describe('AreaChart', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('stacked + axes + legend, фиксированный dataset', () => {
      const app = renderIn(
        layer,
        <AreaChart
          data={AREA_MONTHS}
          xKey="month"
          series={SERIES}
          stacked
          axes
          legend
          title="Unit load"
          titleJp="負荷"
          height={192}
          width={56}
        />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('нестекнутые области рисуются от нуля', () => {
    const app = renderIn(
      'ansi',
      <AreaChart data={AREA_MONTHS} xKey="month" series={SERIES} axes height={192} width={56} />,
    );
    expect(stripAnsi(app.lastFrame()!)).toContain('└');
    app.unmount();
  });

  it('expanded: подписи y-оси в процентах', () => {
    const app = renderIn(
      'ansi',
      <AreaChart data={AREA_MONTHS} xKey="month" series={SERIES} expanded axes height={192} width={56} />,
    );
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('100%');
    expect(frame).toContain('0%');
    app.unmount();
  });

  it('стекинг не вылезает за растр: все строки кадра в пределах width', () => {
    const app = renderIn(
      'ansi',
      <AreaChart data={AREA_MONTHS} xKey="month" series={SERIES} stacked axes legend height={192} width={56} />,
    );
    const lines = stripAnsi(app.lastFrame()!).split('\n');
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(56);
    }
    app.unmount();
  });

  it('curve=linear и curve=step рендерятся', () => {
    for (const curve of ['linear', 'step'] as const) {
      const app = renderIn(
        'ansi',
        <AreaChart data={AREA_MONTHS} xKey="month" series={SERIES} curve={curve} height={192} width={56} />,
      );
      expect(app.lastFrame()).toBeDefined();
      app.unmount();
    }
  });

  it('пустые данные не падают', () => {
    const app = renderIn('ansi', <AreaChart data={[]} xKey="month" series={SERIES} height={192} width={56} />);
    expect(app.lastFrame()).toBeDefined();
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет, ось и легенда читаемы', () => {
    const app = renderIn(
      'mono',
      <AreaChart data={AREA_MONTHS} xKey="month" series={SERIES} stacked axes legend height={192} width={56} />,
    );
    const frame = app.lastFrame()!;
    expect(TRUECOLOR_FG_RE.test(frame)).toBe(false);
    const plain = stripAnsi(frame);
    expect(plain).toContain('SYNC');
    expect(plain).toContain('FIELD');
    expect(plain).toContain('LOAD');
    app.unmount();
  });

  it('makeInterpolator: natural не вылетает за данные на монотонном входе', () => {
    const f = makeInterpolator([0, 10, 10, 20], 'natural');
    for (let u = 0; u <= 3; u += 0.1) {
      const v = f(u);
      expect(v).toBeGreaterThanOrEqual(-1e-9);
      expect(v).toBeLessThanOrEqual(20 + 1e-9);
    }
    expect(f(0)).toBe(0);
    expect(f(3)).toBe(20);
  });

  it('mergeRaster: поздний слой выигрывает тон ячейки, маски объединяются', () => {
    const grid = mergeRaster(2, 1, [
      { tone: 'mint', dots: [[0, 0]] },
      { tone: 'red', dots: [[1, 0]] },
    ]);
    expect(grid).toHaveLength(1);
    const cell = grid[0]![0]!;
    expect(cell.mask).toBe(0x01 | 0x08);
    expect(cell.tone).toBe('red');
  });
});
