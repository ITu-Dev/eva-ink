import { createContext, useMemo, type ReactNode } from 'react';
import {
  detectColorLayer,
  detectReducedMotion,
  resolveTheme,
  type EvaColorLayer,
  type EvaTheme,
  type EvaThemeName,
} from './tokens.js';

export const ThemeContext = createContext<EvaTheme>(resolveTheme('original', 'ansi', false));

export interface ThemeProviderProps {
  theme?: EvaThemeName;
  layer?: EvaColorLayer;
  reducedMotion?: boolean;
  children?: ReactNode;
}

export function ThemeProvider({
  theme = 'original',
  layer,
  reducedMotion,
  children,
}: ThemeProviderProps) {
  const value = useMemo<EvaTheme>(
    () =>
      resolveTheme(
        theme,
        layer ?? detectColorLayer(),
        reducedMotion ?? detectReducedMotion(),
      ),
    [theme, layer, reducedMotion],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
