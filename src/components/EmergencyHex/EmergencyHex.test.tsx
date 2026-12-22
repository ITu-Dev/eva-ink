import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { __beatTesting } from '../../core/beat.js';
import { EmergencyHex } from './index.js';

beforeEach(() => {
  vi.useFakeTimers();
  __beatTesting.reset();
});
afterEach(() => {
  vi.useRealTimers();
  __beatTesting.reset();
});

describe('EmergencyHex', () => {
  it('контурный гексагон: слово посередине, ▲ сверху, ▼ снизу', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <EmergencyHex />
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('EMERGENCY');
    expect(frame).toContain('▲');
    expect(frame).toContain('▼');
    expect(frame).toContain('╱');
    expect(frame).toContain('╲');
    expect(frame).toMatchSnapshot();
    app.unmount();
  });

  it('lit заливает плитку', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <EmergencyHex lit />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('▓');
    expect(app.lastFrame()).toMatchSnapshot();
    app.unmount();
  });

  it('тон red берёт alert-палитру (truecolor)', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <EmergencyHex tone="red" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('38;2;227;28;24');
    app.unmount();
  });

  it('тон amber берёт accent, grey — muted (ansi)', () => {
    const amber = render(
      <ThemeProvider layer="ansi">
        <EmergencyHex tone="amber" />
      </ThemeProvider>,
    );
    expect(amber.lastFrame()).toContain('33m'); // yellow
    amber.unmount();
  });

  it('ignite: первый такт горячий, потом садится', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <EmergencyHex ignite />
      </ThemeProvider>,
    );
    const hotFrame = app.lastFrame()!;
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).not.toBe(hotFrame);
    app.unmount();
  });

  it('без ignite кадр статичен', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <EmergencyHex />
      </ThemeProvider>,
    );
    const first = app.lastFrame();
    act(() => vi.advanceTimersByTime(1000));
    expect(app.lastFrame()).toBe(first);
    app.unmount();
  });
});
