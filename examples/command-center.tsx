/**
 * Демо-пульт NERV: все 42 компонента eva-ink на одном экране-«пультe».
 * Запуск: npx tsx examples/command-center.tsx
 * Клавиши: 1–8 — страницы, [ ] — листать, q / Esc — выход,
 * на странице FLOW: i — запуск интрузии, p — сброс,
 * на странице SYSTEM: ! — полноэкранная тревога.
 * Остальное — Tab + стрелки + Enter по фокус-контракту.
 */
import React, { useState } from 'react';
import { PassThrough } from 'node:stream';
import { Box, Text, render, useApp, useInput, useStdin, useStdout } from 'ink';
import {
  Accordion,
  AccordionItem,
  Alert,
  AlertDialog,
  AlertFlash,
  AreaChart,
  Badge,
  BarChart,
  Button,
  Card,
  Checkbox,
  Collapsible,
  Connectors,
  Countdown,
  Dialog,
  Emergency,
  EmergencyHex,
  EVA_FLOW_SAMPLE,
  EvaShell,
  HexField,
  Input,
  LevelBars,
  LineChart,
  LINE_MONTHS,
  LogicFlow,
  Meter,
  OffsetStrips,
  PhasePlot,
  Popover,
  Progress,
  Radio,
  Scope,
  SegmentedControl,
  Select,
  Slider,
  StatTile,
  StatusHint,
  StatusPlate,
  Switch,
  SyncBlock,
  SystemMap,
  Table,
  Tabs,
  Textarea,
  ToastStack,
  ToggleGroup,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TopoMap,
  Waveform,
  areaDays,
  systemMapTriad,
  useBeat,
  useEvaFlowIntrusion,
  useSyncModel,
  type SyncChannel,
} from '../src/index.js';

const PAGES = ['PULSE', 'SYNC', 'GRID', 'CHARTS', 'MAPS', 'FLOW', 'SYSTEM', 'CONTROL'] as const;
const PAGE_JP = ['脈拍', '同期', '結線', '図表', '地形', '回路', '機構', '操作'] as const;

const CHANNELS: SyncChannel[] = [
  { id: 'a01', label: 'LINK 01', target: 8 },
  { id: 'a02', label: 'LINK 02', target: -14 },
  { id: 'a03', label: 'LINK 03', phase: 6, target: 30 },
];

/* ------------------------------------------------------------------ PULSE */
function CountdownLive() {
  const beat = useBeat();
  const left = Math.max(0, 13 * 60 + 37 - beat * 0.5);
  const mins = String(Math.floor(left / 60));
  const secs = String(Math.floor(left % 60)).padStart(2, '0');
  const centis = String(Math.floor((left * 100) % 100)).padStart(2, '0');
  return <Countdown mins={mins} secs={secs} centis={centis} power="internal" />;
}

function PagePulse() {
  return (
    <Box flexDirection="column" gap={1}>
      <AlertFlash variant="danger" open contained word="CAUTION" tag="K4-GRID" speed={1} width={56} />
      <CountdownLive />
      <Box gap={3}>
        <StatTile label="SYNC RATIO" labelJp="同期率" value="41.3" unit="%" tone="ok" caption="NOMINAL" />
        <StatTile label="AT FIELD" value="87" unit="%" tone="warn" caption="DECAYING" />
        <StatTile label="CORE TEMP" value="612" unit="°" tone="alert" caption="OVERHEAT" />
      </Box>
      <Box gap={2}>
        <StatusPlate tone="ok" label="NOMINAL" labelJp="正常" />
        <StatusPlate tone="warn" label="DEGRADED" labelJp="低下" />
        <StatusPlate tone="alert" label="BREACH" labelJp="侵入" />
      </Box>
      <Box gap={2}>
        <Badge variant="mint">ACTIVE</Badge>
        <Badge variant="amber">STANDBY</Badge>
        <Badge variant="emergency">ALERT</Badge>
      </Box>
      <Meter value={62} low={30} high={80} optimum={55} label="POWER BUS" showValue ticks segments={24} />
      <Progress value={41} label="SYNC CHARGE" showValue tone="mint" />
      <LevelBars
        label="PHASE LEVELS"
        threshold={55}
        thresholdLabel="MIN 55%"
        labels
        columns={[
          { key: 'a', label: 'A', value: 72 },
          { key: 'b', label: 'B', value: 41 },
          { key: 'c', label: 'C', value: 88 },
          { key: 'd', label: 'D', value: 55 },
        ]}
      />
      <Alert variant="warning" title="MAGOKORO BUS UNSTABLE">
        Fluctuation within tolerance. Keep channel 3 under observation.
      </Alert>
    </Box>
  );
}

/* ------------------------------------------------------------------- SYNC */
function PageSync() {
  const model = useSyncModel(CHANNELS, { scenario: 'drifting', threshold: 22 });
  return (
    <Box flexDirection="column" gap={1}>
      <Waveform phase={12} width={64} height={5} title="PILOT SYNC" readout legend axis />
      <Scope model={model} caption="SCOPE" captionJp="波形" unit="°" height={6} width={64} />
      <PhasePlot model={model} caption="PHASE" captionJp="位相" width={64} />
      <OffsetStrips model={model} caption="OFFSET" captionJp="偏差" width={64} stripHeight={2} />
    </Box>
  );
}

/* ------------------------------------------------------------------- GRID */
function PageGrid() {
  const { stdout } = useStdout();
  // адаптация под узкий терминал: SyncBlock сам режет колонки с «…»
  const width = Math.max(48, Math.min(76, ((stdout as NodeJS.WriteStream | undefined)?.columns ?? 80) - 2));
  return (
    <Box flexDirection="column" gap={1}>
      <SyncBlock channels={CHANNELS} scenario="drifting" title="SYNC TEST" titleJp="同步試験" source="EVA-00" width={width} />
      <Connectors interactive sweepOnMount labels="codes" />
      <StatusHint items={[{ key: '←→↑↓', label: 'курсор коннекторов' }, { key: 'ENTER', label: 'посадить/снять' }]} />
    </Box>
  );
}

/* ----------------------------------------------------------------- CHARTS */
function PageCharts() {
  return (
    <Box flexDirection="column" gap={1}>
      <LineChart
        data={LINE_MONTHS}
        xKey="month"
        series={[
          { key: 'sync', label: 'SYNC' },
          { key: 'field', label: 'FIELD' },
        ]}
        legend
        dots
        title="Sync rate"
        titleJp="同期率"
        height={160}
        width={56}
      />
      <AreaChart
        data={areaDays(12)}
        xKey="day"
        series={[
          { key: 'internal', label: 'IN' },
          { key: 'external', label: 'OUT' },
        ]}
        stacked
        legend
        title="Traffic"
        titleJp="通信量"
        height={144}
        width={56}
      />
      <BarChart
        data={[
          { t: '00', a: 12, b: 8 },
          { t: '04', a: 30, b: 14 },
          { t: '08', a: 22, b: 20 },
          { t: '12', a: 48, b: 11 },
          { t: '16', a: 35, b: 26 },
          { t: '20', a: 18, b: 9 },
        ]}
        xKey="t"
        series={[
          { key: 'a', label: 'ALPHA' },
          { key: 'b', label: 'BETA' },
        ]}
        axes
        legend
        height={144}
        width={56}
      />
      <HexField mode="spread" intensity={55} title="AT FIELD" nameplate="K4" />
    </Box>
  );
}

/* ------------------------------------------------------------------- MAPS */
function PageMaps() {
  return (
    <Box flexDirection="column" gap={1}>
      <SystemMap {...systemMapTriad('critical')} compact width={88} />
      <TopoMap
        surface={{
          type: 'custom',
          seed: 7,
          range: [0, 1200],
          features: [
            { kind: 'peak', x: -0.3, z: -0.2, height: 900 },
            { kind: 'caldera', x: 0.45, z: 0.35, height: 700, radius: 0.4 },
          ],
        }}
        header={{ title: 'GEOGRID-3', jp: '地形', badge: 'LIVE', badgeTone: 'mint' }}
        markers={[
          { id: 'a', label: 'GEO-2', x: -0.3, z: -0.2, tone: 'amber', detail: 'UPLINK 2GB/S' },
          { id: 'b', label: 'K4-07', x: 0.5, z: 0.4, tone: 'mint' },
        ]}
        zones={[{ shape: 'circle', x: -0.5, z: 0.5, radius: 0.3, tone: 'red' }]}
        spikes={[{ x: 0.1, z: -0.4, amplitude: 1.6 }]}
        elevationRuler
        telemetry
        height={240}
        width={60}
      />
    </Box>
  );
}

/* ------------------------------------------------------------------- FLOW */
function PageFlow() {
  const intrusion = useEvaFlowIntrusion(EVA_FLOW_SAMPLE, { protect: ['main'] });
  const { isRawModeSupported } = useStdin();
  useInput(
    (input) => {
      if (input === 'i') intrusion.start();
      else if (input === 'p') intrusion.purge();
    },
    { isActive: isRawModeSupported },
  );
  return (
    <Box flexDirection="column" gap={1}>
      <LogicFlow graph={EVA_FLOW_SAMPLE} breached={intrusion.breached} height={384} width={96} />
      <StatusHint
        items={[
          { key: 'TAB', label: 'фокус на граф' },
          { key: '←→↑↓', label: 'панорама' },
          { key: 'i', label: intrusion.running ? 'интрузия…' : 'интрузия' },
          { key: 'p', label: 'сброс' },
        ]}
        text={intrusion.done ? 'BREACH COMPLETE' : `${intrusion.step}/${intrusion.total}`}
      />
    </Box>
  );
}

/* ----------------------------------------------------------------- SYSTEM */
function PageSystem() {
  const [emg, setEmg] = useState(false);
  const { isRawModeSupported } = useStdin();
  const { stdout } = useStdout();
  // узкие панели: таблица и карточка друг под другом, а не внахлёст
  const narrow = (((stdout as NodeJS.WriteStream | undefined)?.columns) ?? 80) < 72;
  useInput(
    (input) => {
      if (input === '!') setEmg(true);
    },
    { isActive: isRawModeSupported },
  );
  return (
    <Box flexDirection="column" gap={1}>
      <Box gap={3} flexDirection={narrow ? 'column' : 'row'}>
        <Table
          columns={[
            { key: 'unit', header: 'UNIT' },
            { key: 'pilot', header: 'PILOT' },
            { key: 'sync', header: 'SYNC', align: 'right' },
            { key: 'state', header: 'STATE' },
          ]}
          rows={[
            { unit: 'EVA-00', pilot: 'REI', sync: '41.3', state: 'ACTIVE' },
            { unit: 'EVA-01', pilot: 'SHINJI', sync: '38.9', state: 'ACTIVE' },
            { unit: 'EVA-02', pilot: 'ASUKA', sync: '52.1', state: 'STANDBY' },
          ]}
          caption="Пилоты и коэффициенты синхронизации"
        />
        <Card archetype="chamber" vote="deliberating" title="MAGI COUNCIL" titleJp="審議" width={30}>
          <Text>Three-computer vote in progress.</Text>
        </Card>
      </Box>
      <Accordion defaultValue={['log']}>
        <AccordionItem value="log" label="INCIDENT LOG 取調">
          <Text>12:04 K4-ALM-0712 acknowledged. Relay east degraded.</Text>
        </AccordionItem>
        <AccordionItem value="cfg" label="CONFIG 設定">
          <Text>threshold ±22° · beat 500ms · palette original</Text>
        </AccordionItem>
      </Accordion>
      <Collapsible label="RAW DUMP 生データ" defaultOpen={false}>
        <Text>0x7F9C dmactl sync_tab rdbuf irq_mask</Text>
      </Collapsible>
      <Tabs
        defaultValue="a"
        options={[
          { value: 'a', label: 'ALPHA', content: <Text>Channel alpha telemetry nominal.</Text> },
          { value: 'b', label: 'BETA', content: <Text>Channel beta: phase drift +14°.</Text> },
          { value: 'c', label: 'GAMMA', content: <Text>Channel gamma offline.</Text>, disabled: true },
        ]}
      />
      <Box gap={2}>
        <Dialog triggerLabel="DIALOG" title="CONFIRM 確認" width={40}>
          <Text>Purge sync buffers?</Text>
        </Dialog>
        <AlertDialog
          variant="emergency"
          triggerLabel="ALERT DIALOG"
          title="EMERGENCY 非常"
          description="This floods the chamber stack."
          width={44}
        >
          <Text>Confirm flood sequence.</Text>
        </AlertDialog>
        <Popover triggerLabel="POPOVER" title="DETAIL 詳細">
          <Text>Relay east: 38 ms, degraded.</Text>
        </Popover>
      </Box>
      <Box gap={3}>
        <EmergencyHex word="ALERT" tone="red" ignite />
        <EmergencyHex word="WARN" tone="amber" />
        <EmergencyHex word="IDLE" tone="grey" decorative />
      </Box>
      <ToastStack
        toasts={[
          { id: 't1', message: 'SYNC EXCEEDS 400%', jp: '非常事態', variant: 'emergency', ttl: 0 },
          { id: 't2', message: 'RELAY EAST DEGRADED', jp: '低下', variant: 'amber', ttl: 0 },
        ]}
      />
      <StatusHint items={[{ key: '!', label: 'полноэкранная тревога' }]} />
      <Emergency open={emg} onOpenChange={setEmg} label="EMERGENCY" code="K4-ALM-0712" message="Pattern blue confirmed. All units to battle stations." dismissible />
    </Box>
  );
}

/* ---------------------------------------------------------------- CONTROL */
function PageControl() {
  const [slider, setSlider] = useState(35);
  return (
    <Box flexDirection="column" gap={1}>
      <Box gap={2}>
        <Button variant="primary" label="EXECUTE" onClick={() => {}} />
        <Button variant="secondary" label="ARM" onClick={() => {}} />
        <Button variant="emergency" label="PURGE" onClick={() => {}} />
        <Button variant="monolith" label="SEAL" onClick={() => {}} />
      </Box>
      <Tooltip>
        <TooltipTrigger>◆ RELAY-2</TooltipTrigger>
        <TooltipContent>Uplink 2 Gb/s · fibre</TooltipContent>
      </Tooltip>
      <Checkbox
        defaultValue={['ack']}
        options={[
          { value: 'ack', label: 'Acknowledge pattern' },
          { value: 'arm', label: 'Arm intercept' },
          { value: 'log', label: 'Log telemetry', disabled: true },
        ]}
      />
      <Radio
        defaultValue="b"
        options={[
          { value: 'a', label: 'Entry plug A' },
          { value: 'b', label: 'Entry plug B' },
          { value: 'c', label: 'Entry plug C' },
        ]}
      />
      <SegmentedControl
        defaultValue="grid"
        options={[
          { value: 'list', label: 'LIST' },
          { value: 'grid', label: 'GRID' },
          { value: 'raw', label: 'RAW' },
        ]}
      />
      <Box gap={4}>
        <Switch defaultChecked onCheckedChange={() => {}} />
        <ToggleGroup
          multiple
          defaultValue={['bold']}
          options={[
            { value: 'bold', label: 'B' },
            { value: 'dim', label: 'D' },
            { value: 'inv', label: 'I' },
          ]}
        />
      </Box>
      <Slider value={slider} onValueChange={(v) => setSlider(v as number)} min={0} max={100} step={5} label="GAIN" width={24} />
      <Select
        placeholder="TARGET LOCK 目標"
        defaultValue="sachiel"
        options={[
          { value: 'sachiel', label: 'SACHIEL' },
          { value: 'shamshel', label: 'SHAMSHEL' },
          { value: 'ramiel', label: 'RAMIEL' },
        ]}
      />
      <Input placeholder="OPERATOR CALL SIGN 符號" />
      <Textarea placeholder="SORTIE NOTES 記録" rows={2} />
    </Box>
  );
}

/* -------------------------------------------------------------------- APP */
function App() {
  const [page, setPage] = useState(0);
  const { exit } = useApp();
  const { isRawModeSupported } = useStdin();
  useInput(
    (input) => {
      if (input === 'q') {
        exit();
        return;
      }
      if (input === '[') setPage((p) => (p + PAGES.length - 1) % PAGES.length);
      else if (input === ']') setPage((p) => (p + 1) % PAGES.length);
      // цифры конфликтуют с полями ввода страницы CONTROL
      else if (page !== PAGES.length - 1) {
        const d = Number(input);
        if (d >= 1 && d <= PAGES.length) setPage(d - 1);
      }
    },
    { isActive: isRawModeSupported },
  );

  const pages = [
    <PagePulse />,
    <PageSync />,
    <PageGrid />,
    <PageCharts />,
    <PageMaps />,
    <PageFlow />,
    <PageSystem />,
    <PageControl />,
  ];

  return (
    <EvaShell
      title={`NERV COMMAND CENTER · ${PAGES[page]}`}
      gloss={`指令所 ${PAGE_JP[page]}`}
      status={`[1-8] страницы · [,] листать · Tab — контролы · q — выход`}
    >
      <Box marginY={1}>{pages[page]}</Box>
    </EvaShell>
  );
}

// при pipe/redirect stdin не поддерживает raw mode — подменяем заглушкой,
// чтобы интерактивные контролы не роняли демо, а ввод просто не приходит
const stdin = (process.stdin.isTTY
  ? process.stdin
  : Object.assign(new PassThrough(), {
      isTTY: true,
      isRaw: false,
      setRawMode: () => {},
    })) as NodeJS.ReadStream;

render(<App />, { stdin });
