import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { SegmentedControl, type SegmentedControlProps } from './index.js';

const OPTIONS = [
  { value: 'standby', label: 'STANDBY' },
  { value: 'active', label: 'ACTIVE' },
  { value: 'critical', label: 'CRITICAL', tone: 'alert' as const },
];

const LEFT = '\u001B[D';
const RIGHT = '\u001B[C';

function renderSegmented(props: Partial<SegmentedControlProps> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <SegmentedControl options={OPTIONS} onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('SegmentedControl', () => {
  it('рендерит ряд сегментов', () => {
    const { app } = renderSegmented();
    const frame = app.lastFrame();
    expect(frame).toContain('STANDBY');
    expect(frame).toContain('ACTIVE');
    expect(frame).toContain('CRITICAL');
    app.unmount();
  });

  it('снапшоты состояний: idle / focused / active', () => {
    const { app } = renderSegmented({ defaultValue: 'standby' });
    expect(app.lastFrame()).toMatchSnapshot('idle');
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toMatchSnapshot('focused');
    act(() => app.stdin.write(RIGHT));
    expect(app.lastFrame()).toMatchSnapshot('active-second');
    app.unmount();
  });

  it('снапшоты тонов активного сегмента', () => {
    for (const tone of ['default', 'mint', 'alert'] as const) {
      const { app } = renderSegmented({ defaultValue: 'standby', tone });
      expect(app.lastFrame()).toMatchSnapshot(`tone-${tone}`);
      app.unmount();
    }
  });

  it('дефолтный tone — default', () => {
    const dflt = renderSegmented({ defaultValue: 'standby' });
    const explicit = renderSegmented({ defaultValue: 'standby', tone: 'default' });
    expect(dflt.app.lastFrame()).toBe(explicit.app.lastFrame());
    dflt.app.unmount();
    explicit.app.unmount();
  });

  it('фокус-контракт: Tab наводит, ←/→ переключают сегмент', () => {
    const { app, onValueChange } = renderSegmented({ defaultValue: 'standby' });
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('active');
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('critical');
    act(() => app.stdin.write(LEFT));
    expect(onValueChange).toHaveBeenLastCalledWith('active');
    app.unmount();
  });

  it('без выбора → включает первый, ← — последний', () => {
    const { app, onValueChange } = renderSegmented();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('standby');
    app.unmount();

    const left = renderSegmented();
    act(() => left.app.stdin.write('\t'));
    act(() => left.app.stdin.write(LEFT));
    expect(left.onValueChange).toHaveBeenCalledWith('critical');
    left.app.unmount();
  });

  it('disabled пропускается фокусом и не переключает', () => {
    const { app, onValueChange } = renderSegmented({ disabled: true, defaultValue: 'standby' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('controlled: value задаёт сегмент, внутреннее состояние не меняется', () => {
    const { app, onValueChange } = renderSegmented({ value: 'standby' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('active');
    expect(app.lastFrame()).toBeDefined();
    app.unmount();
  });
});
