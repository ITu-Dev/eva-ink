export interface EvaPalette {
  bg: string;
  surface: string;
  accent: string;
  ink: string;
  muted: string;
  mint: string;
  alert: string;
  alertLift: string;
  blue: string;
}

export type EvaThemeName = 'original' | 'original-light' | 'mono';
export type EvaColorLayer = 'truecolor' | 'ansi256' | 'ansi' | 'mono';

export interface EvaTheme {
  name: EvaThemeName;
  layer: EvaColorLayer;
  palette: EvaPalette;
  beatMs: 500;
  reducedMotion: boolean;
}

export const TRUECOLOR_PALETTE: EvaPalette = {
  bg: '#060405',
  surface: '#12090a',
  accent: '#f08724',
  ink: '#f4e8dc',
  muted: '#9c8f86',
  mint: '#5ee39b',
  alert: '#e31c18',
  alertLift: '#4a0700',
  blue: '#4c96ff',
};

// Промежуточный слой xterm-256: ближайшие к оригиналу индексы
// (amber 208/214, alert 196, alertLift 52, muted 244).
export const ANSI256_PALETTE: EvaPalette = {
  bg: 'black',
  surface: 'ansi256(233)',
  accent: 'ansi256(208)',
  ink: 'ansi256(230)',
  muted: 'ansi256(244)',
  mint: 'ansi256(78)',
  alert: 'ansi256(196)',
  alertLift: 'ansi256(52)',
  blue: 'ansi256(69)',
};

export const ANSI_PALETTE: EvaPalette = {
  bg: 'black',
  surface: 'blackBright',
  accent: 'yellow',
  ink: 'white',
  muted: 'gray',
  mint: 'green',
  alert: 'red',
  alertLift: 'red',
  blue: 'blue',
};

// Слой без hue: акцент передаётся bold/inverse на стороне компонентов.
export const MONO_PALETTE: EvaPalette = {
  bg: 'black',
  surface: 'black',
  accent: 'white',
  ink: 'white',
  muted: 'gray',
  mint: 'white',
  alert: 'white',
  alertLift: 'black',
  blue: 'gray',
};

// Светлая тема (фон #f2f0e6 как в оригинале ff.bio light): тёмные чернила,
// accent/alert затемнены, чтобы hazard и тревоги держали контраст на светлом фоне.
export const TRUECOLOR_LIGHT_PALETTE: EvaPalette = {
  bg: '#f2f0e6',
  surface: '#e4dfd0',
  accent: '#c25e10',
  ink: '#1d1712',
  muted: '#6f6255',
  mint: '#127a4b',
  alert: '#b5140e',
  alertLift: '#f3d3c8',
  blue: '#1d5fd6',
};

// Промежуточный слой xterm-256 для светлой темы: bg 230 (cornsilk), accent 166
// (тёмный amber), alert 124, muted 241, alertLift 224.
export const ANSI256_LIGHT_PALETTE: EvaPalette = {
  bg: 'ansi256(230)',
  surface: 'ansi256(187)',
  accent: 'ansi256(166)',
  ink: 'ansi256(234)',
  muted: 'ansi256(241)',
  mint: 'ansi256(29)',
  alert: 'ansi256(124)',
  alertLift: 'ansi256(224)',
  blue: 'ansi256(26)',
};

export const ANSI_LIGHT_PALETTE: EvaPalette = {
  bg: 'white',
  surface: 'whiteBright',
  accent: 'yellow',
  ink: 'black',
  muted: 'gray',
  mint: 'green',
  alert: 'red',
  alertLift: 'whiteBright',
  blue: 'blue',
};

export type EvaEnv = Record<string, string | undefined>;

const COLOR_LAYERS: readonly EvaColorLayer[] = ['truecolor', 'ansi256', 'ansi', 'mono'];

export function detectColorLayer(env: EvaEnv = process.env): EvaColorLayer {
  const override = env.EVA_INK_COLOR;
  if (override && (COLOR_LAYERS as readonly string[]).includes(override)) {
    return override as EvaColorLayer;
  }
  if (env.NO_COLOR !== undefined || env.FORCE_COLOR === '0') return 'mono';
  const colorTerm = env.COLORTERM?.toLowerCase();
  if (colorTerm === 'truecolor' || colorTerm === '24bit') return 'truecolor';
  if (env.TERM?.toLowerCase().includes('256color')) return 'ansi256';
  return 'ansi';
}

export function detectReducedMotion(env: EvaEnv = process.env): boolean {
  return env.EVA_INK_REDUCED_MOTION === '1' || env.NO_COLOR !== undefined;
}

export function resolvePalette(layer: EvaColorLayer, name: EvaThemeName = 'original'): EvaPalette {
  if (name === 'original-light') {
    switch (layer) {
      case 'truecolor':
        return TRUECOLOR_LIGHT_PALETTE;
      case 'ansi256':
        return ANSI256_LIGHT_PALETTE;
      case 'mono':
        return MONO_PALETTE;
      default:
        return ANSI_LIGHT_PALETTE;
    }
  }
  switch (layer) {
    case 'truecolor':
      return TRUECOLOR_PALETTE;
    case 'ansi256':
      return ANSI256_PALETTE;
    case 'mono':
      return MONO_PALETTE;
    default:
      return ANSI_PALETTE;
  }
}

export function resolveTheme(
  name: EvaThemeName = 'original',
  layer: EvaColorLayer = detectColorLayer(),
  reducedMotion: boolean = detectReducedMotion(),
): EvaTheme {
  const effectiveLayer: EvaColorLayer = name === 'mono' ? 'mono' : layer;
  return {
    name,
    layer: effectiveLayer,
    palette: resolvePalette(effectiveLayer, name),
    beatMs: 500,
    reducedMotion,
  };
}
