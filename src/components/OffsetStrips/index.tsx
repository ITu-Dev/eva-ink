import { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import { renderBraille, type BraillePoint } from '../../primitives/BrailleCanvas.js';
import {
  clamp,
  pickSource,
  signed,
  usePartModel,
  type SyncFrame,
  type SyncSourceProps,
  type SyncState,
} from '../../sync/model.js';
import { useTheme } from '../../theme/useTheme.js';
import { mergeBrailleLayers, renderStyledRows, type BrailleLayer } from '../Waveform/index.js';

export type OffsetStripTags = Partial<Record<SyncState, { label: string; jp?: string }>>;

const DEFAULT_TAGS: Record<SyncState, { label: string; jp?: string }> = {
  lock: { label: 'LOCK', jp: '同期' },
  drift: { label: 'DRIFT', jp: '偏差' },
  out: { label: 'OUT OF PHASE', jp: '位相逸脱' },
};

const TAG_COLOR: Record<SyncState, 'mint' | 'accent' | 'alert'> = {
  lock: 'mint',
  drift: 'accent',
  out: 'alert',
};

/** ширина строки в терминальных ячейках (CJK — двойные) */
const wcwidth = (s: string) => [...s].reduce((a, c) => a + (c.codePointAt(0)! > 0x2e7f ? 2 : 1), 0);

export interface OffsetStripsProps extends SyncSourceProps {
  /** подпись слева сверху; null скрывает */
  caption?: string | null;
  captionJp?: string | null;
  /** заметка справа сверху; по умолчанию "±{range}° · LAST {history} s"; null скрывает */
  unit?: string | null;
  showLabels?: boolean;
  /** текущее значение справа от полосы */
  showValues?: boolean;
  /** ступенчатый тег состояния справа */
  showTags?: boolean;
  /** ось секунд под последней полосой */
  showTimeAxis?: boolean;
  tags?: OffsetStripTags;
  /** полная ширина в символах */
  width?: number;
  /** высота полосы в строках (растр ×4 точки) */
  stripHeight?: number;
}

/**
 * История офсетов: полоса на канал — офсет за последние секунды против
 * полосы предела (в пределе — accent, за пределом — alert), текущее значение
 * и тег состояния. Рисуется по кадрам sync-модели.
 */
export function OffsetStrips(props: OffsetStripsProps) {
  const { model: given, channels, options, rest } = pickSource(props);
  const {
    caption = 'OFFSET HISTORY',
    captionJp = '位相偏差履歴',
    unit,
    showLabels = true,
    showValues = true,
    showTags = true,
    showTimeAxis = true,
    tags,
    width = 84,
    stripHeight = 2,
  } = rest;
  const model = usePartModel(given, channels, options);
  const { palette } = useTheme();
  const [frame, setFrame] = useState<SyncFrame | null>(null);
  useEffect(() => model.subscribe(setFrame), [model]);

  const { reading, range, threshold, history, channels: ch } = model;
  const words = { ...DEFAULT_TAGS, ...tags };

  const labelW = showLabels ? 9 : 0;
  const valW = showValues ? 8 : 0;
  const tagText = (st: SyncState) => `[ ${words[st].label}${words[st].jp ? ` ${words[st].jp}` : ''} ]`;
  const tagW = showTags ? Math.max(...(Object.keys(words) as SyncState[]).map((st) => wcwidth(tagText(st)))) + 1 : 0;
  const plotW = Math.max(8, width - labelW - valW - tagW - 2);

  const unitLine = unit === undefined ? `±${range}° · LAST ${history} s` : unit;

  const stripRow = (c: (typeof ch)[number], k: number) => {
    const state = reading.states[c.id] ?? 'lock';
    const off = reading.offsets[c.id];
    const dotH = stripHeight * 4;
    const mid = dotH / 2;
    const half = dotH / 2 - 0.5;
    const inPts: BraillePoint[] = [];
    const outPts: BraillePoint[] = [];
    const bandPts: BraillePoint[] = [];
    const hist = frame?.history[k];
    if (hist && hist.length > 1) {
      const N = hist.length;
      for (let j = 0; j < N; j++) {
        const v = hist[j]!;
        const x = (j / (N - 1)) * (plotW * 2 - 1);
        const y = mid - (clamp(v, -range, range) / range) * half;
        (Math.abs(v) > threshold ? outPts : inPts).push([x, y]);
      }
    }
    const edgeY = (Math.min(threshold, range) / range) * half;
    for (let x = 0; x < plotW * 2; x += 2) {
      bandPts.push([x, mid], [x, mid - edgeY], [x, mid + edgeY]);
    }
    const layers: BrailleLayer[] = [
      { lines: renderBraille(plotW, stripHeight, outPts), style: { color: palette.alert, bold: true } },
      { lines: renderBraille(plotW, stripHeight, inPts), style: { color: palette.accent } },
      { lines: renderBraille(plotW, stripHeight, bandPts), style: { color: palette.muted, dim: true } },
    ];
    return (
      <Box key={c.id} width={width}>
        {showLabels && (
          <Box width={labelW}>
            <Text color={palette.muted}>{c.label.slice(0, 8).padEnd(8)} </Text>
          </Box>
        )}
        <Box width={plotW} flexDirection="column">
          {renderStyledRows(mergeBrailleLayers(layers))}
        </Box>
        {showValues && (
          <Box width={valW} justifyContent="flex-end">
            <Text color={palette[TAG_COLOR[state]]}>{off === undefined ? '' : `${signed(off)}°`.padStart(7)} </Text>
          </Box>
        )}
        {showTags && (
          <Box width={tagW} justifyContent="flex-end">
            <Text color={palette[TAG_COLOR[state]]} bold={state === 'out'}>
              {tagText(state)}
            </Text>
          </Box>
        )}
      </Box>
    );
  };

  let timeAxis: string | null = null;
  if (showTimeAxis && history > 0) {
    const step = history <= 6 ? 1 : history <= 15 ? 3 : 5;
    const cells = Array.from({ length: plotW }, () => ' ');
    let lastEnd = -1;
    for (let s = 0; s <= history + 1e-9; s += step) {
      const label = s === 0 ? 'NOW' : `−${s} s`;
      const x = plotW - 1 - (s / history) * (plotW - 1);
      const start = Math.max(0, Math.min(plotW - label.length, Math.round(x) - Math.floor(label.length / 2)));
      if (start <= lastEnd) continue;
      for (let i = 0; i < label.length; i++) cells[start + i] = label[i]!;
      lastEnd = start + label.length;
    }
    timeAxis = cells.join('');
  }

  return (
    <Box flexDirection="column" width={width}>
      {(caption || unitLine) && (
        <Box justifyContent="space-between">
          <Text>
            {caption ? <Text color={palette.ink}>{caption}</Text> : null}
            {caption && captionJp ? <Text color={palette.muted}> {captionJp}</Text> : null}
          </Text>
          {unitLine ? <Text color={palette.muted}>{unitLine}</Text> : null}
        </Box>
      )}
      {ch.map((c, k) => stripRow(c, k))}
      {timeAxis !== null && (
        <Box>
          {showLabels && <Box width={labelW} />}
          <Text color={palette.muted}>{timeAxis}</Text>
        </Box>
      )}
    </Box>
  );
}
