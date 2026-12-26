// Optional packer for the bridge guard and the four companion action sheets.
// node tools/ford.mjs   (requires sharp only for repacking)
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const sharp = createRequire(import.meta.url)('sharp');
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = resolve(root, 'docs/第一关补画');
const poses = [];
const pose = (id, file, crop, unit, o, h, t, white, red) => {
  const [left, top, right, bottom] = crop;
  const local = ([u, v]) => [u - left, v - top];
  const plates = white ? { white: white.map(local), red: red.map(local) } : undefined;
  poses.push({
    id,
    file,
    left,
    top,
    width: right - left,
    height: bottom - top,
    frame: { o: local(o), h: local(h), t: local(t), s: unit / 1.16, plates },
  });
};
// Grid points are in the source sheets. The four plate sockets are in winding
// order, upper left first. Keep them behind the fists and above the haft.
pose('sleep', '守桥', [278, 24, 960, 1444], 0.203, [522, 1429], [589, 246], [940, 86]);
pose(
  'walk0',
  '行走与单膝',
  [36, 0, 526, 879],
  0.333,
  [268, 863],
  [298, 154],
  [476, 48],
  [
    [244, 224],
    [302, 224],
    [298, 337],
    [212, 328],
  ],
  [
    [303, 225],
    [332, 226],
    [344, 335],
    [305, 337],
  ],
);
pose(
  'walk1',
  '行走与单膝',
  [614, 0, 1078, 879],
  0.334,
  [839, 861],
  [875, 154],
  [1050, 47],
  [
    [818, 223],
    [875, 224],
    [872, 335],
    [786, 329],
  ],
  [
    [877, 225],
    [905, 229],
    [916, 335],
    [878, 337],
  ],
);
pose('hurt', '行走与单膝', [1180, 27, 1750, 880], 0.282, [1460, 862], [1550, 367], [1724, 79]);
pose(
  'side',
  '白横戈',
  [18, 0, 922, 738],
  0.338,
  [594, 721],
  [688, 200],
  [80, 54],
  [
    [549, 234],
    [613, 255],
    [577, 353],
    [512, 328],
  ],
  [
    [619, 260],
    [681, 267],
    [648, 314],
    [594, 350],
  ],
);
pose(
  'sweep',
  '白横戈',
  [39, 760, 1085, 1446],
  0.338,
  [299, 1427],
  [423, 900],
  [1045, 1123],
  [
    [354, 939],
    [407, 958],
    [425, 1017],
    [378, 997],
  ],
  [
    [412, 958],
    [450, 951],
    [464, 1008],
    [430, 1019],
  ],
);
pose(
  'coil',
  '红直刺',
  [17, 110, 970, 658],
  0.33,
  [480, 642],
  [697, 262],
  [938, 397],
  [
    [529, 259],
    [597, 282],
    [539, 382],
    [454, 346],
  ],
  [
    [601, 285],
    [658, 297],
    [590, 362],
    [546, 379],
  ],
);
pose(
  'thrust',
  '红直刺',
  [0, 874, 1085, 1388],
  0.371,
  [429, 1368],
  [622, 1015],
  [1065, 1088],
  [
    [494, 1006],
    [544, 1039],
    [500, 1077],
    [431, 1062],
  ],
  [
    [547, 1040],
    [590, 1042],
    [568, 1074],
    [510, 1076],
  ],
);
pose(
  'over',
  '顿地',
  [84, 0, 761, 886],
  0.36,
  [429, 869],
  [430, 267],
  [711, 92],
  [
    [367, 356],
    [448, 335],
    [478, 451],
    [385, 456],
  ],
  [
    [450, 335],
    [484, 325],
    [532, 431],
    [483, 448],
  ],
);
pose(
  'crush',
  '顿地',
  [807, 319, 1728, 882],
  0.334,
  [1245, 864],
  [1353, 443],
  [1696, 859],
  [
    [1254, 465],
    [1300, 487],
    [1268, 567],
    [1206, 537],
  ],
  [
    [1305, 493],
    [1347, 495],
    [1311, 580],
    [1273, 564],
  ],
);
// The chest relief is already in the original guard painting. Each side has
// its own outline and can fall away without duplicating the whole body.
const sleep = poses[0];
sleep.frame.relief = [
  [
    [484, 375],
    [504, 373],
    [529, 381],
    [584, 377],
    [597, 401],
    [603, 511],
    [568, 519],
    [530, 535],
    [468, 548],
    [451, 543],
    [465, 498],
    [480, 445],
    [491, 401],
  ],
  [
    [608, 386],
    [638, 378],
    [654, 376],
    [669, 393],
    [680, 431],
    [678, 486],
    [672, 539],
    [649, 526],
    [617, 513],
    [612, 458],
  ],
].map((points) => points.map(([x, y]) => [x - sleep.left, y - sleep.top]));
// Locked layout for these ten pieces, with 16 px gutters for mipmaps.
const W = 2988,
  H = 2196;
const tiles = {
  walk1: [16, 16],
  over: [496, 16],
  thrust: [1189, 16],
  sleep: [2290, 16],
  walk0: [1189, 546],
  hurt: [1695, 546],
  coil: [16, 918],
  side: [985, 1441],
  sweep: [1905, 1452],
  crush: [16, 1482],
};
const frames = {},
  pieces = [];
for (const { id, file, left, top, width, height, frame } of poses) {
  const path = id === 'sleep' ? resolve(dir, 'ge-stand-v4.png') : resolve(dir, '动作', file + '.png');
  const { data } = await sharp(path)
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [rx, ry] = tiles[id];
  assert(rx + width + 16 <= W && ry + height + 16 <= H, id);
  for (const {
    r: [x, y, w, h],
  } of Object.values(frames)) {
    assert(
      x + w + 16 <= rx || rx + width + 16 <= x || y + h + 16 <= ry || ry + height + 16 <= y,
      id + ' overlaps a neighbour',
    );
  }
  const nx = Math.ceil((width * frame.s) / 13),
    ny = Math.ceil((height * frame.s) / 13);
  const cells = new Uint16Array(nx * ny);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++)
      if (data[(j * width + i) * 4 + 3] > 20)
        cells[Math.floor((j * ny) / height) * nx + Math.floor((i * nx) / width)]++;
  const c = Array.from(cells, (n) => (n ? '1' : '0')).join('');
  assert((nx + 1) * (ny + 1) < 2400 && c.split('1').length * 6 < 8500, id);
  frames['ge.' + id] = { r: [rx, ry, width, height], ...frame, g: [nx, ny], c, w: '0'.repeat((nx + 1) * (ny + 1)) };
  pieces.push({ input: data, left: rx, top: ry, raw: { width, height, channels: 4 } });
}
const castPath = resolve(root, 'src/cast.json'),
  cast = JSON.parse(await readFile(castPath, 'utf8'));
cast.ford = { size: [W, H], frames };
assert(Object.keys(cast).length <= 16);
await sharp({ create: { width: W, height: H, channels: 4, background: '#00000000' } })
  .composite(pieces)
  .webp({ quality: 94, alphaQuality: 100, smartSubsample: true, effort: 6 })
  .toFile(resolve(root, 'assets/art/cast_ford.webp'));
await writeFile(castPath, JSON.stringify(cast));
console.log('ford', W, H, Object.keys(frames));
