import { useContext } from 'react';
import { ThemeContext } from './ThemeProvider.js';
import type { EvaTheme } from './tokens.js';

export function useTheme(): EvaTheme {
  return useContext(ThemeContext);
}
