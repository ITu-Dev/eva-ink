import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import {
  Connectors,
  CONNECTORS_ORDER,
  CONNECTORS_SWEEP_MS,
  CONNECTORS_TOTAL,
  connectorsPreset,
  useConnectorsAutoplay,
} from './index.js';

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

const countSeated = (frame: string) => frame.split('═╪═').length - 1;

describe('Connectors', () => {
  it('дефолт: пресет critical, стена планок (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Connectors />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('═╪═');
    expect(frame).toContain('═>');
    expect(frame).toContain('BORDER-LINE');
    expect(frame).toContain(`${connectorsPreset('critical').length}/${CONNECTORS_TOTAL} SEATED`);
    expect(frame).toContain('ABSOLUTE-LINE');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('пресеты: standby сажает всё, berserk — только левый банк', () => {
    expect(connectorsPreset('standby')).toHaveLength(CONNECTORS_TOTAL);
    expect(connectorsPreset('berserk').length).toBeLessThan(connectorsPreset('contact').length);
    expect(connectorsPreset('contact').length).toBeLessThan(connectorsPreset('standby').length);
  });

  it('sweep при монтировании: колонки сажаются слева направо по тактам', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Connectors sweepOnMount />
      </ThemeProvider>,
    );
    const atStart = countSeated(app.lastFrame()!);
    act(() => vi.advanceTimersByTime(CONNECTORS_SWEEP_MS + 500));
    const atEnd = countSeated(app.lastFrame()!);
    expect(atEnd).toBe(connectorsPreset('critical').length);
    expect(atStart).toBeLessThan(atEnd);
    // sweep доиграл: дальше кадр статичен
    const done = app.lastFrame();
    act(() => vi.advanceTimersByTime(1000));
    expect(app.lastFrame()).toBe(done);
    app.unmount();
  });

  it('смена sweepKey проигрывает sweep заново', () => {
    function Probe({ k }: { k: number }) {
      return (
        <ThemeProvider layer="mono">
          <Connectors sweepKey={k} />
        </ThemeProvider>
      );
    }
    const app = render(<Probe k={0} />);
    const settled = countSeated(app.lastFrame()!);
    act(() => app.rerender(<Probe k={1} />));
    expect(countSeated(app.lastFrame()!)).toBeLessThan(settled);
    act(() => vi.advanceTimersByTime(CONNECTORS_SWEEP_MS + 500));
    expect(countSeated(app.lastFrame()!)).toBe(settled);
    app.unmount();
  });

  it('reducedMotion пропускает sweep: сразу финальная стена, статично', () => {
    const app = render(
      <ThemeProvider layer="mono" reducedMotion>
        <Connectors sweepOnMount />
      </ThemeProvider>,
    );
    expect(countSeated(app.lastFrame()!)).toBe(connectorsPreset('critical').length);
    const a = app.lastFrame();
    act(() => vi.advanceTimersByTime(2000));
    expect(app.lastFrame()).toBe(a);
    app.unmount();
  });

  it('клавиатура: Tab — фокус, стрелки — курсор, Enter переключает коннектор', () => {
    const onValueChange = vi.fn();
    const app = render(
      <ThemeProvider layer="mono">
        <Connectors onValueChange={onValueChange} />
      </ThemeProvider>,
    );
    act(() => app.stdin.write('\t'));
    const focused = app.lastFrame()!;
    expect(focused).toContain('R-0301 seated'); // курсор на первом коннекторе стены
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    const first = CONNECTORS_ORDER[0]!;
    // первый коннектор (a0) посажен в пресете critical → Enter снимает его
    expect(onValueChange.mock.calls[0]![0]).not.toContain(first);
    app.unmount();
  });

  it('variant="coupling" рисует вилку/розетку', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Connectors variant="coupling" />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('╞╪╡');
    expect(frame).toContain('> <');
    app.unmount();
  });

  it('labels="none" убирает и заголовки, и статус-строку', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Connectors labels="none" />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).not.toContain('SEATED');
    expect(frame).toContain('═╪═');
    app.unmount();
  });

  it('useConnectorsAutoplay снимает и сажает коннекторы по очереди', () => {
    let current: string[] = [];
    function Probe() {
      current = useConnectorsAutoplay(connectorsPreset('standby'), { stepMs: 500, holdMs: 1000, severedHoldMs: 500 });
      return <Text>{current.length}</Text>;
    }
    const app = render(
      <ThemeProvider layer="mono">
        <Probe />
      </ThemeProvider>,
    );
    expect(current).toHaveLength(CONNECTORS_TOTAL);
    // держит паузу (1000/500 = 2 такта), затем снимает по одному
    act(() => vi.advanceTimersByTime(1000));
    expect(current.length).toBe(CONNECTORS_TOTAL - 1);
    act(() => vi.advanceTimersByTime(500 * (CONNECTORS_TOTAL - 1)));
    expect(current.length).toBe(0);
    app.unmount();
  });
});
