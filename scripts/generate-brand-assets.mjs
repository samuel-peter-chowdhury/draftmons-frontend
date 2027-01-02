/**
 * Renders every Draftmons brand asset from the canonical logo.
 *
 * Reads:  public/brand/draftmons-logo.svg, scripts/brand/fonts/SpaceGrotesk-*.ttf
 * Writes: src/app/icon.svg (adaptive light/dark), src/app/favicon.ico (16/32/48),
 *         src/app/apple-icon.png, public/brand/draftmons-icon-{192,512}.png,
 *         src/app/opengraph-image.png, src/app/twitter-image.png (+ .alt.txt for both).
 *
 * Rerun whenever public/brand/draftmons-logo.svg changes, then commit the outputs (from
 * draftmons-frontend/):
 *   node scripts/generate-brand-assets.mjs
 * Idempotent: a second run rewrites byte-identical files. Uses sharp, which Next already installs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(ROOT, ...p);

// Text must come from the committed fonts, never system fonts. sharp's `fontfile` only works
// through fontconfig, and on macOS Pango defaults to CoreText, which silently ignores it (the
// card renders in Helvetica). So force the fontconfig backend, pointed at a config that knows
// only scripts/brand/fonts/. Both env vars must be set before sharp loads.
const FC_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'draftmons-brand-fc-'));
fs.writeFileSync(
  path.join(FC_DIR, 'fonts.conf'),
  `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig><dir>${at('scripts/brand/fonts')}</dir><cachedir>${FC_DIR}</cachedir></fontconfig>\n`,
);
process.env.FONTCONFIG_FILE = path.join(FC_DIR, 'fonts.conf');
process.env.PANGOCAIRO_BACKEND = 'fc';
const { default: sharp } = await import('sharp');

const BACKGROUND = '#0A0A0F';
const BACKGROUND_RGB = { r: 10, g: 10, b: 15, alpha: 1 };
const FOREGROUND = '#FAFAFA';
const MUTED = '#A1A1AA';
const ALT_TEXT = 'Draftmons — Pokémon draft league management';
const FONT_SEMIBOLD = at('scripts/brand/fonts/SpaceGrotesk-SemiBold.ttf');
const FONT_MEDIUM = at('scripts/brand/fonts/SpaceGrotesk-Medium.ttf');

const SOURCE = fs.readFileSync(at('public/brand/draftmons-logo.svg'), 'utf8');
const ROOT_ATTRS = 'viewBox="0 0 640 640" width="640" height="640"';
if (!SOURCE.includes(ROOT_ATTRS)) throw new Error(`draftmons-logo.svg: expected ${ROOT_ATTRS}`);

// The drawn shape only covers part of the 640x640 viewBox; crop to it so sizes and padding are
// measured on the visible emblem rather than on empty margin. Hand-measured from the current
// path outline: if the logo's shape changes, update CROP too, or the outputs clip or go off-centre.
const CROP = { x: 15.669441634289, y: 93.5, w: 608.661116731422, h: 453 };
const ASPECT = CROP.h / CROP.w;

/** The emblem alone, transparent, `width` px wide (height follows the aspect ratio). */
async function emblem(width) {
  const height = Math.round(width * ASPECT);
  const svg = SOURCE.replace(
    ROOT_ATTRS,
    `viewBox="${CROP.x} ${CROP.y} ${CROP.w} ${CROP.h}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet"`,
  );
  return sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject: true });
}

/** The emblem centered on a square background tile, emblem width ~68% of the tile. */
async function tile(size) {
  const { data, info } = await emblem(Math.round(size * 0.68));
  return sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND_RGB } })
    .composite([
      {
        input: data,
        left: Math.round((size - info.width) / 2),
        top: Math.round((size - info.height) / 2),
      },
    ])
    .png()
    .toBuffer();
}

/** PNG-embedded ICO: 6-byte ICONDIR + one 16-byte ICONDIRENTRY per image + the PNG bytes. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // palette colors
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

/** Text rendered with a committed font file (not system fonts), transparent background. */
function text(markup, font, fontfile, spacing = 0) {
  return sharp({ text: { text: markup, font, fontfile, rgba: true, dpi: 72, spacing } })
    .png()
    .toBuffer({ resolveWithObject: true });
}

/** 1200x630 link-preview card: emblem left, wordmark and tagline right. */
async function openGraph() {
  const W = 1200;
  const H = 630;
  const EMBLEM_LEFT = 96;
  const EMBLEM_HEIGHT = 300;
  const GAP = 64;
  const LINE_GAP = 20;

  const mark = await emblem(Math.round(EMBLEM_HEIGHT / ASPECT));
  const title = await text(
    `<span foreground="${FOREGROUND}">Draftmons</span>`,
    'Space Grotesk SemiBold 110',
    FONT_SEMIBOLD,
  );
  // Two lines: one line at a legible size is wider than the space right of the emblem.
  const tagline = await text(
    `<span foreground="${MUTED}">Pokémon draft league\nmanagement</span>`,
    'Space Grotesk Medium 44',
    FONT_MEDIUM,
    0,
  );

  const textLeft = EMBLEM_LEFT + mark.info.width + GAP;
  if (textLeft + Math.max(title.info.width, tagline.info.width) > W - 64) {
    throw new Error('opengraph-image: text would clip the right edge; retune the layout');
  }
  const blockHeight = title.info.height + LINE_GAP + tagline.info.height;
  const blockTop = Math.round((H - blockHeight) / 2);

  return sharp({ create: { width: W, height: H, channels: 4, background: BACKGROUND_RGB } })
    .composite([
      { input: mark.data, left: EMBLEM_LEFT, top: Math.round((H - mark.info.height) / 2) },
      { input: title.data, left: textLeft, top: blockTop },
      { input: tagline.data, left: textLeft, top: blockTop + title.info.height + LINE_GAP },
    ])
    .png()
    .toBuffer();
}

/** Adaptive favicon: transparent emblem whose light half turns dark on light browser chrome. */
function adaptiveIcon() {
  const style = [
    '  <style>',
    '    .dm-amber { fill: #F59E0B; }',
    `    .dm-light { fill: ${FOREGROUND}; }`,
    `    @media (prefers-color-scheme: light) { .dm-light { fill: ${BACKGROUND}; } }`,
    '  </style>',
  ].join('\n');
  let out = SOURCE.replace(/ *<!--[\s\S]*?-->\n/, '')
    .replace(/ *<desc>[\s\S]*?<\/desc>\n/, '')
    .replace('  <defs>', `${style}\n  <defs>`)
    .replace(
      '<use href="#draftmons-half" fill="#F59E0B"/>',
      '<use href="#draftmons-half" class="dm-amber"/>',
    )
    .replace(/fill="#FAFAFA"/g, 'class="dm-light"');
  if (/fill="#/.test(out)) throw new Error('icon.svg: a hard-coded fill survived the rewrite');
  out = `<!-- Generated by scripts/generate-brand-assets.mjs from public/brand/draftmons-logo.svg; do not edit. -->\n${out}`;
  return out;
}

function write(rel, data) {
  fs.mkdirSync(path.dirname(at(rel)), { recursive: true });
  fs.writeFileSync(at(rel), data);
  console.log(`wrote ${rel}`);
}

write('src/app/icon.svg', adaptiveIcon());

const icoSizes = [16, 32, 48];
const icoImages = await Promise.all(
  icoSizes.map(async (size) => ({ size, png: await tile(size) })),
);
write('src/app/favicon.ico', ico(icoImages));

write('src/app/apple-icon.png', await tile(180));
write('public/brand/draftmons-icon-192.png', await tile(192));
write('public/brand/draftmons-icon-512.png', await tile(512));

const og = await openGraph();
write('src/app/opengraph-image.png', og);
write('src/app/twitter-image.png', og);
write('src/app/opengraph-image.alt.txt', ALT_TEXT);
write('src/app/twitter-image.alt.txt', ALT_TEXT);

fs.rmSync(FC_DIR, { recursive: true, force: true });
