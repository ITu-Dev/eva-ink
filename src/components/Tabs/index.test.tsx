import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { ThemeProvider } from '../../theme/index.js';
import { Tabs, type TabsProps } from './index.js';

const OPTIONS = [
  { value: 'tab-1', label: '01 FEED', content: <Text>Feed panel</Text> },
  { value: 'tab-2', label: '02 SYNC', content: <Text>Sync panel</Text> },
  { value: 'tab-3', label: '03 MAGI', disabled: true, content: <Text>Magi panel</Text> },
  { value: 'tab-4', label: '04 LOG', content: <Text>Log panel</Text> },
];

const ESC = String.fromCharCode(27);
const LEFT = ESC + '[D';
const RIGHT = ESC + '[C';

function renderTabs(props: Partial<TabsProps> = {}) {
  const onValueChange = props.onValueChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Tabs options={OPTIONS} onValueChange={onValueChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onValueChange };
}

describe('Tabs', () => {
  it('рендерит вкладки и панель активной', () => {
    const { app } = renderTabs({ defaultValue: 'tab-1' });
    const frame = app.lastFrame();
    expect(frame).toContain('01 FEED');
    expect(frame).toContain('04 LOG');
    expect(frame).toContain('Feed panel');
    expect(frame).not.toContain('Sync panel');
    app.unmount();
  });

  it('снапшоты состояний: idle / focused / переключено', () => {
    const { app } = renderTabs({ defaultValue: 'tab-1' });
    expect(app.lastFrame()).toMatchSnapshot('idle');
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toMatchSnapshot('focused');
    act(() => app.stdin.write(RIGHT));
    expect(app.lastFrame()).toMatchSnapshot('tab-2');
    app.unmount();
  });

  it('без defaultValue активна первая вкладка', () => {
    const { app } = renderTabs();
    expect(app.lastFrame()).toContain('Feed panel');
    app.unmount();
  });

  it('фокус-контракт: Tab наводит, ←/→ переключают вкладку', () => {
    const { app, onValueChange } = renderTabs({ defaultValue: 'tab-1' });
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('tab-2');
    expect(app.lastFrame()).toContain('Sync panel');
    act(() => app.stdin.write(LEFT));
    expect(onValueChange).toHaveBeenLastCalledWith('tab-1');
    app.unmount();
  });

  it('disabled-вкладка пропускается стрелками', () => {
    const { app, onValueChange } = renderTabs({ defaultValue: 'tab-2' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('tab-4');
    expect(onValueChange).not.toHaveBeenCalledWith('tab-3');
    app.unmount();
  });

  it('disabled-контрол не фокусируется и не переключается', () => {
    const { app, onValueChange } = renderTabs({ disabled: true, defaultValue: 'tab-1' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('controlled: value задаёт вкладку, внутреннее состояние не меняется', () => {
    const { app, onValueChange } = renderTabs({ value: 'tab-1' });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onValueChange).toHaveBeenCalledWith('tab-2');
    expect(app.lastFrame()).toContain('Feed panel');
    app.unmount();
  });
});
