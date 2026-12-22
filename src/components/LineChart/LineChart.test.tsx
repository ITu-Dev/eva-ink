import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { LineChart, LINE_MONTHS, lineTrace } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const SERIES = [
  { key: 'sync', label: 'SYNC' },
  { key: 'field', label: 'FIELD' },
];

describe('LineChart', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('фиксированный dataset с легендой и заголовком', () => {
      const app = renderIn(
        layer,
        <LineChart
          data={LINE_MONTHS}
          xKey="month"
          series={SERIES}
          legend
          dots
          title="Sync rate"
          titleJp="同期率"
          height={176}
          width={56}
        />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('лимит: значения на пороге поднимают alarm-плашки', () => {
    const app = renderIn(
      'ansi',
      <LineChart data={LINE_MONTHS} xKey="month" series={SERIES} limit={60} height={176} width={56} />,
    );
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('NEAR LIMIT');
    expect(frame).toContain('DANGER');
    app.unmount();
  });

  it('без лимита alarm-плашек нет; свой alarm-текст подменяет дефолт', () => {
    const calm = renderIn(
      'ansi',
      <LineChart data={LINE_MONTHS} xKey="month" series={SERIES} height={176} width={56} />,
    );
    expect(stripAnsi(calm.lastFrame()!)).not.toContain('NEAR LIMIT');
    calm.unmount();

    const custom = renderIn(
      'ansi',
      <LineChart
        data={LINE_MONTHS}
        xKey="month"
        series={SERIES}
        limit={50}
        alarm={['OVERHEAT']}
        height={176}
        width={56}
      />,
    );
    const frame = stripAnsi(custom.lastFrame()!);
    expect(frame).toContain('OVERHEAT');
    expect(frame).not.toContain('NEAR LIMIT');
    custom.unmount();
  });

  it('curve=step и curve=linear не падают на длинной трассе', () => {
    const trace = lineTrace(32);
    const step = renderIn(
      'ansi',
      <LineChart data={trace} xKey="t" series={[{ key: 'link', label: 'LINK' }]} curve="step" height={176} width={56} />,
    );
    expect(stripAnsi(step.lastFrame()!)).toContain('│');
    step.unmount();
    const linear = renderIn(
      'ansi',
      <LineChart data={trace} xKey="t" series={[{ key: 'link', label: 'LINK' }]} curve="linear" height={176} width={56} />,
    );
    linear.unmount();
  });

  it('пустые данные не падают', () => {
    const app = renderIn('ansi', <LineChart data={[]} xKey="month" series={SERIES} height={176} width={56} />);
    expect(app.lastFrame()).toBeDefined();
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет, ось и легенда читаемы', () => {
    const app = renderIn(
      'mono',
      <LineChart data={LINE_MONTHS} xKey="month" series={SERIES} legend height={176} width={56} />,
    );
    const frame = app.lastFrame()!;
    expect(TRUECOLOR_FG_RE.test(frame)).toBe(false);
    const plain = stripAnsi(frame);
    expect(plain).toContain('JAN');
    expect(plain).toContain('SYNC');
    expect(plain).toContain('FIELD');
    // маркеры легенды разных серий различаются формой
    expect(plain).toContain('●');
    expect(plain).toContain('◆');
    app.unmount();
  });
});
