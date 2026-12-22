import { useEffect, useMemo, useRef, useState } from 'react';
import { useBeat } from '../core/beat.js';
import { useTheme } from '../theme/useTheme.js';

/**
 * Общая модель sync-частей — порт source/components/evangelion/sync/model.ts.
 *
 * `useSyncModel(channels, options)` владеет одними часами на бите 500 мс
 * (core/beat вместо requestAnimationFrame): сглаживает фазовые офсеты каналов
 * между сценариями (или следует управляемым офсетам), шагает состояния
 * каналов с гистерезисом и держит короткую историю офсетов. Части читают
 * модель двумя способами:
 *
 * - `model.reading`: React-state, обновляется на каждом такте и сразу при
 *   смене состояния. Текстовые индикаторы и атрибуты состояния берут его.
 * - `model.subscribe(fn)`: каждый такт, для частей, которые рисуют трассы
 *   (phase plot, scope, offset strips) — по кадру перерендеривают braille.
 *
 * Время — performance.now(), так что fake-timers в тестах шагают по часам.
 * IntersectionObserver и visibility-апи оригинала не портируются: в терминале
 * нет внеэкранных элементов. При reducedMotion из темы бит встаёт, кадры
 * статичны, а смена сценария прыгает сразу в конец.
 */

/* ---- public types --------------------------------------------------------- */
export type SyncScenario = 'locked' | 'drifting' | 'lost';
export type SyncAlert = 'standby' | 'contact' | 'critical' | 'berserk';
export type SyncState = 'lock' | 'drift' | 'out';

export interface SyncChannel {
  id: string;
  /** показывается слева от строки, напр. "LINK 03" */
  label: string;
  /** Гц; по умолчанию — опорная частота. Влияет на форму трассы и пересчёт в мс. */
  frequency?: number;
  /** 0..1 от полувысоты scope; по умолчанию 1 */
  amplitude?: number;
  /** постоянный офсет от опоры, градусы, в каждом сценарии; по умолчанию 0 */
  phase?: number;
  /** джиттер офсета, градусы; по умолчанию 1.2 */
  noise?: number;
  /** офсет, к которому канал плывёт в сценариях "drifting"/"lost", градусы; по умолчанию 0 */
  target?: number;
  /** скорость слипа в сценарии "lost", градусы в секунду; по умолчанию 0 */
  drift?: number;
}

export interface SyncReading {
  /** 0..100: среднее max(0, cos offset) по каналам */
  ratio: number;
  /** канал, дальше всех от опоры */
  worst: { id: string; label: string; offset: number; ms: number };
  /** изменение офсета самого быстрого канала за последнюю секунду, градусы/с */
  drift: number;
  /** канал, которому принадлежит скорость слипа */
  fastest: { id: string; label: string };
  /** id каналов за пределом */
  out: string[];
  /** худшее состояние среди каналов */
  state: SyncState;
  /** пошаговые состояния по id */
  states: Record<string, SyncState>;
  /** текущие офсеты по id, градусы в -180..180 */
  offsets: Record<string, number>;
}

export interface SyncModelOptions {
  /** куда плывут каналы; каждая смена начинает переход из текущего положения */
  scenario?: SyncScenario;
  /** длительность смены сценария, мс */
  duration?: number;
  /** управляемый режим: точные офсеты по id канала, градусы. Перекрывает scenario и noise. */
  offsets?: Record<string, number>;
  /** предел, градусы: за ним канал out; за его половиной — drift */
  threshold?: number;
  /** шкала офсетов от -range до +range градусов */
  range?: number;
  /** опорная частота, Гц (пересчёт в мс и scope) */
  frequency?: number;
  /** секунды истории офсетов */
  history?: number;
  /** заморозить текущий кадр */
  paused?: boolean;
  /** масштаб веера каналов (цели и слип); 1 — собственные офсеты каналов.
   *  Читается живьём, применяется со следующего кадра. По умолчанию 1. */
  spread?: number;
  /** зовётся при смене пошагового состояния: любого канала или агрегата */
  onStateChange?: (reading: SyncReading) => void;
  /** false: часы не идут (часть, получившая модель, передаёт это своему fallback) */
  enabled?: boolean;
}

export type ResolvedSyncChannel = Required<SyncChannel>;

/** один кадр часов, отдаётся подписчикам */
export interface SyncFrame {
  /** секунды, performance.now() / 1000 */
  t: number;
  /** офсеты по индексу канала, градусы в -180..180 */
  offsets: number[];
  /** пошаговое состояние по индексу канала */
  states: SyncState[];
  /** 0..1: глубина сценария "lost" (путает scope) */
  loss: number;
  /** true, когда офсеты управляемые (без шума) */
  controlled: boolean;
  /** по каналу, от старых к новым, один сэмпл каждые SYNC_STEP секунд */
  history: Float32Array[];
}

export interface SyncModel {
  channels: ResolvedSyncChannel[];
  threshold: number;
  range: number;
  frequency: number;
  /** секунды истории */
  history: number;
  controlled: boolean;
  /** живые показания, обновляются на каждом такте и при смене состояния */
  reading: SyncReading;
  /** каждый такт; при подписке зовётся сразу с последним кадром, если он есть */
  subscribe: (fn: (frame: SyncFrame) => void) => () => void;
}

/* ---- presets --------------------------------------------------------------- */
const LINKS = ['LINK 01', 'LINK 02', 'LINK 03', 'LINK 04', 'LINK 05', 'LINK 06'];

/** на уровень тревоги: целевые офсеты, скорости слипа, шум */
const PRESET_TABLE: Record<
  SyncAlert,
  { target: number[]; drift: number[]; noise: number; scenario: SyncScenario }
> = {
  standby: { target: [6, -9, 14, -7, 11, 8], drift: [6, -9, 14, -5, 11, -8], noise: 0.9, scenario: 'locked' },
  contact: { target: [5, -9, 21, -12, 17, 7], drift: [6, -9, 14, -5, 11, -8], noise: 1.2, scenario: 'drifting' },
  critical: { target: [9, -17, 47, -24, 36, 13], drift: [8, -12, 18, -7, 15, -10], noise: 1.6, scenario: 'drifting' },
  berserk: { target: [58, -84, 126, -42, 104, -146], drift: [14, -22, 31, -9, 26, -18], noise: 3, scenario: 'lost' },
};

const AMPS = [1, 0.94, 0.97, 0.9, 0.96, 0.92];
const FREQ_SKEW = [0, 0.01, -0.015, 0.02, -0.01, 0.015];

/**
 * Каналы, сценарий и предел для уровня тревоги: все lock; слегка drifting,
 * каждый канал в пределе; drifting с двумя каналами за пределом; lost,
 * каждый канал слипает.
 */
export function syncPreset(alert: SyncAlert): {
  channels: SyncChannel[];
  scenario: SyncScenario;
  threshold: number;
  duration: number;
} {
  const row = PRESET_TABLE[alert];
  return {
    channels: LINKS.map((label, i) => ({
      id: `l${i + 1}`,
      label,
      frequency: 1 + (FREQ_SKEW[i] ?? 0),
      amplitude: AMPS[i] ?? 1,
      noise: row.noise,
      target: row.target[i] ?? 0,
      drift: row.drift[i] ?? 0,
    })),
    scenario: row.scenario,
    threshold: 30,
    duration: alert === 'berserk' ? 3000 : 6000,
  };
}

/* ---- maths ----------------------------------------------------------------- */
/** период сэмпла истории, с */
export const SYNC_STEP = 0.05;
const TEXT_EVERY = 0.12; // частота обновления показаний, с

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrapDeg = (d: number) => {
  const r = ((((d + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
};
const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** интеграл ease от 0 до u */
const easeInt = (u: number) => {
  const x = clamp(u, 0, 1);
  return x * x * x - (x * x * x * x) / 2;
};
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** гладкий value noise в -1..1 */
export const vnoise = (t: number, seed: number) => {
  const i = Math.floor(t);
  const f = t - i;
  const a = hash(i + seed * 57.3);
  const b = hash(i + 1 + seed * 57.3);
  return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1;
};

/* ---- formatting ------------------------------------------------------------ */
/** "+1.2", "−3.4", "0.0" (настоящий минус) */
export const signed = (v: number, digits = 1) => {
  const r = v.toFixed(digits);
  if (Number(r) === 0) return (0).toFixed(digits);
  return v > 0 ? `+${r}` : r.replace('-', '−');
};
/** "±0", "+30", "−30" */
export const tickLabel = (v: number) => (v === 0 ? '±0' : v > 0 ? `+${v}` : `−${-v}`);

/* ---- simulation ------------------------------------------------------------ */
const LEVEL: Record<SyncScenario, { s: number; l: number }> = {
  locked: { s: 0, l: 0 },
  drifting: { s: 1, l: 0 },
  lost: { s: 1, l: 1 },
};

type Seg = { t0: number; T: number; s0: number; s1: number; l0: number; l1: number; w0: number[] };

const levels = (seg: Seg, t: number) => {
  const e = seg.T > 0 ? ease((t - seg.t0) / seg.T) : t >= seg.t0 ? 1 : 0;
  return { s: seg.s0 + (seg.s1 - seg.s0) * e, l: seg.l0 + (seg.l1 - seg.l0) * e, e };
};
const lossInt = (seg: Seg, t: number) => {
  const d = Math.max(0, t - seg.t0);
  const tail = seg.T > 0 ? seg.T * easeInt(d / seg.T) + Math.max(0, d - seg.T) : d;
  return seg.l0 * d + (seg.l1 - seg.l0) * tail;
};
/** накопленный слип канала k (градусы без свёртки) */
const slipAt = (seg: Seg, ch: ResolvedSyncChannel, k: number, t: number, e: number) =>
  seg.l1 > 0 ? (seg.w0[k] ?? 0) + ch.drift * lossInt(seg, t) : (seg.w0[k] ?? 0) * (1 - e);

type Sim = {
  ch: ResolvedSyncChannel[];
  seg: Seg;
  scenario: SyncScenario;
  hist: Float32Array[];
  /** время новейшего сэмпла истории, с */
  lastT: number;
  st: SyncState[];
  agg: SyncState;
  lastText: number;
};

function offsetAt(
  sim: Sim,
  k: number,
  t: number,
  controlled: Record<string, number> | undefined,
  spread = 1,
) {
  const ch = sim.ch[k];
  if (!ch) return 0;
  if (controlled) return wrapDeg(controlled[ch.id] ?? 0);
  const { s, l, e } = levels(sim.seg, t);
  const jitter = ch.noise * (1 + 3 * l) * (0.65 * vnoise(t * 0.7, k + 1) + 0.35 * vnoise(t * 5, k + 11));
  return wrapDeg(ch.phase + spread * (s * ch.target + slipAt(sim.seg, ch, k, t, e)) + jitter);
}

const nowS = () => performance.now() / 1000;

const resolve = (list: SyncChannel[], frequency: number): ResolvedSyncChannel[] =>
  list.map((c) => ({
    id: c.id,
    label: c.label,
    frequency: c.frequency ?? frequency,
    amplitude: c.amplitude ?? 1,
    phase: c.phase ?? 0,
    noise: c.noise ?? 1.2,
    target: c.target ?? 0,
    drift: c.drift ?? 0,
  }));

function initialReading(ch: ResolvedSyncChannel[], offsets?: Record<string, number>): SyncReading {
  const off = ch.map((c) => (offsets ? wrapDeg(offsets[c.id] ?? 0) : 0));
  let worst = 0;
  let sum = 0;
  off.forEach((o, k) => {
    sum += Math.max(0, Math.cos((o * Math.PI) / 180));
    if (Math.abs(o) > Math.abs(off[worst] ?? 0)) worst = k;
  });
  const wc = ch[worst];
  return {
    ratio: ch.length ? (sum / ch.length) * 100 : 100,
    worst: {
      id: wc?.id ?? '',
      label: wc?.label ?? '',
      offset: off[worst] ?? 0,
      ms: wc ? ((off[worst] ?? 0) / 360 / wc.frequency) * 1000 : 0,
    },
    drift: 0,
    fastest: { id: ch[0]?.id ?? '', label: ch[0]?.label ?? '' },
    out: [],
    state: 'lock',
    states: Object.fromEntries(ch.map((c) => [c.id, 'lock' as SyncState])),
    offsets: Object.fromEntries(ch.map((c, k) => [c.id, off[k] ?? 0])),
  };
}

/* ---- the store: stable per configuration, shared by every part ------------- */
type Config = { threshold: number; range: number; frequency: number; history: number };
type Store = Config & {
  channels: ResolvedSyncChannel[];
  subscribe: SyncModel['subscribe'];
  emit: (f: SyncFrame) => void;
};

function createStore(channels: ResolvedSyncChannel[], cfg: Config): Store {
  const listeners = new Set<(f: SyncFrame) => void>();
  let last: SyncFrame | null = null;
  return {
    ...cfg,
    channels,
    subscribe(fn) {
      listeners.add(fn);
      if (last) fn(last);
      return () => {
        listeners.delete(fn);
      };
    },
    emit(f) {
      last = f;
      for (const fn of listeners) fn(f);
    },
  };
}

/* ---- the hook --------------------------------------------------------------- */
export function useSyncModel(
  channels: SyncChannel[] | null | undefined,
  options: SyncModelOptions = {},
): SyncModel {
  const {
    scenario = 'locked',
    duration = 6000,
    offsets,
    threshold = 30,
    range = 90,
    frequency = 1,
    history = 12,
    paused = false,
    spread = 1,
    onStateChange,
    enabled = true,
  } = options;
  const { reducedMotion } = useTheme();

  const chKey = JSON.stringify(channels ?? []);
  const store = useMemo(
    () =>
      createStore(resolve(JSON.parse(chKey) as SyncChannel[], frequency), {
        threshold,
        range,
        frequency,
        history,
      }),
    [chKey, threshold, range, frequency, history],
  );
  const [reading, setReading] = useState<SyncReading>(() => initialReading(store.channels, offsets));

  const simRef = useRef<Sim | null>(null);
  /** рисует один кадр в момент t; ставится главным эффектом */
  const frameRef = useRef<((t: number, force?: boolean) => void) | null>(null);
  const live = useRef({ scenario, duration, offsets, paused, spread, onStateChange });
  useEffect(() => {
    live.current = { scenario, duration, offsets, paused, spread, onStateChange };
  });

  /* ---- симуляция и отрисовка кадра ---- */
  useEffect(() => {
    if (!enabled) return;
    const ch = store.channels;
    const N = Math.max(8, Math.round(store.history / SYNC_STEP));
    const t0 = nowS();
    const lv = LEVEL[live.current.scenario];
    const sim: Sim = {
      ch,
      seg: { t0, T: 0, s0: lv.s, s1: lv.s, l0: lv.l, l1: lv.l, w0: ch.map(() => 0) },
      scenario: live.current.scenario,
      hist: ch.map(() => new Float32Array(N)),
      lastT: Math.floor(t0 / SYNC_STEP) * SYNC_STEP,
      st: ch.map(() => 'lock'),
      agg: 'lock',
      lastText: -1,
    };
    for (let k = 0; k < ch.length; k++) {
      const h = sim.hist[k];
      if (!h) continue;
      for (let j = 0; j < N; j++) {
        h[j] = offsetAt(sim, k, sim.lastT - (N - 1 - j) * SYNC_STEP, live.current.offsets, live.current.spread);
      }
    }
    simRef.current = sim;

    const { threshold: lim } = store;
    const warn = lim / 2;
    const hyst = Math.max(1, lim * 0.06);

    const advance = (t: number) => {
      const target = Math.floor(t / SYNC_STEP) * SYNC_STEP;
      let steps = Math.round((target - sim.lastT) / SYNC_STEP);
      if (steps <= 0) return;
      if (steps > N) {
        sim.lastT = target - N * SYNC_STEP;
        steps = N;
      }
      for (let k = 0; k < ch.length; k++) {
        const h = sim.hist[k];
        if (!h) continue;
        h.copyWithin(0, steps);
        for (let s = 0; s < steps; s++) {
          h[N - steps + s] = offsetAt(sim, k, sim.lastT + (s + 1) * SYNC_STEP, live.current.offsets, live.current.spread);
        }
      }
      sim.lastT = target;
    };

    const draw = (t: number, force = false) => {
      const controlled = live.current.offsets;
      const { l } = controlled ? { l: 0 } : levels(sim.seg, t);
      const off = ch.map((_, k) => offsetAt(sim, k, t, controlled, live.current.spread));

      // состояния, пошагово с гистерезисом
      let changed = false;
      for (let k = 0; k < ch.length; k++) {
        const a = Math.abs(off[k] ?? 0);
        const p = sim.st[k] ?? 'lock';
        const next: SyncState =
          p === 'out'
            ? a > lim - hyst
              ? 'out'
              : a > warn
                ? 'drift'
                : 'lock'
            : p === 'drift'
              ? a > lim
                ? 'out'
                : a < warn - hyst
                  ? 'lock'
                  : 'drift'
              : a > lim
                ? 'out'
                : a > warn
                  ? 'drift'
                  : 'lock';
        if (next !== p) {
          sim.st[k] = next;
          changed = true;
        }
      }
      const agg: SyncState = sim.st.includes('out') ? 'out' : sim.st.includes('drift') ? 'drift' : 'lock';
      if (agg !== sim.agg) {
        changed = true;
        sim.agg = agg;
      }

      store.emit({ t, offsets: off, states: sim.st.slice(), loss: l, controlled: !!controlled, history: sim.hist });

      // показания — несколько раз в секунду, чтобы их можно было читать
      if (force || changed || t - sim.lastText >= TEXT_EVERY || t < sim.lastText) {
        sim.lastText = t;
        let worst = 0;
        let sumCos = 0;
        off.forEach((o, k) => {
          sumCos += Math.max(0, Math.cos((o * Math.PI) / 180));
          if (Math.abs(o) > Math.abs(off[worst] ?? 0)) worst = k;
        });
        const back = Math.min(N - 1, Math.round(1 / SYNC_STEP));
        let fast = 0;
        let rate = 0;
        for (let k = 0; k < ch.length; k++) {
          const h = sim.hist[k];
          if (!h) continue;
          const r = wrapDeg((h[N - 1] ?? 0) - (h[N - 1 - back] ?? 0)) / (back * SYNC_STEP);
          if (Math.abs(r) > Math.abs(rate)) {
            rate = r;
            fast = k;
          }
        }
        const wc = ch[worst];
        const ms = wc ? ((off[worst] ?? 0) / 360 / wc.frequency) * 1000 : 0;
        const next: SyncReading = {
          ratio: ch.length ? (sumCos / ch.length) * 100 : 100,
          worst: { id: wc?.id ?? '', label: wc?.label ?? '', offset: off[worst] ?? 0, ms },
          drift: rate,
          fastest: { id: ch[fast]?.id ?? '', label: ch[fast]?.label ?? '' },
          out: ch.filter((_, k) => sim.st[k] === 'out').map((c) => c.id),
          state: sim.agg,
          states: Object.fromEntries(ch.map((c, k) => [c.id, sim.st[k] ?? 'lock'])),
          offsets: Object.fromEntries(ch.map((c, k) => [c.id, off[k] ?? 0])),
        };
        setReading(next);
        if (changed) live.current.onStateChange?.(next);
      }
    };

    const frame = (t: number, force = false) => {
      advance(t);
      draw(t, force);
    };
    frameRef.current = frame;
    frame(nowS(), true);
    return () => {
      frameRef.current = null;
      simRef.current = null;
    };
  }, [store, enabled]);

  /* ---- часы: кадр на каждый такт бита (rAF оригинала → core/beat) ---- */
  const beat = useBeat({ paused: paused || !enabled });
  useEffect(() => {
    frameRef.current?.(nowS());
  }, [beat]);

  /* ---- смена сценария начинает переход из текущего положения каналов ---- */
  useEffect(() => {
    const sim = simRef.current;
    if (!sim || sim.scenario === scenario) return;
    const t = nowS();
    const { s, l, e } = levels(sim.seg, t);
    const w0 = sim.ch.map((c, k) => slipAt(sim.seg, c, k, t, e));
    const lv = LEVEL[scenario];
    sim.seg = { t0: t, T: reducedMotion ? 0 : Math.max(0, duration) / 1000, s0: s, s1: lv.s, l0: l, l1: lv.l, w0 };
    sim.scenario = scenario;
    frameRef.current?.(t, true);
  }, [scenario, duration, reducedMotion]);

  /* управляемые офсеты и пауза: перерисовать сейчас; бит сам встанет/пойдёт */
  const offsetsKey = JSON.stringify(offsets ?? null);
  useEffect(() => {
    frameRef.current?.(nowS(), true);
  }, [offsetsKey, paused]);

  const controlled = !!offsets;
  return useMemo<SyncModel>(
    () => ({
      channels: store.channels,
      threshold: store.threshold,
      range: store.range,
      frequency: store.frequency,
      history: store.history,
      controlled,
      reading,
      subscribe: store.subscribe,
    }),
    [store, reading, controlled],
  );
}

/**
 * Модель части: та, что ей передали, или собственная при одиночном использовании.
 * @internal
 */
export function usePartModel(
  model: SyncModel | undefined,
  channels: SyncChannel[] | undefined,
  options: SyncModelOptions,
) {
  const own = useSyncModel(model ? null : channels, { ...options, enabled: !model });
  return model ?? own;
}

/** что берёт часть: общая модель, либо каналы и опции для собственной */
export interface SyncSourceProps extends Omit<SyncModelOptions, 'enabled'> {
  /** модель из useSyncModel, общая с другими частями; когда задана, channels и опции игнорируются */
  model?: SyncModel;
  /** каналы для собственной модели части, когда модель не передана */
  channels?: SyncChannel[];
}

/** раскладывает пропы части на модель, из которой она рисует, и остальное */
export function pickSource<P extends SyncSourceProps>(props: P) {
  const { model, channels, scenario, duration, offsets, threshold, range, frequency, history, paused, spread, onStateChange, ...rest } = props;
  return {
    model,
    channels,
    options: { scenario, duration, offsets, threshold, range, frequency, history, paused, spread, onStateChange },
    rest,
  };
}
