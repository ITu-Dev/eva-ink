# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - Unreleased

Initial public release.

### Added

- 42 components ported from the EVA-UI (ff.bio) API: inputs (Button, Checkbox, Input/Textarea, Radio, SegmentedControl, Select, Slider, Switch, ToggleGroup), display (Alert, AlertFlash, Badge, Card, Countdown, LevelBars, Meter, Progress, StatTile, StatusPlate, Table, AreaChart, BarChart, LineChart), overlays (Dialog, AlertDialog, Popover, Toast/ToastStack, Tooltip, Emergency, EmergencyHex), navigation (Accordion, Collapsible, Tabs), and telemetry (Connectors, HexField, LogicFlow, OffsetStrips, PhasePlot, Scope, SystemMap, TopoMap, Waveform), plus the composite `SyncBlock`.
- Theme system: `original`, `original-light`, and `mono` themes, each with `truecolor` / `ansi` / `mono` color layers, auto-detection, and `EVA_INK_COLOR` / `NO_COLOR` / `FORCE_COLOR` overrides.
- Beat animation engine: shared 500 ms timer with `useBeat()` / `useTick()`, `paused` and `reducedMotion` support, `unref`'d for clean process exit.
- Focus contract: `Tab` between controls, arrows inside, `Enter`/`Space` activate, `Esc` closes; `FocusScope` focus traps for overlay layers.
- Sync model (`useSyncModel`): channel state machine with offset easing and hysteresis driving scope, phase-plot, offset-strips, stat-tile, status-plate, and sync-block.
- Primitives: `Frame`, `HazardRow`, `KeyButton`, `BrailleCanvas`, `SevenSeg`, `StatusHint`, and the `EvaShell` application shell.
- `examples/command-center.tsx` — demo console with all components, keyboard-driven.
- Full test suite with vitest + ink-testing-library: frame snapshots per color layer, deterministic animation via fake timers, keyboard focus-contract tests, and a mono-layer no-truecolor contract test.
