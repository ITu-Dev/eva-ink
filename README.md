```
 ╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   ███████╗██╗   ██╗ █████╗     ██╗███╗   ██╗██╗  ██╗      ║
║   ██╔════╝██║   ██║██╔══██╗    ██║████╗  ██║██║ ██╔╝      ║
║   █████╗  ██║   ██║███████║    ██║██╔██╗ ██║█████╔╝       ║
║   ██╔══╝  ╚██╗ ██╔╝██╔══██║    ██║██║╚██╗██║██╔═██╗       ║
║   ███████╗ ╚████╔╝ ██║  ██║    ██║██║ ╚████║██║  ██╗      ║
║   ╚══════╝  ╚═══╝  ╚═╝  ╚═╝    ╚═╝╚═╝  ╚═══╝╚═╝  ╚═╝      ║
║                                                           ║
║        NERV-STYLE TERMINAL UI KIT FOR INK        指令所    ║
╚═══════════════════════════════════════════════════════════╝
 ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
```

# eva-ink

[![npm version](https://img.shields.io/npm/v/eva-ink)](https://www.npmjs.com/package/eva-ink)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![tests](https://img.shields.io/badge/tests-vitest-brightgreen)](#development)
[![live component catalog](https://img.shields.io/badge/demo-live%20catalog-orange)](https://itu-dev.github.io/eva-ink/)

## What is it

**eva-ink** is a terminal UI kit for [ink](https://github.com/vadimdemedes/ink) (React for CLIs) in the style of NERV / MAGI interfaces inspired by Neon Genesis Evangelion: box-drawing frames with chamfered corners and hazard stripes, braille oscilloscopes, seven-segment countdowns, alert strobes, and Japanese glosses — all rendered with nothing but `Box`, `Text`, and character graphics.

**Live demo — component catalog with rendered frames in all themes: [itu-dev.github.io/eva-ink](https://itu-dev.github.io/eva-ink/)**

## Features

- **42 components** — a faithful port of the EVA-UI (ff.bio) component API: same prop names, same defaults, `data-*` attributes become plain props (`data-variant` → `variant`).
- **3+ themes** — `original`, `original-light`, `mono`, each with truecolor / ANSI-16 / mono color layers, auto-detected from your terminal.
- **Focus & keyboard contract** — `Tab` between controls, arrows inside them, `Enter`/`Space` to activate, `Esc` to close; overlays trap focus with `FocusScope`.
- **Sync model** — `useSyncModel` drives scope / phase-plot / offset-strips from one channel state machine with easing and hysteresis.
- **Beat animations** — every animation runs on a single shared 500 ms beat timer (`useBeat`, `useTick`), `unref`'d so your process exits cleanly.
- **Braille graphics** — a 2×4-dot-per-cell raster (`BrailleCanvas`) powers waveforms, scopes, charts, and topographic contour maps.

## Quickstart

```bash
npm install eva-ink ink react
```

```tsx
import React from 'react';
import { render } from 'ink';
import { EvaShell, Button, StatTile } from 'eva-ink';

function App() {
  return (
    <EvaShell title="NERV" gloss="指令所">
      <StatTile label="SYNC RATE" labelJp="同期率" value="41.3%" tone="ok" />
      <Button variant="primary" label="EXECUTE" onClick={() => process.exit(0)} />
    </EvaShell>
  );
}

render(<App />);
```

`ink >= 4` and `react >= 18` are peer dependencies. The only runtime dependency is `ink-text-input`.

## Themes

| Theme | Look |
|---|---|
| `original` (default) | Dark NERV console: amber accent, mint, alert red |
| `original-light` | Light-paper variant of the same palette |
| `mono` | Monochrome: white/gray/black, accents via bold + inverse |

Every theme resolves to one of three **color layers**:

- `truecolor` — full hex palette;
- `ansi` — ANSI-16 fallback (`yellow`, `green`, `red`, …);
- `mono` — forced when the terminal has no color.

The layer is auto-detected from `COLORTERM` / color support. Override with `EVA_INK_COLOR=truecolor|ansi|mono`. `NO_COLOR=1` or `FORCE_COLOR=0` force the mono layer and reduced motion. Set `EVA_INK_REDUCED_MOTION=1` for a static frame at any time. Components read color **only** from `useTheme()` — there are no literal colors in component code.

## Component gallery

### Inputs

| Component | Description |
|---|---|
| `Button` | `[ LABEL ]` key button, inverted on focus |
| `Checkbox` | `[x]` toggle, arrow-navigable groups |
| `Input` / `Textarea` | Text entry (ink-text-input), `Ctrl+U`/`Esc` to clear |
| `Radio` | `(●)` option, arrow-navigable groups |
| `SegmentedControl` | Segment row, active segment inverted |
| `Select` | Dropdown list with arrow navigation |
| `Slider` | `████──` track, `←`/`→` with step |
| `Switch` | Toggle switch |
| `ToggleGroup` | Group of toggles |

### Display

| Component | Description |
|---|---|
| `Alert` | Banner with Japanese gloss |
| `AlertFlash` | Scrolling alert word with beat-driven strobe |
| `Badge` | Tag plate |
| `Card` | Framed container, chamber voting |
| `Countdown` | Seven-segment digits, `power` prop recolors |
| `LevelBars` | Block-character column levels |
| `Meter` | Scale with zones and markers |
| `Progress` | `█` bar, indeterminate runner at `value={null}` |
| `StatTile` | Key–value status tile |
| `StatusPlate` | Toned status plate |
| `Table` | Table with right-aligned tabular numbers |
| `AreaChart` | Braille curves, symbol axes |
| `BarChart` | `█▇` columns with energy-plate base |
| `LineChart` | Braille curves with legend |

### Overlay

| Component | Description |
|---|---|
| `Dialog` | Layer + `FocusScope`, focus return on close |
| `AlertDialog` | Confirmation layer + `FocusScope`, `Esc` |
| `Popover` | Anchored panel + `FocusScope` |
| `Toast` / `ToastStack` | Corner column, beat-driven timeouts |
| `Tooltip` | Hover-free: renders a `StatusHint` line under the trigger |
| `Emergency` | Fullscreen alert tile grid |
| `EmergencyHex` | `⬡` contour with severity level |

### Navigation

| Component | Description |
|---|---|
| `Accordion` | `Enter` to expand, focus frame |
| `Collapsible` | Trigger + `Enter` |
| `Tabs` | Tab bar with panels |

### Telemetry

| Component | Description |
|---|---|
| `Connectors` | `═>`/`═╪` frames switching on beats |
| `HexField` | `⬡` character grid, operation/breach/spread modes |
| `LogicFlow` | React Flow → ASCII register-stack graph; arrows scroll the viewport, `g` jumps to start |
| `OffsetStrips` | Braille offset-history strips |
| `PhasePlot` | Offset leads from the sync model |
| `Scope` | Braille oscilloscope on the sync model |
| `SystemMap` | SVG → box-drawing plates and bars; triad/clusters/ring layouts |
| `TopoMap` | three.js → ASCII contour lines over an elevation field (braille) |
| `Waveform` | Braille signal/offset tubes |

On top of the 42 there is `SyncBlock` — a composite (scope + phase-plot + strips + readouts on one sync model) that is a page-level composition in the original rather than a standalone component.

## Limitations

- **No mouse, no hover** — keyboard only; hover affordances become focus + `StatusHint` lines.
- **Character graphics only** — all rendering is `Box`/`Text` with box-drawing, braille, and block characters; no images, no canvas.
- Animation cadence is the 500 ms beat (2 Hz re-render, 4 Hz for half-beat strobes) — no faster timers exist in the package.
- Not ported from the original by design: WebAudio SFX (optional `\a` bell instead), WebGPU bloom (glow = bold + bright color), web fonts (replaced by caps, space tracking, and frames), `three` (TopoMap renders top-down ASCII contours; `geo`/`heightmap`/`tiles` surfaces are unsupported).

## Examples

```bash
npx tsx examples/command-center.tsx
```

A NERV command console with all 42 components. Keys: `1–8` pages, `[` `]` to cycle, `Tab` between controls, arrows/`Enter`/`Esc` per the focus contract, `q` to quit. FLOW page: `i` starts an intrusion, `p` resets. SYSTEM page: `!` triggers a fullscreen alert.

## Development

```bash
npm install
npm run build      # tsup: esm + cjs + dts
npm test           # vitest + ink-testing-library
npm run typecheck  # tsc --noEmit
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/DESIGN.md](docs/DESIGN.md).

## Credits & Disclaimer

Design inspired by **EVA-UI** ([ff.bio](https://ff.bio)) and the NERV / MAGI interfaces from **Neon Genesis Evangelion**. This is an original MIT-licensed implementation for the terminal. This project is **not affiliated with, endorsed by, or connected to** ff.bio, Khara, Gainax, or any Evangelion rights holder. Evangelion and all related trademarks belong to their respective owners.

## License

[MIT](LICENSE)
