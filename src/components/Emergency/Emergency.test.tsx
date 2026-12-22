import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { Emergency } from './index.js';

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

const countHexes = (frame: string) => frame.split('⬡').length - 1;

function renderEmergency(props: Partial<Parameters<typeof Emergency>[0]> = {}) {
  const onOpenChange = props.onOpenChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="mono">
      <Emergency open width={30} height={4} onOpenChange={onOpenChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onOpenChange };
}

describe('Emergency', () => {
  it('open=false ничего не рендерит', () => {
    const onOpenChange = vi.fn();
    const app = render(
      <ThemeProvider layer="mono">
        <Emergency open={false} width={30} height={4} onOpenChange={onOpenChange} />
      </ThemeProvider>,
    );
    expect(app.lastFrame() ?? '').not.toContain('EMERGENCY');
    app.unmount();
  });

  it('док: кандзи, заголовок, код, сообщение, подсказка', () => {
    const { app } = renderEmergency({ code: 'K4-ALM-0712', message: 'HOLD POSITION' });
    const frame = app.lastFrame()!;
    expect(frame).toContain('非常事態');
    expect(frame).toContain('EMERGENCY');
    expect(frame).toContain('K4-ALM-0712');
    expect(frame).toContain('HOLD POSITION');
    expect(frame).toContain('ACKNOWLEDGE');
    app.unmount();
  });

  it('зажигание: стена заполняется по тактам (scatter, seed)', () => {
    const { app } = renderEmergency({ igniteMs: 800, pulse: 'steady' });
    const atStart = countHexes(app.lastFrame()!);
    act(() => vi.advanceTimersByTime(2000));
    const atEnd = countHexes(app.lastFrame()!);
    expect(atStart).toBeGreaterThan(0);
    expect(atEnd).toBeGreaterThan(atStart);
    // шаг соты 2 колонки; 9 ячеек средней строки съедает центральное слово
    expect(atEnd).toBe(Math.floor(30 / 2) * 4 - 'EMERGENCY'.length);
    app.unmount();
  });

  it('strobe: после заполнения стена режется lit/dark по тактам', () => {
    const { app } = renderEmergency({ igniteMs: 800, pulse: 'strobe' });
    act(() => vi.advanceTimersByTime(1500)); // settled (800 + 240)
    const a = app.lastFrame();
    act(() => vi.advanceTimersByTime(500));
    const b = app.lastFrame();
    expect(b).not.toBe(a);
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).toBe(a);
    app.unmount();
  });

  it('steady: после заполнения кадр статичен', () => {
    const { app } = renderEmergency({ igniteMs: 800, pulse: 'steady' });
    act(() => vi.advanceTimersByTime(1500));
    const a = app.lastFrame();
    act(() => vi.advanceTimersByTime(1000));
    expect(app.lastFrame()).toBe(a);
    app.unmount();
  });

  it('reducedMotion: вся стена сразу и статично', () => {
    const onOpenChange = vi.fn();
    const app = render(
      <ThemeProvider layer="mono" reducedMotion>
        <Emergency open width={30} height={4} onOpenChange={onOpenChange} />
      </ThemeProvider>,
    );
    expect(countHexes(app.lastFrame()!)).toBe(Math.floor(30 / 2) * 4 - 'EMERGENCY'.length);
    const a = app.lastFrame();
    act(() => vi.advanceTimersByTime(2000));
    expect(app.lastFrame()).toBe(a);
    app.unmount();
  });

  it('Esc и Enter закрывают dismissible тревогу', () => {
    const onAcknowledge = vi.fn();
    const { app, onOpenChange } = renderEmergency({ onAcknowledge });
    // ink держит одиночный ESC 20 мс (ждёт продолжение CSI), потом сбрасывает
    // как escape — продвигаем таймеры, чтобы дождаться flush
    act(() => {
      app.stdin.write('\x1B');
      vi.advanceTimersByTime(50);
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);

    act(() => app.stdin.write('\r'));
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    app.unmount();
  });

  it('dismissible=false: клавиши не закрывают', () => {
    const onAcknowledge = vi.fn();
    const { app, onOpenChange } = renderEmergency({ dismissible: false, onAcknowledge });
    act(() => {
      app.stdin.write('\x1B');
      vi.advanceTimersByTime(50);
    });
    act(() => app.stdin.write('\r'));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onAcknowledge).not.toHaveBeenCalled();
    expect(app.lastFrame()).not.toContain('ACKNOWLEDGE');
    app.unmount();
  });
});
