# AGENTS.md — eva-ink

Guidance for AI coding agents working in this repository.

## What this is

eva-ink is a terminal UI kit for [ink](https://github.com/vadimdemedes/ink) (React for CLIs): a port of the 42 EVA-UI components to the terminal in the NERV/MAGI style. Rendering is `Box`/`Text` and character graphics only (box-drawing, braille, block characters). React 18+ / ink 4+ are peer dependencies; the single runtime dependency is `ink-text-input`.

## Repository map

```
src/
  index.ts            # public re-export: themes, primitives, all components
  theme/
    tokens.ts         # palettes (truecolor + ANSI-16 + mono layers), themes
    ThemeProvider.tsx # theme context + reducedMotion flag
    useTheme.ts       # the ONLY source of color for components
  core/
    beat.ts           # the shared 500 ms beat: useBeat(), useTick()
    focus.ts          # focus contract: FocusScope, useEvaFocus
    shell.tsx         # <EvaShell>: ThemeProvider + Esc/status-line handling
  primitives/
    Frame.tsx         # box-drawing frames (single/double/hazard/chamfered)
    HazardRow.tsx     # ╱╱╱ / ▓░ stripe row
    KeyButton.tsx     # base focusable control ([ LABEL ], Enter/Space)
    BrailleCanvas.tsx # 2×4-dot raster per character → string[]
    SevenSeg.tsx      # seven-segment digits
    StatusHint.tsx    # hint line (Tooltip replacement)
  sync/
    model.ts          # useSyncModel: channel state machine, easing, hysteresis
  components/
    <ComponentName>/  # index.tsx + index.test.tsx — one folder per component
examples/
  command-center.tsx  # demo console with all components (npx tsx ...)
site/                 # catalog site builder: node site/build.mjs → docs/ (not the package)
docs/DESIGN.md        # architecture and porting rules — read before big changes
docs/index.html       # generated component catalog for GitHub Pages — do not edit by hand
```

## Commands

```bash
npm install
npm run build      # tsup: esm + cjs + dts
npm test           # vitest + ink-testing-library
npm run typecheck  # tsc --noEmit
```

Run `npm test` and `npm run typecheck` before considering any change done.

## Conventions

- Components are `PascalCase`, named after the original EVA-UI API (`Button`, `AlertFlash`, `HexField`, …).
- Props keep the original names and defaults. The original's `data-*` attributes become plain props without the prefix (`data-variant` → `variant`, `data-tone` → `tone`, `data-power` → `power`).
- Every component lives in `src/components/<Name>/` and MUST ship with its spec next to it: `index.tsx` + `index.test.tsx` (ink-testing-library + vitest).
- Colors come ONLY from `useTheme()` / theme tokens. No literal color strings in component code — a contract test enforces this.
- Themes: `original` (default), `original-light`, `mono`. Each resolves to a color layer: `truecolor`, `ansi` (ANSI-16), or `mono` (auto-detected; override with `EVA_INK_COLOR`, `NO_COLOR`, `FORCE_COLOR`).
- Animations run ONLY on the shared 500 ms beat (`useBeat`, `useTick`): character frame tables, `phase = f(beat)`, `blink = beat % 2`. Never introduce `setInterval`/`setTimeout`/rAF in components. Default cadence is 2 Hz (4 Hz half-beat strobes) — nothing ticks faster.
- Focus contract: `Tab`/`Shift+Tab` between controls, arrows inside them, `Enter`/`Space` to activate, `Esc` to close. Overlays (Dialog, AlertDialog, Popover, Emergency) hold a `FocusScope`. The focused element is always visually distinct plus a `StatusHint`.
- Pixel heights from the original translate to rows: `round(height / 16)`.
- Typography: ALL CAPS with space tracking for headings, Japanese glosses as-is, right-aligned monospaced data.

## Hard rules

- NO DOM, canvas, SVG, or browser APIs. Rendering is `Box`/`Text` and character graphics only.
- NO new runtime dependencies without discussion — `ink-text-input` is the only one.
- Do not revive the fixed non-goals: WebAudio SFX (optional `\a` bell only), WebGPU bloom (glow = bold + bright color), web fonts, hover (focus + `StatusHint` instead), `three` (TopoMap is ASCII contours).
- Keep tests deterministic: `vi.useFakeTimers()` + `advanceTimersByTime(500)` for animation; keyboard via `stdin.write()`.

## Adding a component (5 steps)

1. Create `src/components/<Name>/index.tsx` — `PascalCase`, props matching the original API (`data-*` → plain props).
2. Take all color from `useTheme()`; frames from `Frame`/`HazardRow`; focus via `KeyButton`/`useEvaFocus` if interactive.
3. Wire any motion to `useBeat`/`useTick` and honor `paused` / `reducedMotion` (static frame).
4. Add `index.test.tsx` next to it: frame snapshots across themes/layers, and a focus-contract test if interactive.
5. Export from `src/index.ts`, then run `npm test` and `npm run typecheck`.

## Reference docs

- `README.md` — features, component gallery, theming, quickstart.
- `docs/DESIGN.md` — architecture, theming layers, focus contract, beat, sync model, testing.
- `CONTRIBUTING.md` — contribution workflow.
