import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Collapsible } from './index.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('Collapsible', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('закрыт', () => {
      const app = renderIn(
        layer,
        <Collapsible label="CLASSIFIED">
          <Text>ENTRY PLUG DEPTH: 14.2m</Text>
        </Collapsible>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('открыт (defaultOpen)', () => {
      const app = renderIn(
        layer,
        <Collapsible label="CLASSIFIED" defaultOpen>
          <Text>ENTRY PLUG DEPTH: 14.2m</Text>
        </Collapsible>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('Tab наводит фокус, Enter переключает', () => {
    const onOpenChange = vi.fn();
    const app = renderIn(
      'ansi',
      <Collapsible label="CLASSIFIED" onOpenChange={onOpenChange}>
        <Text>SECRET</Text>
      </Collapsible>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(stripAnsi(app.lastFrame()!)).toContain('SECRET');
    act(() => app.stdin.write('\r'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(stripAnsi(app.lastFrame()!)).not.toContain('SECRET');
    app.unmount();
  });

  it('без фокуса Enter не срабатывает', () => {
    const onOpenChange = vi.fn();
    const app = renderIn(
      'ansi',
      <Collapsible label="X" onOpenChange={onOpenChange}>
        <Text>SECRET</Text>
      </Collapsible>,
    );
    act(() => app.stdin.write('\r'));
    expect(onOpenChange).not.toHaveBeenCalled();
    app.unmount();
  });

  it('контролируемый open: кадр следует за пропом', () => {
    const onOpenChange = vi.fn();
    const app = renderIn(
      'ansi',
      <Collapsible label="X" open={false} onOpenChange={onOpenChange}>
        <Text>SECRET</Text>
      </Collapsible>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(stripAnsi(app.lastFrame()!)).not.toContain('SECRET');
    app.unmount();
  });

  it('disabled глушит переключение', () => {
    const onOpenChange = vi.fn();
    const app = renderIn(
      'ansi',
      <Collapsible label="X" disabled onOpenChange={onOpenChange}>
        <Text>SECRET</Text>
      </Collapsible>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    act(() => app.stdin.write(' '));
    expect(onOpenChange).not.toHaveBeenCalled();
    app.unmount();
  });
});
