import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../theme/tokens.js';
import { StatusHint } from './StatusHint.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const ITEMS = [
  { key: 'ENTER', label: 'выполнить' },
  { key: 'ESC', label: 'закрыть' },
];

describe('StatusHint', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('список клавиш', () => {
      const app = renderIn(layer, <StatusHint items={ITEMS} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('клавиши + свободный текст', () => {
      const app = renderIn(layer, <StatusHint items={ITEMS} text="SYNC 0.42" />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('формат: [КЛАВИША] действие · [КЛАВИША] действие', () => {
    const app = renderIn('ansi', <StatusHint items={ITEMS} text="ГОТОВ" />);
    const frame = app.lastFrame()!;
    expect(frame).toContain('[ENTER]');
    expect(frame).toContain('выполнить');
    expect(frame).toContain('[ESC]');
    expect(frame).toContain('ГОТОВ');
    expect(frame).toContain('·');
    app.unmount();
  });

  it('без items и text не рендерит ничего', () => {
    const app = renderIn('ansi', <StatusHint />);
    expect((app.lastFrame() ?? '').trim()).toBe('');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn('mono', <StatusHint items={ITEMS} />);
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });
});
