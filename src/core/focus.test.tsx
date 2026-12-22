import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { ThemeProvider } from '../theme/index.js';
import { FocusScope, useEvaFocus } from './focus.js';

function Item({ label }: { label: string }) {
  const { isFocused } = useEvaFocus();
  return (
    <Text>
      {label}:{isFocused ? 'focused' : 'idle'}
    </Text>
  );
}

describe('FocusScope / useEvaFocus', () => {
  it('фон теряет фокус, пока открыт слой', () => {
    const bg = render(<Item label="bg" />);
    act(() => bg.stdin.write('\t'));
    expect(bg.lastFrame()).toBe('bg:focused');

    let overlay!: ReturnType<typeof render>;
    act(() => {
      overlay = render(
        <ThemeProvider layer="ansi">
          <FocusScope>
            <Item label="modal" />
          </FocusScope>
        </ThemeProvider>,
      );
    });
    expect(bg.lastFrame()).toBe('bg:idle');
    act(() => overlay.stdin.write('\t'));
    expect(overlay.lastFrame()).toBe('modal:focused');
    // Tab в фоне не даёт фокуса, пока открыт слой.
    act(() => bg.stdin.write('\t'));
    expect(bg.lastFrame()).toBe('bg:idle');

    act(() => overlay.unmount());
    act(() => bg.stdin.write('\t'));
    expect(bg.lastFrame()).toBe('bg:focused');
    bg.unmount();
  });

  it('isDisabled глушит фокус', () => {
    function Disabled() {
      const { isFocused } = useEvaFocus({ isDisabled: true });
      return <Text>{isFocused ? 'focused' : 'idle'}</Text>;
    }
    const app = render(<Disabled />);
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toBe('idle');
    app.unmount();
  });

  it('неактивный scope не ловит фокус', () => {
    const app = render(
      <FocusScope active={false}>
        <Item label="x" />
      </FocusScope>,
    );
    act(() => app.stdin.write('\t'));
    expect(app.lastFrame()).toBe('x:focused');
    app.unmount();
  });
});
