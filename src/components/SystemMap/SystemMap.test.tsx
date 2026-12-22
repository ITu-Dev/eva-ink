import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import type { ReactElement } from 'react';
import { ThemeProvider } from '../../theme/ThemeProvider.js';
import type { EvaColorLayer } from '../../theme/tokens.js';
import {
  SystemMap,
  systemMapFail,
  systemMapKubernetes,
  systemMapTriad,
} from './index.js';

const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const stripAnsi = (s: string): string => s.replace(ANSI_RE, '');
const LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi', 'mono'];

const renderIn = (layer: EvaColorLayer, node: ReactElement) =>
  render(<ThemeProvider layer={layer}>{node}</ThemeProvider>);

describe('SystemMap', () => {
  describe.each(LAYERS)('слой %s', (layer) => {
    it('триада: три камеры, центр, плашка вердикта', () => {
      const app = renderIn(layer, <SystemMap {...systemMapTriad('critical')} animate={false} />);
      expect(app.lastFrame()).toMatchSnapshot();
      app.unmount();
    });
  });

  it('триада berserk: третья камера пала, результат 否決', () => {
    const app = renderIn('ansi', <SystemMap {...systemMapTriad('berserk')} animate={false} />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('THALAMUS·1');
    expect(frame).toContain('CORTEX·2');
    expect(frame).toContain('MEDULLA·3');
    expect(frame).toContain('否決 1/3');
    expect(frame).toContain('NO CARRIER');
    expect(frame).toContain('╳'); // разорванный бар
    app.unmount();
  });

  it('clusters: kubernetes с упавшим node-c, хаб утопил поды в offline', () => {
    const data = systemMapKubernetes(['node-c']);
    const app = renderIn('ansi', <SystemMap {...data} animate={false} compact />);
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('CONTROL PLANE');
    expect(frame).toContain('NODE-C');
    expect(data.nodes.find((n) => n.id === 'node-c/pg-0')?.status).toBe('offline');
    app.unmount();
  });

  it('выбор с клавиатуры: → выбирает узел, файловый блок читает его', () => {
    const app = renderIn('ansi', <SystemMap {...systemMapTriad('standby')} animate={false} />);
    act(() => app.stdin.write('\t'));
    act(() => app.stdin.write('\x1b[C')); // →
    const frame = stripAnsi(app.lastFrame()!);
    expect(frame).toContain('NODE : THALAMUS·1');
    expect(frame).toContain('STATUS : NOMINAL');
    act(() => app.stdin.write('\r')); // Enter — снять выбор
    expect(stripAnsi(app.lastFrame()!)).toContain('CODE : 204');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет, статусы различимы текстом', () => {
    const app = renderIn('mono', <SystemMap {...systemMapTriad('berserk')} animate={false} />);
    const frame = app.lastFrame()!;
    expect(TRUECOLOR_FG_RE.test(frame)).toBe(false);
    expect(stripAnsi(frame)).toContain('否決');
    app.unmount();
  });

  it('systemMapFail: без ids данные не меняются', () => {
    const data = systemMapTriad('contact');
    expect(systemMapFail(data, [])).toBe(data);
  });
});
