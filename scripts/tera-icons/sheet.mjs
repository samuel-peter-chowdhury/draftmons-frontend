/**
 * Visual check for the generated tera icons: renders a contact sheet with, per type, the source
 * crop next to the traced glyph on its circle at 128 / 20 / 13 / 10 px, on a dark background.
 *
 * Prerequisites: ImageMagick 7 (`magick`, or MAGICK=/path). Run trace.mjs with TERA_CROP_DIR set
 * first so the source crops exist, then (from draftmons-frontend/):
 *   node scripts/tera-icons/sheet.mjs <crop-dir> <out-dir>
 * Writes <out-dir>/contact-sheet.png, zoom-128.png and tiny-zoom.png (20/13/10 px, 6x point-zoom).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAGICK = process.env.MAGICK || 'magick';
const [cropDir, outDir] = process.argv.slice(2);
if (!cropDir || !outDir) throw new Error('usage: sheet.mjs <crop-dir> <out-dir>');

// snapshot of pokemon_type.color (Stellar uses STELLAR_GRADIENT from TypeBadge.tsx instead)
const COLORS = {
  normal: '#a8a77a',
  fire: '#ee8130',
  water: '#6390f0',
  electric: '#f7d02c',
  grass: '#7ac74c',
  ice: '#96d9d6',
  fighting: '#c22e28',
  poison: '#a33ea1',
  ground: '#e2bf65',
  flying: '#a98ff3',
  psychic: '#f95587',
  bug: '#a6b91a',
  rock: '#b6a136',
  ghost: '#735797',
  dragon: '#6f35fc',
  dark: '#705746',
  steel: '#b7b7ce',
  fairy: '#d685ad',
};
const STELLAR_STOPS = ['#ee8130', '#f7d02c', '#7ac74c', '#6390f0', '#a33ea1'];

const src = fs.readFileSync(path.resolve(HERE, '../../src/lib/teraIcons.ts'), 'utf8');
const paths = Object.fromEntries(
  [...src.matchAll(/^ {2}(\w+):\s*'([^']+)',/gm)].map((m) => [m[1], m[2]]),
);

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'tera-sheet-'));
const BG = '#0f172a';

// ImageMagick's internal SVG renderer ignores gradients, so the circle is drawn by magick itself
// and only the glyph goes through the SVG renderer.
function circle(name, px, out) {
  const disc = [
    '(',
    '-size',
    `${px}x${px}`,
    'xc:none',
    '-fill',
    'white',
    '-draw',
    `circle ${px / 2},${px / 2} ${px / 2},0`,
    ')',
  ];
  let fill;
  if (name === 'stellar') {
    const seg = Math.ceil(px / (STELLAR_STOPS.length - 1));
    fill = ['('];
    for (let i = 0; i < STELLAR_STOPS.length - 1; i++) {
      fill.push(
        '-size',
        `${seg}x${px}`,
        '-define',
        'gradient:direction=east',
        `gradient:${STELLAR_STOPS[i]}-${STELLAR_STOPS[i + 1]}`,
      );
    }
    fill.push('+append', '-crop', `${px}x${px}+0+0`, '+repage', ')');
  } else {
    fill = ['-size', `${px}x${px}`, `xc:${COLORS[name]}`];
  }
  execFileSync(MAGICK, [...fill, '-alpha', 'set', ...disc, '-compose', 'DstIn', '-composite', out]);
}

function render(name, size) {
  const px = size * 4; // render at 4x then downsample for honest anti-aliasing at tiny sizes
  const f = path.join(work, `${name}-${size}.svg`);
  const c = path.join(work, `${name}-${size}-circle.png`);
  const o = path.join(work, `${name}-${size}.png`);
  fs.writeFileSync(
    f,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 100 100"><path d="${paths[name]}" fill="#fff" fill-rule="evenodd"/></svg>`,
  );
  circle(name, px, c);
  execFileSync(MAGICK, [
    c,
    '(',
    '-background',
    'none',
    f,
    ')',
    '-composite',
    '-resize',
    `${size}x${size}`,
    o,
  ]);
  return o;
}

const rows = [];
const zoom = [];
const tiny = [];
for (const name of Object.keys(paths)) {
  const cells = [];
  const crop = path.join(cropDir, `${name}.png`);
  const cropOut = path.join(work, `${name}-crop.png`);
  execFileSync(MAGICK, [
    crop,
    '-resize',
    '128x128',
    '-gravity',
    'center',
    '-background',
    BG,
    '-extent',
    '128x128',
    cropOut,
  ]);
  cells.push(cropOut);
  const big = render(name, 128);
  cells.push(big);
  zoom.push(big);
  const tinies = [20, 13, 10].map((s) => render(name, s));
  cells.push(...tinies);
  // tiny renders blown up with nearest-neighbour so their real pixels can be inspected
  const t = path.join(work, `tiny-${name}.png`);
  execFileSync(MAGICK, [
    ...tinies.flatMap((f) => [
      '(',
      f,
      '-background',
      BG,
      '-flatten',
      '-filter',
      'point',
      '-resize',
      '600%',
      '-gravity',
      'center',
      '-background',
      BG,
      '-extent',
      '132x132',
      ')',
    ]),
    '+append',
    '-gravity',
    'north',
    '-background',
    BG,
    '-splice',
    '0x18',
    '-fill',
    '#e2e8f0',
    '-pointsize',
    '13',
    '-annotate',
    '+0+2',
    name,
    t,
  ]);
  tiny.push(t);
  const row = path.join(work, `row-${name}.png`);
  const args = [];
  for (const c of cells)
    args.push(
      '(',
      c,
      '-background',
      BG,
      '-flatten',
      '-gravity',
      'center',
      '-background',
      BG,
      '-extent',
      '140x136',
      ')',
    );
  execFileSync(MAGICK, [
    ...args,
    '+append',
    '-gravity',
    'west',
    '-background',
    BG,
    '-splice',
    '90x0',
    '-fill',
    '#e2e8f0',
    '-pointsize',
    '14',
    '-annotate',
    '+6+0',
    name,
    row,
  ]);
  rows.push(row);
}
fs.mkdirSync(outDir, { recursive: true });
execFileSync(MAGICK, [...rows, '-append', path.join(outDir, 'contact-sheet.png')]);
const z = zoom
  .map((f) => ['(', f, '-background', BG, '-flatten', '-bordercolor', BG, '-border', '6', ')'])
  .flat();
execFileSync(MAGICK, [
  '-background',
  BG,
  ...z.slice(0, 70),
  '+append',
  '(',
  ...z.slice(70),
  '+append',
  ')',
  '-append',
  path.join(outDir, 'zoom-128.png'),
]);
const tinyRows = [];
for (let i = 0; i < tiny.length; i += 4) {
  tinyRows.push('(', ...tiny.slice(i, i + 4), '-background', BG, '+append', ')');
}
execFileSync(MAGICK, [
  ...tinyRows,
  '-background',
  BG,
  '-gravity',
  'west',
  '-append',
  path.join(outDir, 'tiny-zoom.png'),
]);
fs.rmSync(work, { recursive: true, force: true });
console.log(`wrote ${outDir}/contact-sheet.png, zoom-128.png, tiny-zoom.png`);
