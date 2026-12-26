import test from 'node:test';
import assert from 'node:assert/strict';
import { Batch, M, STRIDE } from '../src/batch.js';
import { PAINT, frameOf, sizeOf } from '../src/figure.js';
import { Hou } from '../src/bosses/hou.js';
import { Hai } from '../src/bosses/hai.js';
import { Shi } from '../src/foes/shi.js';

// Read actual atlas samples from the same vertex buffer used by both display profiles.
function vertices(b, name) {
  const [W, H] = sizeOf('barge'),
    [x, y, w, h] = frameOf('barge', name).r,
    within = [];
  for (let i = 0; i < b.n * STRIDE; i += STRIDE) {
    const u = b.d[i + 4] * W,
      v = (1 - b.d[i + 5]) * H;
    if (b.d[i + 10] === PAINT.barge && u >= x - 0.01 && u <= x + w + 0.01 && v >= y - 0.01 && v <= y + h + 0.01)
      within.push([b.d[i], b.d[i + 1], u - x, v - y, b.d[i + 9]]);
  }
  return within;
}

test('监河侯空位用墨卷，反弹依次展开金诏，破防后两者都收起', () => {
  const b = new Batch(1000),
    owner = new Hou({ dream: { words: {} } }, { x: 0, y: 0, lock: [-600, 600] });
  owner.st = 'fight';
  for (const left of [3, 2, 1]) {
    owner.left = left;
    b.reset();
    owner.pips(b);
    const rolls = vertices(b, 'seal.roll'),
      orders = vertices(b, 'seal.edict');
    assert.equal(rolls.length, left * frameOf('barge', 'seal.roll').cells.length * 6);
    assert.equal(orders.length, (3 - left) * frameOf('barge', 'seal.edict').cells.length * 6);
    assert.ok(rolls.every((p) => p[4] < 1) && orders.every((p) => p[4] === 1));
    for (let i = 0; i < b.n; i++) assert.notEqual(b.d[i * STRIDE + 10], M.SEAM);
  }
  owner.st = 'stun';
  b.reset();
  owner.pips(b);
  assert.equal(b.n, 0);
});

test('金使的纸卷跟随两向飞行，朱印仍在画面里，跌下后撤掉卷面', () => {
  for (const f of [-1, 1]) {
    const b = new Batch(6000),
      e = new Shi({}, { x: 0, y: 110, f });
    e.t = 0.8;
    e.draw(b);
    const paper = vertices(b, 'seal.edict'),
      rolls = vertices(b, 'seal.roll');
    assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
    assert.ok(rolls.length && rolls.every((p) => p[0] * f > 0));
    assert.ok(paper.some((p) => p[0] * f < -190));
    assert.ok(paper.some((p) => p[0] * f > 55));
    const [, , , height] = frameOf('barge', 'seal.edict').r;
    for (const row of [0.54, 0.83])
      assert.ok(paper.some((p) => Math.abs(p[3] / height - row) < 0.01 && p[0] * f < -90));
    const y = paper.filter((_, i) => i % 6 === 0).map((p) => p[1]);
    assert.ok(Math.max(...y) - Math.min(...y) > 5);
    e.low = true;
    b.reset();
    e.draw(b);
    assert.equal(vertices(b, 'seal.edict').length + vertices(b, 'seal.roll').length, 0);
  }
});

test('玉骸错收提示避开关节标记，两次错收之间仍有原来的提示间隔', () => {
  const notices = [],
    g = {
      t: 4,
      sfx() {},
      dream: { words: {} },
      popAt(...args) {
        notices.push(args);
      },
    };
  const b = new Hai(g, { x: 30, y: 0, lock: [-600, 600] });
  b.st = 'fight';
  for (const t of [4, 6.19, 6.21]) {
    g.t = t;
    b.onCut(1, [], false, 0, []);
  }
  assert.equal(notices.length, 2);
  const [, y, s, style] = notices[0];
  assert.equal(s, '只响');
  assert.ok(y > b.y + b.h + 110);
  assert.equal(style.life, 700);
  assert.ok(style.glow.includes(','));
  assert.equal(b.hp, b.maxHp);
  assert.equal(b.chips, 6);
});
