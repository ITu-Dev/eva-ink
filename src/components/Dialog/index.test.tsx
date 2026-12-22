import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { KeyButton } from '../../primitives/KeyButton.js';
import { Dialog } from './index.js';

const waitEsc = () => act(async () => new Promise((resolve) => setTimeout(resolve, 40)));

describe('Dialog', () => {
  it('закрыт по умолчанию: дети не видны', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Dialog title="CONFIG">
          <KeyButton label="OK" />
        </Dialog>
      </ThemeProvider>,
    );
    expect(app.lastFrame()).not.toContain('CONFIG');
    act(() => app.unmount());
  });

  it('defaultOpen рендерит содержимое', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Dialog defaultOpen title="CONFIG">
          <KeyButton label="OK" />
        </Dialog>
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('CONFIG');
    expect(app.lastFrame()).toContain('[ OK ]');
    act(() => app.unmount());
  });

  it('у открытого диалога символьная тень ▒ справа и ░ снизу', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Dialog defaultOpen title="CONFIG" width={30}>
          <KeyButton label="OK" />
        </Dialog>
      </ThemeProvider>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('▒');
    expect(frame).toContain('░');
    act(() => app.unmount());
  });

  it('focus-trap: Tab остаётся внутри диалога, фон не фокусируется', () => {
    const bg = vi.fn();
    const a = vi.fn();
    const b = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <KeyButton label="BG" onPress={bg} />
        <Dialog defaultOpen title="MODAL">
          <KeyButton label="A" onPress={a} />
          <KeyButton label="B" onPress={b} />
        </Dialog>
      </ThemeProvider>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(a).toHaveBeenCalledTimes(1);
    expect(bg).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(b).toHaveBeenCalledTimes(1);
    // Третий Tab зацикливается внутри диалога — снова A.
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(a).toHaveBeenCalledTimes(2);
    expect(bg).not.toHaveBeenCalled();
    act(() => app.unmount());
  });

  it('Esc закрывает диалог (controlled onOpenChange)', async () => {
    const onOpenChange = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <Dialog open title="MODAL" onOpenChange={onOpenChange}>
          <KeyButton label="A" />
        </Dialog>
      </ThemeProvider>,
    );
    app.stdin.write('\u001B');
    // ink сбрасывает pending-escape таймером (~20 мс) — ждём реального тика.
    await waitEsc();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    act(() => app.unmount());
  });

  it('Esc закрывает неконтролируемый диалог', async () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Dialog defaultOpen title="MODAL">
          <KeyButton label="A" />
        </Dialog>
      </ThemeProvider>,
    );
    app.stdin.write('\u001B');
    await waitEsc();
    expect(app.lastFrame()).not.toContain('MODAL');
    act(() => app.unmount());
  });

  it('триггер открывает диалог, после Esc фокус возвращается на триггер', async () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Dialog triggerLabel="OPEN" title="MODAL">
          <KeyButton label="A" />
        </Dialog>
      </ThemeProvider>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('MODAL');
    app.stdin.write('\u001B');
    await waitEsc();
    expect(app.lastFrame()).not.toContain('MODAL');
    // Фокус вернулся на триггер: Enter открывает снова без Tab.
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('MODAL');
    act(() => app.unmount());
  });
});
