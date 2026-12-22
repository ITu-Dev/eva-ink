import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import {
  EVA_FLOW_SAMPLE,
  LogicFlow,
  evaFlowLinkTravel,
  planEvaFlowIntrusion,
} from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('LogicFlow', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('образец графа: стеки, листинги, связи', () => {
      const app = renderIn(layer, <LogicFlow graph={EVA_FLOW_SAMPLE} height={416} width={96} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('рисует узлы и подписи образца', () => {
    const app = renderIn('ansi', <LogicFlow graph={EVA_FLOW_SAMPLE} height={720} width={120} />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('DMAsys');
    expect(frame).toContain('KRsys');
    expect(frame).toContain('A-1');
    app.unmount();
  });

  it('breached-ячейки краснеют в ansi-слое', () => {
    const calm = renderIn('ansi', <LogicFlow graph={EVA_FLOW_SAMPLE} height={416} width={96} />);
    const hot = renderIn(
      'ansi',
      <LogicFlow graph={EVA_FLOW_SAMPLE} breached={['m0', 'm1']} height={416} width={96} />,
    );
    expect(hot.lastFrame()!).toContain('\x1b[31m');
    expect(calm.lastFrame()!).not.toContain('\x1b[31m');
    hot.unmount();
    calm.unmount();
  });

  it('панорама стрелками: кадр меняется, статус показывает сдвиг', () => {
    const app = renderIn('ansi', <LogicFlow graph={EVA_FLOW_SAMPLE} height={320} width={64} />);
    const before = stripAnsi(app.lastFrame()!);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\x1b[C')); // →
    act(() => app.stdin.write('\x1b[B')); // ↓
    const after = stripAnsi(app.lastFrame()!);
    expect(after).toContain('pan +4,+2');
    expect(after).not.toBe(before);
    act(() => app.stdin.write('g'));
    expect(stripAnsi(app.lastFrame()!)).not.toContain('pan +');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = renderIn('mono', <LogicFlow graph={EVA_FLOW_SAMPLE} height={416} width={96} />);
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });

  it('план интрузии детерминирован и покрывает граф', () => {
    const a = planEvaFlowIntrusion(EVA_FLOW_SAMPLE, { seed: 4 });
    const b = planEvaFlowIntrusion(EVA_FLOW_SAMPLE, { seed: 4 });
    expect(a.steps).toEqual(b.steps);
    expect(a.times).toEqual(b.times);
    expect(a.steps.flat().length).toBeGreaterThan(10);
    // protect: главный стек не падает
    const prot = planEvaFlowIntrusion(EVA_FLOW_SAMPLE, { protect: ['main'] });
    const ids = new Set(prot.steps.flat());
    expect(ids.has('m0')).toBe(false);
  });

  it('evaFlowLinkTravel: 150–250 мс, стабильно для пары', () => {
    const t = evaFlowLinkTravel('m0', 'd1');
    expect(t).toBe(evaFlowLinkTravel('m0', 'd1'));
    expect(t).toBeGreaterThanOrEqual(150);
    expect(t).toBeLessThanOrEqual(250);
  });
});
