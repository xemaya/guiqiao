// 影主、七窍魔下一招出什么：先挑出得最少的；再看她站在哪、上一招是怎么应的；还分不出，才掷一次种子。
// 头一回照路上的顺序教，输过三次也回到老顺序。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';

const { g } = await boot({ also: RING });
const p = g.player;
g.render = () => {};
const SHAPES = ['ling', 'pao', 'fu'],
  WHITE = ['huan', 'bi', 'zhao'],
  seeds = [...Array(24).keys()];

// 只问他选什么，不让他真的动手
const meet = (id, { challenge = false, tries = 0, phase = 1, seed = 1 } = {}) => {
  globalThis.__seed(seed);
  const b = ring.enter(g, { who: [[id, 1]], phase, dist: 400, god: true, challenge, tries }).boss;
  b.halt();
  b.st = 'fight';
  if (b.constructor.got) {
    b.constructor.got.length = 0;
    for (const q of b.nails) q.done = false;
  }
  return b;
};
const stand = (b, dx) => p.reset(b.x + dx, 0);
// 影主接着换哪几张皮。每张都没拆掉
const shapes = (b, n, { dx = 400, met = '' } = {}) =>
  Array.from({ length: n }, () => {
    stand(b, dx);
    b.answeredBy = met;
    b.did = 2;
    b.other();
    return b.turnsTo;
  });
const holes = (b, n, { dx = 0, stir = null, answered = false } = {}) =>
  Array.from({ length: n }, () => {
    stand(b, dx);
    b.answered = answered;
    const q = b.turn_(
      b.nails.filter((v) => !v.done),
      stir,
    );
    q.seen = ++b.shows;
    q.came = (q.came || 0) + 1;
    b.now = q;
    return q.m;
  });

test('影主：头一回照路上的顺序借相；输过三次，一直是这个顺序', () => {
  for (const challenge of [false, true])
    for (const seed of seeds.slice(0, 8)) {
      assert.deepEqual(shapes(meet('jing', { challenge, seed }), 3, { dx: 90, met: 'K' }), SHAPES);
      assert.deepEqual(shapes(meet('jing', { challenge, tries: 3, seed }), 7, { dx: 90, met: 'J' }), [
        ...SHAPES,
        ...SHAPES,
        'ling',
      ]);
    }
});

test('影主：再来一轮，三张皮各一次，不接着出同一张；贴着它先来庖丁，站远了不先来', () => {
  for (const [dx, met] of [
    [90, ''],
    [500, ''],
    [90, 'J'],
    [500, 'K'],
  ])
    for (const seed of seeds) {
      const L = shapes(meet('jing', { tries: 1, seed }), 9, { dx, met });
      for (let i = 0; i < 9; i += 3) assert.deepEqual(L.slice(i, i + 3).sort(), [...SHAPES].sort(), L.join(' '));
      for (let i = 1; i < 9; i++) assert.notEqual(L[i], L[i - 1], L.join(' '));
      if (dx < 260 && met !== 'K') assert.equal(L[0], 'pao');
      if (dx > 260) assert.notEqual(L[0], 'pao');
    }
});

test('影主：刚用 J 格开的，下一张要她用 K；刚用 K 穿过的，下一张要她用 J', () => {
  for (const seed of seeds) {
    assert.equal(shapes(meet('jing', { tries: 1, seed }), 1, { dx: 500, met: 'J' })[0], 'fu');
    assert.equal(shapes(meet('jing', { tries: 1, seed }), 1, { dx: 500, met: 'K' })[0], 'ling');
  }
  // 一样合适的才掷种子
  const tie = new Set(seeds.map((seed) => shapes(meet('jing', { tries: 1, seed }), 1, { dx: 500 })[0]));
  assert.deepEqual([...tie].sort(), ['fu', 'ling']);
});

test('影主：拆掉的皮不再借；只剩一张就还是它', () => {
  const b = meet('jing', { tries: 1 });
  b.torn_.add('pao');
  assert.ok(!shapes(b, 6).includes('pao'));
  b.torn_.add('ling');
  assert.deepEqual(shapes(b, 3), ['fu', 'fu', 'fu']);
});

test('影主第二相：每一句最后都是循痕；三种赶法轮着来，不连着用同一种', () => {
  for (const seed of seeds) {
    const b = meet('jing', { challenge: true, phase: 2, seed }),
      L = [];
    for (let i = 0; i < 6; i++) {
      stand(b, i % 2 ? 90 : 500);
      const q = [];
      do q.push(b.choose());
      while (b.queue.length);
      assert.equal(q.pop(), 'xun');
      L.push(q.join(' '));
    }
    assert.equal(L[0], 'die', '站得远，先放墨蝶');
    for (const i of [0, 3]) assert.equal(new Set(L.slice(i, i + 3)).size, 3, L.join(' | '));
    for (let i = 1; i < 6; i++) assert.notEqual(L[i], L[i - 1], L.join(' | '));
  }
  // 普通档照旧：循痕之间隔着一招
  const b = meet('jing', { phase: 2 }),
    L = [];
  for (let i = 0; i < 30; i++) {
    stand(b, 90);
    const m = b.choose();
    [b.last2, b.last] = [b.last, m];
    L.push(m);
  }
  assert.ok(L.every((m, i) => m !== 'xun' || L[i - 1] !== 'xun'));
  for (const m of ['lian', 'luo', 'die']) assert.ok(L.filter((v) => v === m).length > 2, L.join(' '));
});

test('影主：真打起来，格开记作 J，穿过记作 K；循痕只有一种破法，不记', () => {
  const b = meet('jing');
  Object.assign(b, { shape: 'ling', last: 'pi', answeredBy: '' });
  b.onParry(p, false);
  assert.equal(b.answeredBy, 'J');
  b.onPass(p, 0);
  assert.equal(b.answeredBy, 'J', '只记头一下');
  Object.assign(b, { last: 'xun', answeredBy: '' });
  b.onPass(p, 0);
  assert.equal(b.answeredBy, '');
});

test('七窍魔：头一窍总是左耳音环；头一回不跳着出后面的窍；输过三次照等得最久的来', () => {
  for (const seed of seeds) {
    const b = meet('qiao', { seed }),
      L = holes(b, 7, { dx: 300 }),
      face = b.nails.map((q) => q.m);
    assert.equal(L[0], 'huan');
    L.forEach((m, i) => {
      const left = face.filter((v) => !L.slice(0, i).includes(v));
      assert.ok(left.indexOf(m) < 3, L.join(' '));
    });
    assert.deepEqual(holes(meet('qiao', { seed, tries: 3 }), 8, { dx: 300 }), [...face, 'huan']);
  }
});

test('七窍魔：每一窍都轮到以后才有第二次，也不接着出同一窍', () => {
  for (const tries of [0, 1, 2])
    for (const seed of seeds) {
      const L = holes(meet('qiao', { seed, tries }), 14, { dx: seed % 2 ? 300 : -300 });
      assert.equal(new Set(L.slice(0, 7)).size, 7, L.join(' '));
      assert.equal(new Set(L.slice(7)).size, 7, L.join(' '));
      assert.notEqual(L[7], L[6]);
    }
});

test('七窍魔：她在哪一边，就先用哪一边的窍；在他身子底下，先用鼻和口', () => {
  for (const seed of seeds) {
    const first = (dx, o = {}) => {
      const b = meet('qiao', { seed, tries: 1 }),
        [m] = holes(b, 1, { dx, ...o });
      return b.nails.find((q) => q.m === m);
    };
    assert.ok(first(-300).x < 0);
    assert.ok(first(300).x > 0);
    assert.ok(Math.abs(first(40).x) < 60);
    // 翻身以后只出红的，滴墨以后只出白的，跟原来一样
    for (const dx of [-300, 40, 300]) {
      assert.ok(!WHITE.includes(first(dx, { stir: 'fan' }).m));
      assert.ok(WHITE.includes(first(dx, { stir: 'di' }).m));
    }
  }
  const tie = new Set(seeds.map((seed) => holes(meet('qiao', { seed, tries: 1 }), 1, { dx: 300, stir: 'fan' })[0]));
  assert.deepEqual([...tie].sort(), ['lang', 'shi']);
});

test('七窍魔：中间没有翻身和滴墨时，刚答了白的，同一边先出红的', () => {
  for (const seed of seeds) {
    const b = meet('qiao', { seed, tries: 1 });
    b.now = b.nails.find((q) => q.m === 'bi');
    b.now.came = 1;
    assert.ok(!WHITE.includes(holes(b, 1, { dx: -300, answered: true })[0]));
    const c = meet('qiao', { seed, tries: 1 });
    c.now = c.nails.find((q) => q.m === 'shi');
    c.now.came = 1;
    assert.ok(WHITE.includes(holes(c, 1, { dx: -300, answered: true })[0]));
  }
});

test('同一个种子，她做得一样，他们也出得一样', () => {
  for (const seed of seeds.slice(0, 6)) {
    const a = () => shapes(meet('jing', { tries: 1, seed }), 9),
      b = () => holes(meet('qiao', { tries: 1, seed }), 14);
    assert.deepEqual(a(), a());
    assert.deepEqual(b(), b());
  }
});
