import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { ToggleGroup, type ToggleGroupProps } from './index.js';

const OPTIONS = [
  { value: '01', label: '01 AMYGDALA' },
  { value: '05', label: '05 A10 SYNAPSE', disabled: true },
  { value: '08', label: '08 MOTOR CORTEX' },
];

const ESC = String.fromCharCode(27);
const LEFT = ESC + '[D';
const RIGHT = ESC + '[C';

function renderToggleGroup(props: Partial<ToggleGroupProps> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <ToggleGroup options={OPTIONS} onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('ToggleGroup', () => {
  it('рендерит чипы тумблеров', () => {
    const { app } = renderToggleGroup();
    const frame = app.lastFrame();
    expect(frame).toContain('[ 01 AMYGDALA ]');
    expect(frame).toContain('[ 08 MOTOR CORTEX ]');
    app.unmount();
  });

  it('снапшоты состояний: idle / focused / нажат', () => {
    const { app } = renderToggleGroup();
    expect(app.lastFrame()).toMatchSnapshot('idle');
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toMatchSnapshot('focused');
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toMatchSnapshot('pressed');
    app.unmount();
  });

  it('фокус-контракт: Tab наводит, ←/→ двигают курсор, Enter переключает', () => {
    const { app, onValueChange } = renderToggleGroup();
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['08']);
    act(() => app.stdin.write(LEFT));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith(['01']);
    app.unmount();
  });

  it('disabled-тумблер пропускается курсором', () => {
    const { app, onValueChange } = renderToggleGroup();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['08']);
    expect(onValueChange).not.toHaveBeenCalledWith(['05']);
    app.unmount();
  });

  it('single-режим: новый нажатый вытесняет прежний', () => {
    const { app, onValueChange } = renderToggleGroup();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith(['01']);
    act(() => app.stdin.write(RIGHT));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith(['08']);
    app.unmount();
  });

  it('multiple: накапливает нажатые и снимает повторным Enter', () => {
    const { app, onValueChange } = renderToggleGroup({ multiple: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write(RIGHT));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith(['01', '08']);
    act(() => app.stdin.write(LEFT));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith(['08']);
    app.unmount();
  });

  it('disabled-группа не фокусируется и не переключается', () => {
    const { app, onValueChange } = renderToggleGroup({ disabled: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('controlled: value задаёт нажатые, внутреннее состояние не меняется', () => {
    const { app, onValueChange } = renderToggleGroup({ value: ['01'] });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith([]);
    app.unmount();
  });
});
