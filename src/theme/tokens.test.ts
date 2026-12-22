import { describe, expect, it } from 'vitest';
import {
  ANSI256_LIGHT_PALETTE,
  ANSI256_PALETTE,
  ANSI_LIGHT_PALETTE,
  ANSI_PALETTE,
  MONO_PALETTE,
  TRUECOLOR_LIGHT_PALETTE,
  TRUECOLOR_PALETTE,
  detectColorLayer,
  detectReducedMotion,
  resolvePalette,
  resolveTheme,
} from './tokens.js';

describe('detectColorLayer', () => {
  it('уважает EVA_INK_COLOR', () => {
    expect(detectColorLayer({ EVA_INK_COLOR: 'truecolor' })).toBe('truecolor');
    expect(detectColorLayer({ EVA_INK_COLOR: 'mono' })).toBe('mono');
  });

  it('игнорирует мусор в EVA_INK_COLOR', () => {
    expect(detectColorLayer({ EVA_INK_COLOR: 'neon', COLORTERM: 'truecolor' })).toBe('truecolor');
  });

  it('NO_COLOR и FORCE_COLOR=0 дают mono', () => {
    expect(detectColorLayer({ NO_COLOR: '1', COLORTERM: 'truecolor' })).toBe('mono');
    expect(detectColorLayer({ FORCE_COLOR: '0' })).toBe('mono');
  });

  it('COLORTERM truecolor/24bit → truecolor', () => {
    expect(detectColorLayer({ COLORTERM: 'truecolor' })).toBe('truecolor');
    expect(detectColorLayer({ COLORTERM: '24bit' })).toBe('truecolor');
  });

  it('TERM с 256color → ansi256', () => {
    expect(detectColorLayer({ TERM: 'xterm-256color' })).toBe('ansi256');
    expect(detectColorLayer({ TERM: 'screen-256color' })).toBe('ansi256');
    expect(detectColorLayer({ TERM: 'xterm' })).toBe('ansi');
  });

  it('COLORTERM truecolor сильнее TERM 256color', () => {
    expect(detectColorLayer({ COLORTERM: 'truecolor', TERM: 'xterm-256color' })).toBe('truecolor');
  });

  it('по умолчанию ansi', () => {
    expect(detectColorLayer({})).toBe('ansi');
  });
});

describe('detectReducedMotion', () => {
  it('EVA_INK_REDUCED_MOTION=1 или NO_COLOR', () => {
    expect(detectReducedMotion({ EVA_INK_REDUCED_MOTION: '1' })).toBe(true);
    expect(detectReducedMotion({ NO_COLOR: '1' })).toBe(true);
    expect(detectReducedMotion({})).toBe(false);
  });
});

describe('resolveTheme', () => {
  it('original + truecolor → hex-палитра из отчёта', () => {
    const theme = resolveTheme('original', 'truecolor', false);
    expect(theme.palette).toBe(TRUECOLOR_PALETTE);
    expect(theme.palette.accent).toBe('#f08724');
    expect(theme.beatMs).toBe(500);
  });

  it('original + ansi → ANSI-16 имена', () => {
    const theme = resolveTheme('original', 'ansi', false);
    expect(theme.palette).toBe(ANSI_PALETTE);
    expect(theme.palette.accent).toBe('yellow');
  });

  it('original + ansi256 → индексы xterm-256', () => {
    const theme = resolveTheme('original', 'ansi256', false);
    expect(theme.palette).toBe(ANSI256_PALETTE);
    expect(theme.palette.accent).toBe('ansi256(208)');
    expect(theme.palette.alert).toBe('ansi256(196)');
    expect(theme.palette.alertLift).toBe('ansi256(52)');
    expect(theme.palette.muted).toBe('ansi256(244)');
  });

  it('в ansi256-палитре нет ни одного hex-цвета', () => {
    for (const value of Object.values(resolvePalette('ansi256'))) {
      expect(value).not.toMatch(/^#/);
    }
  });

  it('тема mono принудительно даёт mono-слой', () => {
    const theme = resolveTheme('mono', 'truecolor', false);
    expect(theme.layer).toBe('mono');
    expect(theme.palette).toBe(MONO_PALETTE);
  });

  it('в mono-палитре нет ни одного hex-цвета', () => {
    for (const value of Object.values(resolvePalette('mono'))) {
      expect(value).not.toMatch(/^#/);
    }
  });

  it('пробрасывает reducedMotion', () => {
    expect(resolveTheme('original', 'ansi', true).reducedMotion).toBe(true);
  });
});

describe('original-light', () => {
  it('truecolor → светлая hex-палитра с тёмными чернилами', () => {
    const theme = resolveTheme('original-light', 'truecolor', false);
    expect(theme.name).toBe('original-light');
    expect(theme.layer).toBe('truecolor');
    expect(theme.palette).toBe(TRUECOLOR_LIGHT_PALETTE);
    expect(theme.palette.bg).toBe('#f2f0e6');
    expect(theme.palette.ink).toBe('#1d1712');
  });

  it('ansi256 → светлые индексы без hex', () => {
    const theme = resolveTheme('original-light', 'ansi256', false);
    expect(theme.palette).toBe(ANSI256_LIGHT_PALETTE);
    for (const value of Object.values(theme.palette)) {
      expect(value).not.toMatch(/^#/);
    }
  });

  it('ansi → светлые ANSI-16 имена', () => {
    const theme = resolveTheme('original-light', 'ansi', false);
    expect(theme.palette).toBe(ANSI_LIGHT_PALETTE);
    expect(theme.palette.bg).toBe('white');
    expect(theme.palette.ink).toBe('black');
  });

  it('mono-слой остаётся грейскейлом и в светлой теме', () => {
    expect(resolveTheme('original-light', 'mono', false).palette).toBe(MONO_PALETTE);
    expect(resolvePalette('mono', 'original-light')).toBe(MONO_PALETTE);
  });

  it('светлая палитра держит контраст hazard/alert на фоне: alert тёмнее accent, оба темнее bg', () => {
    const lum = (hex: string) => {
      const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const p = TRUECOLOR_LIGHT_PALETTE;
    expect(lum(p.alert)).toBeLessThan(lum(p.bg));
    expect(lum(p.accent)).toBeLessThan(lum(p.bg));
    expect(lum(p.ink)).toBeLessThan(lum(p.muted));
  });
});
