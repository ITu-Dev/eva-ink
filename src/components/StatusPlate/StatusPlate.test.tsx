import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { Box } from 'ink';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { StatusPlate, type StatusPlateTone } from './index.js';

const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

const TONES: StatusPlateTone[] = ['neutral', 'ok', 'warn', 'alert'];

describe('StatusPlate', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('все тона с дефолтными подписями', () => {
      const app = renderIn(
        layer,
        <Box flexDirection="column">
          {TONES.map((tone) => (
            <StatusPlate key={tone} tone={tone} />
          ))}
        </Box>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('дефолтные слова по тону', () => {
    const app = renderIn(
      'ansi',
      <Box flexDirection="column">
        <StatusPlate tone="neutral" />
        <StatusPlate tone="ok" />
        <StatusPlate tone="warn" />
        <StatusPlate tone="alert" />
      </Box>,
    );
    const frame = app.lastFrame()!;
    for (const word of ['STANDBY', 'NOMINAL', 'WARNING', 'ALERT']) {
      expect(frame).toContain(word);
    }
    app.unmount();
  });

  it('label перекрывает слово тона, labelJp идёт после', () => {
    const app = renderIn('ansi', <StatusPlate tone="ok" label="SYNC" labelJp="同期" />);
    const frame = app.lastFrame()!;
    expect(frame).toContain('SYNC');
    expect(frame).toContain('同期');
    expect(frame).not.toContain('NOMINAL');
    app.unmount();
  });

  it('label={null} скрывает основной текст', () => {
    const app = renderIn('ansi', <StatusPlate tone="warn" label={null} labelJp="警告" />);
    const frame = app.lastFrame()!;
    expect(frame).not.toContain('WARNING');
    expect(frame).toContain('警告');
    app.unmount();
  });

  it('alert залит (inverse)', () => {
    const app = renderIn('ansi', <StatusPlate tone="alert" />);
    expect(app.lastFrame()).toContain('\x1b[7m');
    app.unmount();
  });
});
