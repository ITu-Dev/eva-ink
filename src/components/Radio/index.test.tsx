import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Radio, type RadioProps } from './index.js';

const OPTIONS = [
  { value: 'internal', label: 'Internal Battery' },
  { value: 'external', label: 'External Feed' },
  { value: 'aux', label: 'Auxiliary', disabled: true },
  { value: 'dummy', label: 'Dummy Plug' },
];

const UP = '\u001B[A';
const DOWN = '\u001B[B';

function renderRadio(props: Partial<RadioProps> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Radio options={OPTIONS} onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('Radio', () => {
  it('рендерит строки ( )', () => {
    const { app } = renderRadio();
    const frame = app.lastFrame();
    expect(frame).toContain('( )');
    expect(frame).toContain('Internal Battery');
    app.unmount();
  });

  it('снапшоты состояний: idle / focused / выбрано', () => {
    const { app } = renderRadio({ defaultValue: 'external' });
    expect(app.lastFrame()).toMatchSnapshot('idle-selected');
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toMatchSnapshot('focused');
    act(() => app.stdin.write(DOWN));
    expect(app.lastFrame()).toMatchSnapshot('moved');
    app.unmount();
  });

  it('без defaultValue ничего не выбрано', () => {
    const { app } = renderRadio();
    expect(app.lastFrame()).not.toContain('(●)');
    app.unmount();
  });

  it('фокус-контракт: Tab наводит, стрелки выбирают, Enter подтверждает', () => {
    const { app, onValueChange } = renderRadio();
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(DOWN));
    expect(onValueChange).toHaveBeenCalledWith('external');
    act(() => app.stdin.write(UP));
    expect(onValueChange).toHaveBeenCalledWith('internal');
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenLastCalledWith('internal');
    app.unmount();
  });

  it('disabled-строка пропускается стрелками', () => {
    const { app, onValueChange } = renderRadio();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(DOWN));
    act(() => app.stdin.write(DOWN));
    expect(onValueChange).toHaveBeenLastCalledWith('dummy');
    expect(onValueChange).not.toHaveBeenCalledWith('aux');
    app.unmount();
  });

  it('disabled-группа не фокусируется и не выбирает', () => {
    const { app, onValueChange } = renderRadio({ disabled: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(DOWN));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('controlled: value задаёт выбор, внутреннее состояние не меняется', () => {
    const { app, onValueChange } = renderRadio({ value: 'internal' });
    expect(app.lastFrame()).toContain('(●)');
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(DOWN));
    expect(onValueChange).toHaveBeenCalledWith('external');
    expect(app.lastFrame()).toContain('(●)');
    expect(app.lastFrame()?.split('(●)')).toHaveLength(2);
    app.unmount();
  });
});
