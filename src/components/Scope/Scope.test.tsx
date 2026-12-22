import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { Scope } from './index.js';

// детерминированные каналы: без шума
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

describe('Scope', () => {
  it('шапка, сетка, шкала фазы (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Scope channels={CHANNELS} width={40} height={6} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('REFERENCE SCOPE');
    expect(frame).toContain('基準波形');
    expect(frame).toContain('REF PHASE °');
    expect(frame).toContain('±0');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('трассы движутся по тактам в drifting', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Scope channels={CHANNELS} scenario="drifting" duration={1000} width={40} height={6} />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toBe(first);
    app.unmount();
  });

  it('paused: статичный кадр, бит не тикает', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Scope channels={CHANNELS} scenario="drifting" paused width={40} height={6} />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(1500));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });

  it('канал за пределом: плашка OUT OF PHASE и рамка alert', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <Scope channels={CHANNELS} offsets={{ a: 45, b: 0 }} threshold={30} width={40} height={6} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('OUT OF PHASE');
    expect(frame).toContain('位相逸脱');
    expect(frame).toContain('38;2;227;28;24');
    app.unmount();
  });

  it('в пределе плашки нет; alarm=null глушит', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Scope channels={CHANNELS} offsets={{ a: 5, b: 0 }} threshold={30} width={40} height={6} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toContain('OUT OF PHASE');
    app.unmount();
  });

  it('caption=null и unit=null убирают шапку', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Scope channels={CHANNELS} caption={null} unit={null} width={40} height={6} />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).not.toContain('REFERENCE SCOPE');
    expect(frame).not.toContain('REF PHASE');
    app.unmount();
  });
});
