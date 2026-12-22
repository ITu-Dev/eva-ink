# eva-ink — Design & Architecture

How the ink port of EVA-UI (ff.bio) is put together, and the rules that keep it consistent.

## Architecture in two sentences

eva-ink is a set of React components for [ink](https://github.com/vadimdemedes/ink) that mirror the API and look of the 42 EVA-UI components. Rendering uses only `Box`/`Text` and character graphics (box-drawing, braille, block characters). All motion from the original (CSS animations, rAF, canvas) is replaced by a **single 500 ms beat timer** and re-renders. Theming happens through React context instead of CSS variables.

## Package layout

```
src/
  index.ts            # public re-export: themes, primitives, all components
  theme/
    tokens.ts         # palettes (truecolor + ANSI-16 + mono layers), themes
    ThemeProvider.tsx # theme context + reducedMotion flag
    useTheme.ts
  core/
    beat.ts           # the 500 ms beat: useBeat(), useTick(), shared timer
    focus.ts          # focus contract: FocusScope, useEvaFocus
    shell.tsx         # <EvaShell>: ThemeProvider + Esc/status-line handling
  primitives/
    Frame.tsx         # box-drawing frames (single/double/hazard/chamfered)
    HazardRow.tsx     # ╱╱╱ or ▓░ stripe row
    KeyButton.tsx     # focusable key button: base of Button/Tabs/segments
    BrailleCanvas.tsx # 2×4-dot raster per character → string[]
    SevenSeg.tsx      # 3×5 seven-segment digits
    StatusHint.tsx    # status hint line (Tooltip replacement)
  sync/
    model.ts          # useSyncModel: port of the original sync model
  components/
    <ComponentName>/  # index.tsx + index.test.tsx
examples/
  command-center.tsx  # demo console with all components
```

## Conventions and porting rules

- Components are `PascalCase`, named after the original API (`Button`, `AlertFlash`, `HexField`, …).
- Props keep the original names and defaults. The original's `data-*` attributes (`data-variant`, `data-tone`, `data-power`) become plain props without the prefix (`variant`, `tone`, `power`) — there is nowhere for data attributes to live in a terminal.
- Pixel heights translate to rows: `round(height / 16)`.
- Typography from the original maps to terminal idioms: ALL CAPS with space tracking (`E X E C U T E`) for headings, Japanese glosses (`操作釦`) as-is, right-aligned monospaced data.

### Explicit non-goals (fixed, do not revive)

- **WebAudio SFX** → optional `\a` (bell) on alert components via `bell?: boolean`, off by default; no audio synthesis.
- **WebGPU bloom** → not ported; "glow" = bold + bright color.
- **Web fonts** → replaced by case, space tracking, and frames.
- **Hover** → focus + `StatusHint`.
- **`three`** → excluded unconditionally; `TopoMap` renders top-down ASCII contour lines over an elevation field (`"flat"`, `number[][]`, `(x, z) => number`, `{ type: "grid" }`, `{ type: "custom" }` surfaces; `geo`/`heightmap`/`tiles` are unsupported).

## Theming

`theme/tokens.ts` defines the palette:

```ts
interface EvaPalette {
  bg: string; surface: string; accent: string; ink: string;
  muted: string; mint: string; alert: string; alertLift: string;
  blue: string;
}
```

- Themes: `original` (default), `original-light`, `mono`.
- Each theme resolves to one of three **color layers**: `truecolor` (full hex palette), `ansi` (ANSI-16 fallback), `mono` (white/gray/black, accents via bold/inverse).
- The layer is auto-detected from terminal color support; override with `EVA_INK_COLOR=truecolor|ansi|mono`.
- `NO_COLOR=1` / `FORCE_COLOR=0` force the mono layer and reduced motion.
- `ThemeProvider` puts into context: the active palette, `beatMs`, and `reducedMotion` (env `EVA_INK_REDUCED_MOTION=1` or the NO_COLOR family).
- Components take color **only** from `useTheme()` — no literal colors in component code (enforced by a contract test).

## Primitives

| Primitive | Contract |
|---|---|
| `Frame` | `borderStyle: 'single'\|'double'\|'bold'`, `tone: 'accent'\|'muted'\|'alert'`, `corners: 'square'\|'chamfer'` (chamfer = `╱╲`), `hazard?: boolean` (bottom `▓░` row). Uses native ink borders where possible; chamfers/hazard are drawn by hand. |
| `HazardRow` | `width`, `tone` → `╱╱╱` / `▓░` row in the alert color. |
| `KeyButton` | Base focusable control: `label`, `onClick`, `disabled`; `Enter`/`Space` activate. Visual: `[ LABEL ]`, focus = inversion/accent frame, disabled = muted. |
| `BrailleCanvas` | Pure function `renderBraille(width, height, points\|fn) → string[]` plus a component wrapper. Basis of waveform/scope/charts/topo. 1 character = 2×4 dots. |
| `SevenSeg` | Port of the original seven-segment digits: same `DIGIT_MAP` bitmask, 3×5 render with `─`/`═` and `│`/`║`; empty segment = space/dim. |
| `StatusHint` | Hint line under a control or in the shell status bar. Replaces Tooltip. |

## Focus contract

The original got focus from DOM primitives; ink gives `useFocus`/`useFocusManager`. One contract for every interactive component:

- **Tab / Shift+Tab** — next/previous focusable element (ink standard).
- **← → ↑ ↓** — navigation / value change inside the focused control (Radio, Select, Slider, Tabs, SegmentedControl, Checkbox/Toggle lists).
- **Enter / Space** — activate / select / toggle.
- **Esc** — close (Dialog, AlertDialog, Popover, expanded Select); in the shell, return focus to the trigger.
- The focused element is always visually distinct: accent frame/inversion plus a `StatusHint` with available keys.
- Overlay components (Dialog / AlertDialog / Popover / Emergency) hold a `FocusScope`: while the layer is open, the background is not focusable.
- ink has no `autoFocus` for arbitrary elements — focus is set programmatically via `stdin.write('\t')`.

## Beat and animation

- One module-level `setInterval(500)` (the "beat", from the original's `--eu-beat: 500ms`) with subscribers; `useBeat()` → beat number; `useTick(ms)` → derived intervals (250 ms half-beat for strobes, 1000 ms for countdowns).
- Components animate **only** through the beat: character frame tables (connectors `═>`/`═╪`), phase shifts for braille waves (phase is a function of the beat number), blink = `beat % 2`.
- `paused` / `reducedMotion` drop the subscription: static frame, and the timer stops when it has no subscribers (`unref()` so the CLI process can exit).
- Default re-render cadence is 2 Hz (4 Hz for the half-beat) — nothing in the package ticks faster.

## Sync model

`src/sync/model.ts` is a near-literal port of the original `sync/model.ts`: `SyncScenario`/`Alert`/`State`/`Channel`/`Reading` types, `useSyncModel(channels, options)`, offset easing, state hysteresis, offset history. Substitutions: `requestAnimationFrame` → the 500 ms beat; `performance.now()` kept; IntersectionObserver (offscreen pause) dropped — nothing is offscreen in a terminal; SVG attribute writers become braille/block re-renders. All six sync components (scope, phase-plot, offset-strips, stat-tile, status-plate, sync-block) consume one model.

## Testing

- **ink-testing-library + vitest**: `render(<X/>)` → `lastFrame()`, frame snapshots per component across themes and color layers.
- Timers: `vi.useFakeTimers()` + `advanceTimersByTime(500)` make animation frames deterministic.
- Keyboard: `stdin.write('\t')`, `'\r'`, arrows — every interactive component has a focus-contract test.
- Theme contract: no `lastFrame()` in the mono layer contains truecolor sequences.

## Notable substitutions

- **Tooltip** — hover is impossible: `Tooltip`/`TooltipTrigger`/`TooltipContent` keep the compound API but render a `StatusHint` line; `delay`/`sideOffset` are accepted and ignored.
- **LogicFlow** (original `flow`) — no pan/zoom/drag: the viewport scrolls with arrows, `g` jumps to start. Intrusions run through `useEvaFlowIntrusion` (deterministic `planEvaFlowIntrusion`).
- **SystemMap** — triad/clusters/ring layouts ported verbatim, rendering is characters. Helpers `systemMapTriad`, `systemMapKubernetes`, `systemMapFleet`, `systemMapFail`, `useSystemMapCascade` are in place.
