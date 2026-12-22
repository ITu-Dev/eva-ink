import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Alert } from './index.js';

const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('Alert', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('warning (default) с заголовком и телом', () => {
      const app = renderIn(
        layer,
        <Alert title="BLOOD TYPE: PATTERN BLUE DETECTED">
          Unidentified airborne entity approaching Sector 07.
        </Alert>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('nominal', () => {
      const app = renderIn(
        layer,
        <Alert variant="nominal" title="EXTERNAL UMBILICAL NOMINAL">
          Main energy supply grid synchronized.
        </Alert>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('emergency', () => {
      const app = renderIn(
        layer,
        <Alert variant="emergency" title="EMERGENCY · INTERNAL BATTERY ON">
          Switching all systems to auxiliary power.
        </Alert>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('jp-глосс варианта перед заголовком', () => {
    const app = renderIn('ansi', <Alert variant="emergency" title="X" />);
    expect(app.lastFrame()).toContain('非常事態');
    app.unmount();
  });

  it('titleJp перекрывает глосс по умолчанию', () => {
    const app = renderIn('ansi', <Alert variant="nominal" title="X" titleJp="テスト" />);
    expect(app.lastFrame()).toContain('テスト');
    expect(app.lastFrame()).not.toContain('通常待機');
    app.unmount();
  });

  it('emergency рисует жирную рамку, nominal — тонкую', () => {
    const emergency = renderIn('ansi', <Alert variant="emergency" title="X" />);
    expect(emergency.lastFrame()).toContain('┏');
    emergency.unmount();
    const nominal = renderIn('ansi', <Alert variant="nominal" title="X" />);
    expect(nominal.lastFrame()).toContain('┌');
    nominal.unmount();
  });
});
