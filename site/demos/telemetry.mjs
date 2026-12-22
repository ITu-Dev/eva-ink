// Демо-фикстуры категории Telemetry (+ композит SyncBlock).
import React from 'react';
import { Box, Text } from 'ink';
import {
  Connectors,
  EVA_FLOW_SAMPLE,
  HexField,
  LogicFlow,
  OffsetStrips,
  PhasePlot,
  Scope,
  StatusHint,
  SyncBlock,
  SystemMap,
  TopoMap,
  Waveform,
  systemMapTriad,
} from '../../dist/index.js';

const h = React.createElement;

const CHANNELS = [
  { id: 'a01', label: 'LINK 01', target: 8 },
  { id: 'a02', label: 'LINK 02', target: -14 },
  { id: 'a03', label: 'LINK 03', phase: 6, target: 30 },
];

export const demos = [
  {
    name: 'Connectors',
    description:
      '═>/═╪ connector frames switching on beats; sweepOnMount plays the sweep once.',
    animated: true,
    snippet: `<Connectors interactive sweepOnMount labels="codes" />`,
    props: [
      ['value / defaultValue', 'string[]', '—', 'Docked connector ids.'],
      ['variant', "'slab' | 'coupling'", "'slab'", 'One plate, or plug-and-socket.'],
      ['sweepOnMount / sweepKey', 'bool / string|number', '—', 'Replay the sweep.'],
      ['interactive', 'boolean', 'false', '←→↑↓ cursor, Enter docks/undocks.'],
      ['labels', "'all' | 'codes' | 'none'", "'all'", 'How much text to print.'],
      ['borderLine / absoluteLines', 'boolean', 'false', 'BORDER-LINE plate / ABSOLUTE-LINE marks.'],
    ],
    variants: [
      {
        title: 'Coupling sweep',
        settle: 900,
        node: () => h(Connectors, { sweepOnMount: true, labels: 'codes', defaultValue: ['b2'] }),
      },
    ],
  },
  {
    name: 'HexField',
    description:
      '⬡ character grid: operation cluster, fixed breach body, or a growing spread front.',
    animated: true,
    snippet: `<HexField mode="spread" intensity={55} title="AT FIELD" nameplate="K4" />`,
    props: [
      ['mode', "'operation' | 'breach' | 'spread'", "'operation'", 'Field behavior.'],
      ['intensity', 'number', '—', 'Field strength, 0..100.'],
      ['title / nameplate / eyebrow', 'ReactNode', '—', 'Header texts.'],
      ['bands', "boolean | 'top' | 'bottom'", '—', 'Hazard bands.'],
      ['spreadProgress', 'number', '—', 'Drive the front yourself, 0..1.'],
      ['width / height', 'number', '—', 'Field size in ⬡ cells / rows.'],
    ],
    variants: [
      {
        title: 'Operation',
        node: () => h(HexField, { mode: 'operation', intensity: 40, title: 'AT FIELD', nameplate: 'K4', height: 8 }),
      },
      {
        title: 'Spread (frame of the front)',
        settle: 900,
        node: () => h(HexField, { mode: 'spread', intensity: 55, title: 'AT FIELD', nameplate: 'K4', spreadProgress: 0.55, height: 8 }),
      },
    ],
  },
  {
    name: 'LogicFlow',
    description:
      'React Flow ported to an ASCII register-stack graph; arrows scroll the viewport, g jumps to start.',
    snippet: `<LogicFlow graph={EVA_FLOW_SAMPLE}
  breached={intrusion.breached} height={384} width={96} />`,
    props: [
      ['graph', 'EvaFlowGraph', '—', '{ nodes, links }; see EVA_FLOW_SAMPLE.'],
      ['breached / defaultBreached', 'string[]', '—', 'Breached cell/port ids.'],
      ['interactive', 'boolean', 'true', 'Arrows pan the viewport.'],
      ['edgeBreach', "'both' | 'either' | 'source'", '—', 'When a link turns red.'],
      ['height / width', 'number', '—', 'Viewport: px → rows, width in cells.'],
    ],
    variants: [
      {
        title: 'Register stack',
        node: () => h(LogicFlow, { graph: EVA_FLOW_SAMPLE, interactive: false, height: 384, width: 88 }),
      },
      {
        title: 'Breached',
        node: () =>
          h(LogicFlow, { graph: EVA_FLOW_SAMPLE, defaultBreached: ['main'], interactive: false, height: 384, width: 88 }),
      },
    ],
  },
  {
    name: 'OffsetStrips',
    description: 'Braille offset-history strips driven by the sync model.',
    animated: true,
    snippet: `<OffsetStrips channels={CHANNELS} scenario="drifting"
  caption="OFFSET" captionJp="偏差" width={64} stripHeight={2} />`,
    props: [
      ['channels', 'SyncChannel[]', '—', '{ id, label, phase?, target } per lane.'],
      ['model', 'SyncModel', '—', 'Shared model from useSyncModel.'],
      ['caption / captionJp / unit', 'string | null', '—', 'Header texts; null hides.'],
      ['showLabels / showValues / showTags', 'boolean', '—', 'Lane labels, values, state tags.'],
      ['showTimeAxis', 'boolean', '—', 'Seconds axis under the last strip.'],
      ['width / stripHeight', 'number', '—', 'Full width, strip height in rows.'],
    ],
    variants: [
      {
        title: 'Drifting channels',
        settle: 1200,
        node: () =>
          h(OffsetStrips, { channels: CHANNELS, scenario: 'drifting', threshold: 22, caption: 'OFFSET', captionJp: '偏差', width: 64, stripHeight: 2 }),
      },
    ],
  },
  {
    name: 'PhasePlot',
    description: 'Offset leads from the sync model with limit band and scale.',
    animated: true,
    snippet: `<PhasePlot channels={CHANNELS} scenario="drifting"
  caption="PHASE" captionJp="位相" width={64} />`,
    props: [
      ['channels / model', 'SyncChannel[] / SyncModel', '—', 'Own or shared sync model.'],
      ['caption / captionJp / unit', 'string | null', '—', 'Header texts; null hides.'],
      ['showLabels / showScale / showLimit', 'boolean', '—', 'Lane labels, ticks, limit band.'],
      ['width', 'number', '—', 'Plot width in characters.'],
    ],
    variants: [
      {
        title: 'Phase leads',
        settle: 1200,
        node: () =>
          h(PhasePlot, { channels: CHANNELS, scenario: 'drifting', threshold: 22, caption: 'PHASE', captionJp: '位相', width: 64 }),
      },
    ],
  },
  {
    name: 'Scope',
    description: 'Braille oscilloscope on the sync model, with reference trace and alarm plate.',
    animated: true,
    snippet: `<Scope channels={CHANNELS} scenario="drifting"
  caption="SCOPE" captionJp="波形" unit="°" height={6} width={64} />`,
    props: [
      ['channels / model', 'SyncChannel[] / SyncModel', '—', 'Own or shared sync model.'],
      ['showReference / showGrid / showScale', 'boolean', '—', 'Reference trace, grid, phase numbers.'],
      ['alarm / alarmJp', 'string | null', '—', 'Plate while any channel is out of limit.'],
      ['width / height', 'number', '—', 'Screen size in characters / rows.'],
    ],
    variants: [
      {
        title: 'Three channels',
        settle: 1200,
        node: () =>
          h(Scope, { channels: CHANNELS, scenario: 'drifting', threshold: 22, caption: 'SCOPE', captionJp: '波形', unit: '°', height: 6, width: 64 }),
      },
    ],
  },
  {
    name: 'SystemMap',
    description:
      'SVG system map ported to box-drawing plates and bars; triad/clusters/ring layouts.',
    animated: true,
    snippet: `<SystemMap {...systemMapTriad('critical')} compact width={88} />`,
    props: [
      ['(spread)', 'EvaSystemMapData', '—', 'Nodes/links/layout; build via systemMapTriad().'],
      ['selected / defaultSelected', 'string | null', '—', 'Selected node.'],
      ['compact', 'boolean', 'false', 'Compact plates.'],
      ['animate', 'boolean', 'true', 'Packets on bars, status flicker.'],
      ['width', 'number', '—', 'Render width in cells.'],
    ],
    variants: [
      {
        title: 'MAGI triad',
        settle: 900,
        node: () => h(SystemMap, { ...systemMapTriad('critical'), compact: true, width: 88 }),
      },
    ],
  },
  {
    name: 'TopoMap',
    description:
      'three.js contour map ported to ASCII: braille isolines over an elevation field with markers and zones.',
    snippet: `<TopoMap
  surface={{ type: 'custom', seed: 7, range: [0, 1200], features: [
    { kind: 'peak', x: -0.3, z: -0.2, height: 900 },
    { kind: 'caldera', x: 0.45, z: 0.35, height: 700, radius: 0.4 },
  ]}}
  header={{ title: 'GEOGRID-3', jp: '地形', badge: 'LIVE', badgeTone: 'mint' }}
  markers={[{ id: 'a', label: 'GEO-2', x: -0.3, z: -0.2, tone: 'amber' }]}
  elevationRuler telemetry height={240} width={60}
/>`,
    props: [
      ['surface', 'TopoSurface', '—', 'Elevation field: seed, range, features.'],
      ['markers / zones / spikes', 'arrays', '—', 'Markers, zone shapes, height spikes.'],
      ['header', 'false | EvaTopoHeader', '—', 'Title plate with jp and badge.'],
      ['contourLevels / step', 'number', '22 / —', 'Isoline count or physical step.'],
      ['elevationRuler / telemetry', 'boolean', 'false', 'Ruler and readouts.'],
      ['height / width', 'number', '—', 'Field height in px (→ rows), width in cells.'],
    ],
    variants: [
      {
        title: 'Geogrid',
        node: () =>
          h(TopoMap, {
            surface: {
              type: 'custom',
              seed: 7,
              range: [0, 1200],
              features: [
                { kind: 'peak', x: -0.3, z: -0.2, height: 900 },
                { kind: 'caldera', x: 0.45, z: 0.35, height: 700, radius: 0.4 },
              ],
            },
            header: { title: 'GEOGRID-3', jp: '地形', badge: 'LIVE', badgeTone: 'mint' },
            markers: [
              { id: 'a', label: 'GEO-2', x: -0.3, z: -0.2, tone: 'amber', detail: 'UPLINK 2GB/S' },
              { id: 'b', label: 'K4-07', x: 0.5, z: 0.4, tone: 'mint' },
            ],
            zones: [{ shape: 'circle', x: -0.5, z: 0.5, radius: 0.3, tone: 'red' }],
            elevationRuler: true,
            telemetry: true,
            height: 192,
            width: 60,
          }),
      },
    ],
  },
  {
    name: 'Waveform',
    description:
      'Braille signal/offset tubes; |phase| above tolerance paints the offset tube alert.',
    animated: true,
    snippet: `<Waveform phase={12} width={64} height={5}
  title="PILOT SYNC" readout legend axis />`,
    props: [
      ['phase', 'number', '12', 'Offset tube lead vs the signal, -50..+50.'],
      ['tolerance', 'number', '22', 'Alert threshold for |phase|.'],
      ['speed', 'number', '1', 'Rate multiplier; 0 freezes the frame.'],
      ['cycles / amplitude', 'number', '1.25 / 0.36', 'Periods per width, wave height share.'],
      ['readout / legend / axis', 'bool | config', '—', 'Value box, tube markers, axis ticks.'],
      ['width / height', 'number', '—', 'Plot size in characters / rows.'],
    ],
    variants: [
      {
        title: 'Pilot sync',
        settle: 900,
        node: () =>
          h(Waveform, { phase: 12, width: 64, height: 5, title: 'PILOT SYNC', readout: true, legend: true, axis: true }),
      },
      {
        title: 'Out of tolerance',
        settle: 900,
        node: () =>
          h(Waveform, { phase: 34, width: 64, height: 5, title: 'PILOT SYNC', readout: true, legend: true, axis: true }),
      },
    ],
  },
  {
    name: 'SyncBlock',
    description:
      'Composite on top of the kit: scope + phase plot + strips + readouts on one shared sync model.',
    animated: true,
    snippet: `<SyncBlock channels={CHANNELS} scenario="drifting"
  title="SYNC TEST" titleJp="同步試験" source="EVA-00" width={76} />`,
    props: [
      ['channels', 'SyncChannel[]', '—', 'Lanes of the shared model.'],
      ['scenario', "'locked' | 'drifting' | 'lost'", '—', 'Where the channels drift to.'],
      ['title / titleJp / source / meta', 'string | null', '—', 'Header texts.'],
      ['showPlot / showScope / showStrips', 'boolean', '—', 'Toggle the parts.'],
      ['showReadouts / showStatus', 'boolean', '—', 'Numeric readouts, IN PHASE plate.'],
      ['width', 'number', '—', 'Full block width in characters.'],
    ],
    variants: [
      {
        title: 'Sync test bench',
        settle: 1200,
        node: () =>
          h(SyncBlock, { channels: CHANNELS, scenario: 'drifting', title: 'SYNC TEST', titleJp: '同步試験', source: 'EVA-00', width: 76 }),
      },
    ],
  },
];
