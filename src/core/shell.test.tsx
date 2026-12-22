import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { EvaShell } from './shell.js';

const ANSI_RE = /\x1b\[\d+(;\d+)*m/;
const TRUECOLOR_FG_RE = /\x1b\[38;2;\d+;\d+;\d+m/;

describe('EvaShell', () => {
  it('рендерится в truecolor: заголовок, глосс, статус, дети', () => {
    const app = render(
      <EvaShell title="N E R V" gloss="操作パネル" status="SYNC 0.00" layer="truecolor">
        <Text>MAGI ONLINE</Text>
      </EvaShell>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('N E R V');
    expect(frame).toContain('操作パネル');
    expect(frame).toContain('SYNC 0.00');
    expect(frame).toContain('MAGI ONLINE');
    app.unmount();
  });

  it('рендерится в ansi-слое', () => {
    const app = render(
      <EvaShell title="NERV" layer="ansi">
        <Text>OK</Text>
      </EvaShell>,
    );
    expect(app.lastFrame()).toContain('OK');
    app.unmount();
  });

  it('mono: truecolor-последовательностей нет', () => {
    const app = render(
      <EvaShell title="NERV" status="MONO" layer="mono">
        <Text>OK</Text>
      </EvaShell>,
    );
    const frame = app.lastFrame()!;
    expect(frame).toContain('OK');
    expect(TRUECOLOR_FG_RE.test(frame)).toBe(false);
    app.unmount();
  });

  it('тема mono через проп theme', () => {
    const app = render(
      <EvaShell title="NERV" theme="mono" layer="truecolor">
        <Text>OK</Text>
      </EvaShell>,
    );
    expect(TRUECOLOR_FG_RE.test(app.lastFrame()!)).toBe(false);
    app.unmount();
  });

  it('truecolor: акцент уходит в 24-битный цвет', () => {
    const app = render(
      <EvaShell title="NERV" layer="truecolor">
        <Text>OK</Text>
      </EvaShell>,
    );
    const frame = app.lastFrame()!;
    expect(ANSI_RE.test(frame)).toBe(true);
    expect(frame).toContain('38;2;240;135;36');
    app.unmount();
  });

  it('Esc вызывает onExit', async () => {
    const onExit = vi.fn();
    const app = render(
      <EvaShell title="NERV" layer="ansi" onExit={onExit}>
        <Text>OK</Text>
      </EvaShell>,
    );
    app.stdin.write('\u001B');
    // ink сбрасывает pending-escape таймером (20 мс) — ждём реального тика.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 40)));
    expect(onExit).toHaveBeenCalledTimes(1);
    app.unmount();
  });
});
