import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { PhasePlot } from './index.js';

const CHANNELS = [
  { id: 'a', label: 'LINK A', noise: 0, target: 20, drift: 60 },
  { id: 'b', label: 'LINK B', noise: 0, target: 10, drift: 0 },
];

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

describe('PhasePlot', () => {
  it('веер двух каналов (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} width={48} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('PHASE CONVERGENCE');
    expect(frame).toContain('OFFSET Δφ °');
    expect(frame).toContain('LINK A');
    expect(frame).toContain('█');
    expect(frame).toContain('±0');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('маркер следует за управляемым офсетом: + вправо, − влево', () => {
    const right = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} offsets={{ a: 60, b: 60 }} range={90} width={48} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const rightFrame = right.lastFrame()!;
    const rightAxis = rightFrame.split('\n').find((l) => l.includes('█'))!;
    right.unmount();

    const left = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} offsets={{ a: -60, b: -60 }} range={90} width={48} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const leftAxis = left.lastFrame()!.split('\n').find((l) => l.includes('█'))!;
    left.unmount();

    expect(rightAxis.indexOf('█')).toBeGreaterThan(leftAxis.indexOf('█'));
  });

  it('веер едет по тактам в drifting', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} scenario="drifting" duration={1000} width={48} />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toBe(first);
    app.unmount();
  });

  it('paused: статичный кадр', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} scenario="drifting" paused width={48} />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(1500));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });

  it('края лимита ┃ на оси; showLimit=false убирает', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} width={48} />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('┃');
    app.unmount();

    const bare = render(
      <ThemeProvider layer="mono">
        <PhasePlot channels={CHANNELS} showLimit={false} width={48} />
      </ThemeProvider>,
    );
    expect(bare.lastFrame()).not.toContain('┃');
    bare.unmount();
  });
});
