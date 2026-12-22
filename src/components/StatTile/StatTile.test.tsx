import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { StatTile } from './index.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('StatTile', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('полная плитка', () => {
      const app = renderIn(
        layer,
        <StatTile
          label="SYNC RATIO"
          labelJp="同期率"
          value="74.2"
          unit="%"
          caption="NOMINAL"
          tone="ok"
        />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('только значение', () => {
      const app = renderIn(layer, <StatTile value="139.6" unit="°C" tone="alert" />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('caption="" держит строку высотой с текстом', () => {
    const withText = renderIn('ansi', <StatTile value="1" caption="NOTE" />);
    const empty = renderIn('ansi', <StatTile value="1" caption="" />);
    const height = (s: string) => stripAnsi(s).split('\n').length;
    expect(height(empty.lastFrame()!)).toBe(height(withText.lastFrame()!));
    withText.unmount();
    empty.unmount();
  });

  it('без caption строка не резервируется', () => {
    const app = renderIn('ansi', <StatTile value="1" />);
    expect(stripAnsi(app.lastFrame()!).split('\n')).toHaveLength(1);
    app.unmount();
  });

  it('tone красит значение (ansi warn → yellow)', () => {
    const app = renderIn('ansi', <StatTile value="9" tone="warn" />);
    expect(app.lastFrame()).toContain('\x1b[33m');
    app.unmount();
  });

  it('hero: значение цифрами 3×5 (double-height)', () => {
    const app = renderIn('ansi', <StatTile label="AT FIELD" value="87" unit="%" tone="warn" hero />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('═');
    expect(frame).toContain('║');
    expect(frame.split('\n').length).toBeGreaterThanOrEqual(6); // label + 5 строк цифр
    expect(frame).toContain('%');
    app.unmount();
  });

  it('hero: нечисловое значение падает обратно в текст', () => {
    const app = renderIn('ansi', <StatTile value="N/A" hero />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('N/A');
    expect(frame).not.toContain('═');
    app.unmount();
  });
});
