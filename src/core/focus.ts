import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useFocus } from 'ink';

// Реестр открытых focus-ловушек (Dialog/AlertDialog/Popover/Emergency).
// Пока count > 0, фоновые useEvaFocus вне FocusScope отключены.
let activeScopes = 0;
const scopeListeners = new Set<() => void>();

function notifyScopes(): void {
  for (const listener of scopeListeners) listener();
}

function subscribeScopes(listener: () => void): () => void {
  scopeListeners.add(listener);
  return () => {
    scopeListeners.delete(listener);
  };
}

const InsideScopeContext = createContext(false);

export interface FocusScopeProps {
  /** false — слой смонтирован, но ловушка выключена. */
  active?: boolean;
  children?: ReactNode;
}

/**
 * Focus-trap для overlay-компонентов: пока активен, фон не фокусируется.
 * Вложенность поддерживается счётчиком — ловушка снимается, когда закрыты
 * все слои.
 */
export function FocusScope({ active = true, children }: FocusScopeProps) {
  useEffect(() => {
    if (!active) return;
    activeScopes += 1;
    notifyScopes();
    return () => {
      activeScopes -= 1;
      notifyScopes();
    };
  }, [active]);
  return createElement(InsideScopeContext.Provider, { value: active }, children);
}

export interface EvaFocusOptions {
  autoFocus?: boolean;
  isDisabled?: boolean;
}

/**
 * Замена useFocus для интерактивных компонентов пакета.
 * Элемент вне активного FocusScope принудительно теряет фокус.
 */
export function useEvaFocus(options: EvaFocusOptions = {}) {
  const insideScope = useContext(InsideScopeContext);
  const scopeCount = useSyncExternalStore(subscribeScopes, () => activeScopes);
  const trapped = scopeCount > 0 && !insideScope;
  const disabled = options.isDisabled === true || trapped;
  return useFocus({
    autoFocus: options.autoFocus,
    isActive: !disabled,
  });
}

/** true, когда сейчас активна хотя бы одна focus-ловушка. */
export function useFocusTrapped(): boolean {
  return useSyncExternalStore(subscribeScopes, () => activeScopes) > 0;
}

/** Внутренности для тестов. */
export const __focusTesting = {
  activeScopes: () => activeScopes,
};
