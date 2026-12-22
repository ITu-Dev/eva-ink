#!/usr/bin/env node
// Билдер статического каталога: кадры ink → ANSI → HTML в docs/ (GitHub Pages).
// Запуск: node site/build.mjs  (пакет должен быть собран: npm run build)
process.env.FORCE_COLOR = '3';
delete process.env.NO_COLOR;

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const React = await import('react');
const { Box } = await import('ink');
const { render } = await import('ink-testing-library');
const { ThemeProvider } = await import('../dist/index.js');
const { allDemos, categories } = await import('./demos/index.mjs');
const { ansiToHtml } = await import('./lib/ansi-to-html.mjs');

const h = React.createElement;
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'docs');

const THEMES = [
  { name: 'original', defaults: { fg: '#f4e8dc', bg: '#060405' } },
  { name: 'original-light', defaults: { fg: '#1d1712', bg: '#f2f0e6' } },
  { name: 'mono', defaults: { fg: '#eeeeec', bg: '#000000' } },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function renderFrames(demo) {
  return demo.variants.map((variant) => {
    const frames = {};
    for (const theme of THEMES) {
      const inst = render(
        h(ThemeProvider, { theme: theme.name, layer: 'truecolor' },
          h(Box, { flexDirection: 'column' }, variant.node())),
      );
      frames[theme.name] = { inst, theme };
    }
    return { variant, frames };
  });
}

async function captureFrame({ inst, theme }, settle) {
  if (settle) await sleep(settle);
  const raw = (inst.lastFrame() ?? '').replace(/[ \t]+$/gm, '').replace(/\n+$/, '');
  inst.unmount();
  return ansiToHtml(raw, theme.defaults);
}

const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// Рендерим все кадры заранее (settle-кадры идут по таймерам последовательно).
const rendered = new Map(); // key: `${demo.name}#${i}` → { variant, html: {theme: html} }
for (const demo of allDemos) {
  const perVariant = renderFrames(demo);
  for (let i = 0; i < perVariant.length; i++) {
    const { variant, frames } = perVariant[i];
    const html = {};
    for (const theme of THEMES) {
      html[theme.name] = await captureFrame(frames[theme.name], variant.settle ?? 0);
    }
    rendered.set(`${demo.name}#${i}`, { variant, html });
  }
  process.stdout.write(`· ${demo.name}\n`);
}

const BANNER = String.raw` ╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱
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
 ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓`;

function propsTable(props) {
  if (!props?.length) return '';
  const rows = props
    .map(
      ([name, type, def, desc]) =>
        `<tr><td class="pname">${esc(name)}</td><td class="ptype">${esc(type)}</td><td class="pdef">${esc(def)}</td><td>${esc(desc)}</td></tr>`,
    )
    .join('');
  return `<table class="props"><thead><tr><th>prop</th><th>type</th><th>default</th><th>description</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function variantBlock(demo, i) {
  const { variant, html } = rendered.get(`${demo.name}#${i}`);
  const tabs = THEMES.map(
    (t, k) =>
      `<button type="button" class="th-btn${k === 0 ? ' on' : ''}" data-th="${t.name}">${t.name}</button>`,
  ).join('');
  const pres = THEMES.map(
    (t, k) =>
      `<pre class="tf th-${t.name}${k === 0 ? ' on' : ''}" data-th="${t.name}">${html[t.name]}</pre>`,
  ).join('');
  return `<div class="variant"><div class="vhead"><span class="vtitle">${esc(variant.title)}</span><span class="themes">${tabs}</span></div>${pres}</div>`;
}

function card(demo) {
  const id = `c-${slug(demo.name)}`;
  const anim = demo.animated
    ? '<span class="tag anim" title="Beat-driven animation: a single captured frame is shown">animated · frame</span>'
    : '';
  const variants = demo.variants.map((_, i) => variantBlock(demo, i)).join('');
  return `<article class="card" id="${id}">
  <header class="chead"><h3>${esc(demo.name)}</h3>${anim}<a class="anchor" href="#${id}">#</a></header>
  <p class="desc">${esc(demo.description)}</p>
  ${variants}
  <details class="more"><summary>props &amp; usage</summary>
  ${propsTable(demo.props)}
  <pre class="snippet"><code>${esc(demo.snippet)}</code></pre>
  </details>
</article>`;
}

const nav = categories
  .map((c) => `<a href="#cat-${c.id}">${esc(c.title)} <span class="jp">${esc(c.jp)}</span></a>`)
  .join('');

const sections = categories
  .map((c) => {
    const toc = c.demos
      .map((d) => `<a href="#c-${slug(d.name)}">${esc(d.name)}</a>`)
      .join('');
    const cards = c.demos.map(card).join('\n');
    return `<section class="cat" id="cat-${c.id}">
  <h2><span class="cnum">${esc(c.jp)}</span>${esc(c.title)}</h2>
  <nav class="toc">${toc}</nav>
  ${cards}
</section>`;
  })
  .join('\n');

const totalCards = allDemos.length;
const totalFrames = [...rendered.values()].reduce((n, v) => n + Object.keys(v.html).length, 0);

const CSS = `
:root{color-scheme:dark}
html[data-site="dark"]{--bg:#0b0708;--panel:#12090a;--panel2:#1a0e0e;--ink:#f4e8dc;--muted:#9c8f86;--accent:#f08724;--alert:#e31c18;--mint:#5ee39b;--blue:#4c96ff;--line:#3a241c;--hazard-b:#060405}
html[data-site="light"]{color-scheme:light;--bg:#f2f0e6;--panel:#e4dfd0;--panel2:#eae5d6;--ink:#1d1712;--muted:#6f6255;--accent:#c25e10;--alert:#b5140e;--mint:#127a4b;--blue:#1d5fd6;--line:#c9c0aa;--hazard-b:#1d1712}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:1060px;margin:0 auto;padding:0 20px}
.hazard{height:12px;background:repeating-linear-gradient(-45deg,var(--accent) 0 18px,var(--hazard-b) 18px 36px)}
.hazard.thin{height:6px}
header.hero{padding:36px 0 10px}
header.hero pre{margin:0;font-size:clamp(4px,1.35vw,13px);line-height:1.15;color:var(--accent);overflow-x:auto}
.hero h1{font-size:20px;letter-spacing:.35em;margin:18px 0 6px;color:var(--ink)}
.hero h1 .jp{color:var(--muted);letter-spacing:.2em}
.hero p.sub{color:var(--muted);max-width:70ch;margin:6px 0 14px}
.sitebar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0 4px}
.sitebar .lbl{color:var(--muted);font-size:12px;letter-spacing:.15em}
button{font:inherit;cursor:pointer;background:var(--panel);color:var(--muted);border:1px solid var(--line);padding:3px 12px;letter-spacing:.08em}
button.on,button:hover{background:var(--accent);border-color:var(--accent);color:var(--hazard-b);font-weight:700}
nav.cats{position:sticky;top:0;z-index:5;display:flex;gap:4px;flex-wrap:wrap;padding:10px 0;background:var(--bg);border-bottom:1px solid var(--line)}
nav.cats a{padding:4px 12px;border:1px solid var(--line);color:var(--ink);font-size:12px;letter-spacing:.1em}
nav.cats a:hover{border-color:var(--accent);color:var(--accent);text-decoration:none}
nav.cats .jp{color:var(--muted)}
section.cat{padding:26px 0 10px}
section.cat h2{font-size:16px;letter-spacing:.3em;margin:0 0 10px;color:var(--ink)}
section.cat h2 .cnum{color:var(--alert);margin-right:12px;letter-spacing:.1em}
nav.toc{display:flex;flex-wrap:wrap;gap:4px 14px;margin-bottom:16px;font-size:12px}
article.card{border:1px solid var(--line);background:var(--panel);margin:0 0 22px;padding:14px 16px 16px}
.chead{display:flex;align-items:baseline;gap:10px;border-bottom:1px dashed var(--line);padding-bottom:8px;margin-bottom:8px}
.chead h3{margin:0;font-size:15px;letter-spacing:.2em;color:var(--accent)}
.tag{font-size:10px;letter-spacing:.12em;border:1px solid var(--alert);color:var(--alert);padding:1px 6px}
.anchor{margin-left:auto;color:var(--muted);font-size:12px}
p.desc{color:var(--muted);margin:6px 0 12px;max-width:78ch}
.variant{margin:0 0 14px}
.vhead{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px;flex-wrap:wrap}
.vtitle{font-size:11px;letter-spacing:.2em;color:var(--muted)}
.themes{display:flex;gap:4px}
.th-btn{font-size:10px;padding:2px 8px}
pre.tf{display:none;margin:0;padding:12px 14px;overflow-x:auto;font-size:13px;line-height:1.22;border:1px solid var(--line)}
pre.tf.on{display:block}
pre.tf.th-original{background:#060405;color:#f4e8dc}
pre.tf.th-original-light{background:#f2f0e6;color:#1d1712}
pre.tf.th-mono{background:#000;color:#eeeeec}
details.more summary{cursor:pointer;font-size:11px;letter-spacing:.2em;color:var(--muted);margin:4px 0}
details.more summary:hover{color:var(--accent)}
table.props{border-collapse:collapse;width:100%;margin:10px 0 14px;font-size:12px}
table.props th,table.props td{border:1px solid var(--line);padding:5px 8px;text-align:left;vertical-align:top}
table.props th{color:var(--accent);letter-spacing:.15em;font-size:10px;background:var(--panel2)}
td.pname{color:var(--mint);white-space:nowrap}
td.ptype{color:var(--blue)}
td.pdef{color:var(--muted);white-space:nowrap}
pre.snippet{margin:0;padding:10px 12px;background:var(--panel2);border:1px solid var(--line);overflow-x:auto;font-size:12px;color:var(--ink)}
footer{padding:26px 0 40px;color:var(--muted);font-size:12px}
`;

const JS = `
function siteToFrame(s){return s==='light'?'original-light':'original';}
function applyFrames(th){
  document.querySelectorAll('.variant').forEach(function(v){
    v.querySelectorAll('.th-btn').forEach(function(x){x.classList.toggle('on',x.dataset.th===th)});
    v.querySelectorAll('pre.tf').forEach(function(p){p.classList.toggle('on',p.dataset.th===th)});
  });
}
function applySite(s){
  document.documentElement.dataset.site=s;
  try{localStorage.setItem('eva-site',s)}catch(_){}
  document.querySelectorAll('[data-site]').forEach(function(x){x.classList.toggle('on',x.dataset.site===s)});
  applyFrames(siteToFrame(s));
}
document.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.site){applySite(b.dataset.site);return;}
  if(b.classList.contains('th-btn')){
    var v=b.closest('.variant');
    v.querySelectorAll('.th-btn').forEach(function(x){x.classList.toggle('on',x===b)});
    v.querySelectorAll('pre.tf').forEach(function(p){p.classList.toggle('on',p.dataset.th===b.dataset.th)});
  }
});
try{var s=localStorage.getItem('eva-site');if(s){applySite(s);}}catch(_){}
`;

const htmlDoc = `<!doctype html>
<html lang="en" data-site="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>eva-ink — NERV-style terminal UI kit for ink · component catalog</title>
<meta name="description" content="Component catalog of eva-ink: 42 NERV/MAGI-style terminal UI components for ink, rendered as real terminal frames in three themes.">
<style>${CSS}</style>
</head>
<body>
<div class="hazard"></div>
<div class="wrap">
<header class="hero">
<pre>${esc(BANNER)}</pre>
<h1>EVA-INK <span class="jp">指令所 · CATALOG</span></h1>
<p class="sub">Component catalog of <strong>eva-ink</strong> — a terminal UI kit for
<a href="https://github.com/vadimdemedes/ink">ink</a> (React for CLIs) in the style of NERV / MAGI interfaces.
Every frame below is a <em>real terminal render</em> (ink → ANSI → HTML), captured in all three themes:
<code>original</code>, <code>original-light</code>, <code>mono</code>.
${totalCards} components · ${totalFrames} frames · no trackers, no external assets.</p>
<div class="sitebar">
<span class="lbl">SITE THEME</span>
<button type="button" data-site="dark" class="on">dark (original)</button>
<button type="button" data-site="light">light</button>
<span class="lbl" style="margin-left:18px">Animated components show one captured beat frame — see <code>examples/command-center.tsx</code> for the live board.</span>
</div>
</header>
</div>
<div class="hazard thin"></div>
<div class="wrap">
<nav class="cats">${nav}</nav>
${sections}
<footer>
<div class="hazard thin" style="margin-bottom:14px"></div>
eva-ink · MIT · rendered with ink-testing-library · ANSI → HTML (truecolor) ·
<a href="https://github.com/vadimdemedes/ink">ink</a> ·
built by <code>site/build.mjs</code> — do not edit by hand.
</footer>
</div>
<script>${JS}</script>
</body>
</html>
`;

await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, 'index.html'), htmlDoc);
await writeFile(path.join(outDir, '.nojekyll'), '');
console.log(`\ndocs/index.html: ${totalCards} cards, ${totalFrames} frames, ${(htmlDoc.length / 1024).toFixed(0)} KiB`);
