// ANSI SGR → HTML конвертер с truecolor (38;2;r;g;b), xterm-256 и ANSI-16.
// Терминальный кадр (строки с SGR-последовательностями) → HTML со span'ами
// с inline-стилями; дефолтные fg/bg наследуются от контейнера темы.

const ANSI16 = [
  '#000000', '#cc0000', '#4e9a06', '#c4a000', '#3465a4', '#75507b', '#06989a', '#d3d7cf',
  '#555753', '#ef2929', '#8ae234', '#fce94f', '#729fcf', '#ad7fa8', '#34e2e2', '#eeeeec',
];

function color256(n) {
  if (n < 16) return ANSI16[n];
  if (n < 232) {
    const i = n - 16;
    const lv = [0, 95, 135, 175, 215, 255];
    const r = lv[Math.floor(i / 36) % 6];
    const g = lv[Math.floor(i / 6) % 6];
    const b = lv[i % 6];
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  }
  const v = 8 + (n - 232) * 10;
  return `#${hex(v)}${hex(v)}${hex(v)}`;
}

const hex = (v) => v.toString(16).padStart(2, '0');
const rgb = (r, g, b) => `#${hex(r)}${hex(g)}${hex(b)}`;

function escapeHtml(s) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Выкидываем не-SGR управляющие последовательности (CSI ... не-m, OSC, одиночные ESC).
function stripNonSgr(s) {
  return s
    .replace(/\x1b\[[0-9;:?]*[ -/]*[@-~]/g, (m) => (m.endsWith('m') ? m : ''))
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b[^[\]()#]/g, '')
    .replace(/\x1b[()\]#][0-9A-Za-z]?/g, '')
    .replace(/\r/g, '');
}

/**
 * @param {string} frame сырой кадр ink (строки + SGR)
 * @param {{fg: string, bg: string}} defaults цвета терминала темы сайта
 * @returns {string} HTML строк кадра (без обёртки <pre>)
 */
export function ansiToHtml(frame, defaults) {
  const clean = stripNonSgr(frame ?? '');
  const out = [];
  // состояние
  let fg = null; // null = дефолт
  let bg = null;
  let bold = false;
  let dim = false;
  let italic = false;
  let underline = false;
  let inverse = false;
  let strike = false;
  let spanOpen = false;

  const closeSpan = () => {
    if (spanOpen) {
      out.push('</span>');
      spanOpen = false;
    }
  };

  const styleOf = () => {
    let effFg = fg;
    let effBg = bg;
    if (inverse) [effFg, effBg] = [effBg ?? defaults.fg, effFg ?? defaults.bg];
    const css = [];
    if (effFg) css.push(`color:${effFg}`);
    if (effBg) css.push(`background-color:${effBg}`);
    if (bold) css.push('font-weight:700');
    if (dim) css.push('opacity:.55');
    if (italic) css.push('font-style:italic');
    const deco = [underline && 'underline', strike && 'line-through'].filter(Boolean).join(' ');
    if (deco) css.push(`text-decoration:${deco}`);
    return css.join(';');
  };

  let openSpan = null; // текущий применённый стиль
  const ensureSpan = () => {
    const style = styleOf();
    if (style === openSpan) return;
    closeSpan();
    if (style) {
      out.push(`<span style="${style}">`);
      spanOpen = true;
    }
    openSpan = style;
  };

  const applySgr = (params) => {
    // params — массив строк; поддерживаем ';' и вложенные ':' (берём головной код)
    const parts = params.length ? params : ['0'];
    for (let i = 0; i < parts.length; i++) {
      const head = parts[i].split(':')[0];
      const n = head === '' ? 0 : Number(head);
      if (n === 0) {
        fg = bg = null;
        bold = dim = italic = underline = inverse = strike = false;
      } else if (n === 1) bold = true;
      else if (n === 2) dim = true;
      else if (n === 3) italic = true;
      else if (n === 4) underline = true;
      else if (n === 7) inverse = true;
      else if (n === 8) { /* conceal — оставляем текст */ }
      else if (n === 9) strike = true;
      else if (n === 22) { bold = dim = false; }
      else if (n === 23) italic = false;
      else if (n === 24) underline = false;
      else if (n === 27) inverse = false;
      else if (n === 28) { /* reveal */ }
      else if (n === 29) strike = false;
      else if (n >= 30 && n <= 37) fg = ANSI16[n - 30];
      else if (n === 39) fg = null;
      else if (n >= 40 && n <= 47) bg = ANSI16[n - 40];
      else if (n === 49) bg = null;
      else if (n >= 90 && n <= 97) fg = ANSI16[n - 90 + 8];
      else if (n >= 100 && n <= 107) bg = ANSI16[n - 100 + 8];
      else if (n === 38 || n === 48) {
        const mode = parts[i + 1];
        const set = (c) => { if (n === 38) fg = c; else bg = c; };
        if (mode === '5') {
          set(color256(Number(parts[i + 2])));
          i += 2;
        } else if (mode === '2') {
          set(rgb(Number(parts[i + 2]), Number(parts[i + 3]), Number(parts[i + 4])));
          i += 4;
        }
      }
    }
  };

  const re = /\x1b\[([0-9;:]*)m/g;
  let last = 0;
  let m;
  const pushText = (text) => {
    if (!text) return;
    ensureSpan();
    out.push(escapeHtml(text));
  };
  while ((m = re.exec(clean)) !== null) {
    pushText(clean.slice(last, m.index));
    applySgr(m[1] === '' ? [] : m[1].split(';'));
    last = m.index + m[0].length;
  }
  pushText(clean.slice(last));
  closeSpan();
  return out.join('');
}
