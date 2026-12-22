import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Table } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const COLUMNS = [
  { key: 'code', header: 'CODE' },
  { key: 'sector', header: 'SECTOR' },
  { key: 'temp', header: 'TEMP' },
  { key: 'int', header: 'INT' },
  { key: 'status', header: 'STATUS' },
];

const ROWS = [
  { code: 'K4-01', sector: 'CRANIAL / A10 LINK', temp: '46.2°C', int: '86%', status: 'NOMINAL' },
  { code: 'K4-03', sector: 'PORT RESTRAINT PYLON', temp: '118.4°C', int: '34%', status: 'CRITICAL' },
  { code: 'K4-05', sector: 'STERNAL BIO-CORE', temp: '9.6°C', int: '4%', status: 'CRITICAL' },
];

describe('Table', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('телеметрия', () => {
      const app = renderIn(layer, <Table columns={COLUMNS} rows={ROWS} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('с подписью', () => {
      const app = renderIn(
        layer,
        <Table columns={COLUMNS} rows={ROWS.slice(0, 1)} caption="K4 GRID · LIVE" />,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('числовые колонки выравниваются вправо автоматически', () => {
    const app = renderIn('ansi', <Table columns={COLUMNS} rows={ROWS} />);
    const lines = stripAnsi(app.lastFrame()!).split('\n');
    const row3 = lines.find((l) => l.includes('K4-05'))!;
    // "9.6°C" добито слева до ширины "118.4°C" (7): два ведущих пробела.
    expect(row3).toContain('  9.6°C');
    // "4%" добито до ширины "86%" (3).
    expect(row3).toContain(' 4%');
    app.unmount();
  });

  it('align="left" перекрывает авто-детект', () => {
    const app = renderIn(
      'ansi',
      <Table columns={[{ key: 'n', header: 'N', align: 'left' }]} rows={[{ n: '4' }, { n: '12' }]} />,
    );
    const lines = stripAnsi(app.lastFrame()!).split('\n');
    expect(lines.find((l) => l.includes('4'))!).toContain('4 ');
    app.unmount();
  });

  it('hairline-сетка box-drawing', () => {
    const app = renderIn('ansi', <Table columns={COLUMNS} rows={ROWS} />);
    const frame = stripAnsi(app.lastFrame()!);
    for (const glyph of ['┌', '┬', '┐', '├', '┼', '┤', '└', '┴', '┘']) {
      expect(frame).toContain(glyph);
    }
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn('mono', <Table columns={COLUMNS} rows={ROWS} />);
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });
});
