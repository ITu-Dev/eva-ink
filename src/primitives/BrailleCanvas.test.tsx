import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../theme/ThemeProvider.js';
import { BrailleCanvas, renderBraille, type BraillePoint } from './BrailleCanvas.js';

describe('renderBraille', () => {
  it('синус на растре — снапшот', () => {
    const width = 24;
    const height = 4;
    const dotH = height * 4;
    const lines = renderBraille(width, height, (x, y) => {
      const curve = Math.round((0.5 - 0.5 * Math.sin((x / (width * 2)) * Math.PI * 2)) * (dotH - 1));
      return y === curve;
    });
    expect(lines).toHaveLength(height);
    expect(lines).toMatchSnapshot();
  });

  it('points-ввод совпадает с fn-вводом', () => {
    const points: BraillePoint[] = [
      [0, 0],
      [1, 1],
      [3, 7],
      [47, 15],
    ];
    const fromPoints = renderBraille(24, 4, points);
    const fromFn = renderBraille(24, 4, (x, y) =>
      points.some(([px, py]) => px === x && py === y),
    );
    expect(fromPoints).toEqual(fromFn);
  });

  it('пустой ввод не падает: сетка пробелов', () => {
    expect(renderBraille(4, 2, [])).toEqual(['    ', '    ']);
    expect(renderBraille(4, 2, () => false)).toEqual(['    ', '    ']);
  });

  it('нулевые размеры → пустой массив', () => {
    expect(renderBraille(0, 4, [])).toEqual([]);
    expect(renderBraille(4, 0, [])).toEqual([]);
  });

  it('точки вне растра и дробные координаты не падают', () => {
    const lines = renderBraille(2, 1, [
      [-1, 0],
      [99, 99],
      [0.9, 0.9],
    ]);
    expect(lines).toHaveLength(1);
  });
});

describe('BrailleCanvas', () => {
  it('компонент рендерит синус (mono) — снапшот', () => {
    const width = 16;
    const height = 3;
    const app = render(
      <ThemeProvider layer="mono">
        <BrailleCanvas
          width={width}
          height={height}
          draw={(x, y) =>
            y ===
            Math.round(
              (0.5 - 0.5 * Math.sin((x / (width * 2)) * Math.PI * 2)) * (height * 4 - 1),
            )
          }
        />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toMatchSnapshot();
    app.unmount();
  });

  it('тон из темы: accent уходит в truecolor', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <BrailleCanvas width={2} height={1} points={[[0, 0]]} />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('38;2;240;135;36');
    app.unmount();
  });

  it('пустой ввод рендерится без падения', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <BrailleCanvas width={3} height={2} />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toBeDefined();
    app.unmount();
  });
});
