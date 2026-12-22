import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { OffsetStrips } from './index.js';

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

describe('OffsetStrips', () => {
  it('полосы, значения, теги, ось времени (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <OffsetStrips channels={CHANNELS} width={72} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('OFFSET HISTORY');
    expect(frame).toContain('±90° · LAST 12 s');
    expect(frame).toContain('LINK A');
    expect(frame).toContain('LOCK 同期');
    expect(frame).toContain('NOW');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('управляемый офсет: значение и тег состояния', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <OffsetStrips channels={CHANNELS} offsets={{ a: 45, b: 0 }} threshold={30} width={72} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('+45.0°');
    expect(frame).toContain('OUT OF PHASE 位相逸脱');
    expect(frame).toContain('LOCK 同期');
    app.unmount();
  });

  it('история движется по тактам в lost (канал a слипает)', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <OffsetStrips channels={CHANNELS} scenario="lost" duration={1000} width={72} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toBe(first);
    app.unmount();
  });

  it('paused: статичный кадр', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <OffsetStrips channels={CHANNELS} scenario="drifting" paused width={72} />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(1500));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });

  it('кастомные теги перекрывают дефолтные', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <OffsetStrips channels={CHANNELS} tags={{ lock: { label: 'SYNC' } }} width={72} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    // тег заменяется целиком (shallow merge, как в оригинале)
    expect(app.lastFrame()).toContain('[ SYNC ]');
    app.unmount();
  });

  it('unit=null скрывает заметку; showTimeAxis=false убирает ось', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <OffsetStrips channels={CHANNELS} unit={null} showTimeAxis={false} width={72} />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).not.toContain('LAST');
    expect(frame).not.toContain('NOW');
    app.unmount();
  });
});
