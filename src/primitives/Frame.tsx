import type { ReactNode } from 'react';
import { Box, Text } from 'ink';
import { useTheme } from '../theme/useTheme.js';
import type { EvaPalette } from '../theme/tokens.js';
import { HazardRow } from './HazardRow.js';

export type FrameBorderStyle = 'single' | 'double' | 'bold';
export type FrameTone = 'accent' | 'muted' | 'alert';
export type FrameCorners = 'square' | 'chamfer';

export interface FrameProps {
  /** Стиль линий рамки, по умолчанию single. */
  borderStyle?: FrameBorderStyle;
  /** Цвет рамки из палитры темы, по умолчанию accent. */
  tone?: FrameTone;
  /** square — прямые углы (нативные границы ink); chamfer — скосы `╱╲`,
   *  у accent/alert — заливка `▛▜▙▟`. */
  corners?: FrameCorners;
  /** Аварийная полоса `▓░` под рамкой. Требует width. */
  hazard?: boolean;
  /** Внешняя ширина в ячейках. Обязательна для corners="chamfer" и hazard. */
  width?: number;
  children?: ReactNode;
}

// Диагональных двойных/жирных углов в Unicode нет: тонкий скос всегда `╱╲`,
// толщину несут только горизонтали и вертикали. В lit (accent) и emergency
// (alert) вариантах скосы заливаются квадрантными блоками `▛▜▙▟` — плотнее
// «срез» оригинала; muted остаётся тонким контуром.
const CHAMFER_GLYPHS: Record<FrameBorderStyle, { h: string; v: string }> = {
  single: { h: '─', v: '│' },
  double: { h: '═', v: '║' },
  bold: { h: '━', v: '┃' },
};

const CHAMFER_THIN = { tl: '╱', tr: '╲', bl: '╲', br: '╱' };
const CHAMFER_FILLED = { tl: '▛', tr: '▜', bl: '▙', br: '▟' };

const toneColor = (palette: EvaPalette, tone: FrameTone): string => palette[tone];

function ChamferFrame({
  borderStyle,
  color,
  width,
  filled,
  children,
}: {
  borderStyle: FrameBorderStyle;
  color: string;
  width: number;
  filled: boolean;
  children?: ReactNode;
}) {
  const { h, v } = CHAMFER_GLYPHS[borderStyle];
  const corner = filled ? CHAMFER_FILLED : CHAMFER_THIN;
  const rule = h.repeat(width - 2);
  return (
    <Box flexDirection="column" width={width}>
      <Text color={color}>{`${corner.tl}${rule}${corner.tr}`}</Text>
      <Box>
        <Text color={color}>{v}</Text>
        <Box flexDirection="column" flexGrow={1} paddingX={1}>
          {children}
        </Box>
        <Text color={color}>{v}</Text>
      </Box>
      <Text color={color}>{`${corner.bl}${rule}${corner.br}`}</Text>
    </Box>
  );
}

/** Рамка EVA: box-drawing границы, скошенные углы, опциональная hazard-полоса снизу. */
export function Frame({
  borderStyle = 'single',
  tone = 'accent',
  corners = 'square',
  hazard = false,
  width,
  children,
}: FrameProps) {
  // Валидация до хуков: при нарушении контракта падаем синхронно и сразу.
  if ((corners === 'chamfer' || hazard) && width === undefined) {
    throw new Error('Frame: prop "width" обязателен для corners="chamfer" и hazard');
  }
  const { palette } = useTheme();
  const color = toneColor(palette, tone);
  const body =
    corners === 'chamfer' ? (
      <ChamferFrame borderStyle={borderStyle} color={color} width={width!} filled={tone !== 'muted'}>
        {children}
      </ChamferFrame>
    ) : (
      <Box borderStyle={borderStyle} borderColor={color} width={width} flexDirection="column">
        {children}
      </Box>
    );
  if (!hazard) return body;
  return (
    <Box flexDirection="column" width={width}>
      {body}
      <HazardRow width={width!} tone="alert" glyph="blocks" />
    </Box>
  );
}
