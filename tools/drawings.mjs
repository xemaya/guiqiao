// Optional: pack the original transparent sheets. No sharp dependency in the game or its tests.
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const sharp = createRequire(import.meta.url)('sharp');
const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const detailed = args.includes('--hd');
const dir = resolve(args.find((a) => a !== '--hd') || 'assets/raw/drawings');
const target = resolve(root, detailed ? 'assets/detail' : 'assets/art');
if (detailed) await mkdir(target, { recursive: true });
// The external first-chapter pack predates the corrected hands and sleeves.
const raw = (name) => name === 'yin' ? resolve(root, 'docs/第一关补画/yin-v2.png') : resolve(dir, name + '.png');
const output = (name) => resolve(target, name + '.webp');
const castPath = resolve(root, 'src/cast.json');
const webp = { quality: 94, alphaQuality: 100, smartSubsample: true, effort: 6 };

// A source rectangle is [left,top,right,bottom). o,h,t are points in the original sheet.
// X and Y pitch allow for the foreshortening of a seated figure and varying source scales.
const people = [],
  valley = [];
const pose = (list, id, sheet, box, pitch, o, h = null, t = null, options = {}) =>
  list.push({ id, sheet, box, pitch: Array.isArray(pitch) ? pitch : [pitch, pitch], o, h, t, ...options });
const person = (...args) => pose(people, ...args);
const part = (...args) => pose(valley, ...args);
for (let i = 0; i < 2; i++) {
  const x = 887 * i;
  // Keep the bowl, the back elbow and the front edge of the robe in place across both beats.
  person('yin.sit' + i, 'yin', [x, 38, x + 885, 868], [0.451, 0.401], [x + 495, 787], [x + 365, 160], [x + 609, 618]);
  const k = 876 * i;
  person(
    i ? 'qin.play' : 'qin.sit',
    'qin',
    [k + 9, 45, k + 874, 869],
    [0.505, 0.37],
    [k + 449, 854],
    [k + (i ? 399 : 384), i ? 181 : 152],
    [k + 450, 581],
  );
}
person('zhu.stand', 'zhu', [0, 5, 458, 822], [0.407, 0.378], [254, 812], [277, 80], [421, 156]);
// Some frame silhouettes overlap in X only. Partition cells in the empty diagonal between them.
person('zhu.fly', 'zhu', [458, 15, 1258, 802], [0.405, 0.409], [1022, 780], [1023, 98], [1190, 174], {
  exclude: (x, y) => x > 1142 && y > 413,
});
person('zhu.sit', 'zhu', [1141, 190, 1902, 762], [0.401, 0.404], [1578, 727], [1617, 284], [1748, 350], {
  exclude: (x, y) => x < 1259 && y <= 413,
});

const prop = (id, box, pitch, o, t = null) => person(id, 'bridge', box, pitch, o, null, t, { cell: 16 });
prop('string.broken', [98, 95, 372, 410], [0.2, 0.566], [234, 159], [185, 386]);
prop('bridge.left', [518, 32, 852, 433], [0.434, 0.44], [609, 195]);
prop('bridge.right', [919, 32, 1242, 433], [0.45, 0.44], [1138, 206]);
prop('bridge.board', [1362, 192, 1742, 256], [116 / 380, 0.38], [1552, 204]);
prop('ice.low', [74, 600, 391, 782], [0.408, 0.333], [234, 747]);
prop('ice.high', [482, 500, 857, 785], [0.423, 0.405], [668, 753]);
for (let i = 0; i < 2; i++) {
  const k = 445 * i;
  prop(i ? 'lamp.on' : 'lamp.off', [k + 997, 452, k + 1221, 879], 0.264, [k + 1108, 478], [k + 1108, 626]);
}

// Use matching registrations for the white shell and the dark inner figure.
for (let i = 0; i < 2; i++) {
  const prefix = i ? 'core.' : 'jian.',
    sheet = i ? 'jian-core' : 'jian-alpha';
  const sword = (id, box, k, o, h, t) => part(prefix + id, sheet, box, k, o, h, t);
  sword('wind', [29, 4, 394, 418], 0.86, [210, 400], [205, 85], [366, 75]);
  const dy = i * 627;
  part(
    prefix + 'thrust',
    'jian-ci',
    [18, dy + 12, 1226, dy + 606],
    0.51,
    [309, dy + 586],
    [415, dy + 139],
    [1202, dy + 203],
  );
  sword('leap', [956, 0, 1328, 419], 0.854, [1103, 399], [1090, 83], [1314, 9]);
  sword('slam', [1329, 94, 1768, 419], 0.886, [1470, 398], [1557, 194], [1741, 397]);
  sword('hurt', [49, 449, 404, 873], 0.881, [257, 847], [156, 518], [379, 750]);
  sword(i ? 'stand' : 'husk', [532, 425, 742, 872], 0.83, [665, 847], [668, 501], i ? null : [670, 563]);
  sword('walk0', [926, 429, 1317, 873], 0.854, [1081, 846], [1085, 509], [1285, 671]);
  sword('walk1', [1359, 429, 1741, 873], 0.854, [1491, 846], [1504, 511], [1714, 671]);
}
const furnace = (id, box, k, o, h, t, extra) => part('lu.' + id, 'lu', box, k, o, h, t, extra);
furnace('side', [0, 15, 401, 420], 1.031, [211, 400], [228, 82], [38, 218]);
furnace('sweep', [413, 29, 892, 420], 1.055, [607, 400], [676, 116], [847, 123]);
furnace('walk0', [894, 40, 1315, 420], 1.053, [1090, 399], [1186, 151], [1053, 94]);
furnace('over', [1353, 0, 1774, 420], 1.02, [1531, 399], [1614, 153], [1392, 66]);
furnace('crush', [8, 526, 454, 874], 1.045, [231, 857], [297, 642], [420, 813], {
  exclude: (x, y) => x >= 416 && y < 718,
});
furnace('hurt', [416, 467, 873, 882], 1.032, [686, 858], [521, 526], [798, 612], {
  exclude: (x, y) => x < 454 && y >= 718,
});
furnace('stand', [970, 428, 1268, 882], 0.937, [1095, 857], [1114, 502], [1178, 507]);
furnace('walk1', [1390, 437, 1755, 882], 0.946, [1547, 857], [1562, 515], [1449, 524]);

for (const [i, box, o, pitch] of [
  [1, [240, 156, 402, 339], [317, 254], 0.28],
  [2, [675, 74, 1052, 430], [882, 254], 0.253],
  [3, [1190, 20, 1722, 493], [1467, 249], 0.239],
])
  part('jian.crack' + i, 'jade-parts', box, pitch, o, null, null, { cell: 12 });
for (const [i, [left, right]] of [
  [49, 250],
  [330, 565],
  [632, 879],
  [936, 1111],
  [1203, 1492],
  [1544, 1749],
].entries())
  part('jian.shard' + i, 'jade-parts', [left, 557, right, 833], 0.185, [(left + right) / 2, 697], null, null, {
    cell: 16,
  });
for (const [name, y] of [
  ['warn', 261],
  ['hot', 571],
  ['cold', 891],
])
  part('pool.' + name, 'pool-shore', [72, y - 90, 1376, y + 90], [472 / 1304, 0.38], [724, y], null, null, {
    cell: 22,
  });

// The five pieces use the same world space as the old 1752 x 874 ox.
// o is the local pivot. No seam, flash or attack direction is painted into these.
const ox = (id, box, k, o) => part('hai.' + id, 'hai', box, k, o, null, null, { cell: 44 });
ox('body', [16, 96, 785, 459], [0.991, 0.897], [416, 280]);
ox('rear', [52, 465, 524, 966], [0.957, 0.916], [424, 595]);
ox('fore', [691, 453, 1071, 966], [0.943, 0.893], [959, 578]);
ox('neck', [787, 0, 1251, 451], [0.913, 0.826], [830, 277]);
ox('spine', [46, 984, 1203, 1201], [0.704, 0.636], [628, 1111]);

// Only frames with source paintings close to twice the original texel density.
const closeups = /^(?:yin\.sit[01]|qin\.(?:sit|play)|zhu\.(?:stand|fly|sit)|(?:jian|core)\.thrust)$/;
async function frame(f) {
  const [x, y, x2, y2] = f.box,
    L = x2 - x,
    H = y2 - y;
  const a = await sharp(raw(f.sheet)).extract({ left: x, top: y, width: L, height: H }).ensureAlpha().raw().toBuffer();
  if (f.exclude)
    for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) if (f.exclude(x + i, y + j)) a[(i + j * L) * 4 + 3] = 0;
  const w = Math.round(L * f.pitch[0]),
    h = Math.round(H * f.pitch[1]);
  const density = detailed && closeups.test(f.id) ? 2 : 1;
  const pixels = await sharp(a, { raw: { width: L, height: H, channels: 4 } })
    .resize(w * density, h * density, { fit: 'fill' })
    .raw()
    .toBuffer();
  // For the second layout reuse the shipping mesh. The optional manifest stores
  // texture rectangles only. Anchors are scaled from the same original frame.
  if (detailed) return { id: f.id, w: w * density, h: h * density, pixels, meta: {} };
  const at = (v) => v && [Math.round(((v[0] - x) * w) / L), Math.round(((v[1] - y) * h) / H)];
  const o = at(f.o),
    tip = at(f.t),
    head = at(f.h);
  const nx = Math.max(1, Math.round(w / (f.cell || 26))),
    ny = Math.max(1, Math.round(h / (f.cell || 26)));
  const cells = new Uint16Array(nx * ny);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (pixels[4 * (j * w + i) + 3] > 30) cells[Math.floor((j * ny) / h) * nx + Math.floor((i * nx) / w)]++;
  const c = Array.from(cells, (n) => (n >= 2 ? '1' : '0')).join('');
  // Only the trailing edge of the chiffon floats. The lantern, weapons, pottery and zither must stay rigid.
  let weights = '';
  for (let v = 0; v <= ny; v++)
    for (let u = 0; u <= nx; u++) {
      const dx = o[0] - (u * w) / nx,
        dy = o[1] - (v * h) / ny;
      const flex = /^zhu\.(stand|fly)$/.test(f.id) && dy < 230 ? Math.min(1, Math.max(0, (dx - 47) / 108)) : 0;
      weights += Math.round(flex * 6);
    }
  assert(c.includes('1') && c.split('1').length <= 701 && (nx + 1) * (ny + 1) <= 2400, f.id);
  return { id: f.id, w, h, pixels, meta: { o, s: 0.5, h: head, t: tip, g: [nx, ny], c, w: weights } };
}

async function pack(group, items, aliases, W) {
  const data = [];
  for (const f of items) data.push(await frame(f));
  const pad = detailed ? 20 : 14,
    frames = {},
    parts = [];
  // Fill earlier shelves first. This matters for narrow vertical poses and small shards.
  const shelves = [];
  let bottom = pad;
  for (const f of data.sort((a, b) => b.h - a.h || b.w - a.w)) {
    let shelf = shelves.find((row) => row.x + f.w + pad <= W);
    if (!shelf) {
      shelf = { x: pad, y: bottom };
      shelves.push(shelf);
      bottom += f.h + pad;
    }
    const { x, y } = shelf;
    assert(x + f.w + pad <= W, f.id);
    frames[f.id] = { r: [x, y, f.w, f.h], ...f.meta };
    parts.push({ input: f.pixels, raw: { width: f.w, height: f.h, channels: 4 }, left: x, top: y });
    shelf.x += f.w + pad;
  }
  for (const [id, key] of Object.entries(aliases)) {
    assert(frames[key]);
    frames[id] = frames[key];
  }
  const H = Math.ceil(bottom / 4) * 4;
  assert(H <= (detailed ? 4096 : 2560));
  await sharp({ create: { width: W, height: H, channels: 4, background: '#00000000' } })
    .composite(parts)
    .webp(webp)
    .toFile(output('cast_' + group));
  console.log(group, W, H, items.length, 'sprites', Object.keys(frames).length, 'keys');
  return { size: [W, H], frames };
}
const cast = detailed ? {} : JSON.parse(await readFile(castPath, 'utf8'));
cast.people = await pack('people', people, { 'yin.sit': 'yin.sit0' }, detailed ? 2048 : 1536);
cast.valley = await pack(
  'valley',
  valley,
  {
    'jian.sleep': 'jian.walk0',
    'jian.stand': 'jian.walk0',
    'core.sleep': 'core.stand',
    'lu.sleep': 'lu.stand',
  },
  2304,
);
if (detailed) {
  await writeFile(resolve(target, 'layout.json'), JSON.stringify(cast));
} else {
  for (const [sheet, key] of [
    ['dusk', 'far_court'],
    ['terrace', 'court_floor'],
    ['hollow', 'tree_hollow'],
  ])
    await sharp(raw(sheet)).webp(webp).toFile(output(key));
  await writeFile(castPath, JSON.stringify(cast));
}
