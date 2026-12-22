import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { ThemeProvider } from '../../theme/index.js';
import { KeyButton } from '../../primitives/KeyButton.js';
import { Popover } from './index.js';

const waitEsc = () => act(async () => new Promise((resolve) => setTimeout(resolve, 40)));

describe('Popover', () => {
  it('закрыт по умолчанию', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Popover triggerLabel="INSPECT" title="K4-05">
          <Text>panel</Text>
        </Popover>
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('INSPECT');
    expect(app.lastFrame()).not.toContain('K4-05');
    act(() => app.unmount());
  });

  it('controlled open рендерит панель с заголовком', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <Popover open title="K4-05">
          <Text>panel</Text>
        </Popover>
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('K4-05');
    expect(app.lastFrame()).toContain('panel');
    act(() => app.unmount());
  });

  it('триггер открывает панель, содержимое фокусируется (focus-trap)', () => {
    const bg = vi.fn();
    const inside = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <KeyButton label="BG" onPress={bg} />
        <Popover triggerLabel="INSPECT" title="K4-05">
          <KeyButton label="IN" onPress={inside} />
        </Popover>
      </ThemeProvider>,
    );
    // Первый Tab фокусирует BG (он первый в реестре), второй — триггер.
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('K4-05');
    // Tab уходит в панель, фон не фокусируется.
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(inside).toHaveBeenCalledTimes(1);
    expect(bg).not.toHaveBeenCalled();
    act(() => app.unmount());
  });

  it('Esc закрывает панель и возвращает фокус на триггер', async () => {
    const onOpenChange = vi.fn();
    const app = render(
      <ThemeProvider layer="ansi">
        <Popover triggerLabel="INSPECT" title="K4-05" onOpenChange={onOpenChange}>
          <Text>panel</Text>
        </Popover>
      </ThemeProvider>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('K4-05');
    app.stdin.write('\u001B');
    await waitEsc();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(app.lastFrame()).not.toContain('K4-05');
    act(() => app.stdin.write('\r'));
    expect(app.lastFrame()).toContain('K4-05');
    act(() => app.unmount());
  });
});
