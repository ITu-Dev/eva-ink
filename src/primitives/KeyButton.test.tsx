import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../theme/index.js';
import { KeyButton } from './KeyButton.js';

function renderButton(props: Partial<Parameters<typeof KeyButton>[0]> = {}) {
  const onPress = props.onPress ?? vi.fn();
  const app = render(
    <ThemeProvider layer="ansi">
      <KeyButton label="RUN" onPress={onPress} {...props} />
    </ThemeProvider>,
  );
  return { app, onPress };
}

describe('KeyButton', () => {
  it('рендерит [ LABEL ]', () => {
    const { app } = renderButton();
    expect(app.lastFrame()).toContain('[ RUN ]');
    app.unmount();
  });

  it('Enter и Space вызывают onPress в фокусе', () => {
    const { app, onPress } = renderButton();
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => app.stdin.write(' '));
    expect(onPress).toHaveBeenCalledTimes(2);
    app.unmount();
  });

  it('без фокуса Enter не срабатывает', () => {
    const { app, onPress } = renderButton();
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write(' '));
    expect(onPress).not.toHaveBeenCalled();
    app.unmount();
  });

  it('disabled глушит фокус и onPress', () => {
    const { app, onPress } = renderButton({ disabled: true });
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write(' '));
    expect(onPress).not.toHaveBeenCalled();
    expect(app.lastFrame()).toContain('[ RUN ]');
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
