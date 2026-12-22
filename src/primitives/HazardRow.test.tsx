import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../theme/tokens.js';
import { HazardRow } from './HazardRow.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('HazardRow', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('slashes', () => {
      const app = renderIn(layer, <HazardRow width={8} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('blocks', () => {
      const app = renderIn(layer, <HazardRow width={8} glyph="blocks" />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('slashes: сплошная строка ╱ заданной ширины', () => {
    const app = renderIn('ansi', <HazardRow width={5} />);
    expect(app.lastFrame()).toContain('╱╱╱╱╱');
    app.unmount();
  });

  it('blocks: чередование ▓░, нечётная ширина заканчивается ▓', () => {
    const app = renderIn('ansi', <HazardRow width={5} glyph="blocks" />);
    expect(stripAnsi(app.lastFrame()!)).toContain('▓░▓░▓');
    app.unmount();
  });

  it('tone accent перекрашивает полосу', () => {
    const app = renderIn('truecolor', <HazardRow width={4} tone="accent" />);
    expect(app.lastFrame()).toContain('38;2;240;135;36');
    app.unmount();
  });

  it('width <= 0 не рендерит ничего', () => {
    const app = renderIn('ansi', <HazardRow width={0} />);
    expect((app.lastFrame() ?? '').trim()).toBe('');
    app.unmount();
  });
});
