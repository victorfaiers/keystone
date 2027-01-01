#!/usr/bin/env node
// Generate every Keystone icon from one geometry definition:
//   - web favicon, PWA icons and colour variants (web/public)
//   - the inline logo in the static HTML pages (landing, privacy, terms)
//   - the 1024px desktop icon source (apps/keystone-app/src-tauri/icons/icon.png)
//   - Android launcher icons for each colour variant (apps/keystone-app/src-tauri/icons/android)
//
// The mark: a closed hardcover book on a rounded tile. Its cover carries a gold key
// whose bow is a keystone wedge with a keyhole. It reads as book + stone + key.
// The palette colours live in web/src/logoPalettes.json and are shared with the web app.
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
export const ICON_PALETTES = JSON.parse(readFileSync(join(root, 'web/src/logoPalettes.json'), 'utf8'));

/** Visual centre of the book art on the 64x64 grid (used to place the mark on round and adaptive icons). */
const ART_CX = 33.5;
const ART_CY = 34.45;

/**
 * The logo on a 64x64 grid: a closed hardcover book with a spine, page edges and a ribbon
 * bookmark. The gold key on the cover has a keystone-wedge bow with a keyhole, a blade and teeth.
 * `prefix` keeps gradient and clip ids unique when several logos share one HTML page.
 */
export function logoArt(p, prefix = 'ks', { tile = true } = {}) {
  const id = (n) => `${prefix}-${n}`;
  const key = (fill, dy = 0, extra = '') =>
    `<g transform="translate(0 ${dy})"${extra ? ` ${extra}` : ''}>` +
      `<path d="M29.2 16.8h12.4l-2.4 9.4h-7.6Z" fill="${fill}" stroke="${fill}" stroke-width="2.6" stroke-linejoin="round"/>` +
      `<rect x="33.65" y="26.6" width="3.5" height="18.4" rx="1.7" fill="${fill}"/>` +
      `<rect x="36.9" y="35.4" width="4.3" height="3.3" rx="1" fill="${fill}"/>` +
      `<rect x="36.9" y="40.2" width="3.3" height="3.3" rx="1" fill="${fill}"/>` +
    `</g>`;
  return [
    `<defs>`,
    `<linearGradient id="${id('tile')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.tile[0]}"/><stop offset="0.55" stop-color="${p.tile[1]}"/><stop offset="1" stop-color="${p.tile[2]}"/></linearGradient>`,
    `<linearGradient id="${id('cover')}" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="${p.cover[0]}"/><stop offset="1" stop-color="${p.cover[1]}"/></linearGradient>`,
    `<linearGradient id="${id('spine')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.spine[0]}"/><stop offset="1" stop-color="${p.spine[1]}"/></linearGradient>`,
    `<linearGradient id="${id('gold')}" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${p.gold[0]}"/><stop offset="0.5" stop-color="${p.gold[1]}"/><stop offset="1" stop-color="${p.gold[2]}"/></linearGradient>`,
    `<linearGradient id="${id('ribbon')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.ribbon[0]}"/><stop offset="1" stop-color="${p.ribbon[1]}"/></linearGradient>`,
    `<clipPath id="${id('cv')}"><rect x="15.5" y="9.5" width="33" height="43.5" rx="4"/></clipPath>`,
    `</defs>`,
    tile ? `<rect width="64" height="64" rx="15" fill="url(#${id('tile')})"/>` : '',
    `<ellipse cx="32" cy="32" rx="25" ry="25.5" fill="${p.glow}" opacity="${p.glowOpacity}"/>`,
    `<rect x="17" y="53.6" width="33.5" height="6" rx="3" fill="${p.shadow}" opacity="${p.shadowOpacity}"/>`,
    `<rect x="21" y="11.6" width="30" height="45" rx="3.2" fill="${p.pages}"/>`,
    `<rect x="48.4" y="14.5" width="1.5" height="37" rx="0.75" fill="${p.pageLine}" opacity="0.85"/>`,
    `<path d="M37.4 49h5v10.4l-2.5-2.5-2.5 2.5Z" fill="url(#${id('ribbon')})"/>`,
    `<path d="M37.4 49h1.3v9.3l-1.3 1.1Z" fill="#ffffff" opacity="0.22"/>`,
    `<g clip-path="url(#${id('cv')})">`,
    `<rect x="15.5" y="9.5" width="33" height="43.5" fill="url(#${id('cover')})"/>`,
    `<rect x="15.5" y="9.5" width="7.2" height="43.5" fill="url(#${id('spine')})"/>`,
    `<rect x="21.1" y="9.5" width="1.6" height="43.5" fill="${p.edge}" opacity="0.5"/>`,
    `<rect x="17.4" y="12.2" width="1.4" height="38" rx="0.7" fill="#ffffff" opacity="0.42"/>`,
    `<rect x="15.5" y="9.5" width="33" height="2" fill="#ffffff" opacity="0.28"/>`,
    `<rect x="26.6" y="12.8" width="19.3" height="37" rx="2.6" fill="none" stroke="${p.frame}" stroke-opacity="0.55" stroke-width="0.9"/>`,
    `</g>`,
    `<rect x="15.5" y="9.5" width="33" height="43.5" rx="4" fill="none" stroke="${p.edge}" stroke-opacity="0.45" stroke-width="0.7"/>`,
    `<g transform="translate(35.4 30.5) scale(1.03) translate(-35.4 -30.5)">`,
    key(p.emboss, 0.85, 'opacity="0.32"'),
    key(`url(#${id('gold')})`),
    `<circle cx="35.4" cy="20.7" r="2.15" fill="${p.keyhole}"/>`,
    `<path d="M33.9 21.25h3l-.55 4.1h-1.9Z" fill="${p.keyhole}"/>`,
    `<path d="M30.7 16.5l2.1-.85" stroke="#fff8e2" stroke-width="0.9" stroke-linecap="round" opacity="0.8"/>`,
    `<rect x="34.35" y="28" width="1" height="14" rx="0.5" fill="#fff3cf" opacity="0.5"/>`,
    `</g>`,
  ].join('');
}

function svgDoc(viewBox, inner, size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">${inner}</svg>`;
}

/** Rounded tile icon (the mark used on the web and in the app screens). */
function tileSvg(key) {
  return svgDoc('0 0 64 64', logoArt(ICON_PALETTES[key], `ks-${key}`), 64);
}

/** Full-bleed square with the mark kept inside the safe zone. */
function maskableSvg(key, scale = 0.7) {
  const p = ICON_PALETTES[key];
  const prefix = `ks-${key}`;
  const tx = 32 - ART_CX * scale;
  const ty = 32 - ART_CY * scale;
  return svgDoc('0 0 64 64', `<rect width="64" height="64" fill="url(#${prefix}-tile)"/><g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})">${logoArt(p, prefix, { tile: false })}</g>`, 64);
}

/** Legacy circular launcher icon. */
function roundSvg(key) {
  const p = ICON_PALETTES[key];
  const prefix = `ks-${key}`;
  const scale = 0.86;
  const tx = 32 - ART_CX * scale;
  const ty = 32 - ART_CY * scale;
  return svgDoc('0 0 64 64', `<circle cx="32" cy="32" r="32" fill="url(#${prefix}-tile)"/><g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})">${logoArt(p, prefix, { tile: false })}</g>`, 64);
}

/** Adaptive icon foreground (108dp canvas, mark inside the 66dp safe zone). */
function foregroundSvg(key) {
  const p = ICON_PALETTES[key];
  const prefix = `ks-${key}`;
  const tx = 54 - ART_CX;
  const ty = 54 - ART_CY;
  return svgDoc('0 0 108 108', `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)})">${logoArt(p, prefix, { tile: false })}</g>`, 108);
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

// ----------------------------- static HTML pages -----------------------------
// Replace every inline logo in the public pages so they always show the same art as the app.
for (const name of ['landing.html', 'privacy.html', 'terms.html', 'eula.html']) {
  const file = join(root, 'web', name);
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  let n = 0;
  const next = html.replace(/<svg viewBox="0 0 64 64" role="img" aria-label="Keystone">[\s\S]*?<\/svg>/g, () => `<svg viewBox="0 0 64 64" role="img" aria-label="Keystone">${logoArt(ICON_PALETTES.midnight, `ksh${n++}`)}</svg>`);
  if (next !== html) write(file, next);
  if (n === 0) console.warn(`No inline logo found in web/${name}`);
}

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
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${ICON_PALETTES.midnight.tile[1]}</color>\n</resources>\n`,
);
const colorLines = keys.map((key) => `    <color name="ic_launcher_${key}_background">${ICON_PALETTES[key].tile[1]}</color>`).join('\n');
write(
  join(androidDir, 'values/keystone_icon_colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${colorLines}\n</resources>\n`,
);

console.log(`Generated icons for ${keys.length} palettes (${keys.join(', ')}).`);
