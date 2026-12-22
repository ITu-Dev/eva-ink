import { useSyncExternalStore } from 'react';
import { useTheme } from '../theme/useTheme.js';

export const BEAT_MS = 500;

type Listener = () => void;

interface TickStore {
  count: number;
  listeners: Set<Listener>;
  timer: ReturnType<typeof setInterval> | null;
}

const stores = new Map<number, TickStore>();

function getStore(ms: number): TickStore {
  let store = stores.get(ms);
  if (!store) {
    store = { count: 0, listeners: new Set(), timer: null };
    stores.set(ms, store);
  }
  return store;
}

function start(store: TickStore, ms: number): void {
  if (store.timer) return;
  store.timer = setInterval(() => {
    store.count += 1;
    for (const listener of store.listeners) listener();
  }, ms);
  // Не держим CLI-процесс живым ради анимации.
  store.timer.unref?.();
}

function stop(store: TickStore): void {
  if (!store.timer) return;
  clearInterval(store.timer);
  store.timer = null;
}

function subscribe(ms: number, listener: Listener): () => void {
  const store = getStore(ms);
  store.listeners.add(listener);
  start(store, ms);
  return () => {
    store.listeners.delete(listener);
    if (store.listeners.size === 0) stop(store);
  };
}

function noopSubscribe(): () => void {
  return () => {};
}

export interface TickOptions {
  /** Статичный кадр: подписка не создаётся, таймер не тикает. */
  paused?: boolean;
}

function useTickCounter(ms: number, paused: boolean): number {
  return useSyncExternalStore(
    paused ? noopSubscribe : (listener) => subscribe(ms, listener),
    () => (paused ? 0 : getStore(ms).count),
    () => 0,
  );
}

/** Номер такта глобального бита (500 мс). Уважает reducedMotion из темы. */
export function useBeat(options: TickOptions = {}): number {
  const { reducedMotion } = useTheme();
  return useTickCounter(BEAT_MS, options.paused ?? reducedMotion);
}

/** Производные интервалы: 250 мс полубит, 1000 мс countdown и т.п. */
export function useTick(ms: number = BEAT_MS, options: TickOptions = {}): number {
  const { reducedMotion } = useTheme();
  return useTickCounter(ms, options.paused ?? reducedMotion);
}

/** Внутренности для тестов: сколько таймеров сейчас запущено. */
export const __beatTesting = {
  activeTimers(): number {
    let n = 0;
    for (const store of stores.values()) if (store.timer) n += 1;
    return n;
  },
  reset(): void {
    for (const store of stores.values()) {
      stop(store);
      store.listeners.clear();
      store.count = 0;
    }
  },
};
