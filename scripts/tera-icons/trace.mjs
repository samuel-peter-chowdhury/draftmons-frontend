/**
 * Tera-type icon tracer: reference images -> src/lib/teraIcons.ts
 *
 * Produces one white-glyph SVG path per tera type (18 types + Stellar), normalised into a shared
 * `0 0 100 100` viewBox (glyph centred on 50,50, fitted to a ~60-unit box) so TeraTypeIcon can
 * draw it over its own coloured circle (r=50).
 *
 * Prerequisites (deliberately NOT dependencies of this package):
 *   - ImageMagick 7 (`magick`) on PATH, or MAGICK=/path/to/magick.
 *   - The npm `potrace` package (JS port of potrace), installed in a scratch dir outside the repo:
 *       mkdir -p "$TMPDIR/tera-trace" && cd "$TMPDIR/tera-trace" && npm init -y && npm i potrace
 *     then point POTRACE_DIR at that dir (defaults to "$TMPDIR/tera-trace").
 *   - The reference images, by default in ../reference-docs/tera-type-reference relative to the
 *     draftmons hub (override with TERA_REF_DIR):
 *       d51430c90ex81.jpg  — 18 white glyphs on coloured circles, 3 rows x 6
 *       tera_type_stellar_symbol_paldea_by_jormxdos_dg5qm2y-fullview.png — Stellar star
 *
 * Run (from draftmons-frontend/):
 *   TERA_REF_DIR=/abs/path/to/tera-type-reference node scripts/tera-icons/trace.mjs
 *   node scripts/tera-icons/sheet.mjs <out-dir>   # optional: visual contact sheet for checking
 *
 * Paths keep potrace's hole orientation and holes are separate subpaths, so render them with
 * fill-rule="evenodd" (nonzero also works, but evenodd is the contract).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, '../..');
const MAGICK = process.env.MAGICK || 'magick';
const POTRACE_DIR = process.env.POTRACE_DIR || path.join(os.tmpdir(), 'tera-trace');
// default: the hub's reference-docs, whether run from a work-item tree or the hub checkout
const REF_DIR =
  process.env.TERA_REF_DIR ||
  [
    path.resolve(FRONTEND, '../../../reference-docs/tera-type-reference'),
    path.resolve(FRONTEND, '../reference-docs/tera-type-reference'),
  ].find((d) => fs.existsSync(d));
if (!REF_DIR) throw new Error('reference images not found; set TERA_REF_DIR');
const GRID_SRC = path.join(REF_DIR, 'd51430c90ex81.jpg');
const STELLAR_SRC = path.join(
  REF_DIR,
  'tera_type_stellar_symbol_paldea_by_jormxdos_dg5qm2y-fullview.png',
);
const OUT = path.join(FRONTEND, 'src/lib/teraIcons.ts');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'tera-work-'));
const CROP_DIR = process.env.TERA_CROP_DIR; // optional: save source crops for the contact sheet

const require = createRequire(path.join(POTRACE_DIR, 'package.json'));
const { Potrace } = require('potrace');

const GRID = [
  ['bug', 'grass', 'fairy', 'normal', 'dragon', 'psychic'],
  ['ghost', 'ground', 'steel', 'fire', 'flying', 'ice'],
  ['electric', 'rock', 'dark', 'water', 'fighting', 'poison'],
];
const ORDER = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
  'stellar',
];

const UPSCALE = 4; // trace the grid glyphs at 4x (smooth-resampled) for cleaner curves
// glyph bounding box (max side) in viewBox units: the glyph keeps its size relative to its source
// circle (0.51-0.64 of the diameter in the grid, scaled x1.04 so the mean lands near 60), clamped into this band so optical size stays even
const SIZE_MIN = 58;
const SIZE_MAX = 62;
const STELLAR_SIZE = 62;
const BLUR = '0x1.5'; // smooths JPEG wobble at 4x before thresholding (fewer, cleaner curves)
const TRACE_OPTS = { turdSize: 60, alphaMax: 1, optCurve: true, optTolerance: 0.8 };

// ---------------------------------------------------------------- image helpers

/** Read an image region as raw RGB via ImageMagick. */
function readRgb(src, args) {
  const buf = execFileSync(MAGICK, [src, ...args, '-depth', '8', 'rgb:-'], {
    maxBuffer: 1 << 28,
  });
  const size = execFileSync(MAGICK, [src, ...args, '-format', '%w %h', 'info:'])
    .toString()
    .trim()
    .split(' ')
    .map(Number);
  return { w: size[0], h: size[1], data: buf };
}

/** Write a 0/1 mask (1 = glyph) as a black-on-white PNG for potrace. */
function writeMask(mask, w, h, name) {
  const pgm = path.join(WORK, `${name}.pgm`);
  const png = path.join(WORK, `${name}.png`);
  const header = Buffer.from(`P5\n${w} ${h}\n255\n`);
  const body = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) body[i] = mask[i] ? 0 : 255;
  fs.writeFileSync(pgm, Buffer.concat([header, body]));
  execFileSync(MAGICK, [pgm, png]);
  return png;
}

function maskBBox(mask, w, h) {
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/** Run potrace on a mask PNG and return its curves. */
function trace(png, opts) {
  return new Promise((resolve, reject) => {
    const p = new Potrace({ ...TRACE_OPTS, ...opts, threshold: 128, blackOnWhite: true });
    p.loadImage(png, (err) => {
      if (err) return reject(err);
      p.getPathTag(); // forces bitmap -> pathlist processing
      resolve(p._pathlist.map((pp) => pp.curve));
    });
  });
}

/**
 * Render potrace curves to a compact relative path string, applying (x,y) -> (x*s+tx, y*s+ty)
 * and rounding to 1 decimal. Relative offsets are taken between *rounded* absolute points so
 * rounding error never accumulates.
 */
function renderPath(curves, s, tx, ty) {
  const r = (v) => Math.round(v * 10) / 10;
  // shortest SVG number: "0.5" -> ".5", "-0.5" -> "-.5", "3.0" -> "3"
  const num = (v) => {
    const t = (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
    return t === '-0' ? '0' : t.replace(/^(-?)0\./, '$1.');
  };
  // a separator is only needed when the next number could be read as part of the previous one
  const needsSpace = (prev, next) =>
    !(next.startsWith('-') || (next.startsWith('.') && prev.includes('.')));
  const join = (nums) =>
    nums.map(num).reduce((acc, n, i, all) => {
      if (i === 0) return n;
      return acc + (needsSpace(all[i - 1], n) ? ' ' : '') + n;
    }, '');
  const out = [];
  for (const c of curves) {
    const P = (pt) => [r(pt.x * s + tx), r(pt.y * s + ty)];
    let cur = P(c.c[(c.n - 1) * 3 + 2]);
    let d = `M${join(cur)}`;
    let lastCmd = '';
    let lastNum = '';
    const emit = (cmd, nums) => {
      const str = join(nums);
      d += lastCmd === cmd ? (needsSpace(lastNum, str) ? ' ' : '') + str : cmd + str;
      lastCmd = cmd;
      lastNum = num(nums[nums.length - 1]);
    };
    c.tag.forEach((tag, i) => {
      const p1 = P(c.c[i * 3 + 1]);
      const p2 = P(c.c[i * 3 + 2]);
      if (tag === 'CURVE') {
        const p0 = P(c.c[i * 3]);
        emit(
          'c',
          [p0, p1, p2].flatMap((p) => [p[0] - cur[0], p[1] - cur[1]]),
        );
      } else {
        emit('l', [p1[0] - cur[0], p1[1] - cur[1], p2[0] - p1[0], p2[1] - p1[1]]);
      }
      cur = p2;
    });
    // potrace curves end where they start, so a plain close is exact
    out.push(`${d}z`);
  }
  return out.join('');
}

function normalise(curves, bbox, size) {
  const bw = bbox.x1 - bbox.x0;
  const bh = bbox.y1 - bbox.y0;
  const s = size / Math.max(bw, bh);
  const cx = (bbox.x0 + bbox.x1) / 2;
  const cy = (bbox.y0 + bbox.y1) / 2;
  return renderPath(curves, s, 50 - cx * s, 50 - cy * s);
}

// ---------------------------------------------------------------- the 18-type grid

function colourful([r, g, b]) {
  return Math.max(r, g, b) - Math.min(r, g, b) > 40 || Math.max(r, g, b) < 200;
}

function runs(profile, th) {
  const out = [];
  let s = null;
  profile.forEach((v, i) => {
    if (v > th && s === null) s = i;
    if (v <= th && s !== null) {
      out.push([s, i - 1]);
      s = null;
    }
  });
  if (s !== null) out.push([s, profile.length - 1]);
  return out;
}

async function traceGrid() {
  const img = readRgb(GRID_SRC, []);
  const px = (x, y) => {
    const i = (y * img.w + x) * 3;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const cols = Array.from({ length: img.w }, (_, x) => {
    let n = 0;
    for (let y = 0; y < img.h; y++) n += colourful(px(x, y)) ? 1 : 0;
    return n;
  });
  const rows = Array.from({ length: img.h }, (_, y) => {
    let n = 0;
    for (let x = 0; x < img.w; x++) n += colourful(px(x, y)) ? 1 : 0;
    return n;
  });
  const colRuns = runs(cols, 5);
  const rowRuns = runs(rows, 5);
  if (colRuns.length !== 6 || rowRuns.length !== 3) {
    throw new Error(`expected a 6x3 grid, got ${colRuns.length}x${rowRuns.length}`);
  }

  const result = {};
  for (let ri = 0; ri < 3; ri++) {
    for (let ci = 0; ci < 6; ci++) {
      const name = GRID[ri][ci];
      // circle bbox inside this cell (circle edge = colourful pixels)
      const [cx0, cx1] = colRuns[ci];
      const [ry0, ry1] = rowRuns[ri];
      let x0 = 1e9;
      let x1 = -1;
      let y0 = 1e9;
      let y1 = -1;
      for (let y = ry0; y <= ry1; y++) {
        for (let x = cx0; x <= cx1; x++) {
          if (!colourful(px(x, y))) continue;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
      const R = (x1 - x0 + 1 + (y1 - y0 + 1)) / 4;
      const ccx = (x0 + x1 + 1) / 2;
      const ccy = (y0 + y1 + 1) / 2;
      const pad = Math.ceil(R) + 2;
      const crop = `${pad * 2}x${pad * 2}+${Math.round(ccx - pad)}+${Math.round(ccy - pad)}`;
      if (CROP_DIR) {
        fs.mkdirSync(CROP_DIR, { recursive: true });
        execFileSync(MAGICK, [
          GRID_SRC,
          '-crop',
          crop,
          '+repage',
          path.join(CROP_DIR, `${name}.png`),
        ]);
      }
      const up = readRgb(GRID_SRC, [
        '-crop',
        crop,
        '+repage',
        '-filter',
        'Lanczos',
        '-resize',
        `${UPSCALE * 100}%`,
        '-blur',
        BLUR,
      ]);
      const ox = ccx - Math.round(ccx - pad); // circle centre within crop (source px)
      const oy = ccy - Math.round(ccy - pad);
      const Ru = R * UPSCALE;
      const cxu = ox * UPSCALE;
      const cyu = oy * UPSCALE;
      // "whiteness" = min channel; estimate the circle's own background from an inner annulus
      const minAt = (i) => Math.min(up.data[i * 3], up.data[i * 3 + 1], up.data[i * 3 + 2]);
      const ring = [];
      for (let y = 0; y < up.h; y++) {
        for (let x = 0; x < up.w; x++) {
          const d = Math.hypot(x + 0.5 - cxu, y + 0.5 - cyu);
          if (d > 0.8 * Ru && d < 0.88 * Ru) ring.push(minAt(y * up.w + x));
        }
      }
      ring.sort((a, b) => a - b);
      const bg = ring[Math.floor(ring.length / 2)];
      const th = (bg + 250) / 2;
      const mask = new Uint8Array(up.w * up.h);
      for (let y = 0; y < up.h; y++) {
        for (let x = 0; x < up.w; x++) {
          const d = Math.hypot(x + 0.5 - cxu, y + 0.5 - cyu);
          if (d < 0.9 * Ru && minAt(y * up.w + x) > th) mask[y * up.w + x] = 1;
        }
      }
      const png = writeMask(mask, up.w, up.h, name);
      const curves = await trace(png, {});
      const bbox = maskBBox(mask, up.w, up.h);
      const rel = Math.max(bbox.x1 - bbox.x0, bbox.y1 - bbox.y0) / (2 * Ru);
      const size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, rel * 104));
      result[name] = normalise(curves, bbox, size);
      console.log(
        `${name.padEnd(9)} circle r=${R.toFixed(1)} bg=${bg} th=${th.toFixed(0)} ` +
          `glyph/diameter=${rel.toFixed(2)} size=${size.toFixed(1)} bytes=${result[name].length}`,
      );
    }
  }
  return result;
}

// ---------------------------------------------------------------- stellar

async function traceStellar() {
  // silhouette = non-white pixels; the inner white shapes become holes automatically
  const S = 600;
  const img = readRgb(STELLAR_SRC, [
    '-alpha',
    'remove',
    '-filter',
    'Lanczos',
    '-resize',
    `${S}x${S}`,
  ]);
  const mask = new Uint8Array(img.w * img.h);
  for (let i = 0; i < img.w * img.h; i++) {
    const m = Math.min(img.data[i * 3], img.data[i * 3 + 1], img.data[i * 3 + 2]);
    if (m < 200) mask[i] = 1;
  }
  if (CROP_DIR) {
    execFileSync(MAGICK, [STELLAR_SRC, '-resize', '128x128', path.join(CROP_DIR, 'stellar.png')]);
  }
  const png = writeMask(mask, img.w, img.h, 'stellar');
  const curves = await trace(png, { alphaMax: 0.6 }); // the star is all straight edges
  const bbox = maskBBox(mask, img.w, img.h);
  const d = normalise(curves, bbox, STELLAR_SIZE);
  console.log(`stellar   bytes=${d.length}`);
  return d;
}

// ---------------------------------------------------------------- main

const paths = { ...(await traceGrid()), stellar: await traceStellar() };
const body = ORDER.map((k) => `  ${k}:\n    '${paths[k]}',`).join('\n');
const ts = `// GENERATED by scripts/tera-icons/trace.mjs — do not edit by hand; re-run the script.
// White tera-type glyphs in a shared 0 0 100 100 viewBox, centred on (50,50). Render each path
// with fill-rule="evenodd" (holes are separate subpaths) over a circle of r=50.

export const TERA_ICON_VIEWBOX = '0 0 100 100';

export const TERA_ICON_PATHS: Record<string, string> = {
${body}
};
`;
fs.writeFileSync(OUT, ts);
// keep the generated file exactly as the repo's Prettier config would format it
execFileSync('npx', ['prettier', '--write', OUT], { cwd: FRONTEND, stdio: 'ignore' });
fs.rmSync(WORK, { recursive: true, force: true });
console.log(`wrote ${path.relative(FRONTEND, OUT)} (${Buffer.byteLength(ts)} bytes)`);
