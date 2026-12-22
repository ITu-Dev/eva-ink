import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { HexField } from './index.js';

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

const ALERT_RGB = '38;2;227;28;24';
// ячейки, нарисованные alert-цветом: chalk вставляет bold-переключения внутрь
// цветового рана, поэтому идём по escape-последовательностям конечным автоматом;
// считаем обе градации ячейки — среднюю `⬡` и горячую `⬢`
const litCells = (frame: string) => {
  let n = 0;
  let lit = false;
  for (const m of frame.matchAll(/\x1b\[([0-9;]*)m|[⬡⬢]/g)) {
    if (m[0] === '⬡' || m[0] === '⬢') {
      if (lit) n++;
      continue;
    }
    if (m[1] === ALERT_RGB) lit = true;
    else if (m[1] === '39' || m[1] === '0' || m[1] === '') lit = false;
  }
  return n;
};

describe('HexField', () => {
  it('operation: эмбер-кластер, плашка, полосы, рамка (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <HexField width={40} height={8} eyebrow="NERV" subtitle="HOLDING" nameplate="A.T." tags={[{ code: 'Q1', label: 'OK' }]} alarm={{ word: 'ALARM' }} />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('⬡');
    expect(frame).toContain('FIELD ACTIVE');
    expect(frame).toContain('NERV');
    expect(frame).toContain('HOLDING');
    expect(frame).toContain('A.T.');
    expect(frame).toContain('Q1 OK');
    expect(frame).toContain('ALARM');
    expect(frame).toContain('┌'); // рамка
    expect(frame).toContain('╱'); // caution-полосы
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('breach: багровое тело (truecolor) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <HexField mode="breach" width={40} height={8} label={false} />
      </ThemeProvider>,
    );
    expect(litCells(app.lastFrame()!)).toBeGreaterThan(0);
    expect(app.lastFrame()).toMatchSnapshot();
    app.unmount();
  });

  it('spread: фронт растёт по тактам от семени', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <HexField mode="spread" width={40} height={8} spreadDuration={2} label={false} bands={false} frame={false} />
      </ThemeProvider>,
    );
    const atStart = litCells(app.lastFrame()!);
    act(() => vi.advanceTimersByTime(1500));
    const midway = litCells(app.lastFrame()!);
    act(() => vi.advanceTimersByTime(1500));
    const atEnd = litCells(app.lastFrame()!);
    expect(midway).toBeGreaterThan(atStart);
    expect(atEnd).toBeGreaterThan(midway);
    app.unmount();
  });

  it('spreadProgress ведёт фронт сам: 0 — семя, 1 — всё поле', () => {
    const seedOnly = render(
      <ThemeProvider layer="truecolor">
        <HexField mode="spread" width={40} height={8} spreadProgress={0} label={false} bands={false} frame={false} />
      </ThemeProvider>,
    );
    const few = litCells(seedOnly.lastFrame()!);
    seedOnly.unmount();

    const covered = render(
      <ThemeProvider layer="truecolor">
        <HexField mode="spread" width={40} height={8} spreadProgress={1} label={false} bands={false} frame={false} />
      </ThemeProvider>,
    );
    expect(litCells(covered.lastFrame()!)).toBeGreaterThan(few);
    covered.unmount();
  });

  it('spreadLoop: после покрытия фронт начинает с семени снова', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <HexField mode="spread" width={40} height={8} spreadDuration={1} spreadLoop label={false} bands={false} frame={false} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(2000)); // 1 с фронт + часть hold
    const covered = litCells(app.lastFrame()!);
    act(() => vi.advanceTimersByTime(1000)); // t=3 с: цикл (1+1.6) перезапустился, фронт снова мал
    const restarted = litCells(app.lastFrame()!);
    expect(restarted).toBeLessThan(covered);
    app.unmount();
  });

  it('paused: статичный кадр, бит не тикает', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <HexField width={40} height={8} paused />
      </ThemeProvider>,
    );
    expect(__beatTesting.activeTimers()).toBe(0);
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(2000));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });

  it('reducedMotion: spread показывает поле покрытым сразу', () => {
    const app = render(
      <ThemeProvider layer="truecolor" reducedMotion>
        <HexField mode="spread" width={40} height={8} label={false} bands={false} frame={false} />
      </ThemeProvider>,
    );
    const full = litCells(app.lastFrame()!);
    act(() => vi.advanceTimersByTime(1000));
    expect(litCells(app.lastFrame()!)).toBe(full);
    expect(full).toBeGreaterThan(0);
    app.unmount();
  });

  it('label=false убирает плашку, теги и тревогу; frame=false — рамку', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <HexField width={40} height={8} label={false} frame={false} bands={false} tags={[{ code: 'Q1', label: 'OK' }]} alarm={{ word: 'ALARM' }} />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).not.toContain('FIELD ACTIVE');
    expect(frame).not.toContain('Q1');
    expect(frame).not.toContain('ALARM');
    expect(frame).not.toContain('┌');
    expect(frame).not.toContain('╱');
    app.unmount();
  });
});
