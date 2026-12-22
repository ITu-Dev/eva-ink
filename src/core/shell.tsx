import type { ReactNode } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { ThemeProvider } from '../theme/ThemeProvider.js';
import { useTheme } from '../theme/useTheme.js';
import type { EvaColorLayer, EvaThemeName } from '../theme/tokens.js';

export interface EvaShellProps {
  /** Заголовок шапки (рендерится в accent). */
  title?: string;
  /** Японский глосс рядом с заголовком, напр. 操作パネル. */
  gloss?: string;
  /** Текст статус-строки внизу. */
  status?: string;
  theme?: EvaThemeName;
  layer?: EvaColorLayer;
  reducedMotion?: boolean;
  /** Esc: по умолчанию — выход из приложения. */
  onExit?: () => void;
  children?: ReactNode;
}

function ShellFrame({
  title,
  gloss,
  status,
  children,
}: Pick<EvaShellProps, 'title' | 'gloss' | 'status' | 'children'>) {
  const { palette } = useTheme();
  return (
    <Box flexDirection="column">
      {title !== undefined && (
        <Box columnGap={1}>
          <Text bold color={palette.accent}>
            {title}
          </Text>
          {gloss !== undefined && <Text color={palette.muted}>{gloss}</Text>}
        </Box>
      )}
      <Box flexDirection="column" flexGrow={1}>
        {children}
      </Box>
      <Box columnGap={2}>
        <Text color={palette.muted}>ESC — выход</Text>
        {status !== undefined && <Text color={palette.muted}>{status}</Text>}
      </Box>
    </Box>
  );
}

export function EvaShell({
  title,
  gloss,
  status,
  theme,
  layer,
  reducedMotion,
  onExit,
  children,
}: EvaShellProps) {
  const { exit } = useApp();
  useInput((_, key) => {
    if (key.escape) (onExit ?? exit)();
  });
  return (
    <ThemeProvider theme={theme} layer={layer} reducedMotion={reducedMotion}>
      <ShellFrame title={title} gloss={gloss} status={status}>
        {children}
      </ShellFrame>
    </ThemeProvider>
  );
}
