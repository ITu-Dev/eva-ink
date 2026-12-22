import { describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import { Card } from './index.js';

const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('Card', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('episode', () => {
      const app = renderIn(
        layer,
        <Card archetype="episode" title="01" titleJp="使徒、襲来">
          <Text>ANGEL ATTACK</Text>
        </Card>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('monolith', () => {
      const app = renderIn(
        layer,
        <Card archetype="monolith" title="01 01">
          <Text>SOUND ONLY</Text>
        </Card>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });

    it('chamber', () => {
      const app = renderIn(
        layer,
        <Card archetype="chamber" vote="approved" title="COUNCIL // 01">
          <Text>CORTEX·2</Text>
        </Card>,
      );
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('episode: префикс EPISODE: и двойная рамка', () => {
    const app = renderIn('ansi', <Card archetype="episode" title="02" />);
    const frame = app.lastFrame()!;
    expect(frame).toContain('EPISODE:');
    expect(frame).toContain('╔');
    app.unmount();
  });

  it('chamber: слово голоса и цвет по vote', () => {
    const approved = renderIn('ansi', <Card archetype="chamber" vote="approved" title="N-02" />);
    expect(approved.lastFrame()).toContain('APPROVED // 可決');
    expect(approved.lastFrame()).toContain('\x1b[32m');
    approved.unmount();
    const rejected = renderIn('ansi', <Card archetype="chamber" vote="rejected" title="N-02" />);
    expect(rejected.lastFrame()).toContain('REJECTED // 否決');
    expect(rejected.lastFrame()).toContain('\x1b[31m');
    rejected.unmount();
  });

  it('monolith: жирная рамка', () => {
    const app = renderIn('ansi', <Card archetype="monolith" title="X" />);
    expect(app.lastFrame()).toContain('┏');
    app.unmount();
  });

  it('chamber: перенос не оставляет висячий «·»', () => {
    const app = renderIn(
      'ansi',
      <Card archetype="chamber" vote="deliberating" title="MAGI COUNCIL" titleJp="審議" width={26} />,
    );
    const plain = app.lastFrame()!.replace(/\x1b\[[0-9;]*m/g, '').replace(/\u00A0/g, ' ');
    const lines = plain.split('\n');
    expect(lines.some((l) => l.trimEnd().endsWith('·'))).toBe(false);
    expect(lines.some((l) => l.includes('· DELIBERATING'))).toBe(true);
    app.unmount();
  });
});
