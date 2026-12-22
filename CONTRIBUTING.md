# Contributing to eva-ink

Thanks for helping build the terminal NERV console. This guide covers setup, conventions, and how to add a component.

## Dev setup

```bash
git clone <repo-url> eva-ink
cd eva-ink
npm install

npm run build      # tsup: esm + cjs + dts into dist/
npm test           # vitest + ink-testing-library
npm run typecheck  # tsc --noEmit
```

Run the demo console (manual acceptance stand):

```bash
npx tsx examples/command-center.tsx
```

## Conventions

- **Components are `PascalCase`**, one directory per component: `src/components/<Name>/index.tsx` + `index.test.tsx`.
- **Props follow the kit's API tradition**: keep the original EVA-UI prop names and defaults; `data-*` attributes map to plain props (`data-variant` → `variant`, `data-tone` → `tone`, `data-power` → `power`).
- **Specs are mandatory**: every component ships with tests — frame snapshots across color layers, and a keyboard/focus-contract test for interactive ones.
- **Color only from `useTheme()`** — no literal colors in components (enforced by a contract test).
- **Animation only through the beat** (`useBeat` / `useTick`) — no component-local timers; honor `paused` / `reducedMotion`.
- Keep the [focus contract](docs/DESIGN.md#focus-contract): `Tab` between controls, arrows inside, `Enter`/`Space` activate, `Esc` closes; overlays use `FocusScope`.
- Rendering is `Box`/`Text` + character graphics only. No `three`, no CSS, no fonts, no audio synthesis.

## Adding a component

1. Create `src/components/<Name>/index.tsx` following the conventions above; reuse primitives (`Frame`, `KeyButton`, `BrailleCanvas`, `StatusHint`) before writing new drawing code.
2. Write `src/components/<Name>/index.test.tsx`: snapshot frames in the relevant color layers (use fake timers for animated parts) and a focus-contract test if the component is interactive.
3. Export it from `src/index.ts` (alphabetical order in the components block).
4. Add it to the gallery in `README.md` and to `examples/command-center.tsx` if it belongs on the console.
5. `npm run build && npm test && npm run typecheck` must be green.

See [docs/DESIGN.md](docs/DESIGN.md) for the architecture and porting rules.
