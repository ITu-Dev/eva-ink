import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Select, type SelectOption } from './index.js';

const OPTIONS: SelectOption[] = [
  { value: 'kestrel-04', label: 'UNIT KESTREL-04' },
  { value: 'kestrel-05', label: 'UNIT KESTREL-05' },
  { value: 'kestrel-06', label: 'UNIT KESTREL-06' },
];

function renderSelect(props: Partial<Parameters<typeof Select>[0]> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Select options={OPTIONS} onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('Select', () => {
  it('рендерит плейсхолдер и текущее значение', () => {
    const { app } = renderSelect({ defaultValue: 'kestrel-05' });
    expect(app.lastFrame()).toContain('UNIT KESTREL-05');
    expect(app.lastFrame()).toContain('▾');
    app.unmount();
  });

  it('без фокуса клавиши игнорируются', () => {
    const { app, onValueChange } = renderSelect();
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(app.lastFrame()).not.toContain('▸');
    app.unmount();
  });

  it('Enter раскрывает список, ↑/↓ двигают, Enter выбирает', () => {
    const { app, onValueChange } = renderSelect({ defaultValue: 'kestrel-04' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('▸ UNIT KESTREL-04');
    act(() => app.stdin.write('\u001B[B'));
    expect(app.lastFrame()).toContain('▸ UNIT KESTREL-05');
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith('kestrel-05');
    expect(app.lastFrame()).not.toContain('▸');
    expect(app.lastFrame()).toContain('UNIT KESTREL-05');
    app.unmount();
  });

  it('подсветка зацикливается по ↑', () => {
    const { app, onValueChange } = renderSelect({ defaultValue: 'kestrel-04' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write('\u001B[A'));
    expect(app.lastFrame()).toContain('▸ UNIT KESTREL-06');
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith('kestrel-06');
    app.unmount();
  });

  it('Esc закрывает список без выбора', async () => {
    const { app, onValueChange } = renderSelect({ defaultValue: 'kestrel-04' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('▸');
    app.stdin.write('\u001B');
    // ink сбрасывает pending-escape таймером (~20 мс) — ждём реального тика.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 40)));
    expect(app.lastFrame()).not.toContain('▸');
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('в закрытом состоянии ←/→ меняют значение', () => {
    const { app, onValueChange } = renderSelect({ defaultValue: 'kestrel-05' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\u001B[C'));
    expect(onValueChange).toHaveBeenCalledWith('kestrel-06');
    act(() => app.stdin.write('\u001B[D'));
    act(() => app.stdin.write('\u001B[D'));
    expect(onValueChange).toHaveBeenLastCalledWith('kestrel-04');
    app.unmount();
  });

  it('disabled глушит фокус и выбор', () => {
    const { app, onValueChange } = renderSelect({ disabled: true, defaultValue: 'kestrel-04' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(app.lastFrame()).toContain('UNIT KESTREL-04');
    app.unmount();
  });
});
