import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Progress, renderGaugeBar } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('Progress', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('заполнение 62% с label и значением', () => {
      const app = renderIn(
        layer,
        <Progress value={62} label="LCL PURITY" showValue />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('indeterminate (value=null), статичный кадр', () => {
      const app = renderIn(layer, <Progress value={null} label="SCAN" />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('lg в рамке', () => {
      const app = renderIn(layer, <Progress value={40} size="lg" box tone="amber" />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('renderGaugeBar: целые блоки + дробный + хвост', () => {
    const bar = renderGaugeBar(10, 0.55);
    const text = bar.map((s) => s.text).join('');
    expect(text).toHaveLength(10);
    expect(text.startsWith('█████')).toBe(true);
  });

  it('дефолтный readout — округлённый процент', () => {
    const app = renderIn('ansi', <Progress value={62} min={0} max={100} showValue />);
    expect(stripAnsi(app.lastFrame()!)).toContain('62%');
    app.unmount();
  });

  it('formatValue заменяет readout', () => {
    const app = renderIn(
      'ansi',
      <Progress value={3} max={5} showValue formatValue={(v) => `${v}/5`} />,
    );
    expect(stripAnsi(app.lastFrame()!)).toContain('3/5');
    app.unmount();
  });

  it('значение выровнено вправо по краю трека', () => {
    const app = renderIn('ansi', <Progress value={62} label="X" showValue />);
    const line = stripAnsi(app.lastFrame()!).split('\n')[0]!;
    expect(line).toHaveLength(20);
    expect(line.endsWith('62%')).toBe(true);
    app.unmount();
  });

  it('indeterminate двигается по биту', () => {
    vi.useFakeTimers();
    const app = renderIn('ansi', <Progress value={null} />);
    const first = app.lastFrame();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(app.lastFrame()).not.toBe(first);
    app.unmount();
    vi.useRealTimers();
  });

  it('indeterminate статичен при reducedMotion', () => {
    vi.useFakeTimers();
    const app = render(
      <ThemeProvider layer="ansi" reducedMotion>
        <Progress value={null} />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(app.lastFrame()).toBe(first);
    app.unmount();
    vi.useRealTimers();
  });

  it('детерминированный Progress не подписывается на бит', () => {
    vi.useFakeTimers();
    const app = renderIn('ansi', <Progress value={10} />);
    const first = app.lastFrame();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(app.lastFrame()).toBe(first);
    app.unmount();
    vi.useRealTimers();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn('mono', <Progress value={62} showValue tone="red" />);
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });
});
