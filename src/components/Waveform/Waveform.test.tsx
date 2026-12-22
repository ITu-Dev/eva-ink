import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { Waveform } from './index.js';

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

describe('Waveform', () => {
  it('дефолты: рейки, ось ±5, шапка с PHASE +12', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Waveform title="TEST" readout width={40} height={4} />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('TEST');
    expect(frame).toContain('PHASE');
    expect(frame).toContain('+12');
    expect(frame).toContain('─'.repeat(40));
    expect(frame).toContain('+5');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('волна движется: такт N и N+1 различаются', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Waveform width={40} height={4} />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toBe(first);
    app.unmount();
  });

  it('paused и speed=0 замораживают кадр', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Waveform width={40} height={4} paused />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(1500));
    expect(app.lastFrame()).toBe(first);
    app.unmount();

    const frozen = render(
      <ThemeProvider layer="mono">
        <Waveform width={40} height={4} speed={0} />
      </ThemeProvider>,
    );
    const f0 = frozen.lastFrame();
    act(() => vi.advanceTimersByTime(1500));
    expect(frozen.lastFrame()).toBe(f0);
    frozen.unmount();
  });

  it('|phase| > tolerance (22) красит offset в alert', () => {
    const ok = render(
      <ThemeProvider layer="truecolor">
        <Waveform width={40} height={4} phase={12} />
      </ThemeProvider>,
    );
    expect(ok.lastFrame()).not.toContain('38;2;227;28;24');
    ok.unmount();

    const over = render(
      <ThemeProvider layer="truecolor">
        <Waveform width={40} height={4} phase={30} />
      </ThemeProvider>,
    );
    expect(over.lastFrame()).toContain('38;2;227;28;24');
    over.unmount();
  });

  it('legend=true перечисляет видимые трубки; reference режет набор', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Waveform width={40} height={4} legend />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('SIGNAL');
    expect(app.lastFrame()).toContain('OFFSET');
    expect(app.lastFrame()).toContain('CARRIER');
    app.unmount();

    const ref = render(
      <ThemeProvider layer="mono">
        <Waveform width={40} height={4} legend reference />
      </ThemeProvider>,
    );
    expect(ref.lastFrame()).toContain('REFERENCE');
    expect(ref.lastFrame()).not.toContain('OFFSET');
    ref.unmount();
  });

  it('кастомные тики оси', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Waveform width={40} height={4} ticks={{ min: 0, max: 10, step: 5, format: (n) => `#${n}` }} />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('#10');
    app.unmount();
  });
});
