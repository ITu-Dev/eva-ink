import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { LevelBars } from './index.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const COLUMNS = [
  { key: 'a10', label: 'A10', value: 86 },
  { key: 'lcl', label: 'LCL', value: 34 },
  { key: 'core', label: 'CORE', value: 41 },
];

describe('LevelBars', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('колонки с порогом и подписями', () => {
      const app = renderIn(
        layer,
        <LevelBars
          columns={COLUMNS}
          label="RESTRAINT"
          threshold={40}
          thresholdLabel="MIN 40%"
        />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('в рамке, без подписей', () => {
      const app = renderIn(layer, <LevelBars columns={COLUMNS} box labels={false} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('линия порога рисуется ╌, thresholdLine={false} прячет её', () => {
    const withLine = renderIn('ansi', <LevelBars columns={COLUMNS} threshold={40} />);
    expect(stripAnsi(withLine.lastFrame()!)).toContain('╌');
    withLine.unmount();
    const noLine = renderIn(
      'ansi',
      <LevelBars columns={COLUMNS} threshold={40} thresholdLine={false} />,
    );
    expect(stripAnsi(noLine.lastFrame()!)).not.toContain('╌');
    noLine.unmount();
  });

  it('колонка ниже порога красная (ansi red)', () => {
    const app = renderIn(
      'ansi',
      <LevelBars columns={[{ key: 'x', label: 'X', value: 10 }]} threshold={40} />,
    );
    expect(app.lastFrame()).toContain('\x1b[31m');
    app.unmount();
  });

  it('фиксированный tone колонки перекрывает красный порог', () => {
    const app = renderIn(
      'ansi',
      <LevelBars columns={[{ key: 'x', label: 'X', value: 10, tone: 'grey' }]} threshold={40} />,
    );
    expect(app.lastFrame()).toContain('\x1b[90m');
    // Красный допустим только у линии порога; колонка (блоки) остаётся серой.
    expect(app.lastFrame()).not.toContain('\x1b[31m█');
    app.unmount();
  });

  it('labels={false} убирает строку подписей', () => {
    const app = renderIn('ansi', <LevelBars columns={COLUMNS} labels={false} />);
    expect(stripAnsi(app.lastFrame()!)).not.toContain('A10');
    app.unmount();
  });
});
