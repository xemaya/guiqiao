// Development only. Rebuild a chapter from the original transparent paintings.
// node tools/scrolls/pack.mjs <source directory> [chapter ...]   (sharp 0.34.5)
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chapters } from './plates.mjs';

const sharp = createRequire(import.meta.url)('sharp');
const root = fileURLToPath(new URL('../../', import.meta.url));
const [src = 'assets/raw/scrolls', ...keys] = process.argv.slice(2);
const opts = { quality: 94, alphaQuality: 100, smartSubsample: true, effort: 5 };
const read = async (name) => JSON.parse(await readFile(resolve(root, 'src', name + '.json'), 'utf8'));
const write = (name, data) => writeFile(resolve(root, 'src', name + '.json'), data);
const art = await read('art'),
  cast = await read('cast');
const raw = (file) => resolve(src, file + '.png');
const output = (name) => resolve(root, 'assets/art', name + '.webp');
const round = (n) => Math.round(n * 1000) / 1000;

// Cell edges can differ by row. Exclude isolated, near-invisible alpha when locating
// the bounds. Never remove the plume, blade or sleeve from the actual crop.
async function cells(file, rows, options = {}) {
  const image = sharp(raw(file));
  const { width, height } = await image.metadata();
  const out = [];
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    const ys = options.y || [];
    const xs = (Array.isArray(options.x?.[0]) ? options.x[j] : options.x) || [];
    for (let i = 0; i < row.length; i++) {
      const top = options.top?.[j]?.[i] ?? ys[j] ?? Math.round((j * height) / rows.length);
      const bottom = options.bottom?.[j]?.[i] ?? ys[j + 1] ?? Math.round(((j + 1) * height) / rows.length);
      if (!row[i]) continue;
      const left = options.left?.[j]?.[i] ?? xs[i] ?? Math.round((i * width) / row.length);
      const right = options.right?.[j]?.[i] ?? xs[i + 1] ?? Math.round(((i + 1) * width) / row.length);
      const w = right - left,
        h = bottom - top;
      let box = { left, top, width: w, height: h };
      // A sword tip can extend into the empty space beside a neighbour.
      const keep = options.keep;
      let piece = image;
      if (keep) {
        const { data, info } = await image.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        for (let y = top; y < bottom; y++)
          for (let x = left; x < right; x++) if (!keep(i, j, x, y)) data[(y * width + x) * 4 + 3] = 0;
        piece = sharp(data, { raw: info });
      }
      if (!options.full) {
        const a = await piece.clone().extract(box).ensureAlpha().extractChannel('alpha').raw().toBuffer();
        let x0 = w,
          x1 = -1,
          y0 = h,
          y1 = -1;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            if (a[y * w + x] < 55) continue;
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
        assert.ok(x1 > x0 && y1 > y0, file + ' empty ' + i + '/' + j);
        const pad = options.pad ?? 2;
        x0 = Math.max(0, x0 - pad);
        y0 = Math.max(0, y0 - pad);
        x1 = Math.min(w, x1 + 1 + pad);
        y1 = Math.min(h, y1 + 1 + pad);
        box = { left: left + x0, top: top + y0, width: x1 - x0, height: y1 - y0 };
      }
      out.push({ spec: row[i], box, source: piece.clone().extract(box) });
    }
  }
  return out;
}

async function scenery(file, rows, options) {
  for (const { spec, box, source } of await cells(file, rows, options)) {
    const [key, maxW = 2400] = Array.isArray(spec) ? spec : [spec];
    const { width, height } = await source
      .resize({ width: maxW, withoutEnlargement: true })
      .webp(opts)
      .toFile(output(key));
    art[key] = [width, height];
    console.log(key, width, height);
  }
}

// Points in the production tables are fractions of each individual cutout.
// Heights are world units, independent of its packing resolution.
async function figures(file, rows, options) {
  const list = [];
  for (const { spec, box, source } of await cells(file, rows, options)) {
    const [key, tall, foot = 0.5, head = [0.5, 0.13], tip, flex = 0, max = 660] = spec;
    const h = Math.max(8, Math.min(Math.round(tall * 2.45), box.height, max));
    const w = Math.max(4, Math.round((box.width * h) / box.height));
    const input = await source.ensureAlpha().resize(w, h, { fit: 'fill' }).png().toBuffer();
    const a = await sharp(input).extractChannel('alpha').raw().toBuffer();
    const cell = Math.max(16, tall / 19, Math.sqrt((tall * tall * w) / h / 560));
    const ny = Math.max(1, Math.round(tall / cell)),
      nx = Math.max(1, Math.round((tall * w) / h / cell));
    const used = new Uint16Array(nx * ny);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (a[y * w + x] > 24) used[Math.floor((y * ny) / h) * nx + Math.floor((x * nx) / w)]++;
    const c = Array.from(used, (n) => (n ? '1' : '0')).join('');
    const anchor = ([x, y]) => [round(x * w), round(y * h)];
    let weights = '';
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) {
        const k = flex * Math.max(0, 1 - (x / nx) * 2.5) * Math.min(1, (y / ny) * 6);
        weights += Math.min(9, Math.round(k));
      }
    const meta = {
      o: anchor(Array.isArray(foot) ? foot : [foot, 1 - 1.5 / h]),
      s: tall / h,
      h: anchor(head),
      t: tip && anchor(tip),
      g: [nx, ny],
      c,
      w: weights,
    };
    assert.ok(c.includes('1') && c.split('1').length < 701 && weights.length <= 2400, key);
    if (process.env.BOUNDS) console.log(key, Object.values(box).join(','), w, h);
    list.push({ key, w, h, input, meta });
  }
  return list;
}
async function pack(name, items, width = 2048, standby = false) {
  const pad = 14,
    rows = [],
    layers = [],
    frames = {};
  let bottom = pad;
  for (const f of items.sort((a, b) => b.h - a.h || b.w - a.w)) {
    let row = rows.find((s) => s.x + f.w + pad <= width);
    if (!row) {
      row = { x: pad, y: bottom };
      rows.push(row);
      bottom += f.h + pad;
    }
    const { x, y } = row;
    assert(!frames[f.key] && x + f.w + pad <= width, f.key);
    frames[f.key] = { r: [x, y, f.w, f.h], ...f.meta };
    layers.push({ input: f.input, left: x, top: y });
    row.x += f.w + pad;
  }
  const height = Math.ceil(bottom / 4) * 4;
  assert(height <= 4096 && width <= 4096, name + ' too big ' + height);
  const dir = resolve(root, 'docs/后章美术/储备');
  if (standby) await mkdir(dir, { recursive: true });
  await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
    .composite(layers)
    .webp(opts)
    .toFile(standby ? resolve(dir, 'cast_' + name + '.webp') : output('cast_' + name));
  const sheet = { size: [width, height], frames };
  if (standby) await writeFile(resolve(dir, name + '.json'), JSON.stringify(sheet));
  else cast[name] = sheet;
  console.log(name, width, height, layers.length + ' frames');
}

for (const name of keys.length ? keys : Object.keys(chapters)) {
  const def = chapters[name];
  assert(def, 'unknown group ' + name);
  for (const [file, key] of def.sky || []) await scenery(file, [[key]], { full: true });
  for (const sheet of def.props || []) await scenery(...sheet);
  const list = [];
  for (const sheet of def.actors || []) list.push(...(await figures(...sheet)));
  for (const [chapter, keys] of Object.entries(def.reprise || {})) {
    const pending = new Set(keys);
    for (const [file, rows, options] of chapters[chapter].actors) {
      // Keep cell coordinates, neighbouring masks and original dimensions.
      const selected = rows.map((row) => row.map((spec) => (spec && pending.delete(spec[0]) ? spec : null)));
      if (selected.some((row) => row.some(Boolean))) list.push(...(await figures(file, selected, options)));
    }
    assert.equal(pending.size, 0, chapter + ' missing ' + [...pending].join(', '));
  }
  if (list.length) await pack(name, list, def.width, def.reserve);
}
assert(Object.keys(cast).length <= 16);
await write('cast', JSON.stringify(cast));
await write(
  'art',
  '{\n' +
    Object.entries(art)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v))
      .join(',\n') +
    '\n}\n',
);
