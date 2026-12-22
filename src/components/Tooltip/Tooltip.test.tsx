import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Tooltip, TooltipContent, TooltipTrigger } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('Tooltip', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('триггер + строка-подсказка', () => {
      const app = renderIn(
        layer,
        <Tooltip>
          <TooltipTrigger>◆ RELAY-2</TooltipTrigger>
          <TooltipContent>Uplink 2 Gb/s</TooltipContent>
        </Tooltip>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('строка-подсказка видна сразу (замена hover)', () => {
    const app = renderIn(
      'ansi',
      <Tooltip>
        <TooltipTrigger>EXECUTE</TooltipTrigger>
        <TooltipContent>Запуск синхронизации</TooltipContent>
      </Tooltip>,
    );
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('EXECUTE');
    expect(frame).toContain('Запуск синхронизации');
    app.unmount();
  });

  it('open=false прячет подсказку, триггер остаётся', () => {
    const app = renderIn(
      'ansi',
      <Tooltip open={false}>
        <TooltipTrigger>EXECUTE</TooltipTrigger>
        <TooltipContent>Скрытая подсказка</TooltipContent>
      </Tooltip>,
    );
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('EXECUTE');
    expect(frame).not.toContain('Скрытая подсказка');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn(
      'mono',
      <Tooltip>
        <TooltipTrigger>EXECUTE</TooltipTrigger>
        <TooltipContent>hint</TooltipContent>
      </Tooltip>,
    );
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });
});
