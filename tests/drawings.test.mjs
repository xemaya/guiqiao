import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Batch, STRIDE } from '../src/batch.js';
import { Yin } from '../src/people/yin.js';
import { frameOf, sizeOf, Figure, PAINT } from '../src/figure.js';
import { paintCourt, paintHollow, courtTextures, hollowTextures } from '../src/drawings/grove.js';
import { paintOx, oxParts } from '../src/drawings/ox.js';
import { paintPart, paintPool, propPoint } from '../src/drawings/parts.js';
import { PAINTINGS } from '../src/paintings.js';
import CAST from '../src/cast.json' with { type: 'json' };

const close = (a, b, epsilon = 0.001) => assert.ok(Math.abs(a - b) <= epsilon, a + ' != ' + b);
const gpu = (b, i, n) => b.d[i * STRIDE + n];
const coords = (b, n) => Array.from({ length: b.n }, (_, i) => gpu(b, i, n));
const webp = (key) => {
  const bytes = readFileSync(new URL('../assets/art/' + key + '.webp', import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', key);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', key);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
  const format = bytes.toString('ascii', 12, 16);
  if (format === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  assert.equal(format, 'VP8 ');
  return [bytes.readUInt16LE(26) & 16383, bytes.readUInt16LE(28) & 16383];
};

test('画单 · 两张图集可寻址，每个网格在 WebP 内，使用原有三角形上限', () => {
  for (const cast of ['people', 'valley']) {
    assert.ok(PAINTINGS.includes('cast_' + cast));
    const [W, H] = webp('cast_' + cast);
    assert.deepEqual([W, H], sizeOf(cast));
    for (const [name, q] of Object.entries(CAST[cast].frames)) {
      const [x, y, w, h] = q.r,
        [cols, rows] = q.g;
      assert.equal(q.s, 0.5, name);
      assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H, name);
      assert.equal(q.c.length, cols * rows, name);
      assert.equal(q.w.length, (cols + 1) * (rows + 1), name);
      assert.ok(q.w.length <= 2400 && q.cells.length <= 700 && q.cells.length > 0, name);
      for (const pt of [q.o, q.h, q.t]) if (pt) assert.ok(pt[0] >= 0 && pt[1] >= 0 && pt[0] <= w && pt[1] <= h, name);
      const b = new Batch(4200);
      assert.ok(paintPart(b, name, 0, 0), name);
      assert.equal(b.n, 6 * q.cells.length);
      assert.equal(gpu(b, 0, 10), PAINT[cast], name);
      assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite), name);
    }
  }
});
test('画单 · 瓦盆不漂、琴面稳定、灯心随坐姿与朝向变化', () => {
  const poses = ['yin.sit', 'yin.sit0', 'yin.sit1', 'qin.sit', 'qin.play', 'zhu.stand', 'zhu.fly', 'zhu.sit'];
  for (const name of poses) assert.ok(frameOf('people', name), name);
  for (const name of poses.slice(0, 3)) assert.deepEqual(propPoint(name, 400, 0, -1), [374, 34]);
  assert.deepEqual(frameOf('people', 'yin.sit').r, frameOf('people', 'yin.sit0').r);
  const board = propPoint('qin.sit', 0, 0);
  assert.deepEqual(board, propPoint('qin.play', 0, 0));
  assert.ok(board[1] >= 48 && board[1] <= 60);
  for (const f of [-1, 1]) {
    for (const name of ['zhu.stand', 'zhu.fly']) assert.deepEqual(propPoint(name, 90, 34, f), [90 + 34 * f, 158]);
    assert.deepEqual(propPoint('zhu.sit', 90, 0, f), [90 + 34 * f, 76]);
  }
});
test('隐几敲盆，两轮都是两轻一重，抬手和落棍均不重影', () => {
  for (const fps of [30, 60, 144]) {
    const hits = [];
    const yin = new Yin({ mode: 'play', talk: {}, player: { x: 0 }, sfx: (key, v) => hits.push([key, v]) });
    const b = new Batch(4200);
    let last, down = 0;
    for (let i = 0; i < 6 * fps; i++) {
      yin.update(1 / fps);
      if (last === yin.pose) continue;
      last = yin.pose;
      if (last === 'sit1') down++;
      assert.equal(hits.length, down);
      b.reset();
      yin.paint(b);
      assert.equal(b.n, frameOf('people', 'yin.' + last).cells.length * 6);
    }
    assert.equal(down, 6);
    const round = [0.6, 0.6, 1].map((v) => ['pot', v]);
    assert.deepEqual(hits, [...round, ...round]);
  }
});

test('画单 · 宵烛自下而上消逝，不影响同批的灯和桥板', () => {
  const b = new Batch(5800);
  paintPart(b, 'lamp.on', 0, 390);
  const end = b.n;
  paintPart(b, 'zhu.fly', 0, 0, { fade: 0.5 });
  for (let i = 0; i < end; i++) assert.equal(gpu(b, i, 9), 1);
  const skirt = [],
    head = [];
  for (let i = end; i < b.n; i++) {
    const y = gpu(b, i, 1);
    if (y < 48) skirt.push(gpu(b, i, 9));
    if (y > 116) head.push(gpu(b, i, 9));
  }
  assert.ok(skirt.length > 0 && head.length > 0);
  assert.equal(Math.max(...skirt), 0);
  assert.equal(Math.min(...head), 1);
  b.reset();
  paintPart(b, 'zhu.stand', 0, 0, { fade: 1 });
  assert.equal(Math.max(...coords(b, 9)), 0);
});
test('画单 · 桥板单块 58，亮灭宫灯挂点一致，冰片和双岸残桩可单独取用', () => {
  const b = new Batch();
  for (const id of ['string.broken', 'bridge.left', 'bridge.right', 'ice.low', 'ice.high', 'lamp.on', 'lamp.off'])
    assert.ok(paintPart(b, id, 0, 0));
  assert.deepEqual(propPoint('lamp.on', 0, 400), propPoint('lamp.off', 0, 400));
  b.reset();
  for (let i = 0; i < 12; i++) paintPart(b, 'bridge.board', 16502 + i * 58 + 29, 0);
  assert.equal(Math.min(...coords(b, 0)), 16502);
  assert.equal(Math.max(...coords(b, 0)), 17198);
});
test('画单 · 剑侍内外身同招同点，司炉三招齐，平刺约 255', () => {
  for (const name of ['sleep', 'walk0', 'walk1', 'wind', 'thrust', 'leap', 'slam', 'hurt']) {
    const a = frameOf('valley', 'jian.' + name),
      z = frameOf('valley', 'core.' + name);
    assert.ok(a && z, name);
    if (name !== 'sleep') {
      assert.deepEqual(a.o, z.o, name);
      assert.deepEqual(a.t, z.t, name);
      assert.deepEqual(a.h, z.h, name);
    }
    assert.notDeepEqual(a.r, z.r);
  }
  for (const f of [1, -1])
    for (const key of ['jian', 'core']) {
      const fig = new Figure('valley', key, { first: 'thrust', scale: 1.12 });
      fig.still = true;
      fig.update(0, 120, 0, f, 'thrust');
      close(fig.j.tip[0], 120 + 255 * f, 1);
    }
  for (const name of ['sleep', 'stand', 'walk0', 'walk1', 'side', 'sweep', 'over', 'crush', 'hurt'])
    assert.ok(frameOf('valley', 'lu.' + name)?.t, name);
  assert.ok(frameOf('valley', 'jian.husk'));
  for (let i = 1; i <= 3; i++) assert.ok(frameOf('valley', 'jian.crack' + i));
  for (let i = 0; i < 6; i++) assert.ok(frameOf('valley', 'jian.shard' + i));
});
test('画单 · 金池左右相接时位置与采样列一致，剩余容量不足时不写半块', () => {
  for (const type of ['warn', 'hot', 'cold']) {
    const a = new Batch(6),
      b = new Batch(24),
      c = new Batch(6);
    assert.ok(paintPool(a, type, -236, 0, { right: true }));
    assert.ok(paintPool(b, type, 0, 0, { left: true, right: true }));
    assert.ok(paintPool(c, type, 236, 0, { left: true }));
    for (const [l, r] of [
      [a, b],
      [b, c],
    ])
      for (const i of [0, 1, 4, 5]) {
        close(gpu(l, l.n - 1, i), gpu(r, 0, i));
        close(gpu(l, l.n - 2, i), gpu(r, 1, i));
      }
    assert.equal(Math.max(...coords(b, 0)) - Math.min(...coords(b, 0)), 236);
    assert.equal(paintPool(a, type, 0, 0), false);
    assert.equal(a.n, 6);
  }
});
test('画单 · 玉骸五部位与旧后腿支点，断口、镜像和人立不丢脚', () => {
  const b = new Batch(9000),
    c = new Batch(9000);
  assert.equal(oxParts.length, 5);
  for (const p of oxParts) assert.ok(frameOf('valley', 'hai.' + p.id));
  const pivot = oxParts.find((p) => p.id === 'rear').pivot;
  close(pivot[0] / 0.35 + 876, 240);
  close(874 - pivot[1] / 0.35, 560);
  const pins = () =>
    coords(b, 0)
      .map((x, i) => [x, gpu(b, i, 1)])
      .slice(
        6 * frameOf('valley', 'hai.body').cells.length,
        6 * (frameOf('valley', 'hai.body').cells.length + frameOf('valley', 'hai.rear').cells.length),
      );
  paintOx(b, 0, 0);
  const foot = pins();
  for (const pose of [
    {},
    { angle: 0.44, rear: { angle: -0.44 }, fore: { angle: 0.44 } },
    { fore: { gone: true }, neck: { gone: true }, spine: { gone: true } },
    { neck: { detached: true, angle: -0.6, dx: 110, dy: -40 } },
  ]) {
    b.reset();
    c.reset();
    paintOx(b, 0, 0, 1, pose);
    paintOx(c, 0, 0, -1, pose);
    assert.equal(b.n, c.n);
    assert.ok(b.n > 0 && b.n < 3000);
    for (let i = 0; i < b.n; i++) {
      close(gpu(b, i, 0), -gpu(c, i, 0), 0.002);
      close(gpu(b, i, 1), gpu(c, i, 1), 0.002);
    }
    if (pose.angle)
      pins().forEach(([x, y], i) => {
        close(x, foot[i][0]);
        close(y, foot[i][1]);
      });
  }
});
test('画单 · 大椿、庭院、树洞分层加载，场景里没有预烘焙的人或天线', () => {
  const levels = [];
  const r = { halfW: 668, halfH: 376, camP: () => [0, 116, 1], sprite: (key, ...args) => levels.push([key, ...args]) };
  for (const k of [...courtTextures, ...hollowTextures]) webp(k);
  paintCourt(r);
  assert.deepEqual(new Set(levels.map((l) => l[0])), new Set(courtTextures));
  levels.length = 0;
  paintHollow(r);
  const [[key, x, y, w, h]] = levels;
  assert.equal(key, 'tree_hollow');
  close(x + (w * 690) / 1536, 8060);
  close(y + (h * 74) / 1024, 0);
});
