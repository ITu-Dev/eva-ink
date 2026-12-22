import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Meter, meterLevel } from './index.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('meterLevel (алгоритм HTML <meter>)', () => {
  it('optimum в середине: середина — optimum, края — suboptimal', () => {
    const zone = { min: 0, max: 100, low: 30, high: 70, optimum: 50 };
    expect(meterLevel(50, zone)).toBe('optimum');
    expect(meterLevel(10, zone)).toBe('suboptimal');
    expect(meterLevel(90, zone)).toBe('suboptimal');
  });

  it('optimum снизу: низ — optimum, верх — critical', () => {
    const zone = { min: 0, max: 100, low: 30, high: 70, optimum: 10 };
    expect(meterLevel(20, zone)).toBe('optimum');
    expect(meterLevel(50, zone)).toBe('suboptimal');
    expect(meterLevel(80, zone)).toBe('critical');
  });

  it('optimum сверху: верх — optimum, низ — critical', () => {
    const zone = { min: 0, max: 100, low: 30, high: 70, optimum: 90 };
    expect(meterLevel(80, zone)).toBe('optimum');
    expect(meterLevel(50, zone)).toBe('suboptimal');
    expect(meterLevel(10, zone)).toBe('critical');
  });
});

describe('Meter', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('зоны + маркеры + засечки', () => {
      const app = renderIn(
        layer,
        <Meter value={64} low={30} high={80} label="CORE TEMP" showValue ticks={4} />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('segments', () => {
      const app = renderIn(layer, <Meter value={6} max={10} segments={10} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('тон выводится из зон: optimum → mint (ansi green)', () => {
    const app = renderIn('ansi', <Meter value={50} low={30} high={70} optimum={50} />);
    expect(app.lastFrame()).toContain('\x1b[32m');
    app.unmount();
  });

  it('фиксированный tone перекрывает зоны', () => {
    const app = renderIn('ansi', <Meter value={50} low={30} high={70} optimum={50} tone="red" />);
    expect(app.lastFrame()).toContain('\x1b[31m');
    expect(app.lastFrame()).not.toContain('\x1b[32m');
    app.unmount();
  });

  it('маркеры low/high рисуются по умолчанию, marks={false} гасит их', () => {
    const withMarks = renderIn('ansi', <Meter value={50} low={30} high={70} />);
    expect(stripAnsi(withMarks.lastFrame()!)).toContain('╽');
    withMarks.unmount();
    const noMarks = renderIn('ansi', <Meter value={50} low={30} high={70} marks={false} />);
    expect(stripAnsi(noMarks.lastFrame()!)).not.toContain('╽');
    noMarks.unmount();
  });

  it('засечки: ticks={true} — 10 интервалов, 11 отметок', () => {
    const app = renderIn('ansi', <Meter value={50} ticks />);
    const tickLine = stripAnsi(app.lastFrame()!)
      .split('\n')
      .find((l) => l.includes('┬'))!;
    expect(tickLine.split('┬').length - 1).toBe(11);
    app.unmount();
  });

  it('segments: lit-ячеек по доле заполнения', () => {
    const app = renderIn('ansi', <Meter value={6} max={10} segments={10} />);
    const track = stripAnsi(app.lastFrame()!).split('\n')[0]!;
    expect(track).toBe('██████░░░░');
    app.unmount();
  });

  it('значение прижато вправо', () => {
    const app = renderIn('ansi', <Meter value={64} label="X" showValue />);
    const line = stripAnsi(app.lastFrame()!).split('\n')[0]!;
    expect(line).toHaveLength(20);
    expect(line.endsWith('64%')).toBe(true);
    app.unmount();
  });
});
