import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Switch, type SwitchProps } from './index.js';

const ESC = String.fromCharCode(27);
const LEFT = ESC + '[D';
const RIGHT = ESC + '[C';

function renderSwitch(props: Partial<SwitchProps> = {}) {
  const onCheckedChange = props.onCheckedChange ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Switch onCheckedChange={onCheckedChange} {...props} />
    </ThemeProvider>,
  );
  return { app, onCheckedChange };
}

describe('Switch', () => {
  it('рендерит [ OFF ] по умолчанию', () => {
    const { app } = renderSwitch();
    expect(app.lastFrame()).toContain(' OFF ');
    app.unmount();
  });

  it('снапшоты состояний: off / on / focused / disabled', () => {
    const off = renderSwitch();
    expect(off.app.lastFrame()).toMatchSnapshot('off');
    off.app.unmount();

    const on = renderSwitch({ defaultChecked: true });
    expect(on.app.lastFrame()).toMatchSnapshot('on');
    on.app.unmount();

    const focused = renderSwitch();
    act(() => focused.app.stdin.write('\t'));
    expect(focused.app.lastFrame()).toMatchSnapshot('focused');
    focused.app.unmount();

    const disabled = renderSwitch({ disabled: true, defaultChecked: true });
    expect(disabled.app.lastFrame()).toMatchSnapshot('disabled');
    disabled.app.unmount();
  });

  it('фокус-контракт: Tab наводит, Enter/Space переключают', () => {
    const { app, onCheckedChange } = renderSwitch();
    act(() => app.stdin.write('\r'));
    expect(onCheckedChange).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    act(() => app.stdin.write(' '));
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    app.unmount();
  });

  it('→ включает, ← выключает', () => {
    const { app, onCheckedChange } = renderSwitch();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    act(() => app.stdin.write(LEFT));
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    app.unmount();
  });

  it('повторная стрелка в ту же сторону не дёргает onCheckedChange', () => {
    const { app, onCheckedChange } = renderSwitch({ defaultChecked: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write(RIGHT));
    expect(onCheckedChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('disabled пропускается фокусом и не переключается', () => {
    const { app, onCheckedChange } = renderSwitch({ disabled: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write(RIGHT));
    expect(onCheckedChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('controlled: checked задаёт состояние, внутреннее не меняется', () => {
    const { app, onCheckedChange } = renderSwitch({ checked: false });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(app.lastFrame()).toContain(' OFF ');
    app.unmount();
  });
});
