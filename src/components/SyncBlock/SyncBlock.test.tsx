import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { SyncBlock } from './index.js';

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

describe('SyncBlock', () => {
  it('шапка, readout-плитки, части (mono, locked) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <SyncBlock channels={CHANNELS} width={72} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('SYNCHRONIZATION');
    expect(frame).toContain('同期');
    expect(frame).toContain('KESTREL-04 · PHASE MONITOR');
    expect(frame).toContain('2 CH · REF 1.00 Hz · LIMIT ±30°');
    expect(frame).toContain('IN PHASE');
    expect(frame).toContain('SYNC RATIO');
    expect(frame).toContain('WORST OFFSET');
    expect(frame).toContain('DRIFT RATE');
    expect(frame).toContain('PHASE CONVERGENCE');
    expect(frame).toContain('REFERENCE SCOPE');
    expect(frame).toContain('OFFSET HISTORY');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('переход в drifting меняет плашку и показания по тактам', () => {
    function Probe({ scenario }: { scenario: 'locked' | 'drifting' }) {
      return <SyncBlock channels={CHANNELS} scenario={scenario} duration={1000} width={72} />;
    }
    const app = render(
      <ThemeProvider layer="mono">
        <Probe scenario="locked" />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(app.lastFrame()).toContain('IN PHASE');

    act(() => app.rerender(
      <ThemeProvider layer="mono">
        <Probe scenario="drifting" />
      </ThemeProvider>,
    ));
    act(() => vi.advanceTimersByTime(1500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('PHASE DRIFT');
    expect(frame).toContain('20.0'); // worst offset доплыл до цели 20°
    app.unmount();
  });

  it('управляемые офсеты за пределом: плашка OUT OF PHASE', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <SyncBlock channels={CHANNELS} offsets={{ a: 45, b: 0 }} width={72} />
      </ThemeProvider>,
    );
    act(() => vi.advanceTimersByTime(500));
    const frame = app.lastFrame()!;
    expect(frame).toContain('OUT OF PHASE 位相逸脱');
    expect(frame).toContain('1/2');
    app.unmount();
  });

  it('флаги выключают части', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <SyncBlock
          channels={CHANNELS}
          width={72}
          showHeader={false}
          showReadouts={false}
          showPlot={false}
          showScope={false}
          showStrips={false}
        />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).not.toContain('SYNCHRONIZATION');
    expect(frame).not.toContain('SYNC RATIO');
    expect(frame).not.toContain('PHASE CONVERGENCE');
    app.unmount();
  });
});
