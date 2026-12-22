import { Box, Text } from 'ink';
import {
  signed,
  useSyncModel,
  type SyncChannel,
  type SyncModelOptions,
  type SyncScenario,
  type SyncState,
} from '../../sync/model.js';
import { useTheme } from '../../theme/useTheme.js';
import type { EvaPalette } from '../../theme/tokens.js';
import { OffsetStrips } from '../OffsetStrips/index.js';
import { PhasePlot } from '../PhasePlot/index.js';
import { Scope } from '../Scope/index.js';

export interface SyncBlockProps extends Omit<SyncModelOptions, 'enabled'> {
  channels: SyncChannel[];
  /** куда плывут каналы; каждая смена начинает переход из текущего положения */
  scenario?: SyncScenario;
  /** заголовок; null скрывает */
  title?: string | null;
  titleJp?: string | null;
  /** рядом с заголовком, напр. наблюдаемая система; null скрывает */
  source?: string | null;
  /** строка под источником; по умолчанию "{n} CH · REF {f} Hz · LIMIT ±{threshold}°" */
  meta?: string | null;
  showHeader?: boolean;
  /** плашка IN PHASE / PHASE DRIFT / OUT OF PHASE в шапке */
  showStatus?: boolean;
  /** плашка тревоги scope; null скрывает */
  scopeAlarm?: string | null;
  scopeAlarmJp?: string | null;
  showReadouts?: boolean;
  showPlot?: boolean;
  showScope?: boolean;
  showStrips?: boolean;
  /** полная ширина блока в символах */
  width?: number;
}

const PLATE: Record<SyncState, { tone: keyof EvaPalette; label: string; jp: string }> = {
  lock: { tone: 'mint', label: 'IN PHASE', jp: '同期' },
  drift: { tone: 'accent', label: 'PHASE DRIFT', jp: '位相偏差' },
  out: { tone: 'alert', label: 'OUT OF PHASE', jp: '位相逸脱' },
};

const worstTone = (s: SyncState): keyof EvaPalette | undefined =>
  s === 'out' ? 'alert' : s === 'drift' ? 'accent' : undefined;

const CJK = /[぀-ヿ㐀-䶿一-鿿豈-﫿︰-﹏＀-￯]/;

const textWidth = (s: string) => [...s].reduce((w, ch) => w + (CJK.test(ch) ? 2 : 1), 0);

/** укорачивание по видимой ширине (CJK = 2 колонки) с многоточием */
function ellipsize(s: string, max: number): string {
  if (max < 1) return '';
  if (textWidth(s) <= max) return s;
  let w = 0;
  let out = '';
  for (const ch of s) {
    const cw = CJK.test(ch) ? 2 : 1;
    if (w + cw > max - 1) break;
    out += ch;
    w += cw;
  }
  return out + '…';
}

function ReadoutTile({
  label,
  labelJp,
  value,
  unit,
  caption,
  palette,
  tone,
  width,
}: {
  label: string;
  labelJp: string;
  value: string;
  unit?: string;
  caption?: string;
  palette: EvaPalette;
  tone?: keyof EvaPalette;
  width: number;
}) {
  const labelFull = labelJp ? `${label} ${labelJp}` : label;
  const labelShown = ellipsize(labelFull, width);
  const valueFull = unit ? `${value} ${unit}` : value;
  const valueShown = ellipsize(valueFull, width);
  return (
    <Box flexDirection="column" width={width}>
      <Text color={palette.muted} wrap="truncate">
        {labelShown === labelFull ? (
          <>
            {label} <Text dimColor>{labelJp}</Text>
          </>
        ) : (
          labelShown
        )}
      </Text>
      <Text bold color={tone ? palette[tone] : palette.ink} wrap="truncate">
        {valueShown === valueFull ? (
          <>
            {value}
            {unit ? <Text color={palette.muted}> {unit}</Text> : null}
          </>
        ) : (
          valueShown
        )}
      </Text>
      <Text color={palette.muted} dimColor wrap="truncate">
        {ellipsize(caption ?? '', width)}
      </Text>
    </Box>
  );
}

/**
 * Синк-дашборд из sync-частей: одни часы useSyncModel гоняют шапку с
 * плашкой состояния, четыре readout-плитки, PhasePlot рядом со Scope и
 * OffsetStrips под ними.
 */
export function SyncBlock({
  channels,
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
  title = 'SYNCHRONIZATION',
  titleJp = '同期',
  source = 'KESTREL-04 · PHASE MONITOR',
  meta,
  showHeader = true,
  showStatus = true,
  scopeAlarm = 'OUT OF PHASE',
  scopeAlarmJp = '位相逸脱',
  showReadouts = true,
  showPlot = true,
  showScope = true,
  showStrips = true,
  width = 84,
}: SyncBlockProps) {
  const model = useSyncModel(channels, {
    scenario,
    duration,
    offsets,
    threshold,
    range,
    frequency,
    history,
    paused,
    spread,
    onStateChange,
  });
  const { palette } = useTheme();
  const r = model.reading;
  const n = model.channels.length;
  const plate = PLATE[r.state];
  const metaLine = meta === undefined ? `${n} CH · REF ${frequency.toFixed(2)} Hz · LIMIT ±${threshold}°` : meta;

  const plotW = Math.floor((width - 2) / 2);
  const scopeW = width - 2 - plotW;
  const tileW = Math.max(8, Math.floor((width - 3) / 4));

  const statusText = `[ ${plate.label} ${plate.jp} ]`;
  const titleFull = title ? (titleJp ? `${title} ${titleJp}` : title) : (titleJp ?? '');
  const titleShown = showStatus
    ? ellipsize(titleFull, Math.max(0, width - textWidth(statusText) - 1))
    : titleFull;

  // встроенные заголовки частей: на узкой ширине роняем единицы, затем глосс,
  // чтобы caption и unit не слипались без пробела
  const plotCapW = textWidth('PHASE CONVERGENCE 位相収束');
  const plotUnitW = textWidth('OFFSET Δφ °');
  const plotUnitFit = plotW >= plotCapW + 1 + plotUnitW;
  const plotCapFit = plotW >= plotCapW;
  const scopeInner = scopeW - 2;
  const scopeCapW = textWidth('REFERENCE SCOPE 基準波形');
  const scopeUnitW = textWidth('REF PHASE °');
  const scopeUnitFit = scopeInner >= scopeCapW + 1 + scopeUnitW;
  const scopeCapFit = scopeInner >= scopeCapW;

  return (
    <Box flexDirection="column" width={width}>
      {showHeader && (
        <Box flexDirection="column">
          <Box justifyContent="space-between">
            {(title || titleJp) && (
              <Text wrap="truncate">
                {titleShown === titleFull && title ? (
                  <Text bold color={palette.ink}>
                    {title}
                  </Text>
                ) : null}
                {titleShown === titleFull ? (
                  <>
                    {title && titleJp ? ' ' : null}
                    {titleJp ? <Text color={palette.muted}>{titleJp}</Text> : null}
                  </>
                ) : (
                  <Text bold color={palette.ink}>
                    {titleShown}
                  </Text>
                )}
              </Text>
            )}
            {showStatus && (
              <Text bold color={palette[plate.tone]}>
                {`[ ${plate.label} ${plate.jp} ]`}
              </Text>
            )}
          </Box>
          {(source || metaLine) && (
            <Text>
              {source ? <Text color={palette.muted}>{source}</Text> : null}
              {source && metaLine ? '  ' : null}
              {metaLine ? <Text color={palette.muted} dimColor>{metaLine}</Text> : null}
            </Text>
          )}
        </Box>
      )}
      {showReadouts && (
        <Box columnGap={1}>
          <ReadoutTile palette={palette} width={tileW} label="SYNC RATIO" labelJp="同期率" value={r.ratio.toFixed(1)} unit="%" caption="MEAN COS Δφ" />
          <ReadoutTile
            palette={palette}
            width={tileW}
            label="WORST OFFSET"
            labelJp="最大偏差"
            value={signed(r.worst.offset)}
            unit="°"
            caption={r.worst.label ? `${signed(r.worst.ms)} ms · ${r.worst.label}` : ''}
            tone={worstTone(r.state)}
          />
          <ReadoutTile palette={palette} width={tileW} label="DRIFT RATE" labelJp="偏差速度" value={signed(r.drift)} unit="°/s" caption={r.fastest.label} />
          <ReadoutTile
            palette={palette}
            width={tileW}
            label="OUT OF PHASE"
            labelJp="逸脱"
            value={`${r.out.length}/${n}`}
            caption={`LIMIT ±${threshold}°`}
            tone={r.state === 'out' ? 'alert' : undefined}
          />
        </Box>
      )}
      {(showPlot || showScope) && (
        <Box columnGap={2}>
          {showPlot && (
            <PhasePlot
              model={model}
              width={plotW}
              caption={plotCapFit ? undefined : 'PHASE'}
              captionJp={plotCapFit ? undefined : '位相'}
              unit={plotUnitFit ? undefined : null}
            />
          )}
          {showScope && (
            <Scope
              model={model}
              width={scopeW - 2}
              alarm={scopeAlarm}
              alarmJp={scopeAlarmJp}
              caption={scopeCapFit ? undefined : 'SCOPE'}
              captionJp={scopeCapFit ? undefined : '波形'}
              unit={scopeUnitFit ? undefined : null}
            />
          )}
        </Box>
      )}
      {showStrips && <OffsetStrips model={model} width={width} />}
    </Box>
  );
}
