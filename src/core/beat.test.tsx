import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { ThemeProvider } from '../theme/index.js';
import { BEAT_MS, __beatTesting, useBeat, useTick } from './beat.js';

function Tact({ paused }: { paused?: boolean }) {
  const tact = useBeat({ paused });
  return <Text>tact:{tact}</Text>;
}

function HalfBit() {
  const tick = useTick(250);
  return <Text>tick:{tick}</Text>;
}

describe('useBeat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __beatTesting.reset();
  });
  afterEach(() => {
    vi.useRealTimers();
    __beatTesting.reset();
  });

  it('fake-timers двигают такт по 500 мс', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Tact />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toBe('tact:0');
    act(() => vi.advanceTimersByTime(BEAT_MS));
    expect(app.lastFrame()).toBe('tact:1');
    act(() => vi.advanceTimersByTime(BEAT_MS * 3));
    expect(app.lastFrame()).toBe('tact:4');
    app.unmount();
  });

  it('useTick(250) тикает полубитом', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <HalfBit />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(app.lastFrame()).toBe('tick:4');
    app.unmount();
  });

  it('таймер останавливается без подписчиков', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Tact />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(1);
    act(() => vi.advanceTimersByTime(BEAT_MS));
    expect(app.lastFrame()).toBe('tact:1');
    app.unmount();
    expect(__beatTesting.activeTimers()).toBe(0);
    // После остановки продвижение времени ничего не трогает и не падает.
    act(() => vi.advanceTimersByTime(BEAT_MS * 5));
  });

  it('paused не создаёт подписку и даёт статичный кадр', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Tact paused />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    act(() => vi.advanceTimersByTime(BEAT_MS * 5));
    expect(app.lastFrame()).toBe('tact:0');
    app.unmount();
  });

  it('reducedMotion из темы гасит бит', () => {
    const app = render(
      <ThemeProvider layer="ansi" reducedMotion>
        <Tact />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    act(() => vi.advanceTimersByTime(BEAT_MS * 2));
    expect(app.lastFrame()).toBe('tact:0');
    app.unmount();
  });
});
