import { Box } from 'ink';
import { useBeat } from '../../core/beat.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { renderStyledRows, type Cell } from '../Waveform/index.js';

export type EmergencyHexTone = 'red' | 'amber' | 'grey';

export interface EmergencyHexProps {
  /** слово поперёк середины */
  word?: string;
  /** условная ширина исходника в px; в терминале → ширина в символах */
  size?: number;
  /** красная (по умолчанию), янтарная или серая плитка */
  tone?: EmergencyHexTone;
  /** залитая плитка вместо контура */
  lit?: boolean;
  /** проиграть вспышку один раз при монтировании: такт горячая, потом садится */
  ignite?: boolean;
  /** зерно оригинала не портируется; проп принимается для совместимости */
  grain?: boolean | number;
  /** декоративные плитки (стены) не несут собственного имени */
  decorative?: boolean;
}

const TONE_COLOR: Record<EmergencyHexTone, keyof EvaPalette> = {
  red: 'alert',
  amber: 'accent',
  grey: 'muted',
};

/**
 * Одна тревожная плитка: плосковерхний шестиугольник из box-символов
 * (⬡-контур), ▲ в верхней части, слово посередине между боковыми остриями,
 * ▼ в нижней. lit заливает плитку, ignite вспыхивает первый такт бита.
 */
export function EmergencyHex({
  word = 'EMERGENCY',
  size = 200,
  tone = 'red',
  lit = false,
  ignite = false,
  grain: _grain,
  decorative: _decorative,
}: EmergencyHexProps) {
  const { palette, reducedMotion } = useTheme();
  const beat = useBeat({ paused: !ignite });
  const hot = ignite && !reducedMotion && beat === 0;

  const W = Math.max(word.length + 6, Math.min(60, Math.round(size / 10)));
  const H = Math.max(5, Math.round((W * Math.sqrt(3)) / 4));
  const mid = (H - 1) / 2;
  const color = hot ? palette.ink : palette[TONE_COLOR[tone]];

  const rows: Cell[][] = [];
  for (let r = 0; r < H; r++) {
    const d = Math.abs(r - mid);
    const inset = Math.round((d * (W / 4)) / mid);
    const x0 = inset;
    const x1 = W - 1 - inset;
    const cells: Cell[] = Array.from({ length: W }, () => ({ ch: ' ' }));
    if (r === 0 || r === H - 1) {
      for (let x = x0; x <= x1; x++) cells[x] = { ch: '─', style: { color, bold: hot } };
    } else {
      const left = r < mid ? '╱' : r > mid ? '╲' : '<';
      const right = r < mid ? '╲' : r > mid ? '╱' : '>';
      cells[x0] = { ch: left, style: { color, bold: hot } };
      cells[x1] = { ch: right, style: { color, bold: hot } };
      if (lit) {
        for (let x = x0 + 1; x < x1; x++) {
          cells[x] = { ch: '▓', style: hot ? { color, bold: true } : { color, dim: tone === 'grey' } };
        }
      }
    }
    rows.push(cells);
  }

  // ▲ / слово / ▼ поверх интерьера
  const cx = Math.floor(W / 2);
  const put = (r: number, text: string) => {
    const start = Math.max(1, Math.round(cx - text.length / 2 + 0.5));
    for (let i = 0; i < text.length && start + i < W - 1; i++) {
      rows[r]![start + i] = {
        ch: text[i]!,
        style: lit ? { color: palette.bg, bg: color, bold: true } : { color, bold: true },
      };
    }
  };
  put(Math.max(1, Math.round(H * 0.25)), '▲');
  put(Math.round(mid), word);
  put(Math.min(H - 2, Math.round(H * 0.75)), '▼');

  return <Box flexDirection="column">{renderStyledRows(rows)}</Box>;
}
