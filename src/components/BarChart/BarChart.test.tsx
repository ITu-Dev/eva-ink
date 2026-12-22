import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { BarChart, BAR_SHIFT } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const SERIES = [
  { key: 'core', label: 'CORE' },
  { key: 'aux', label: 'AUX' },
];
const DATA = BAR_SHIFT.slice(0, 8);

describe('BarChart', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('фиксированный dataset: highlight, warn/alert, статус, теги, легенда', () => {
      const app = renderIn(
        layer,
        <BarChart
          data={DATA}
          xKey="hour"
          series={SERIES}
          highlight={[3]}
          warn={90}
          alert={110}
          status={[{ label: 'RADIATION', value: 'NEGATIVE', tone: 'mint' }]}
          tags={['SHIFT A', 'PLANT 02']}
          axes
          legend
          title="Output"
          titleJp="出力"
          height={192}
          width={56}
        />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('энергоплита: база из ╱ под колонками', () => {
    const app = renderIn('ansi', <BarChart data={DATA} xKey="hour" series={SERIES} height={192} width={56} />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('╱╱╱');
    app.unmount();
  });

  it('highlight-колонка рисуется капсулами ▬', () => {
    const app = renderIn(
      'ansi',
      <BarChart data={DATA} xKey="hour" series={SERIES} highlight={[3]} height={192} width={56} />,
    );
    expect(stripAnsi(app.lastFrame()!)).toContain('▬');
    app.unmount();
  });

  it('warn/alert перекрашивают колонки в amber/red (truecolor)', () => {
    const app = renderIn(
      'truecolor',
      <BarChart data={DATA} xKey="hour" series={SERIES} warn={90} alert={110} height={192} width={56} />,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('38;2;240;135;36'); // amber (accent)
    expect(frame).toContain('38;2;227;28;24'); // red (alert)
    app.unmount();
  });

  it('spike поднимает колонки к потолку; false держит спокойную шкалу', () => {
    const calm = renderIn(
      'ansi',
      <BarChart data={DATA} xKey="hour" series={SERIES} spike={false} height={192} width={56} />,
    );
    const calmBlocks = (stripAnsi(calm.lastFrame()!).match(/█/g) ?? []).length;
    calm.unmount();

    const spiked = renderIn(
      'ansi',
      <BarChart data={DATA} xKey="hour" series={SERIES} spike height={192} width={56} />,
    );
    const spikedBlocks = (stripAnsi(spiked.lastFrame()!).match(/█/g) ?? []).length;
    spiked.unmount();

    expect(spikedBlocks).toBeGreaterThan(calmBlocks);
  });

  it('градация верха колонки восьмыми ▁…█', () => {
    const app = renderIn(
      'ansi',
      <BarChart
        data={[{ hour: '00', core: 33 }]}
        xKey="hour"
        series={[{ key: 'core', label: 'CORE' }]}
        height={192}
        width={24}
      />,
    );
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('█');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет, ось и легенда читаемы', () => {
    const app = renderIn(
      'mono',
      <BarChart data={DATA} xKey="hour" series={SERIES} axes legend height={192} width={56} />,
    );
    const frame = app.lastFrame()!;
    expect(TRUECOLOR_FG_RE.test(frame)).toBe(false);
    const plain = stripAnsi(frame);
    expect(plain).toContain('CORE');
    expect(plain).toContain('AUX');
    expect(plain).toContain('00');
    app.unmount();
  });

  it('пустые данные не падают', () => {
    const app = renderIn('ansi', <BarChart data={[]} xKey="hour" series={SERIES} height={192} width={56} />);
    expect(app.lastFrame()).toBeDefined();
    app.unmount();
  });
});
