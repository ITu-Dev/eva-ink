// Демо-фикстуры категории Display.
import React from 'react';
import { Box, Text } from 'ink';
import {
  Alert,
  AlertFlash,
  AreaChart,
  Badge,
  BarChart,
  Card,
  Countdown,
  LevelBars,
  LineChart,
  Meter,
  Progress,
  StatTile,
  StatusPlate,
  Table,
  LINE_MONTHS,
  areaDays,
} from '../../dist/index.js';

const h = React.createElement;

export const demos = [
  {
    name: 'Alert',
    description: 'Banner with a Japanese gloss; variant sets tone and default gloss word.',
    snippet: `<Alert variant="warning" title="MAGOKORO BUS UNSTABLE">
  Fluctuation within tolerance. Keep channel 3 under observation.
</Alert>`,
    props: [
      ['variant', "'nominal' | 'warning' | 'emergency'", "'nominal'", 'Tone of the banner.'],
      ['title', 'ReactNode', '—', 'Banner heading.'],
      ['titleJp', 'ReactNode', 'variant word', 'Japanese gloss before the title.'],
      ['children', 'ReactNode', '—', 'Body text.'],
    ],
    variants: [
      {
        title: 'Warning',
        node: () =>
          h(Box, { width: 68 },
            h(Alert, { variant: 'warning', title: 'MAGOKORO BUS UNSTABLE' },
              'Fluctuation within tolerance. Keep channel 3 under observation.')),
      },
      {
        title: 'Nominal and emergency',
        node: () =>
          h(Box, { flexDirection: 'column', gap: 1, width: 68 },
            h(Alert, { variant: 'nominal', title: 'SYNC TEST COMPLETE' },
              'All channels within ±22° of reference.'),
            h(Alert, { variant: 'emergency', title: 'PATTERN BLUE' },
              'Angel signature confirmed. All units to battle stations.')),
      },
    ],
  },
  {
    name: 'AlertFlash',
    description:
      'Scrolling alert word with a beat-driven strobe — the full-width NERV alarm ribbon.',
    animated: true,
    snippet: `<AlertFlash variant="danger" open contained
  word="CAUTION" tag="K4-GRID" speed={1} width={56} />`,
    props: [
      ['variant', "'emergency' | 'danger' | 'alert'", "'emergency'", 'Tone; default word is the variant name.'],
      ['open', 'boolean', 'false', 'Show/hide; re-opening restarts the card.'],
      ['word / jp / tag', 'string', '—', 'Big word, kanji plates, small tag.'],
      ['speed', 'number', '—', 'Scroll speed, words per second; 0 pins the word.'],
      ['align', "'marquee' | 'center'", "'marquee'", 'Repeat along the ribbon or center once.'],
      ['rate', 'number', '—', 'Strobe flashes per second, max 3.'],
      ['duration', 'number', '—', 'Self-dismiss after ms; onDone fires.'],
      ['width', 'number', 'terminal', 'Card width in characters.'],
    ],
    variants: [
      {
        title: 'Danger ribbon',
        settle: 600,
        node: () =>
          h(AlertFlash, { variant: 'danger', open: true, contained: true, word: 'CAUTION', tag: 'K4-GRID', speed: 1, width: 56 }),
      },
      {
        title: 'Emergency, centered',
        settle: 600,
        node: () =>
          h(AlertFlash, { variant: 'emergency', open: true, contained: true, word: 'EMERGENCY', jp: '非常', align: 'center', rate: 0, width: 56 }),
      },
    ],
  },
  {
    name: 'Badge',
    description: 'Small tag plate for states and labels.',
    snippet: `<Badge variant="mint">ACTIVE</Badge>
<Badge variant="emergency">ALERT</Badge>`,
    props: [
      ['variant', "'amber' | 'blue' | 'mint' | 'emergency' | 'red-plate' | 'monolith'", "'amber'", 'Plate tone.'],
      ['children', 'ReactNode', '—', 'Tag text.'],
    ],
    variants: [
      {
        title: 'All variants',
        node: () =>
          h(Box, { gap: 2 },
            h(Badge, { variant: 'mint' }, 'ACTIVE'),
            h(Badge, { variant: 'amber' }, 'STANDBY'),
            h(Badge, { variant: 'blue' }, 'LINK'),
            h(Badge, { variant: 'emergency' }, 'ALERT'),
            h(Badge, { variant: 'red-plate' }, 'BREACH'),
            h(Badge, { variant: 'monolith' }, 'SEALED')),
      },
    ],
  },
  {
    name: 'Card',
    description:
      'Framed container. The chamber archetype carries the MAGI three-computer vote.',
    snippet: `<Card archetype="chamber" vote="deliberating"
  title="MAGI COUNCIL" titleJp="審議" width={30}>
  <Text>Three-computer vote in progress.</Text>
</Card>`,
    props: [
      ['archetype', "'episode' | 'monolith' | 'chamber'", "'episode'", 'Frame archetype.'],
      ['vote', "'approved' | 'rejected' | 'deliberating'", '—', 'Chamber vote outcome.'],
      ['title / titleJp', 'ReactNode', '—', 'Heading and its Japanese gloss.'],
      ['width', 'number', '—', 'Outer width in cells.'],
    ],
    variants: [
      {
        title: 'Chamber vote',
        node: () =>
          h(Card, { archetype: 'chamber', vote: 'deliberating', title: 'MAGI COUNCIL', titleJp: '審議', width: 34 },
            h(Text, null, 'Three-computer vote in progress.')),
      },
      {
        title: 'Episode card',
        node: () =>
          h(Card, { archetype: 'episode', title: 'EPISODE 25', titleJp: '終わる世界', width: 34 },
            h(Text, null, 'Do you love me?')),
      },
    ],
  },
  {
    name: 'Countdown',
    description:
      'Seven-segment digits (double-stroke). The power prop recolors the chassis.',
    snippet: `<Countdown mins="13" secs="37" centis="04" power="internal" />`,
    props: [
      ['mins', 'string', '—', 'Minutes, one digit as a string.'],
      ['secs / centis', 'string', '—', 'Two digits, zero-padded.'],
      ['power', "'internal' | 'external'", "'external'", 'Chassis color: crimson or acid.'],
      ['bold', 'boolean', 'true', 'Double segments (═/║).'],
    ],
    variants: [
      {
        title: 'Internal power',
        node: () => h(Box, { width: 64 }, h(Countdown, { mins: '4', secs: '58', centis: '12', power: 'internal' })),
      },
      {
        title: 'External power',
        node: () => h(Box, { width: 64 }, h(Countdown, { mins: '13', secs: '37', centis: '04', power: 'external' })),
      },
    ],
  },
  {
    name: 'LevelBars',
    description:
      'Block-character column levels with a threshold line; columns under it go red.',
    snippet: `<LevelBars
  label="PHASE LEVELS" threshold={55} thresholdLabel="MIN 55%" labels
  columns={[
    { key: 'a', label: 'A', value: 72 },
    { key: 'b', label: 'B', value: 41 },
  ]}
/>`,
    props: [
      ['columns', 'LevelBarsColumn[]', '—', '{ key, label, value, max? }.'],
      ['segments', 'number', '—', 'Cells per column.'],
      ['threshold / thresholdLabel', 'number / ReactNode', '—', 'Limit level and its caption.'],
      ['thresholdLine', 'boolean', 'true', 'Draw the threshold line.'],
      ['label / labels / box', 'ReactNode / bool / bool', '—', 'Header, column captions, frame.'],
    ],
    variants: [
      {
        title: 'Phase levels',
        node: () =>
          h(LevelBars, {
            label: 'PHASE LEVELS',
            threshold: 55,
            thresholdLabel: 'MIN 55%',
            labels: true,
            columns: [
              { key: 'a', label: 'A', value: 72 },
              { key: 'b', label: 'B', value: 41 },
              { key: 'c', label: 'C', value: 88 },
              { key: 'd', label: 'D', value: 55 },
            ],
          }),
      },
    ],
  },
  {
    name: 'Meter',
    description:
      'Scale with low/high zones, optimum marker and ticks; color follows the zones.',
    snippet: `<Meter value={62} low={30} high={80} optimum={55}
  label="POWER BUS" showValue ticks segments={24} />`,
    props: [
      ['value', 'number', '—', 'Reading, clamped into min..max.'],
      ['low / high / optimum', 'number', '—', 'Zone edges and preferred value.'],
      ['tone', "'mint' | 'amber' | 'red' | 'grey'", 'from zones', 'Fixed color override.'],
      ['showValue / ticks / segments', 'bool / bool|number / number', '—', 'Readout, tick row, cell count.'],
      ['label / box', 'ReactNode / boolean', '—', 'Header caption, frame.'],
    ],
    variants: [
      {
        title: 'Zoned meter',
        node: () =>
          h(Meter, { value: 62, low: 30, high: 80, optimum: 55, label: 'POWER BUS', showValue: true, ticks: true, segments: 24 }),
      },
      {
        title: 'Alert zone',
        node: () =>
          h(Meter, { value: 94, low: 30, high: 80, label: 'CORE PRESSURE', showValue: true, ticks: true, segments: 24 }),
      },
    ],
  },
  {
    name: 'Progress',
    description:
      '█ bar with readout. value={null} (or indeterminate) runs the beat-driven runner.',
    animated: true,
    snippet: `<Progress value={41} label="SYNC CHARGE" showValue tone="mint" />
<Progress value={null} label="SCANNING" />`,
    props: [
      ['value', 'number | null', '—', 'Done amount; null = unknown length.'],
      ['min / max', 'number', '0 / 100', 'Scale bounds.'],
      ['tone', "'mint' | 'amber' | 'red' | 'grey'", '—', 'Bar color.'],
      ['indeterminate', 'boolean', 'false', 'Runner of unknown length.'],
      ['label / showValue / box', 'ReactNode / bool / bool', '—', 'Header, readout, frame.'],
    ],
    variants: [
      {
        title: 'Determinate',
        node: () =>
          h(Box, { flexDirection: 'column' },
            h(Progress, { value: 41, label: 'SYNC CHARGE', showValue: true, tone: 'mint' }),
            h(Progress, { value: 87, label: 'LCL FILL', showValue: true, tone: 'amber' })),
      },
      {
        title: 'Indeterminate',
        settle: 700,
        node: () => h(Progress, { value: null, label: 'PATTERN ANALYSIS', tone: 'mint' }),
      },
    ],
  },
  {
    name: 'StatTile',
    description:
      'Key–value status tile with Japanese gloss. hero renders the value as 3×5 seven-segment digits.',
    snippet: `<StatTile label="SYNC RATIO" labelJp="同期率"
  value="41.3" unit="%" tone="ok" caption="NOMINAL" />`,
    props: [
      ['label / labelJp', 'ReactNode', '—', 'Key row and its gloss.'],
      ['value / unit', 'ReactNode', '—', 'Formatted value and its unit.'],
      ['caption', 'ReactNode', '—', 'Small line under the value.'],
      ['tone', "'default' | 'ok' | 'warn' | 'alert'", "'default'", 'Value color.'],
      ['hero', 'boolean', 'false', 'Value as 3×5 segment digits.'],
    ],
    variants: [
      {
        title: 'Tones',
        node: () =>
          h(Box, { gap: 3 },
            h(StatTile, { label: 'SYNC RATIO', labelJp: '同期率', value: '41.3', unit: '%', tone: 'ok', caption: 'NOMINAL' }),
            h(StatTile, { label: 'AT FIELD', value: '87', unit: '%', tone: 'warn', caption: 'DECAYING' }),
            h(StatTile, { label: 'CORE TEMP', value: '612', unit: '°', tone: 'alert', caption: 'OVERHEAT' })),
      },
      {
        title: 'Hero digits',
        node: () => h(StatTile, { label: 'SYNC RATIO', labelJp: '同期率', value: '41.3', unit: '%', tone: 'ok', hero: true }),
      },
    ],
  },
  {
    name: 'StatusPlate',
    description: 'Toned status plate; alert fills the plate solid.',
    snippet: `<StatusPlate tone="ok" label="NOMINAL" labelJp="正常" />`,
    props: [
      ['tone', "'neutral' | 'ok' | 'warn' | 'alert'", "'neutral'", 'Plate color.'],
      ['label', 'ReactNode', 'tone word', 'Main text; null hides it.'],
      ['labelJp', 'ReactNode', '—', 'Secondary text after the label.'],
    ],
    variants: [
      {
        title: 'All tones',
        node: () =>
          h(Box, { gap: 2 },
            h(StatusPlate, { tone: 'ok', label: 'NOMINAL', labelJp: '正常' }),
            h(StatusPlate, { tone: 'warn', label: 'DEGRADED', labelJp: '低下' }),
            h(StatusPlate, { tone: 'alert', label: 'BREACH', labelJp: '侵入' }),
            h(StatusPlate, { tone: 'neutral', label: 'STANDBY', labelJp: '待機' })),
      },
    ],
  },
  {
    name: 'Table',
    description: 'Table with right-aligned tabular numbers and a caption row.',
    snippet: `<Table
  columns={[
    { key: 'unit', header: 'UNIT' },
    { key: 'sync', header: 'SYNC', align: 'right' },
  ]}
  rows={[{ unit: 'EVA-01', pilot: 'SHINJI', sync: '38.9', state: 'ACTIVE' }]}
  caption="Pilots and sync ratios"
/>`,
    props: [
      ['columns', 'TableColumn[]', '—', '{ key, header, align? }.'],
      ['rows', 'Array<Record<string, ReactNode>>', '—', 'Row cells by column key.'],
      ['caption', 'ReactNode', '—', 'Caption under the table.'],
    ],
    variants: [
      {
        title: 'Pilot roster',
        node: () =>
          h(Table, {
            columns: [
              { key: 'unit', header: 'UNIT' },
              { key: 'pilot', header: 'PILOT' },
              { key: 'sync', header: 'SYNC', align: 'right' },
              { key: 'state', header: 'STATE' },
            ],
            rows: [
              { unit: 'EVA-00', pilot: 'REI', sync: '41.3', state: 'ACTIVE' },
              { unit: 'EVA-01', pilot: 'SHINJI', sync: '38.9', state: 'ACTIVE' },
              { unit: 'EVA-02', pilot: 'ASUKA', sync: '52.1', state: 'STANDBY' },
            ],
            caption: 'Pilots and synchronization ratios',
          }),
      },
    ],
  },
  {
    name: 'AreaChart',
    description: 'Braille area curves with symbol axes; stacked and expanded modes.',
    snippet: `<AreaChart
  data={areaDays(12)} xKey="day"
  series={[{ key: 'internal', label: 'IN' }, { key: 'external', label: 'OUT' }]}
  stacked legend title="Traffic" titleJp="通信量" height={144} width={56}
/>`,
    props: [
      ['data / xKey', 'AreaDatum[] / string', '—', 'Rows and the x-label field.'],
      ['series', 'AreaSeries[]', '—', '{ key, label, tone? }.'],
      ['stacked / expanded', 'boolean', 'false', 'Stack areas / normalize to 100%.'],
      ['curve', "'natural' | 'linear' | 'step'", "'natural'", 'Interpolation.'],
      ['height / width', 'number', '—', 'Height in px (→ rows), width in cells.'],
      ['axes / legend', 'boolean', 'false', 'Axis labels, series legend.'],
    ],
    variants: [
      {
        title: 'Stacked traffic',
        node: () =>
          h(AreaChart, {
            data: areaDays(12),
            xKey: 'day',
            series: [
              { key: 'internal', label: 'IN' },
              { key: 'external', label: 'OUT' },
            ],
            stacked: true,
            legend: true,
            title: 'Traffic',
            titleJp: '通信量',
            height: 144,
            width: 56,
          }),
      },
    ],
  },
  {
    name: 'BarChart',
    description:
      '█▇ columns on an energy-plate base; warn/alert thresholds recolor tall columns.',
    snippet: `<BarChart
  data={[{ t: '00', a: 12, b: 8 }, { t: '04', a: 30, b: 14 }]}
  xKey="t"
  series={[{ key: 'a', label: 'ALPHA' }, { key: 'b', label: 'BETA' }]}
  axes legend height={144} width={56}
/>`,
    props: [
      ['data / xKey', 'AreaDatum[] / string', '—', 'Rows and the column-label field.'],
      ['series', 'AreaSeries[]', '—', 'Stacked bottom-up in array order.'],
      ['warn / alert', 'number', '—', 'Sum levels that tint a column amber/red.'],
      ['highlight', 'number[]', '—', 'Columns drawn as capsule stacks.'],
      ['axes / legend / tags', 'bool / bool / string[]', '—', 'Scales, legend, tag plates.'],
      ['height / width', 'number', '—', 'Height in px (→ rows), width in cells.'],
    ],
    variants: [
      {
        title: 'Two series',
        node: () =>
          h(BarChart, {
            data: [
              { t: '00', a: 12, b: 8 },
              { t: '04', a: 30, b: 14 },
              { t: '08', a: 22, b: 20 },
              { t: '12', a: 48, b: 11 },
              { t: '16', a: 35, b: 26 },
              { t: '20', a: 18, b: 9 },
            ],
            xKey: 't',
            series: [
              { key: 'a', label: 'ALPHA' },
              { key: 'b', label: 'BETA' },
            ],
            axes: true,
            legend: true,
            height: 144,
            width: 56,
          }),
      },
    ],
  },
  {
    name: 'LineChart',
    description:
      'Braille curves with legend; a limit line raises alarm plates when reached.',
    snippet: `<LineChart
  data={LINE_MONTHS} xKey="month"
  series={[{ key: 'sync', label: 'SYNC' }, { key: 'field', label: 'FIELD' }]}
  legend dots title="Sync rate" titleJp="同期率" height={160} width={56}
/>`,
    props: [
      ['data / xKey', 'AreaDatum[] / string', '—', 'Rows and the x-label field.'],
      ['series', 'AreaSeries[]', '—', '{ key, label, tone? }.'],
      ['limit / alarm', 'number / string[]', '—', 'Limit line and its alarm words.'],
      ['dots / legend', 'boolean', 'false', 'Point markers, series legend.'],
      ['height / width', 'number', '—', 'Height in px (→ rows), width in cells.'],
      ['title / titleJp', 'string', '—', 'Header and Japanese gloss.'],
    ],
    variants: [
      {
        title: 'Sync over months',
        node: () =>
          h(LineChart, {
            data: LINE_MONTHS,
            xKey: 'month',
            series: [
              { key: 'sync', label: 'SYNC' },
              { key: 'field', label: 'FIELD' },
            ],
            legend: true,
            dots: true,
            title: 'Sync rate',
            titleJp: '同期率',
            height: 160,
            width: 56,
          }),
      },
    ],
  },
];
