import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { render } from 'ink-testing-library';
import { Text } from 'ink';
import { __beatTesting } from '../core/beat.js';
import {
  signed,
  syncPreset,
  tickLabel,
  useSyncModel,
  wrapDeg,
  type SyncFrame,
  type SyncModel,
  type SyncReading,
  type SyncScenario,
  type SyncState,
} from './model.js';

// Детерминированные каналы: без шума. a: цель 20° (drift при пределе 30),
// слип 60°/с (out в lost); b: цель 10°, без слипа (остаётся lock).
const CHANNELS = [
  { id: 'a', label: 'LINK A', noise: 0, target: 20, drift: 60 },
  { id: 'b', label: 'LINK B', noise: 0, target: 10, drift: 0 },
];

let lastModel: SyncModel | null = null;

function Probe({ scenario, duration = 1000 }: { scenario: SyncScenario; duration?: number }) {
  const model = useSyncModel(CHANNELS, { scenario, duration, threshold: 30 });
  lastModel = model;
  const r = model.reading;
  return <Text>{`${r.state} a:${r.states.a} b:${r.states.b} out:${r.out.join('+')}`}</Text>;
}

describe('useSyncModel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __beatTesting.reset();
    lastModel = null;
  });
  afterEach(() => {
    vi.useRealTimers();
    __beatTesting.reset();
  });

  it('сценарии locked→drifting→lost меняют reading по тактам', () => {
    const app = render(<Probe scenario="locked" />);
    act(() => vi.advanceTimersByTime(2000));
    expect(app.lastFrame()).toBe('lock a:lock b:lock out:');

    act(() => app.rerender(<Probe scenario="drifting" />));
    act(() => vi.advanceTimersByTime(1500));
    // a доплыл до 20°: за warn (15), в пределе (30) → drift; b на 10° → lock.
    expect(app.lastFrame()).toBe('drift a:drift b:lock out:');

    act(() => app.rerender(<Probe scenario="lost" />));
    act(() => vi.advanceTimersByTime(2000));
    // a слипает 60°/с поверх цели 20° → за пределом.
    expect(app.lastFrame()).toBe('out a:out b:lock out:a');
    app.unmount();
  });

  it('reading.drift растёт в lost и указывает на быстрейший канал', () => {
    const app = render(<Probe scenario="locked" />);
    act(() => vi.advanceTimersByTime(1000));
    expect(lastModel?.reading.drift).toBe(0);

    act(() => app.rerender(<Probe scenario="lost" />));
    act(() => vi.advanceTimersByTime(3000));
    const r = lastModel?.reading;
    expect(r?.fastest.id).toBe('a');
    expect(r?.drift ?? 0).toBeGreaterThan(30);
    app.unmount();
  });

  it('onStateChange зовётся при смене агрегатного состояния', () => {
    const states: SyncState[] = [];
    function Spy({ scenario }: { scenario: SyncScenario }) {
      useSyncModel(CHANNELS, {
        scenario,
        duration: 1000,
        threshold: 30,
        onStateChange: (r: SyncReading) => states.push(r.state),
      });
      return <Text>spy</Text>;
    }
    const app = render(<Spy scenario="locked" />);
    act(() => vi.advanceTimersByTime(1000));
    act(() => app.rerender(<Spy scenario="drifting" />));
    act(() => vi.advanceTimersByTime(1500));
    act(() => app.rerender(<Spy scenario="lost" />));
    act(() => vi.advanceTimersByTime(2000));
    expect(states).toContain('drift');
    expect(states).toContain('out');
    app.unmount();
  });

  it('subscribe отдаёт кадр с офсетами и историей', () => {
    let frame: SyncFrame | null = null;
    function Sub() {
      const model = useSyncModel(CHANNELS, { scenario: 'drifting', duration: 1000 });
      useEffect(() => model.subscribe((f) => (frame = f)), [model]);
      return <Text>sub</Text>;
    }
    const app = render(<Sub />);
    act(() => vi.advanceTimersByTime(1000));
    expect(frame).not.toBeNull();
    expect(frame!.offsets).toHaveLength(2);
    expect(frame!.history).toHaveLength(2);
    expect(frame!.history[0]).toBeInstanceOf(Float32Array);
    expect(frame!.controlled).toBe(false);
    app.unmount();
  });

  it('управляемые офсеты перекрывают сценарий', () => {
    function Controlled({ offsets }: { offsets: Record<string, number> }) {
      const model = useSyncModel(CHANNELS, { offsets, threshold: 30 });
      lastModel = model;
      return <Text>{`${model.reading.state} a:${model.reading.offsets.a}`}</Text>;
    }
    const app = render(<Controlled offsets={{ a: 45, b: 0 }} />);
    // Чтения живут на бите: первый пересчёт состояния — на первом такте.
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).toBe('out a:45');
    expect(lastModel?.controlled).toBe(true);

    act(() => app.rerender(<Controlled offsets={{ a: 0, b: 0 }} />));
    act(() => vi.advanceTimersByTime(500));
    expect(app.lastFrame()).toBe('lock a:0');
    // Часы в управляемом режиме не двигают офсеты.
    act(() => vi.advanceTimersByTime(2000));
    expect(app.lastFrame()).toBe('lock a:0');
    app.unmount();
  });

  it('paused даёт статичный кадр', () => {
    function Paused() {
      const model = useSyncModel(CHANNELS, { scenario: 'lost', duration: 1000, paused: true });
      lastModel = model;
      return <Text>{model.reading.state}</Text>;
    }
    const app = render(<Paused />);
    expect(__beatTesting.activeTimers()).toBe(0);
    act(() => vi.advanceTimersByTime(3000));
    expect(app.lastFrame()).toBe('lock');
    app.unmount();
  });

  it('enabled=false не запускает часы', () => {
    function Disabled() {
      const model = useSyncModel(CHANNELS, { scenario: 'lost', enabled: false });
      return <Text>{model.reading.state}</Text>;
    }
    const app = render(<Disabled />);
    expect(__beatTesting.activeTimers()).toBe(0);
    act(() => vi.advanceTimersByTime(3000));
    expect(app.lastFrame()).toBe('lock');
    app.unmount();
  });
});

describe('sync-утилиты', () => {
  it('wrapDeg сворачивает в -180..180', () => {
    expect(wrapDeg(0)).toBe(0);
    expect(wrapDeg(190)).toBe(-170);
    expect(wrapDeg(-190)).toBe(170);
    expect(wrapDeg(-180)).toBe(180);
    expect(wrapDeg(360)).toBe(0);
  });

  it('signed/tickLabel форматируют знаки', () => {
    expect(signed(1.234)).toBe('+1.2');
    expect(signed(-3.4)).toBe('−3.4');
    expect(signed(0)).toBe('0.0');
    expect(tickLabel(0)).toBe('±0');
    expect(tickLabel(30)).toBe('+30');
    expect(tickLabel(-30)).toBe('−30');
  });

  it('syncPreset: berserk = lost, standby = locked', () => {
    expect(syncPreset('berserk').scenario).toBe('lost');
    expect(syncPreset('standby').scenario).toBe('locked');
    expect(syncPreset('contact').channels).toHaveLength(6);
    expect(syncPreset('critical').threshold).toBe(30);
  });
});
