// Generates the app icons from the logo shapes in src/lib/logo.json.
// Run once (output is committed): npm run icons
// Renders PNGs with Playwright using the locally installed Chrome.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { bubble, left, right } = JSON.parse(readFileSync(join(root, 'src/lib/logo.json'), 'utf8'));

const RED = '#c2410c';
const PAGE = '#ffc48a';

function iconSvg(size, { padding, radius }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" rx="${radius}" fill="${RED}"/>
<g transform="translate(${padding} ${padding}) scale(${(size - 2 * padding) / 100})" stroke-width="4" stroke-linejoin="round">
<path d="${bubble}" fill="#fff" stroke="#fff"/><path d="${left}" fill="${PAGE}" stroke="${PAGE}"/><path d="${right}" fill="${RED}" stroke="${RED}"/></g>
</svg>
`;
}

const icons = [
  { file: 'icon-192.png', size: 192, padding: 13, radius: 40 },
  { file: 'icon-512.png', size: 512, padding: 36, radius: 108 },
  // Maskable icons are cropped to a circle by some launchers: full bleed, wide safe zone.
  { file: 'icon-maskable-512.png', size: 512, padding: 80, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, padding: 16, radius: 0 },
];

writeFileSync(join(root, 'public/icon.svg'), iconSvg(64, { padding: 3, radius: 14 }));

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
for (const { file, size, ...opts } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent">${iconSvg(size, opts)}</body>`);
  await page.locator('svg').screenshot({ path: join(root, 'public', file), omitBackground: true });
  console.log(`Wrote public/${file}`);
}
await browser.close();
