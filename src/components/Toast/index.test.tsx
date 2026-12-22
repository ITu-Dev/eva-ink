import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { BEAT_MS, __beatTesting } from '../../core/beat.js';
import { Toast, ToastStack, type ToastData } from './index.js';

const TOASTS: ToastData[] = [
  { id: 't1', message: 'SYNC EXCEEDS 400%', jp: '非常事態', variant: 'emergency' },
  { id: 't2', message: 'CABLE LOCKED', variant: 'mint' },
];

function renderStack(toasts: ToastData[] = TOASTS, onDismiss?: (id: string) => void) {
  return render(
    <ThemeProvider layer="ansi">
      <ToastStack toasts={toasts} onDismiss={onDismiss} />
    </ThemeProvider>,
  );
}

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __beatTesting.reset();
  });
  afterEach(() => {
    vi.useRealTimers();
    __beatTesting.reset();
  });

  it('рендерит глосс и сообщение', () => {
    const app = renderStack();
    const frame = app.lastFrame()!;
    expect(frame).toContain('非常事態');
    expect(frame).toContain('SYNC EXCEEDS 400%');
    expect(frame).toContain('CABLE LOCKED');
    app.unmount();
  });

  it('исчезает по ttl битам (fake timers)', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Toast message="SHORT" ttl={2} />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('SHORT');
    act(() => vi.advanceTimersByTime(BEAT_MS));
    expect(app.lastFrame()).toContain('SHORT');
    act(() => vi.advanceTimersByTime(BEAT_MS));
    expect(app.lastFrame() ?? '').not.toContain('SHORT');
    app.unmount();
  });

  it('ttl=0 не исчезает', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Toast message="STICKY" ttl={0} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(BEAT_MS * 20));
    expect(app.lastFrame()).toContain('STICKY');
    app.unmount();
  });

  it('ToastStack вызывает onDismiss с id по таймауту', () => {
    const onDismiss = vi.fn();
    const app = renderStack([{ id: 't1', message: 'BYE', ttl: 3 }], onDismiss);
    act(() => vi.advanceTimersByTime(BEAT_MS * 3));
    expect(onDismiss).toHaveBeenCalledWith('t1');
    app.unmount();
  });

  it('emergency стробит по тактам бита', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Toast message="ALARM" variant="emergency" ttl={0} />
      </ThemeProvider>,
    );
    const even = app.lastFrame()!;
    act(() => vi.advanceTimersByTime(BEAT_MS));
    expect(app.lastFrame()).not.toBe(even);
    app.unmount();
  });
});
