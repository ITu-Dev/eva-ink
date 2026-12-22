import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../theme/tokens.js';
import { Frame } from './Frame.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('Frame', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('single, квадратные углы', () => {
      const app = renderIn(
        layer,
        <Frame>
          <Text>MAGI</Text>
        </Frame>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('double, tone muted', () => {
      const app = renderIn(
        layer,
        <Frame borderStyle="double" tone="muted">
          <Text>MAGI</Text>
        </Frame>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('bold, tone alert', () => {
      const app = renderIn(
        layer,
        <Frame borderStyle="bold" tone="alert">
          <Text>ALERT</Text>
        </Frame>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('chamfer, single', () => {
      const app = renderIn(
        layer,
        <Frame corners="chamfer" width={16}>
          <Text>ENTRY</Text>
        </Frame>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('chamfer, double', () => {
      const app = renderIn(
        layer,
        <Frame corners="chamfer" borderStyle="double" width={16}>
          <Text>PLUG</Text>
        </Frame>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('hazard-полоса под рамкой', () => {
      const app = renderIn(
        layer,
        <Frame hazard width={16}>
          <Text>DANGER</Text>
        </Frame>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('chamfer: accent/alert — заливка ▛▟, muted — тонкие ╱╲', () => {
    const lit = renderIn(
      'ansi',
      <Frame corners="chamfer" width={10}>
        <Text>X</Text>
      </Frame>,
    );
    const litFrame = stripAnsi(lit.lastFrame()!);
    expect(litFrame).toContain('▛');
    expect(litFrame).toContain('▟');
    expect(litFrame).not.toContain('╱');
    lit.unmount();

    const alert = renderIn(
      'ansi',
      <Frame corners="chamfer" tone="alert" width={10}>
        <Text>X</Text>
      </Frame>,
    );
    expect(stripAnsi(alert.lastFrame()!)).toContain('▜');
    alert.unmount();

    const muted = renderIn(
      'ansi',
      <Frame corners="chamfer" tone="muted" borderStyle="double" width={10}>
        <Text>X</Text>
      </Frame>,
    );
    const mutedFrame = stripAnsi(muted.lastFrame()!);
    expect(mutedFrame).toContain('╱');
    expect(mutedFrame).toContain('╲');
    expect(mutedFrame).toContain('═');
    expect(mutedFrame).toContain('║');
    muted.unmount();
  });

  it('hazard рисует полосу ▓░ шириной рамки', () => {
    const app = renderIn(
      'ansi',
      <Frame hazard width={8}>
        <Text>H</Text>
      </Frame>,
    );
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('▓░▓░▓░▓░');
    app.unmount();
  });

  it('chamfer/hazard без width бросают ошибку', () => {
    // ink не пробрасывает ошибки рендера синхронно — вызываем компонент
    // напрямую: валидация пропов стоит до хуков и падает сразу.
    expect(() => Frame({ corners: 'chamfer', children: null })).toThrow(/width/);
    expect(() => Frame({ hazard: true, children: null })).toThrow(/width/);
  });

  it('truecolor: tone alert уходит в 24-битный цвет', () => {
    const app = renderIn(
      'truecolor',
      <Frame tone="alert">
        <Text>X</Text>
      </Frame>,
    );
    expect(app.lastFrame()).toContain('38;2;227;28;24');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn(
      'mono',
      <Frame corners="chamfer" hazard width={12}>
        <Text>X</Text>
      </Frame>,
    );
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });
});
