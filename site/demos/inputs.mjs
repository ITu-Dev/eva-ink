// Демо-фикстуры категории Inputs: данные + фабрики кадров.
import React from 'react';
import { Box, Text } from 'ink';
import {
  Button,
  Checkbox,
  Input,
  Textarea,
  Radio,
  SegmentedControl,
  Select,
  Slider,
  Switch,
  ToggleGroup,
} from '../../dist/index.js';

const h = React.createElement;

export const demos = [
  {
    name: 'Button',
    description:
      'Key button rendered as [ LABEL ]. Inverted on focus, activated with Enter/Space.',
    snippet: `<Button variant="primary" label="EXECUTE" onClick={() => {}} />
<Button variant="emergency" label="PURGE" onClick={purge} />`,
    props: [
      ['variant', "'primary' | 'secondary' | 'nominal' | 'emergency' | 'monolith'", "'primary'", 'Visual variant.'],
      ['label', 'string', '—', 'Button caption (alternative to children).'],
      ['disabled', 'boolean', 'false', 'Disable interaction.'],
      ['autoFocus', 'boolean', 'false', 'Grab focus on mount.'],
      ['onClick', '() => void', '—', 'Fired on Enter/Space.'],
    ],
    variants: [
      {
        title: 'Variants',
        node: () =>
          h(Box, { gap: 2 },
            h(Button, { variant: 'primary', label: 'EXECUTE', onClick: () => {} }),
            h(Button, { variant: 'secondary', label: 'ARM', onClick: () => {} }),
            h(Button, { variant: 'nominal', label: 'HOLD', onClick: () => {} }),
            h(Button, { variant: 'emergency', label: 'PURGE', onClick: () => {} }),
            h(Button, { variant: 'monolith', label: 'SEAL', onClick: () => {} })),
      },
      {
        title: 'Disabled',
        node: () =>
          h(Box, { gap: 2 },
            h(Button, { variant: 'primary', label: 'EXECUTE', disabled: true, onClick: () => {} }),
            h(Button, { variant: 'emergency', label: 'PURGE', disabled: true, onClick: () => {} })),
      },
    ],
  },
  {
    name: 'Checkbox',
    description: '[x] toggle list. Arrow keys move inside the group, Space toggles.',
    snippet: `<Checkbox
  defaultValue={['ack']}
  options={[
    { value: 'ack', label: 'Acknowledge pattern' },
    { value: 'arm', label: 'Arm intercept' },
  ]}
/>`,
    props: [
      ['options', 'CheckboxOption[]', '—', 'Rows: { value, label, disabled? }.'],
      ['value / defaultValue', 'string[]', '—', 'Controlled / initial checked values.'],
      ['onValueChange', '(value: string[]) => void', '—', 'Change callback.'],
      ['disabled', 'boolean', 'false', 'Disable the whole group.'],
    ],
    variants: [
      {
        title: 'Group',
        node: () =>
          h(Checkbox, {
            defaultValue: ['ack'],
            options: [
              { value: 'ack', label: 'Acknowledge pattern' },
              { value: 'arm', label: 'Arm intercept' },
              { value: 'log', label: 'Log telemetry', disabled: true },
            ],
          }),
      },
    ],
  },
  {
    name: 'Input',
    description:
      'Single-line text entry (ink-text-input). Ctrl+U clears, Esc blurs, Enter submits.',
    snippet: `<Input placeholder="OPERATOR CALL SIGN 符號" />
<Input defaultValue="IKARI-S" onSubmit={deploy} />`,
    props: [
      ['value / defaultValue', 'string', '—', 'Controlled / initial text.'],
      ['placeholder', 'string', '—', 'Placeholder of the empty field.'],
      ['onValueChange', '(value: string) => void', '—', 'Keystroke callback.'],
      ['onSubmit', '(value: string) => void', '—', 'Fired on Enter.'],
      ['disabled / autoFocus', 'boolean', 'false', 'Mute the field / grab focus.'],
    ],
    variants: [
      {
        title: 'Empty and filled',
        node: () =>
          h(Box, { flexDirection: 'column', width: 60 },
            h(Input, { placeholder: 'OPERATOR CALL SIGN 符號' }),
            h(Input, { defaultValue: 'IKARI-SHINJI' })),
      },
    ],
  },
  {
    name: 'Textarea',
    description: 'Multi-line text entry — Input with a rows budget.',
    snippet: `<Textarea placeholder="SORTIE NOTES 記録" rows={3} />`,
    props: [
      ['rows', 'number', '3', 'Height of the area in rows.'],
      ['(rest)', 'InputProps', '—', 'Same contract as Input.'],
    ],
    variants: [
      {
        title: 'Sortie notes',
        node: () =>
          h(Box, { width: 60 },
            h(Textarea, {
              placeholder: 'SORTIE NOTES 記録',
              rows: 3,
              defaultValue: 'EVA-01 launch 12:04. Umbilical cable nominal.',
            })),
      },
    ],
  },
  {
    name: 'Radio',
    description: '(●) single-choice list, arrow-navigable like Checkbox.',
    snippet: `<Radio
  defaultValue="b"
  options={[
    { value: 'a', label: 'Entry plug A' },
    { value: 'b', label: 'Entry plug B' },
  ]}
/>`,
    props: [
      ['options', 'RadioOption[]', '—', 'Rows: { value, label, disabled? }.'],
      ['value / defaultValue', 'string', '—', 'Controlled / initial selection.'],
      ['onValueChange', '(value: string | null) => void', '—', 'Change callback.'],
      ['disabled', 'boolean', 'false', 'Disable the whole group.'],
    ],
    variants: [
      {
        title: 'Entry plugs',
        node: () =>
          h(Radio, {
            defaultValue: 'b',
            options: [
              { value: 'a', label: 'Entry plug A' },
              { value: 'b', label: 'Entry plug B' },
              { value: 'c', label: 'Entry plug C' },
            ],
          }),
      },
    ],
  },
  {
    name: 'SegmentedControl',
    description: 'Segment row; the active segment is inverted. Arrows switch segments.',
    snippet: `<SegmentedControl
  defaultValue="grid"
  options={[
    { value: 'list', label: 'LIST' },
    { value: 'grid', label: 'GRID' },
    { value: 'raw', label: 'RAW' },
  ]}
/>`,
    props: [
      ['options', 'SegmentedControlOption[]', '—', 'Segments: { value, label, tone? }.'],
      ['value / defaultValue', 'string', '—', 'Controlled / initial active segment.'],
      ['tone', "'default' | 'mint' | 'alert'", "'default'", 'Tone of the active segment.'],
      ['onValueChange', '(value: string | null) => void', '—', 'Change callback.'],
    ],
    variants: [
      {
        title: 'View switch',
        node: () =>
          h(SegmentedControl, {
            defaultValue: 'grid',
            options: [
              { value: 'list', label: 'LIST' },
              { value: 'grid', label: 'GRID' },
              { value: 'raw', label: 'RAW' },
            ],
          }),
      },
      {
        title: 'Toned',
        node: () =>
          h(SegmentedControl, {
            defaultValue: 'lock',
            tone: 'alert',
            options: [
              { value: 'track', label: 'TRACK' },
              { value: 'lock', label: 'LOCK' },
              { value: 'fire', label: 'FIRE' },
            ],
          }),
      },
    ],
  },
  {
    name: 'Select',
    description: 'Dropdown list with arrow navigation; Enter opens and confirms.',
    snippet: `<Select
  placeholder="TARGET LOCK 目標"
  defaultValue="sachiel"
  options={[
    { value: 'sachiel', label: 'SACHIEL' },
    { value: 'shamshel', label: 'SHAMSHEL' },
  ]}
/>`,
    props: [
      ['options', 'SelectOption[]', '—', 'Options: { value, label, disabled? }.'],
      ['value / defaultValue', 'string | null', '—', 'Controlled / initial selection.'],
      ['placeholder', 'string', '—', 'Trigger text while nothing is selected.'],
      ['onValueChange', '(value: string | null) => void', '—', 'Change callback.'],
    ],
    variants: [
      {
        title: 'Target lock',
        node: () =>
          h(Select, {
            placeholder: 'TARGET LOCK 目標',
            defaultValue: 'sachiel',
            options: [
              { value: 'sachiel', label: 'SACHIEL' },
              { value: 'shamshel', label: 'SHAMSHEL' },
              { value: 'ramiel', label: 'RAMIEL' },
            ],
          }),
      },
    ],
  },
  {
    name: 'Slider',
    description: '████── track. ←/→ move by step; a number or a [min, max] range value.',
    snippet: `const [gain, setGain] = useState(35);
<Slider value={gain} onValueChange={setGain}
  min={0} max={100} step={5} label="GAIN" width={24} />`,
    props: [
      ['value / defaultValue', 'number | [number, number]', '—', 'Point or range value.'],
      ['min / max / step', 'number', '0 / 100 / 1', 'Track bounds and arrow step.'],
      ['label', 'string', '—', 'Caption left of the track.'],
      ['width', 'number', '—', 'Track width in cells.'],
      ['onValueChange', '(value) => void', '—', 'Change callback.'],
    ],
    variants: [
      {
        title: 'Point value',
        node: () => h(Slider, { defaultValue: 35, min: 0, max: 100, step: 5, label: 'GAIN', width: 24 }),
      },
      {
        title: 'Range value',
        node: () =>
          h(Slider, { defaultValue: [20, 74], min: 0, max: 100, step: 2, label: 'BAND', width: 24 }),
      },
    ],
  },
  {
    name: 'Switch',
    description: 'Binary toggle switch. Enter/Space flips it.',
    snippet: `<Switch defaultChecked onCheckedChange={setArmed} />`,
    props: [
      ['checked / defaultChecked', 'boolean', '—', 'Controlled / initial state.'],
      ['onCheckedChange', '(checked: boolean) => void', '—', 'Change callback.'],
      ['disabled / autoFocus', 'boolean', 'false', 'Mute / focus on mount.'],
    ],
    variants: [
      {
        title: 'On and off',
        node: () =>
          h(Box, { gap: 4 },
            h(Switch, { defaultChecked: true }),
            h(Switch, { defaultChecked: false }),
            h(Switch, { defaultChecked: true, disabled: true })),
      },
    ],
  },
  {
    name: 'ToggleGroup',
    description: 'Group of toggles; single or multiple pressed values.',
    snippet: `<ToggleGroup
  multiple
  defaultValue={['bold']}
  options={[
    { value: 'bold', label: 'B' },
    { value: 'dim', label: 'D' },
    { value: 'inv', label: 'I' },
  ]}
/>`,
    props: [
      ['options', 'ToggleGroupOption[]', '—', 'Toggles: { value, label, disabled? }.'],
      ['multiple', 'boolean', 'false', 'Allow several pressed toggles.'],
      ['value / defaultValue', 'string[]', '—', 'Controlled / initial pressed values.'],
      ['onValueChange', '(value: string[]) => void', '—', 'Change callback.'],
    ],
    variants: [
      {
        title: 'Format toggles',
        node: () =>
          h(ToggleGroup, {
            multiple: true,
            defaultValue: ['bold'],
            options: [
              { value: 'bold', label: 'B' },
              { value: 'dim', label: 'D' },
              { value: 'inv', label: 'I' },
            ],
          }),
      },
    ],
  },
];
