import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { AlertFlash } from './index.js';

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

describe('AlertFlash', () => {
  it('emergency: слово с трекингом, плашки кандзи, шевроны', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <AlertFlash width={40} />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('E M E R G E N C Y');
    expect(frame).toContain('【非常事態】');
    expect(frame).toContain('╱');
    app.unmount();
  });

  it('дефолты слов по вариантам (api-tables)', () => {
    const danger = render(
      <ThemeProvider layer="mono">
        <AlertFlash variant="danger" width={40} />
      </ThemeProvider>,
    );
    expect(danger.lastFrame()).toContain('D A N G E R');
    expect(danger.lastFrame()).toContain('[ ALERT ]');
    danger.unmount();

    const alert = render(
      <ThemeProvider layer="mono">
        <AlertFlash variant="alert" width={40} />
      </ThemeProvider>,
    );
    expect(alert.lastFrame()).toContain('A L E R T');
    alert.unmount();
  });

  it('marquee: такт N и N+1 различаются (скролл посимвольным сдвигом)', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <AlertFlash width={40} speed={1} rate={3} />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toBe(first);
    app.unmount();
  });

  it('align="center": слово стоит по центру, скролла нет', () => {
    const app = render(
      <ThemeProvider layer="mono" reducedMotion>
        <AlertFlash width={40} align="center" />
      </ThemeProvider>,
    );
    const first = app.lastFrame()!;
    expect(first).toContain('E M E R G E N C Y');
    act(() => vi.advanceTimersByTime(1500));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });

  it('reducedMotion: статичный кадр, таймер не тикает', () => {
    const app = render(
      <ThemeProvider layer="mono" reducedMotion>
        <AlertFlash width={40} />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(1500));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });

  it('duration вызывает onDone по таймеру', () => {
    const onDone = vi.fn();
    const app = render(
      <ThemeProvider layer="mono">
        <AlertFlash width={40} duration={1000} onDone={onDone} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(onDone).toHaveBeenCalledTimes(1);
    app.unmount();
  });

  it('Esc гасит полноэкранную карточку; contained глушит Esc', () => {
    // ink держит одиночный ESC 20 мс (ждёт продолжение CSI), потом сбрасывает
    // как escape — продвигаем таймеры, чтобы дождаться flush
    const esc = (app: { stdin: { write: (s: string) => void } }) => {
      app.stdin.write('\x1B');
      vi.advanceTimersByTime(50);
    };
    const onDone = vi.fn();
    const app = render(
      <ThemeProvider layer="mono">
        <AlertFlash width={40} onDone={onDone} />
      </ThemeProvider>,
    );
    act(() => esc(app));
    expect(onDone).toHaveBeenCalledTimes(1);
    app.unmount();

    const onDone2 = vi.fn();
    const app2 = render(
      <ThemeProvider layer="mono">
        <AlertFlash width={40} contained onDone={onDone2} />
      </ThemeProvider>,
    );
    act(() => esc(app2));
    expect(onDone2).not.toHaveBeenCalled();
    app2.unmount();
  });

  it('open=false ничего не рендерит', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <AlertFlash width={40} open={false} />
      </ThemeProvider>,
    );
    expect(app.lastFrame() ?? '').not.toContain('EMERGENCY');
    app.unmount();
  });
});
