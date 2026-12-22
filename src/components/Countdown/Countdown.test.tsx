import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import { Countdown } from './index.js';

describe('Countdown', () => {
  it('рендерит M:SS.CC на SevenSeg (mono) — снапшот', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Countdown mins="4" secs="08" centis="99" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toMatchSnapshot();
    app.unmount();
  });

  it('по умолчанию power="internal" (багровый alert)', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <Countdown mins="0" secs="00" centis="00" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('38;2;227;28;24');
    app.unmount();
  });

  it('power="external" перекрашивает в кислотный mint', () => {
    const app = render(
      <ThemeProvider layer="truecolor">
        <Countdown mins="0" secs="00" centis="00" power="external" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('38;2;94;227;155');
    app.unmount();
  });

  it('по умолчанию двойные сегменты (bold)', () => {
    const app = render(
      <ThemeProvider layer="mono">
        <Countdown mins="1" secs="23" centis="45" />
      </ThemeProvider>,
    );
    expect(app.lastFrame()).toContain('═');
    app.unmount();
  });
});
