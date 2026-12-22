import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Accordion, AccordionItem } from './index.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

function Demo(props: Partial<Parameters<typeof Accordion>[0]> = {}) {
  return (
    <Accordion {...props}>
      <AccordionItem value="a" label="SECTION A">
        <Text>BODY A</Text>
      </AccordionItem>
      <AccordionItem value="b" label="SECTION B">
        <Text>BODY B</Text>
      </AccordionItem>
    </Accordion>
  );
}

describe('Accordion', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('одна панель открыта', () => {
      const app = renderIn(layer, <Demo defaultValue={['a']} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('все закрыты', () => {
      const app = renderIn(layer, <Demo />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('defaultValue раскрывает панель', () => {
    const app = renderIn('ansi', <Demo defaultValue={['a']} />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('▼ SECTION A');
    expect(frame).toContain('BODY A');
    expect(frame).toContain('▶ SECTION B');
    expect(frame).not.toContain('BODY B');
    app.unmount();
  });

  it('Tab наводит фокус, Enter раскрывает панель', () => {
    const onValueChange = vi.fn();
    const app = renderIn('ansi', <Demo onValueChange={onValueChange} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['a']);
    expect(stripAnsi(app.lastFrame()!)).toContain('BODY A');
    app.unmount();
  });

  it('повторный Enter сворачивает панель', () => {
    const onValueChange = vi.fn();
    const app = renderIn('ansi', <Demo defaultValue={['a']} onValueChange={onValueChange} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith([]);
    expect(stripAnsi(app.lastFrame()!)).not.toContain('BODY A');
    app.unmount();
  });

  it('без multiple открытие второй панели закрывает первую', () => {
    const app = renderIn('ansi', <Demo defaultValue={['a']} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).not.toContain('BODY A');
    expect(frame).toContain('BODY B');
    app.unmount();
  });

  it('multiple держит обе панели открытыми', () => {
    const onValueChange = vi.fn();
    const app = renderIn('ansi', <Demo multiple defaultValue={['a']} onValueChange={onValueChange} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['a', 'b']);
    app.unmount();
  });

  it('контролируемый value: состояние снаружи, колбэк с next', () => {
    const onValueChange = vi.fn();
    const app = renderIn('ansi', <Demo value={['b']} onValueChange={onValueChange} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['a']);
    // value контролируется — кадр не меняется сам.
    expect(stripAnsi(app.lastFrame()!)).toContain('BODY B');
    expect(stripAnsi(app.lastFrame()!)).not.toContain('BODY A');
    app.unmount();
  });

  it('disabled-панель пропускается фокусом', () => {
    const onValueChange = vi.fn();
    const app = renderIn(
      'ansi',
      <Accordion onValueChange={onValueChange}>
        <AccordionItem value="a" label="A" disabled>
          <Text>BODY A</Text>
        </AccordionItem>
        <AccordionItem value="b" label="B">
          <Text>BODY B</Text>
        </AccordionItem>
      </Accordion>,
    );
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\r'));
    expect(onValueChange).toHaveBeenCalledWith(['b']);
    app.unmount();
  });
});
