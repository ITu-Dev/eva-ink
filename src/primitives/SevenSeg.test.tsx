import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../theme/ThemeProvider.js';
import { SevenSeg, renderDigit, renderSevenSeg } from './SevenSeg.js';

describe('renderSevenSeg', () => {
  it('все 12 символов DIGIT_MAP — снапшот', () => {
    expect(renderSevenSeg('0123456789- ')).toMatchSnapshot();
  });

  it('bold-вариант (═/║) — снапшот', () => {
    expect(renderSevenSeg('0123456789- ', true)).toMatchSnapshot();
  });

  it('двоеточие и точка как в оригинале', () => {
    expect(renderSevenSeg('12:34.56')).toMatchSnapshot();
  });

  it('каждая цифра по отдельности — снапшоты', () => {
    for (const ch of '0123456789- ') {
      expect(renderDigit(ch)).toMatchSnapshot();
    }
  });

  it('неизвестный символ — пустая ячейка', () => {
    expect(renderDigit('x')).toEqual(renderDigit(' '));
  });

  it('пустой ввод не падает', () => {
    const rows = renderSevenSeg('');
    expect(rows).toHaveLength(5);
    expect(rows.every((row) => row === '')).toBe(true);
  });
});

describe('SevenSeg', () => {
  it('компонент рендерит значение (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <SevenSeg value="08:41" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toMatchSnapshot();
    app.unmount();
  });

  it('тон из темы: alert в truecolor', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <SevenSeg value="00:00" tone="alert" bold />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('38;2;227;28;24');
    app.unmount();
  });

  it('пустое значение рендерится без падения', () => {
    const app = render(
      <ThemeProvider layer="ansi">
        <SevenSeg value="" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toBeDefined();
    app.unmount();
  });
});
