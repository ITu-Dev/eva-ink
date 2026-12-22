import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { Box } from 'ink';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Badge, type BadgeVariant } from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const ALL_VARIANTS: BadgeVariant[] = ['amber', 'blue', 'mint', 'emergency', 'red-plate', 'monolith'];

describe('Badge', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('default (amber)', () => {
      const app = renderIn(layer, <Badge>PRIORITY: AAA</Badge>);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('все варианты', () => {
      const app = renderIn(
        layer,
        <Box flexDirection="column">
          {ALL_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant.toUpperCase()}
            </Badge>
          ))}
        </Box>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('рендерит текст в скобках', () => {
    const app = renderIn('ansi', <Badge>PATTERN: BLUE</Badge>);
    expect(app.lastFrame()).toContain('[ PATTERN: BLUE ]');
    app.unmount();
  });

  it('red-plate и monolith залиты (inverse)', () => {
    const app = renderIn('ansi', <Badge variant="red-plate">REFUSED</Badge>);
    expect(app.lastFrame()).toContain('\x1b[7m');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn('mono', <Badge variant="emergency">ALERT</Badge>);
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });
});
