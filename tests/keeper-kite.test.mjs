// 纸鸢 · 顺线与拽落：线先放下来，绷紧抽一下，他再顺着线扑；她的刀穿过线结，线就在刀上，归鞘把他拽到地上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING }),
  p = g.player,
  dt = 1 / 60;
g.render = () => {};
let now = 0,
  lights = [],
  blows = [];
const hurt = p.hurt,
  signal = g.combat.signal;
p.hurt = function (d, dir, from, red) {
  const met = hurt.apply(this, arguments);
  if (met) blows.push({ t: now, red: !!red, met });
  return met;
};
g.combat.signal = function (e, red, lead = 0.34, ...a) {
  lights.push({ t: now, red: !!red, lead });
  return signal.call(this, e, red, lead, ...a);
};
const step = (n = 1) => {
  while (n--) {
    g.update(dt);
    now += dt;
  }
};
const until = (f, sec = 9, each) => {
  let n = 0;
  while (n < sec * 60 && !f()) {
    if (each) each();
    step();
    n++;
  }
  return f() ? n * dt : null;
};
function kite({ phase = 1, challenge = false, seed = 20261226, god = true, tries = 0 } = {}) {
  seedWorld(seed);
  bot.set(0, 0);
  const b = globalThis.ring.enter(g, { who: [['kun', 1]], phase, dist: 420, god, challenge, tries }).boss;
  g.tries = tries;
  g.god = god;
  g.ts = 1;
  g.acc = g.freeze = g.slow = 0;
  g.rules.find((q) => q.edge && q.shut)?.open(); // 前头那道风墙，练习场里没人化蝶去开它，会一直推着她
  until(() => b.st === 'fight');
  now = 0;
  lights = [];
  blows = [];
  return b;
}
// 只出顺线，她站在场子的 at 处
function shun(at, o) {
  const b = kite(o);
  b.halt();
  b.onBreak();
  g.haz = [];
  g.shots = [];
  b.st = 'fight';
  b.px = b.mid + 300;
  b.py = 420;
  p.reset(b.lock[0] + 80 + (b.lock[1] - b.lock[0] - 160) * at, 0);
  p.hp = p.maxHp;
  g.god = false;
  b.run(b.shun(1));
  return b;
}
const PLACES = [0.05, 0.3, 0.5, 0.7, 0.95];

test('顺线：站着不动先挨红的那一下；光都早 0.34 秒，红白两道光隔开半秒以上', () => {
  for (const at of PLACES) {
    const b = shun(at);
    until(() => b.cord, 4);
    until(() => !b.cord, 5);
    assert.deepEqual(
      lights.map((q) => q.red),
      [true, false],
      `${at}`,
    );
    assert.ok(lights[0].lead >= 0.33);
    assert.ok(lights[1].t - lights[0].t > 0.5, `${lights[1].t - lights[0].t}`);
    assert.ok(blows[0].red && blows[0].met === 'hit', `${at}`);
    assert.ok(Math.abs(blows[0].t - lights[0].t - 0.34) < 0.04, `${blows[0].t - lights[0].t}`);
  }
});

test('顺线：线定住以后往鸟头底下走，两下都碰不到', () => {
  for (const at of PLACES.slice(1, 4)) {
    const b = shun(at);
    until(
      () => !b.cord && lights.length > 1,
      8,
      () => {
        const C = b.cord;
        bot.set(C && C.t > C.T - 0.46 && Math.abs(p.x - C.x) < 400 ? Math.sign(b.px - C.x) : 0, 0);
      },
    );
    bot.set(0, 0);
    assert.equal(blows.filter((q) => q.met === 'hit').length, 0, `${at}`);
  }
});

test('顺线：红光时穿过线，白光时出刀格开鸟头，一滴血不掉', () => {
  for (const at of PLACES) {
    const b = shun(at);
    let used = 0;
    until(
      () => blows.some((q) => q.met === 'foil'),
      8,
      () => {
        const q = lights[used];
        if (!q || now - q.t < 0.24) return bot.set(0, 0);
        if (q.red) {
          used++;
          bot.set(-Math.sign(b.px - p.x), 0);
          p.press('dash');
        } else if (Math.hypot(b.px - p.x, b.py - p.cy) < 300) {
          used++;
          p.f = Math.sign(b.px - p.x);
          p.press('atk');
        }
      },
    );
    bot.set(0, 0);
    assert.ok(
      blows.some((q) => q.met === 'foil'),
      `${at}`,
    );
    assert.ok(!blows.some((q) => q.met === 'hit'), `${at}`);
    const i = blows.findIndex((q) => q.met === 'foil');
    assert.ok(blows[i].t - lights[1].t >= 0.33, '白光到咬中，够她出刀');
  }
});

test('挑战：第二轮是剑羽接顺线，两招都出完才露结', () => {
  const b = kite({ challenge: true });
  const seen = [];
  const watch = () => {
    if (b.last && seen.at(-1) !== b.last) seen.push(b.last);
    if (b.cord) assert.ok(!b.knot.aim && !b.challengeWindow, '线放下来的时候结还收着');
  };
  assert.ok(until(() => b.challengeWindow, 15, watch));
  assert.ok(until(() => !b.challengeWindow, 6, watch));
  assert.ok(until(() => b.challengeWindow, 15, watch));
  assert.deepEqual(seen, ['sweep', 'dive', 'spit', 'shun']);
});

test('再起飞先收结，两档都重新追打两招再露', () => {
  for (const challenge of [false, true]) {
    const b = kite({ challenge });
    assert.ok(until(() => b.knot.aim, 15));
    b.unstring();
    assert.ok(b.open);
    assert.ok(until(() => !b.open, 9));
    assert.equal(b.knot.aim, false);
    const moves = [];
    b.last = null;
    assert.ok(
      until(
        () => b.knot.aim,
        14,
        () => {
          if (b.last && b.last !== moves.at(-1)) moves.push(b.last);
        },
      ),
    );
    assert.deepEqual(moves, challenge ? ['spit', 'shun'] : ['sweep', 'shun']);
  }
});

function passKnot(b) {
  const dir = b.knot.x > b.mid ? -1 : 1;
  p.reset(b.knot.x - 195 * dir, 0);
  bot.set(dir, 1);
  p.press('dash');
  step(10);
  bot.set(0, 0);
  const seam = p.seams.at(-1);
  assert.ok(!seam.free && seam.hits.has(b.knot) && b.ownsEnd(seam));
  return seam;
}

for (const challenge of [false, true])
  test(`${challenge ? '挑战' : '普通'}：穿过结，线在刀上；归鞘，他被拽到她跟前砸在地上，灯灭了`, () => {
    const b = kite({ challenge });
    assert.ok(until(() => b.knot.aim, 15));
    passKnot(b);
    step(3);
    assert.ok(b.wound > 0, '线绕上了');
    assert.ok(!b.open);
    const hp = b.hp;
    g.key('sheath');
    assert.ok(until(() => b.open, 2));
    assert.ok(b.haul?.line);
    assert.ok(until(() => !b.haul, 3));
    assert.ok(b.py < 90 && Math.abs(b.px - p.x) < 330, `${b.py} ${b.px - p.x}`);
    step(24);
    assert.ok(b.wick < 0.4, `${b.wick}`);
    if (challenge) {
      b.hurtBy(1e6);
      assert.ok(hp - b.hp <= b.maxHp * 0.25 + 1);
    }
    assert.ok(until(() => !b.open, 9));
    step(90);
    assert.ok(b.wick > 0.9);
  });

test('穿过结却没归鞘，线从刀上滑走，他还在天上', () => {
  const b = kite();
  assert.ok(until(() => b.knot.aim, 15));
  passKnot(b);
  step(3);
  assert.ok(b.wound > 0);
  p.seams.length = 0;
  assert.ok(until(() => b.slip, 1));
  assert.ok(!b.open && b.left === 1 && !b.wound);
});

test('折翼：断一根银弦，那一截就垂下来，灯暗一层；三根断完才栽；再起来都收好了', () => {
  const b = kite({ phase: 3 });
  assert.ok(until(() => b.harp.L.length === 9 && b.harp.L.every((q) => q.k > 0.8), 9));
  const droop = () => Math.max(...b.segs.map((s) => s.droop || 0));
  assert.equal(droop(), 0);
  assert(until(() => b.challengeWindow, 12));
  let was = b.wick;
  for (let left = 2; left; left--) {
    b.plucked(1);
    step(60);
    assert.equal(b.left, left);
    assert.ok(!b.open && droop() > 0.9 && b.wick < was - 0.1, `${b.wick}`);
    was = b.wick;
  }
  assert.ok(!b.challengeWindow);
  b.plucked(1);
  assert.equal(b.left, 1);
  assert.ok(until(() => b.challengeWindow, 12));
  b.plucked(1);
  assert.ok(b.open);
  step(70);
  assert.ok(
    b.segs.every((q) => q.cy > 0),
    '躺在地上，不是沉到地下',
  );
  assert.ok(until(() => !b.open, 9));
  assert.equal(droop(), 0);
});

test('新写的字，毛笔字体里都有', () => {
  const has = new Set(readFileSync(new URL('../assets/font/mashan.txt', import.meta.url), 'utf8')),
    src = readFileSync(new URL('../src/bosses/dragon.js', import.meta.url), 'utf8'),
    words = [...src.matchAll(/(?:big: |popAt\([^']*|shun: \[)'([^']+)'/g)].map((m) => m[1]);
  for (const w of ['线滑走了', '线结未露', '顺线']) assert.ok(words.includes(w), w);
  assert.equal([...new Set(words.join(''))].filter((c) => !has.has(c)).join(''), '');
});

test('普通线结会收，最后穿中留出按 L 的时间，前一轮刀痕不能抢下一轮', () => {
  const b = kite();
  g.combat.hasButterfly = true;
  g.combat.focus = 100;
  assert(b.blocksUltimate);
  assert.equal(g.combat.request(), false);
  assert.equal(g.combat.focus, 100);
  assert(until(() => b.knot.aim, 9));
  const w = b.window;
  assert.equal(w.duration, 2.15);
  assert(!b.blocksUltimate);
  assert(until(() => w.left < 0.1, 6));
  const seam = passKnot(b);
  assert.equal(seam.kiteRound, w);
  assert(w.left >= 0.74);
  assert(until(() => !b.knot.aim, 3));
  assert(b.blocksUltimate && !b.open);
  assert(until(() => b.knot.aim, 10));
  assert(!b.ownsEnd(seam));
  assert.notEqual(b.window, w);
});

test('普通失败三次改一招后露结，窗口延长，错过也会重新收线', () => {
  const b = kite({ tries: 3 });
  const moves = [];
  assert(
    until(
      () => b.knot.aim,
      9,
      () => {
        if (b.last && b.last !== moves.at(-1)) moves.push(b.last);
      },
    ),
  );
  assert.equal(moves.length, 1);
  assert(b.window.duration > 2.7 && b.window.duration < 3.1);
  assert(until(() => !b.knot.aim, 5));
  assert(until(() => b.knot.aim, 8));
  b.unstring();
  assert(b.open);
  assert(until(() => !b.open, 9));
  assert(!b.knot.aim);
});
