// Реестр каталога: категории → демо.
import { demos as inputs } from './inputs.mjs';
import { demos as display } from './display.mjs';
import { overlayDemos, navigationDemos } from './overlay-navigation.mjs';
import { demos as telemetry } from './telemetry.mjs';

export const categories = [
  { id: 'inputs', title: 'Inputs', jp: '入力', demos: inputs },
  { id: 'display', title: 'Display', jp: '表示', demos: display },
  { id: 'overlay', title: 'Overlay', jp: '重畳', demos: overlayDemos },
  { id: 'navigation', title: 'Navigation', jp: '案内', demos: navigationDemos },
  { id: 'telemetry', title: 'Telemetry', jp: '計測', demos: telemetry },
];

export const allDemos = categories.flatMap((c) =>
  c.demos.map((d) => ({ ...d, category: c.title, categoryId: c.id })),
);
