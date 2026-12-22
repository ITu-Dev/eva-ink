import { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import { renderBraille, type BraillePoint } from '../../primitives/BrailleCanvas.js';
import {
  clamp,
  pickSource,
  tickLabel,
  usePartModel,
  vnoise,
  type SyncFrame,
  type SyncSourceProps,
} from '../../sync/model.js';
import { useTheme } from '../../theme/useTheme.js';
import { mergeBrailleLayers, renderStyledRows, type BrailleLayer, type CellStyle } from '../Waveform/index.js';

export interface ScopeProps extends SyncSourceProps {
  /** подпись слева сверху; null/"" скрывает */
  caption?: string | null;
  captionJp?: string | null;
  /** единицы справа сверху */
  unit?: string | null;
  /** неподвижная опорная трасса */
  showReference?: boolean;
  /** сетка делений */
  showGrid?: boolean;
  /** числа фазы под экраном */
  showScale?: boolean;
  /** плашка, пока любой канал за пределом; null скрывает */
  alarm?: string | null;
  alarmJp?: string | null;
  /** ширина экрана в символах */
  width?: number;
  /** высота экрана в строках */
  height?: number;
}

/**
 * Опорный осциллограф: опора стоит, канал в фазе стоит на ней, drifting
 * канал ползёт вбок, lost путается. Трассы рисуются по кадрам sync-модели
 * (model.subscribe → braille).
 */
export function Scope(props: ScopeProps) {
  const { model: given, channels, options, rest } = pickSource(props);
  const {
    caption = 'REFERENCE SCOPE',
    captionJp = '基準波形',
    unit = 'REF PHASE °',
    showReference = true,
    showGrid = true,
    showScale = true,
    alarm = 'OUT OF PHASE',
    alarmJp = '位相逸脱',
    width = 56,
    height = 9,
  } = rest;
  const model = usePartModel(given, channels, options);
  const { palette } = useTheme();
  const [frame, setFrame] = useState<SyncFrame | null>(null);
  useEffect(() => model.subscribe(setFrame), [model]);

  const ch = model.channels;
  const reading = model.reading;
  const dotW = width * 2;
  const dotH = height * 4;
  const mid = dotH / 2;
  const half = (dotH / 2) * 0.74;
  const phaseAt = (j: number) => -4 * Math.PI + (j / (dotW - 1)) * 8 * Math.PI;

  const layers: BrailleLayer[] = [];
  const traceStyles: Record<string, CellStyle> = {};
  if (frame) {
    for (let k = ch.length - 1; k >= 0; k--) {
      const c = ch[k]!;
      const state = reading.states[c.id] ?? 'lock';
      const style: CellStyle =
        state === 'out'
          ? { color: palette.alert, bold: true }
          : state === 'drift'
            ? { color: palette.accent, bold: true }
            : { color: palette.accent };
      traceStyles[c.id] = style;
      const ratio = c.frequency / model.frequency;
      const ph = ((frame.offsets[k] ?? 0) * Math.PI) / 180;
      const jit = frame.controlled ? 0 : Math.min(0.06, c.noise * 0.01);
      const pts: BraillePoint[] = [];
      for (let j = 0; j < dotW; j++) {
        const th = phaseAt(j);
        let y = c.amplitude * Math.sin(th * ratio + ph);
        if (frame.loss > 0) y += frame.loss * 0.34 * Math.sin(3 * th * ratio + frame.t * (1.1 + k * 0.37) + k);
        if (jit) y += jit * vnoise(j * 0.9 + frame.t * 24, k + 31);
        pts.push([j, mid - clamp(y, -1.25, 1.25) * half]);
      }
      layers.push({ lines: renderBraille(width, height, pts), style });
    }
  }
  if (showReference) {
    const pts: BraillePoint[] = [];
    for (let j = 0; j < dotW; j++) pts.push([j, mid - Math.sin(phaseAt(j)) * half]);
    layers.push({ lines: renderBraille(width, height, pts), style: { color: palette.mint, dim: true } });
  }
  if (showGrid) {
    // Тонкая фоновая сетка: одиночные точки растра регулярной решёткой.
    const pts: BraillePoint[] = [];
    for (let x = 3; x < dotW; x += 8) {
      for (let y = 1; y < dotH; y += 4) {
        pts.push([x, y]);
      }
    }
    layers.push({ lines: renderBraille(width, height, pts), style: { color: palette.muted, dim: true } });
  }

  let scaleRow = '';
  if (showScale) {
    const cells = Array.from({ length: width }, () => ' ');
    for (let i = 0; i <= 8; i += 2) {
      const label = tickLabel((i - 4) * 90);
      const cx = Math.round((width * i) / 8);
      const start = Math.max(0, Math.min(width - label.length, cx - Math.floor(label.length / 2)));
      for (let n = 0; n < label.length && start + n < width; n++) cells[start + n] = label[n]!;
    }
    scaleRow = cells.join('');
  }

  const alarmOn = alarm != null && alarm !== '' && reading.state === 'out';
  const blink = frame ? Math.floor(frame.t * 2) % 2 === 0 : true;

  return (
    <Box flexDirection="column" width={width + 2}>
      {(caption || unit) && (
        <Box justifyContent="space-between" paddingX={1}>
          <Text>
            {caption ? <Text color={palette.ink}>{caption}</Text> : null}
            {caption && captionJp ? <Text color={palette.muted}> {captionJp}</Text> : null}
          </Text>
          {unit ? <Text color={palette.muted}>{unit}</Text> : null}
        </Box>
      )}
      <Box paddingX={1} height={1}>
        {alarmOn && (
          <Text color={blink ? palette.alert : palette.muted} bold={blink}>
            {`[ ${alarm}${alarmJp ? ` ${alarmJp}` : ''} ]`}
          </Text>
        )}
      </Box>
      <Box
        borderStyle="single"
        borderColor={reading.state === 'out' ? palette.alert : palette.muted}
        width={width + 2}
        height={height + 2}
        flexDirection="column"
      >
        {renderStyledRows(mergeBrailleLayers(layers))}
      </Box>
      {showScale && (
        <Box paddingX={1}>
          <Text color={palette.muted}>{scaleRow}</Text>
        </Box>
      )}
    </Box>
  );
}
