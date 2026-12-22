import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Slider } from './index.js';

function renderSlider(props: Partial<Parameters<typeof Slider>[0]> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Slider onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('Slider', () => {
  it('рендерит трек с бегунком и значением', () => {
    const { app } = renderSlider({ value: 50, width: 11 });
    const frame = app.lastFrame()!;
    expect(frame).toContain('◆');
    expect(frame).toContain('50');
    app.unmount();
  });

  it('min=0 рисует пустой трек слева, бегунок в начале', () => {
    const { app } = renderSlider({ value: 0, width: 11 });
    expect(app.lastFrame()).toContain('◆──────────');
    app.unmount();
  });

  it('max=100 рисует заполненный трек', () => {
    const { app } = renderSlider({ value: 100, width: 11 });
    expect(app.lastFrame()).toContain('██████████◆');
    app.unmount();
  });

  it('→/← меняют значение на step в фокусе', () => {
    const { app, onValueChange } = renderSlider({ defaultValue: 50, step: 5 });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\u001B[C'));
    expect(onValueChange).toHaveBeenCalledWith(55);
    act(() => app.stdin.write('\u001B[D'));
    act(() => app.stdin.write('\u001B[D'));
    expect(onValueChange).toHaveBeenLastCalledWith(45);
    app.unmount();
  });

  it('значение ограничено min/max', () => {
    const { app, onValueChange } = renderSlider({ defaultValue: 0 });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\u001B[D'));
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    app.unmount();
  });

  it('диапазон: ↑/↓ переключают бегунок, возвращается массив', () => {
    const { app, onValueChange } = renderSlider({ defaultValue: [20, 80] });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\u001B[C'));
    expect(onValueChange).toHaveBeenLastCalledWith([21, 80]);
    act(() => app.stdin.write('\u001B[B'));
    act(() => app.stdin.write('\u001B[D'));
    expect(onValueChange).toHaveBeenLastCalledWith([21, 79]);
    app.unmount();
  });

  it('без фокуса стрелки игнорируются', () => {
    const { app, onValueChange } = renderSlider({ defaultValue: 50 });
    act(() => app.stdin.write('\u001B[C'));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('disabled глушит фокус и изменение', () => {
    const { app, onValueChange } = renderSlider({ disabled: true, defaultValue: 50 });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\u001B[C'));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });
});
