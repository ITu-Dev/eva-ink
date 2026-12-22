// Демо-фикстуры категорий Overlay и Navigation.
import React from 'react';
import { Box, Text } from 'ink';
import {
  AlertDialog,
  Dialog,
  Emergency,
  EmergencyHex,
  Popover,
  ToastStack,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  Accordion,
  AccordionItem,
  Collapsible,
  Tabs,
} from '../../dist/index.js';

const h = React.createElement;

export const overlayDemos = [
  {
    name: 'Dialog',
    description:
      'Modal layer with FocusScope: background loses focus, Esc closes, focus returns to the trigger.',
    snippet: `<Dialog triggerLabel="DIALOG" title="CONFIRM 確認" width={40}>
  <Text>Purge sync buffers?</Text>
</Dialog>`,
    props: [
      ['open / defaultOpen', 'boolean', 'false', 'Controlled / initial state.'],
      ['onOpenChange', '(open: boolean) => void', '—', 'State change callback.'],
      ['triggerLabel', 'string', '—', 'Renders a trigger button that opens the dialog.'],
      ['title', 'string', '—', 'Window heading.'],
      ['width', 'number', '—', 'Window width in cells.'],
    ],
    variants: [
      {
        title: 'Open state',
        node: () =>
          h(Dialog, { open: true, onOpenChange: () => {}, title: 'CONFIRM 確認', width: 40 },
            h(Text, null, 'Purge sync buffers?')),
      },
    ],
  },
  {
    name: 'AlertDialog',
    description:
      'Confirmation layer; the emergency variant adds an alert frame and a hazard stripe.',
    snippet: `<AlertDialog variant="emergency" triggerLabel="ALERT DIALOG"
  title="EMERGENCY 非常" description="This floods the chamber stack." width={44}>
  <Text>Confirm flood sequence.</Text>
</AlertDialog>`,
    props: [
      ['variant', "'default' | 'emergency'", "'default'", 'Emergency adds alert frame + hazard.'],
      ['open / defaultOpen', 'boolean', 'false', 'Controlled / initial state.'],
      ['triggerLabel', 'string', '—', 'Trigger button label.'],
      ['title / description', 'string', '—', 'Heading and the note under it.'],
      ['width', 'number', '40', 'Window width in cells.'],
    ],
    variants: [
      {
        title: 'Emergency confirmation',
        node: () =>
          h(AlertDialog, {
            variant: 'emergency',
            open: true,
            onOpenChange: () => {},
            title: 'EMERGENCY 非常',
            description: 'This floods the chamber stack.',
            width: 44,
          }, h(Text, null, 'Confirm flood sequence.')),
      },
    ],
  },
  {
    name: 'Popover',
    description: 'Anchored panel with FocusScope; Esc closes and focus returns.',
    snippet: `<Popover triggerLabel="POPOVER" title="DETAIL 詳細">
  <Text>Relay east: 38 ms, degraded.</Text>
</Popover>`,
    props: [
      ['open', 'boolean', '—', 'Controlled state.'],
      ['onOpenChange', '(open: boolean) => void', '—', 'State change callback.'],
      ['triggerLabel', 'string', '—', 'Trigger button label.'],
      ['title', 'string', '—', 'Panel heading.'],
      ['sideOffset', 'number', '—', 'Gap from the trigger, in rows.'],
    ],
    variants: [
      {
        title: 'Open state',
        node: () =>
          h(Popover, { open: true, onOpenChange: () => {}, title: 'DETAIL 詳細' },
            h(Text, null, 'Relay east: 38 ms, degraded.')),
      },
    ],
  },
  {
    name: 'Toast',
    description:
      'ToastStack stacks corner notifications; each toast expires on the beat timer by ttl.',
    animated: true,
    snippet: `<ToastStack
  toasts={[
    { id: 't1', message: 'SYNC EXCEEDS 400%', jp: '非常事態', variant: 'emergency', ttl: 4000 },
  ]}
  onDismiss={(id) => {}}
/>`,
    props: [
      ['toasts', 'ToastData[]', '—', '{ id, message, jp?, variant?, ttl }.'],
      ['variant', "'amber' | 'mint' | 'emergency'", "'amber'", 'Toast tone.'],
      ['ttl', 'number', '—', 'Time to live in ms; 0 pins the toast.'],
      ['onDismiss', '(id: string) => void', '—', 'Fired on timeout dismissal.'],
    ],
    variants: [
      {
        title: 'Toast stack',
        node: () =>
          h(Box, { width: 64 },
            h(ToastStack, {
              toasts: [
                { id: 't1', message: 'SYNC EXCEEDS 400%', jp: '非常事態', variant: 'emergency', ttl: 0 },
                { id: 't2', message: 'RELAY EAST DEGRADED', jp: '低下', variant: 'amber', ttl: 0 },
                { id: 't3', message: 'LINK 03 RESTORED', jp: '復旧', variant: 'mint', ttl: 0 },
              ],
              onDismiss: () => {},
            })),
      },
    ],
  },
  {
    name: 'Tooltip',
    description:
      'Hover-free: the hint renders as a StatusHint line under the trigger (defaultOpen).',
    snippet: `<Tooltip>
  <TooltipTrigger>◆ RELAY-2</TooltipTrigger>
  <TooltipContent>Uplink 2 Gb/s · fibre</TooltipContent>
</Tooltip>`,
    props: [
      ['defaultOpen / open', 'boolean', 'true', 'Hint visibility (hover equivalent).'],
      ['delay', 'number', '300', 'Hover delay of the original; accepted for parity.'],
      ['TooltipContent.side', "'top' | 'bottom' | 'left' | 'right'", '—', 'Original placement; CLI always hints below.'],
      ['TooltipContent.type', "'label' | 'description'", "'description'", 'Names or describes the trigger.'],
    ],
    variants: [
      {
        title: 'Trigger with hint',
        node: () =>
          h(Tooltip, null,
            h(TooltipTrigger, null, '◆ RELAY-2'),
            h(TooltipContent, null, 'Uplink 2 Gb/s · fibre')),
      },
    ],
  },
  {
    name: 'Emergency',
    description:
      'Fullscreen alert: a wall of tiles ignites, the dock shows code and message. Esc / ACKNOWLEDGE dismisses.',
    animated: true,
    snippet: `<Emergency open={emg} onOpenChange={setEmg}
  label="EMERGENCY" code="K4-ALM-0712"
  message="Pattern blue confirmed. All units to battle stations."
  dismissible />`,
    props: [
      ['open', 'boolean', '—', 'Show the takeover.'],
      ['onOpenChange', '(open: boolean) => void', '—', 'Esc / ACKNOWLEDGE when dismissible.'],
      ['label / code / message', 'string', '—', 'Wall word, incident code, operator note.'],
      ['from', "'scatter' | 'right' | 'left' | 'center'", "'scatter'", 'How the wall fills.'],
      ['pulse', "'strobe' | 'steady' | 'breathe' | 'blink'", '—', 'What the filled wall does.'],
      ['igniteMs', 'number', '—', 'Wall fill time, ms.'],
      ['width / height', 'number', 'terminal', 'Wall size in cells.'],
    ],
    variants: [
      {
        title: 'Ignited wall',
        settle: 2200,
        node: () =>
          h(Emergency, {
            open: true,
            onOpenChange: () => {},
            label: 'EMERGENCY',
            code: 'K4-ALM-0712',
            message: 'Pattern blue confirmed. All units to battle stations.',
            dismissible: true,
            from: 'center',
            pulse: 'steady',
            igniteMs: 1500,
            width: 56,
            height: 14,
          }),
      },
    ],
  },
  {
    name: 'EmergencyHex',
    description: '⬡ hex tile with a severity word across the middle; ignite flashes once.',
    snippet: `<EmergencyHex word="ALERT" tone="red" ignite />
<EmergencyHex word="IDLE" tone="grey" decorative />`,
    props: [
      ['word', 'string', '—', 'Word across the middle.'],
      ['tone', "'red' | 'amber' | 'grey'", "'red'", 'Tile color.'],
      ['lit', 'boolean', 'false', 'Filled tile instead of a contour.'],
      ['ignite', 'boolean', 'false', 'One flash on mount, then settles.'],
      ['size', 'number', '—', 'Width in characters.'],
      ['decorative', 'boolean', 'false', 'Wall tiles carry no name of their own.'],
    ],
    variants: [
      {
        title: 'Severity tones',
        settle: 700,
        node: () =>
          h(Box, { gap: 3 },
            h(EmergencyHex, { word: 'ALERT', tone: 'red', ignite: true }),
            h(EmergencyHex, { word: 'WARN', tone: 'amber' }),
            h(EmergencyHex, { word: 'IDLE', tone: 'grey', decorative: true })),
      },
    ],
  },
];

export const navigationDemos = [
  {
    name: 'Accordion',
    description: 'Enter expands a panel; the focused trigger carries a focus frame.',
    snippet: `<Accordion defaultValue={['log']}>
  <AccordionItem value="log" label="INCIDENT LOG 取調">
    <Text>12:04 K4-ALM-0712 acknowledged.</Text>
  </AccordionItem>
</Accordion>`,
    props: [
      ['value / defaultValue', 'string[]', '—', 'Controlled / initial open values.'],
      ['multiple', 'boolean', 'false', 'Allow several open panels.'],
      ['onValueChange', '(value: string[]) => void', '—', 'Change callback.'],
      ['AccordionItem.value / label', 'string / ReactNode', '—', 'Panel id and trigger text.'],
    ],
    variants: [
      {
        title: 'Incident log',
        node: () =>
          h(Accordion, { defaultValue: ['log'] },
            h(AccordionItem, { value: 'log', label: 'INCIDENT LOG 取調' },
              h(Text, null, '12:04 K4-ALM-0712 acknowledged. Relay east degraded.')),
            h(AccordionItem, { value: 'cfg', label: 'CONFIG 設定' },
              h(Text, null, 'threshold ±22° · beat 500ms · palette original'))),
      },
    ],
  },
  {
    name: 'Collapsible',
    description: 'Trigger + Enter toggles a single region.',
    snippet: `<Collapsible label="RAW DUMP 生データ" defaultOpen>
  <Text>0x7F9C dmactl sync_tab rdbuf irq_mask</Text>
</Collapsible>`,
    props: [
      ['open / defaultOpen', 'boolean', 'false', 'Controlled / initial state.'],
      ['onOpenChange', '(open: boolean) => void', '—', 'Change callback.'],
      ['label', 'ReactNode', '—', 'Trigger text.'],
      ['disabled', 'boolean', 'false', 'Mute the trigger.'],
    ],
    variants: [
      {
        title: 'Open and closed',
        node: () =>
          h(Box, { flexDirection: 'column' },
            h(Collapsible, { label: 'RAW DUMP 生データ', defaultOpen: true },
              h(Text, null, '0x7F9C dmactl sync_tab rdbuf irq_mask')),
            h(Collapsible, { label: 'CORE DUMP 保存', defaultOpen: false },
              h(Text, null, '…'))),
      },
    ],
  },
  {
    name: 'Tabs',
    description: 'Tab bar with panels; arrows move between tabs, disabled tabs are skipped.',
    snippet: `<Tabs
  defaultValue="a"
  options={[
    { value: 'a', label: 'ALPHA', content: <Text>Channel alpha nominal.</Text> },
    { value: 'c', label: 'GAMMA', content: <Text>Offline.</Text>, disabled: true },
  ]}
/>`,
    props: [
      ['options', 'TabsOption[]', '—', '{ value, label, content, disabled? }.'],
      ['value / defaultValue', 'string', '—', 'Controlled / initial active tab.'],
      ['onValueChange', '(value: string) => void', '—', 'Change callback.'],
      ['disabled', 'boolean', 'false', 'Disable the whole control.'],
    ],
    variants: [
      {
        title: 'Channel tabs',
        node: () =>
          h(Tabs, {
            defaultValue: 'a',
            options: [
              { value: 'a', label: 'ALPHA', content: h(Text, null, 'Channel alpha telemetry nominal.') },
              { value: 'b', label: 'BETA', content: h(Text, null, 'Channel beta: phase drift +14°.') },
              { value: 'c', label: 'GAMMA', content: h(Text, null, 'Channel gamma offline.'), disabled: true },
            ],
          }),
      },
    ],
  },
];
