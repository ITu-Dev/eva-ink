import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { KeyButton } from '../../primitives/KeyButton.js';
import { AlertDialog } from './index.js';

const waitEsc = () => act(async () => new Promise((resolve) => setTimeout(resolve, 40)));

describe('AlertDialog', () => {
  it('рендерит заголовок и описание при defaultOpen', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <AlertDialog defaultOpen title="CONFIRM ACTION?" description="Drops unit to 05:00 reserve.">
          <KeyButton label="ABORT" />
        </AlertDialog>
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('CONFIRM ACTION?');
    expect(frame).toContain('Drops unit to 05:00 reserve.');
    expect(frame).toContain('[ ABORT ]');
    act(() => app.unmount());
  });

  it('variant="emergency" добавляет hazard-полосу ▓░', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <AlertDialog defaultOpen variant="emergency" title="SEVER CABLE">
          <KeyButton label="ABORT" />
        </AlertDialog>
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    // Каждая ячейка полосы — отдельный Text с ANSI-обёрткой, проверяем глифы по отдельности.
    expect(frame).toContain('▓');
    expect(frame).toContain('░');
    act(() => app.unmount());
  });

  it('focus-trap: фон не фокусируется, пока открыт', () => {
    const bg = vi.fn();
    const abort = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <KeyButton label="BG" onPress={bg} />
        <AlertDialog defaultOpen title="CONFIRM">
          <KeyButton label="ABORT" onPress={abort} />
        </AlertDialog>
      </ThemeProvider>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(abort).toHaveBeenCalledTimes(1);
    expect(bg).not.toHaveBeenCalled();
    act(() => app.unmount());
  });

  it('Esc закрывает и возвращает фокус на триггер', async () => {
    const onOpenChange = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <AlertDialog triggerLabel="SEVER CABLE" title="CONFIRM" onOpenChange={onOpenChange}>
          <KeyButton label="ABORT" />
        </AlertDialog>
      </ThemeProvider>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(app.lastFrame()).toContain('CONFIRM');
    app.stdin.write('\u001B');
    await waitEsc();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(app.lastFrame()).not.toContain('CONFIRM');
    // Фокус на триггере: Enter открывает снова без Tab.
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('CONFIRM');
    act(() => app.unmount());
  });
});
