import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Checkbox, type CheckboxProps } from './index.js';

const OPTIONS = [
  { value: 'lcl', label: 'LCL Pressurized' },
  { value: 'magi', label: 'MAGI Link', disabled: true },
  { value: 'sync', label: 'Sync Ratio' },
];

const UP = '\u001B[A';
const DOWN = '\u001B[B';

function renderCheckbox(props: Partial<CheckboxProps> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Checkbox options={OPTIONS} onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('Checkbox', () => {
  it('рендерит строки [ ]', () => {
    const { app } = renderCheckbox();
    const frame = app.lastFrame();
    expect(frame).toContain('[ ] LCL Pressurized');
    expect(frame).toContain('[ ] MAGI Link');
    expect(frame).toContain('[ ] Sync Ratio');
    app.unmount();
  });

  it('снапшоты состояний: idle / focused / отмеченные', () => {
    const { app } = renderCheckbox({ defaultValue: ['sync'] });
    expect(app.lastFrame()).toMatchSnapshot('idle');
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toMatchSnapshot('focused');
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toMatchSnapshot('checked');
    app.unmount();
  });

  it('дефолт defaultValue — []', () => {
    const { app } = renderCheckbox();
    expect(app.lastFrame()).not.toContain('[x]');
    app.unmount();
  });

  it('фокус-контракт: Tab наводит, ↑/↓ двигают курсор, Enter переключает', () => {
    const { app, onValueChange } = renderCheckbox();
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(DOWN));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['sync']);
    act(() => app.stdin.write(UP));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith(['sync', 'lcl']);
    app.unmount();
  });

  it('disabled-строка пропускается курсором', () => {
    const { app, onValueChange } = renderCheckbox();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(DOWN));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['sync']);
    expect(onValueChange).not.toHaveBeenCalledWith(['magi']);
    app.unmount();
  });

  it('disabled-группа не фокусируется и не переключается', () => {
    const { app, onValueChange } = renderCheckbox({ disabled: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('controlled: value задаёт отметки, внутреннее состояние не меняется', () => {
    const { app, onValueChange } = renderCheckbox({ value: ['lcl'] });
    expect(app.lastFrame()).toContain('[x]');
    expect(app.lastFrame()).not.toContain('[x]\u001b[37m Sync');
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith([]);
    expect(app.lastFrame()).toContain('[x]');
    app.unmount();
  });
});
