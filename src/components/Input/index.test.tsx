import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Input, Textarea } from './index.js';

function renderInput(props: Partial<Parameters<typeof Input>[0]> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Input onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('Input', () => {
  it('рендерит плейсхолдер пустого поля', () => {
    const { app } = renderInput({ placeholder: 'CALLSIGN' });
    expect(app.lastFrame()).toContain('CALLSIGN');
    app.unmount();
  });

  it('ввод текста вызывает onValueChange в фокусе', () => {
    const { app, onValueChange } = renderInput();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('a'));
    expect(onValueChange).toHaveBeenCalledWith('a');
    expect(app.lastFrame()).toContain('a');
    app.unmount();
  });

  it('без фокуса ввод игнорируется', () => {
    const { app, onValueChange } = renderInput();
    act(() => app.stdin.write('a'));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('Ctrl+U очищает поле', () => {
    const { app, onValueChange } = renderInput({ defaultValue: 'abc' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\u0015'));
    expect(onValueChange).toHaveBeenLastCalledWith('');
    app.unmount();
  });

  it('Esc очищает поле', async () => {
    const { app, onValueChange } = renderInput({ defaultValue: 'abc' });
    act(() => app.stdin.write('\t'));
    app.stdin.write('\u001B');
    // ink сбрасывает pending-escape таймером (~20 мс) — ждём реального тика.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 40)));
    expect(onValueChange).toHaveBeenLastCalledWith('');
    app.unmount();
  });

  it('disabled глушит фокус и ввод', () => {
    const { app, onValueChange } = renderInput({ disabled: true, defaultValue: 'x' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('a'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(app.lastFrame()).toContain('x');
    app.unmount();
  });

  it('Enter вызывает onSubmit со значением', () => {
    const onSubmit = vi.fn();
    const { app } = renderInput({ defaultValue: 'eva', onSubmit });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onSubmit).toHaveBeenCalledWith('eva');
    app.unmount();
  });
});

describe('Textarea', () => {
  it('рендерится с рамкой высоты rows и принимает ввод', () => {
    const onValueChange = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <Textarea rows={3} onValueChange={onValueChange} placeholder="LOG" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('LOG');
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('k'));
    expect(onValueChange).toHaveBeenCalledWith('k');
    app.unmount();
  });
});
