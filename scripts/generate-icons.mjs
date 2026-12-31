#!/usr/bin/env node
// Generate every Keystone icon from one geometry definition:
//   - web favicon, PWA icons and colour variants (web/public)
//   - the 1024px desktop icon source (apps/keystone-app/src-tauri/icons/icon.png)
//   - Android launcher icons for each colour variant (apps/keystone-app/src-tauri/icons/android)
//
// The mark: an open book, an arch rising from it, and a golden keystone wedge
// with a keyhole locking the crown. It reads as book + arch + stone + key.
//
// Run: node scripts/generate-icons.mjs
// Needs: @resvg/resvg-js (npm i --no-save @resvg/resvg-js).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let Resvg;
try {
  ({ Resvg } = require('@resvg/resvg-js'));
} catch {
  try {
    ({ Resvg } = createRequire('/tmp/iconbuild/')('@resvg/resvg-js'));
  } catch {
    console.error('This script needs @resvg/resvg-js. Install it with: npm i --no-save @resvg/resvg-js');
    process.exit(1);
  }
}

/** The seven icon palettes. Keys match the Android activity-alias names and LocalPrefs.appIcon. */
export const ICON_PALETTES = {
  midnight: { label: 'Midnight', tile: '#0f1b2d', mark: '#f6f1e4', wedge: '#ffc24a', keyhole: '#0f1b2d' },
  paper: { label: 'Paper', tile: '#f6f1e4', mark: '#15304b', wedge: '#c96a0c', keyhole: '#f6f1e4' },
  amber: { label: 'Amber', tile: '#e9941f', mark: '#12263f', wedge: '#fff3d6', keyhole: '#e9941f' },
  pine: { label: 'Pine', tile: '#123c2f', mark: '#f6f1e4', wedge: '#cfee62', keyhole: '#123c2f' },
  cobalt: { label: 'Cobalt', tile: '#1c3aa0', mark: '#f6f1e4', wedge: '#ffb65c', keyhole: '#1c3aa0' },
  plum: { label: 'Plum', tile: '#4b2266', mark: '#f6f1e4', wedge: '#ffb07a', keyhole: '#4b2266' },
  rose: { label: 'Rose', tile: '#7c1d43', mark: '#f6f1e4', wedge: '#ffc2d1', keyhole: '#7c1d43' },
};

/** The mark on a 64x64 grid: open book pages, arch, keystone wedge, keyhole. */
function markArt(p, { tile = true, rx = 15 } = {}) {
  return (
    (tile ? `<rect width="64" height="64" rx="${rx}" fill="${p.tile}"/>` : '') +
    `<path d="M6 46.8Q17.5 43.6 30 48.8V58.4Q17.5 54 6 57Z" fill="${p.mark}" stroke="${p.mark}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M58 46.8Q46.5 43.6 34 48.8V58.4Q46.5 54 58 57Z" fill="${p.mark}" stroke="${p.mark}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M14.5 48.5V33.6a17.5 17.5 0 0 1 35 0V48.5" fill="none" stroke="${p.mark}" stroke-width="6.2" stroke-linecap="round"/>` +
    `<path d="M24.2 5.6h15.6l-2.6 17.2h-10.4Z" fill="${p.wedge}" stroke="${p.wedge}" stroke-width="3.2" stroke-linejoin="round"/>` +
    `<circle cx="32" cy="12" r="2.5" fill="${p.keyhole}"/>` +
    `<path d="M30.5 12.6h3l-.6 5.8h-1.8Z" fill="${p.keyhole}"/>`
  );
}

function svgDoc(viewBox, inner, size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${inner}</svg>`;
}

/** Rounded tile icon (the mark used on the web and in the app screens). */
function tileSvg(key) {
  return svgDoc('0 0 64 64', markArt(ICON_PALETTES[key]), 64);
}

/** Full-bleed square with the mark kept inside the maskable safe zone. */
function maskableSvg(key, scale = 0.66) {
  const p = ICON_PALETTES[key];
  const offset = 32 * (1 - scale);
  return svgDoc('0 0 64 64', `<rect width="64" height="64" fill="${p.tile}"/><g transform="translate(${offset.toFixed(2)} ${offset.toFixed(2)}) scale(${scale})">${markArt(p, { tile: false })}</g>`, 64);
}

/** Legacy circular launcher icon. */
function roundSvg(key) {
  const p = ICON_PALETTES[key];
  return svgDoc('0 0 64 64', `<circle cx="32" cy="32" r="32" fill="${p.tile}"/><g transform="translate(5.76 5.76) scale(0.82)">${markArt(p, { tile: false })}</g>`, 64);
}

/** Adaptive icon foreground (108dp canvas, mark inside the 66dp safe zone). */
function foregroundSvg(key) {
  return svgDoc('0 0 108 108', `<g transform="translate(23.3 23.7) scale(0.947)">${markArt(ICON_PALETTES[key], { tile: false })}</g>`, 108);
}

function render(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

function write(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

const keys = Object.keys(ICON_PALETTES);
const publicDir = join(root, 'web/public');
const iconsDir = join(publicDir, 'icons');

// ----------------------------- web: SVGs -----------------------------
write(join(publicDir, 'favicon.svg'), `${tileSvg('midnight')}\n`);
for (const key of keys) {
  write(join(iconsDir, `icon-${key}.svg`), `${tileSvg(key)}\n`);
  write(join(iconsDir, `icon-${key}-192.png`), render(tileSvg(key), 192));
  write(join(iconsDir, `icon-${key}-512.png`), render(tileSvg(key), 512));
}
// Keep the older file names, which browsers and installed PWAs may still ask for.
write(join(iconsDir, 'icon-light.svg'), `${tileSvg('paper')}\n`);
write(join(iconsDir, 'icon-amber.svg'), `${tileSvg('amber')}\n`);
write(join(iconsDir, 'icon-light-192.png'), readFileSync(join(iconsDir, 'icon-paper-192.png')));
write(join(iconsDir, 'icon-light-512.png'), readFileSync(join(iconsDir, 'icon-paper-512.png')));
write(join(iconsDir, 'icon-amber-192.png'), readFileSync(join(iconsDir, 'icon-amber-192.png')));
write(join(iconsDir, 'icon-amber-512.png'), readFileSync(join(iconsDir, 'icon-amber-512.png')));
write(join(iconsDir, 'icon-192.png'), readFileSync(join(iconsDir, 'icon-midnight-192.png')));
write(join(iconsDir, 'icon-512.png'), readFileSync(join(iconsDir, 'icon-midnight-512.png')));
write(join(iconsDir, 'icon-maskable.svg'), `${maskableSvg('midnight')}\n`);
write(join(iconsDir, 'icon-maskable-512.png'), render(maskableSvg('midnight'), 512));
// iPhone/iPad home screen icon: full-bleed square; iOS adds its own rounded mask.
write(join(iconsDir, 'apple-touch-icon.png'), render(maskableSvg('midnight', 0.72), 180));

// ----------------------------- Tauri desktop source -----------------------------
const tauriIcons = join(root, 'apps/keystone-app/src-tauri/icons');
write(join(tauriIcons, 'icon.png'), render(tileSvg('midnight'), 1024));

// ----------------------------- Android launcher icons -----------------------------
const androidDir = join(tauriIcons, 'android');
const densities = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
];
for (const key of keys) {
  for (const [density, size] of densities) {
    const dir = join(androidDir, `mipmap-${density}`);
    write(join(dir, `ic_launcher_${key}.png`), render(tileSvg(key), size));
    write(join(dir, `ic_launcher_${key}_round.png`), render(roundSvg(key), size));
    write(join(dir, `ic_launcher_${key}_foreground.png`), render(foregroundSvg(key), Math.round(size * (108 / 48))));
  }
  write(
    join(androidDir, `mipmap-anydpi-v26/ic_launcher_${key}.xml`),
    `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <foreground android:drawable="@mipmap/ic_launcher_${key}_foreground"/>\n  <background android:drawable="@color/ic_launcher_${key}_background"/>\n</adaptive-icon>\n`,
  );
}
// Default launcher icon (used by Android settings and older launchers) = Midnight.
for (const [density, size] of densities) {
  const dir = join(androidDir, `mipmap-${density}`);
  write(join(dir, 'ic_launcher.png'), render(tileSvg('midnight'), size));
  write(join(dir, 'ic_launcher_round.png'), render(roundSvg('midnight'), size));
  write(join(dir, 'ic_launcher_foreground.png'), render(foregroundSvg('midnight'), Math.round(size * (108 / 48))));
}
write(
  join(androidDir, 'mipmap-anydpi-v26/ic_launcher.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n  <background android:drawable="@color/ic_launcher_background"/>\n</adaptive-icon>\n`,
);
write(
  join(androidDir, 'values/ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${ICON_PALETTES.midnight.tile}</color>\n</resources>\n`,
);
const colorLines = keys.map((key) => `    <color name="ic_launcher_${key}_background">${ICON_PALETTES[key].tile}</color>`).join('\n');
write(
  join(androidDir, 'values/keystone_icon_colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${colorLines}\n</resources>\n`,
);

console.log(`Generated icons for ${keys.length} palettes (${keys.join(', ')}).`);
