// 七窍魔 · 一口气：气从远的那头走到近的那头，开着的窍往下滴，钉住的窍底下是干的；剩下的卡在离她最近的窍里，不用答就亮金。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING }),
  p = g.player,
  dt = 1 / 60,
  ROW = [-300, -138, -52, 0, 52, 138, 300],
  ALL = ['huan', 'bi', 'xi', 'lang', 'zhao', 'shi', 'xiao'];
g.render = () => {};
let lights = 0,
  met = [];
const hurt = p.hurt,
  signal = g.combat.signal;
p.hurt = function (...a) {
  const r = hurt.apply(this, a);
  if (r) met.push(r);
  return r;
};
g.combat.signal = function (...a) {
  lights++;
  return signal.apply(this, a);
};
const step = (n = 1) => {
  while (n--) g.update(dt);
};
const until = (f, sec = 9, each) => {
  for (let n = 0; n < sec * 60; n++) {
    if (f()) return true;
    if (each) each();
    step();
  }
  return !!f();
};
function meet({ challenge = false, done = [], tries = 0, god = false, seed = 20261226 } = {}) {
  seedWorld(seed);
  bot.set(0, 0);
  const b = globalThis.ring.enter(g, { who: [['qiao', 1]], phase: 1, dist: 420, god, challenge, tries }).boss;
  g.tries = tries;
  g.god = god;
  g.ts = 1;
  g.acc = g.freeze = g.slow = 0;
  until(() => b.st === 'fight');
  for (const q of b.nails) q.done = done.includes(q.m);
  p.hp = p.maxHp;
  lights = 0;
  met = [];
  return b;
}
// 只出这一口气，她站在第 r 处（-3 到 3，从左到右）
function breath(r, o) {
  const b = meet(o);
  b.halt();
  g.haz = [];
  b.lit && (b.lit.lit = 0);
  step(40);
  b.halt();
  p.reset(b.x + r * 150, 0);
  b.run(b.stirred('guan'));
  step(2);
  return b;
}
const places = (b) => ({ wet: b.wet.L.map((w) => w.r), dry: b.wet.dry });

test('钉住的窍底下是干的，开着的窍底下都滴；先滴离她远的，不亮红白光', () => {
  const b = breath(1, { done: ['huan', 'lang'] }),
    { wet, dry } = places(b);
  assert.deepEqual(dry, [-3, 1]);
  assert.deepEqual(wet, [-2, -1, 0, 2, 3]);
  const order = [];
  until(
    () => !b.wet,
    6,
    () => {
      for (const h of g.haz) if (!order.includes(h)) order.push(h);
    },
  );
  assert.deepEqual(
    order.map((h) => Math.round((h.x - b.x) / 150)),
    wet,
  );
  assert.equal(lights, 0);
});

test('任取两个、五个、六个钉过的窍，总有干的地方，站着一滴血不掉；站在湿的地方会挨', () => {
  const sets = [];
  for (let m = 0; m < 128; m++) {
    const done = ALL.filter((_, i) => (m >> i) & 1);
    if ([2, 5, 6].includes(done.length)) sets.push(done);
  }
  for (const done of sets.filter((_, i) => i % 4 === 0)) {
    const { wet, dry } = places(breath(0, { done }));
    assert.ok(dry.length >= 1, done.join());
    for (const [r, hit] of [
      [dry[0], false],
      [wet.at(-1), true],
    ]) {
      const b = breath(r, { done });
      // 他先看她在哪一边，再定从哪头走；地方不随她变
      assert.deepEqual([...places(b).wet].sort(), [...wet].sort());
      until(() => !b.wet, 6);
      assert.equal(met.includes('hit'), hit, `${done} ${r}`);
    }
  }
});

test('从最湿的地方走到干的地方，来得及', () => {
  for (const challenge of [false, true])
    for (const done of [
      ['huan', 'lang'],
      ['huan', 'bi'],
      ['huan', 'lang', 'xi', 'shi', 'xiao'],
      ['huan', 'bi', 'xi', 'lang', 'xiao'],
    ])
      for (const r of [-3, 0, 3]) {
        const b = breath(r, { done, challenge }),
          to = b.x + [...b.wet.dry].sort((u, v) => Math.abs(u - r) - Math.abs(v - r))[0] * 150;
        until(
          () => !b.wet,
          6,
          () => bot.set(b.wet && b.wet.t > 0.7 && Math.abs(p.x - to) > 14 ? Math.sign(to - p.x) : 0, 0),
        );
        bot.set(0, 0);
        assert.ok(!met.includes('hit'), `${done} ${r}`);
      }
});

for (const challenge of [false, true])
  test(`${challenge ? '挑战' : '普通'}：躲开了，气卡在离她最近的窍里亮金；穿过去，那一窍就封上，他整个歪倒，下一个醒的是水里那一窍`, () => {
    for (const [r, k] of [
      [-3, 'xi'],
      [1, 'shi'],
    ]) {
      const b = breath(r, { done: ['huan', 'lang'], challenge });
      assert.ok(until(() => b.lit, 6));
      assert.equal(b.lit.m, k);
      assert.ok(challenge ? b.challengeWindow : true);
      const q = b.lit,
        at = [q.gap.x, q.gap.y];
      step(20);
      assert.ok(Math.abs(q.gap.x - at[0]) < 1 && Math.abs(q.gap.y - at[1]) < 12, '亮着的钉子不跑');
      assert.ok(Math.abs(b.tilt) + Math.abs(b.full) + Math.abs(b.sink) + Math.abs(b.reel) < 0.05, '身子也稳住');
      b.onThread(p, q.gap);
      assert.ok(q.done);
      let most = 0;
      until(
        () => false,
        0.5,
        () => (most = Math.max(most, Math.abs(b.reel))),
      );
      assert.ok(most > 0.4, `${most}`);
      assert.equal(b.again.m, 'zhao');
      assert.equal(b.marks_, 3);
    }
  });

test('水里那一窍不会被这口气直接点亮，除非只剩它', () => {
  const b = breath(-2, { done: ['huan', 'bi'], god: true });
  assert.ok(until(() => b.lit, 6));
  assert.notEqual(b.lit.m, 'zhao');
  const c = breath(-3, { done: ALL.filter((m) => m !== 'zhao'), god: true });
  assert.ok(until(() => c.lit, 6));
  assert.equal(c.lit.m, 'zhao');
});

test('挨了一下，或者金光过了没穿，气就走了，窍还开着；输过三次的人挨了也给', () => {
  let b = breath(0, { done: ['huan', 'lang'] });
  assert.ok(!until(() => b.lit, 5));
  assert.ok(met.includes('hit'));
  assert.equal(b.marks_, 2);
  b = breath(1, { done: ['huan', 'lang'] });
  assert.ok(until(() => b.lit, 6));
  assert.ok(until(() => !b.lit, 6));
  step(5);
  assert.ok(b.gas.k < -0.3, '那块塌下去');
  assert.equal(b.marks_, 2);
  b = breath(0, { done: ['huan', 'lang'], tries: 3 });
  assert.ok(until(() => b.lit, 8));
});

test('右耳上的玉挡不住这口气；口亮的时候，他仰着头，风托得起她', () => {
  let b = breath(3, { done: ['lang', 'xi'], god: true });
  assert.ok(b.shell > 0);
  assert.ok(until(() => b.lit, 6));
  assert.equal(b.lit.m, 'bi');
  assert.equal(b.shell, 0);
  b = breath(0, { done: ALL.filter((m) => m !== 'xiao' && m !== 'zhao'), god: true });
  assert.ok(until(() => b.lit, 6));
  assert.equal(b.lit.m, 'xiao');
  step(30);
  assert.ok(b.rise > 0.8 && b.draught > 0 && p.y > 40, `${b.rise} ${p.y}`);
});

for (const challenge of [false, true])
  test(`${challenge ? '挑战' : '普通'}：一场里两钉后一次、五钉后一次，头一招不是它`, () => {
    const b = meet({ challenge, god: true }),
      seen = [];
    let was = null;
    until(
      () => b.parting || b.marks_ === 7,
      160,
      () => {
        if (b.move !== was) (was = b.move) && seen.push([was, b.marks_]);
        if (b.move && b.move !== 'guan' && b.now && !b.lit && !b.now.done && b.move === b.now.m && b.shown_)
          b.yes(b.now);
        if (b.lit && b.lit.lit < 2) b.score(b.lit);
      },
    );
    assert.equal(b.marks_, 7);
    const G = seen.filter(([m]) => m === 'guan');
    assert.deepEqual(
      G.map(([, n]) => n),
      [2, 5],
      JSON.stringify(seen),
    );
    assert.notEqual(seen[0][0], 'guan');
    if (challenge) assert.ok(seen.every(([m], i) => m !== 'guan' || seen[i - 1][0] === 'fan'));
  });

test('每一窍出招之前，气先走到它那里；出完，那块塌下去', () => {
  for (const m of ALL.filter((v) => v !== 'huan')) {
    const b = meet({ god: true }),
      q = b.nails.find((v) => v.m === m);
    b.halt();
    b.gas.x = b.gas.to = q.x > 0 ? -300 : 300;
    b.shell = 0;
    p.reset(b.x - 250, 0);
    b.k = 1;
    b.move = m;
    b.now = q;
    b.run(b[m](q));
    assert.ok(
      until(() => b.shown_ || lights, 5),
      m,
    );
    if (m !== 'lang') assert.ok(Math.abs(b.gas.x - q.x) < 30 && b.gas.k > 0.8, `${m} ${b.gas.x} ${b.gas.k}`);
    assert.ok(
      until(() => b.gas.k < -0.3, 5),
      m,
    );
  }
});

test('新写的字，毛笔字体里都有', () => {
  const has = new Set(readFileSync(new URL('../assets/font/mashan.txt', import.meta.url), 'utf8')),
    src = readFileSync(new URL('../src/bosses/dun.js', import.meta.url), 'utf8');
  for (const w of ['站到干的地方去', '钉住的窍底下是干的', '气都往这里来了', '气路断了', '气走了', '一口气']) {
    assert.ok(src.includes(`'${w}'`), w);
    assert.equal([...w].filter((c) => !has.has(c)).join(''), '', w);
  }
});
