import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/index.js';
import { Button, type ButtonProps } from './index.js';

function renderButton(props: Partial<ButtonProps> = {}) {
  const onClick = props.onClick ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <Button label="EXECUTE" onClick={onClick} {...props} />
    </ThemeProvider>,
  );
  return { app, onClick };
}

describe('Button', () => {
  it('рендерит [ LABEL ]', () => {
    const { app } = renderButton();
    expect(app.lastFrame()).toContain('[ EXECUTE ]');
    app.unmount();
  });

  it('снапшоты вариантов', () => {
    for (const variant of ['primary', 'secondary', 'nominal', 'emergency', 'monolith'] as const) {
      const { app } = renderButton({ variant });
      expect(app.lastFrame()).toMatchSnapshot(`variant-${variant}`);
      app.unmount();
    }
  });

  it('снапшоты состояний: focused / disabled', () => {
    const { app } = renderButton();
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toMatchSnapshot('focused');
    app.unmount();

    const disabled = renderButton({ disabled: true });
    expect(disabled.app.lastFrame()).toMatchSnapshot('disabled');
    disabled.app.unmount();
  });

  it('дефолтный variant — secondary', () => {
    const secondary = renderButton({ variant: 'secondary' });
    const dflt = renderButton();
    expect(dflt.app.lastFrame()).toBe(secondary.app.lastFrame());
    secondary.app.unmount();
    dflt.app.unmount();
  });

  it('фокус-контракт: Tab наводит, Enter/Space активируют', () => {
    const { app, onClick } = renderButton();
    act(() => app.stdin.write('\r'));
    expect(onClick).not.toHaveBeenCalled();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => app.stdin.write(' '));
    expect(onClick).toHaveBeenCalledTimes(2);
    app.unmount();
  });

  it('disabled пропускается фокусом и не вызывает onClick', () => {
    const { app, onClick } = renderButton({ disabled: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write(' '));
    expect(onClick).not.toHaveBeenCalled();
    app.unmount();
  });

  it('фокус визуально отличим', () => {
    const { app } = renderButton();
    const idle = app.lastFrame();
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).not.toBe(idle);
    app.unmount();
  });
});
