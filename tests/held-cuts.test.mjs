import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { whiteBeat } from '../src/combat/signals.js';
import { bladeCut, pressure } from '../src/combat/blade.js';
const { g } = await boot({ also: RING });
const start = (k) => globalThis.ring.enter(g, { who: [[k, 1]], dist: 310 }).boss;

test('白光主闪从亮起到落下都不收成光点，格挡窗口反而更亮', () => {
  const from = whiteBeat({ left: 0.34, total: 0.34 });
  const near = whiteBeat({ left: 0.092, total: 0.34 });
  const last = whiteBeat({ left: 0.009, total: 0.34 });
  assert.ok(from.span > 80 && near.span > from.span && last.span > 95);
  assert.ok(near.radius < from.radius && near.glow > from.glow);
  assert.ok(whiteBeat({ left: 0.42, preparing: true, total: 0.34, pre: 0.14 }).rise > 0);
});

test('十战 · 普通打击和通用破刃值不能代替专属破法，打中短硬直也不会提前结算', () => {
  for (const k of ['lei', 'four', 'ding', 'hou', 'ze', 'nong', 'jing', 'niao', 'kun', 'shuang']) {
    const b = start(k),
      { hp, left } = b;
    assert.ok(b.G.school, k);
    for (let i = 0; i < 48; i++) {
      b.bladeDamage(58);
      pressure(b, 56);
    }
    assert.equal(b.hp, hp, k);
    assert.equal(b.left, left, k);
    assert.equal(b.breachCount, 0, k);
    assert.ok(b.banked > 0 && b.banked === b.bankLimit, k);
    b.st = 'stun';
    b.off = true;
    b.bladeDamage(300);
    assert.equal(b.hp, hp, k);
  }
});

test('同一记归鞘不能既触发第三撞又用另一个身体把全部伤害结算掉', () => {
  const b = start('shuang');
  const line = { a: [b.x - 200, 75], b: [b.big.x + 100, 75], hits: new Set([b, b.big]) };
  assert.equal(b.both([{ ...line, free: 1 }]), false);
  assert.equal(b.both([line]), true);
  const sweep = { a: [Math.min(b.x, b.big.x) - 100, 75], b: [Math.max(b.x, b.big.x) + 100, 75] };
  assert.equal(b.both([{ ...sweep, hits: new Set([b]) }]), false, '后走进旧刀痕的沉岳没有被 K 穿过');
  b.left = 1;
  b.big.onFoiled();
  assert.equal(b.drawn, true, '迎沉岳的红劈也能拉紧最后一扣');
  b.bladeDamage(200);
  const before = b.hp;
  g.seq = { hits: [], S: [line] };
  try {
    b.big.onCut(1, [], false, 0, [line]);
    b.onCut(1, [], false, 0, [line]);
    assert.equal(b.hp, before - 60);
    assert.ok(b.open && b.firstOpeningHit && b.banked > 0);
  } finally {
    g.seq = null;
  }
  const stored = b.banked;
  b.bladeDamage(4, false);
  bladeCut(b, 1, false, false, 0, [line]);
  assert.equal(b.banked, stored);
  assert.ok(b.firstOpeningHit, '擦过一次，紧接的一击还该算数');
  b.bladeDamage(10);
  assert.equal(b.banked, 0);
  const hp = b.hp;
  b.bladeDamage(10);
  assert.ok(Math.abs(hp - b.hp - 10 * 1.35 * b.G.worth) < 1e-4);
});

test('皮影必须实际穿行或格开才能剪断，四连赠痕、仅圈住都不算', () => {
  const b = start('nong'),
    q = g.foes.find((e) => e.paper);
  const l = { a: [0, 0], b: [1, 1], hits: new Set([q]) };
  q.onCut(1, [], false, 0, [{ ...l, free: 1 }]);
  q.onCut(1, [], true, 0, []);
  assert.equal(b.left, 6);
  q.onCut(1, [], false, 0, [l]);
  assert.equal(b.left, 5);
});
test('斜穿绷直的水袖会留下刀痕，收袖后依然能归鞘，不借绘制缓存判定', () => {
  const b = start('four');
  b.st = 'fight';
  b.phase = 2;
  const q = b.lashTo(0, 460, { at: () => [b.x + 110, 104] });
  q.k = 1;
  const trace = { a: [b.x + 190, 60], b: [b.x + 330, 220], hits: new Set() };
  b.crossed(trace);
  assert(trace.hits.has(b));
  b.lash = [];
  b.onCut(1, [], false, 0, [trace]);
  assert.equal(b.left, 1);
});

test('双剑 · 化蝶至少一段真穿两人，才会把连索撞松', () => {
  const b = start('shuang');
  const left = b.left;
  b.x = 560;
  b.big.x = 880;
  b.onButterfly(1, [{ a: [390, 75], b: [712, 75] }]);
  assert.equal(b.left, left);
  b.onButterfly(1, [{ a: [420, 75], b: [1000, 75] }]);
  assert.equal(b.left, left - 1);
});

test('庖丁 · 同一轮第二道缝不会再给平穿，石头砸出的空隙也能看清方向', () => {
  const b = start('ding');
  b.settle();
  assert.equal(b.gapA, 0);
  b.wear();
  for (let i = 0; i < 14; i++) {
    b.settle();
    assert(Math.cos(b.gapA) < 0.86);
  }
  const fromStone=start('ding');
  fromStone.crush();
  assert.equal(fromStone.left,1);
  assert.ok(fromStone.vis>0 && Math.cos(fromStone.gapA)<.86);
});

test('伶人、庖丁、鲋鱼、影主、纸鸢每一相都有自己的出手机会，溢伤不跳相', () => {
  for (const key of ['four', 'ding', 'ze', 'jing', 'kun']) {
    const b = start(key);
    assert.ok(b.turns?.length, key);
    b.st = 'stun';
    b.off = false;
    b.whole = true;
    b.stunT = 3;
    for (let i = 0; i < b.turns.length; i++) {
      b.phase = i + 1;
      b.hurtBy(b.maxHp * 3);
      const stop = b.turns[i] * b.maxHp;
      assert.ok(!b.over && b.hp < stop && b.hp > stop - 1, key + ' ' + b.phase);
      assert.equal(b.due(b.turns), b.phase + 1);
      const hold = b.hp;
      b.hurtBy(b.maxHp);
      assert.equal(b.hp, hold, '等下一相开始再继续扣血');
      assert.ok(b.stunT <= 0.4, '抵达换相点后缩短剩余硬直');
    }
  }
});
