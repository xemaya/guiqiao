import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, M, STRIDE } from '../src/batch.js';
import { braid, castDown, flightPath } from '../src/drawings/kite-silk.js';

const { g, bot, seedWorld } = await boot({ also: RING });
const p = g.player;
g.render = () => {};
function start({ phase = 1, hard = false, move, tries = 0, invincible = true } = {}) {
  seedWorld(20261224);
  bot.set(0, 0, false);
  g.input.atk = false;
  const { boss: b } = ring.enter(g, { who: [['kun', 1]], phase, challenge: hard, tries, god: invincible, dist: 420 });
  if (move) b.force = move;
  g.god = invincible;
  g.freeze = g.slow = g.acc = 0;
  g.ts = 1;
  p.reset(b.mid - 160, 0);
  return b;
}
const step = (hz = 120) => g.update(1 / hz);
function until(fn, sec = 12, hz = 120) {
  for (let i = 0; i < sec * hz && !fn(); i++) step(hz);
  assert(fn(), String(fn));
}

test('纸鸢前两次重战换开招，不叠加降血、增药、增伤和延长露结。三败仍有托底', () => {
  for (const hard of [false, true]) {
    const opens = new Set();
    for (const tries of [0, 1, 2, 3]) {
      const b = start({ hard, tries });
      until(() => b.last);
      if (tries < 3) opens.add(b.last);
      until(() => b.knot.aim);
      assert.equal(b.maxHp, tries < 3 ? 5800 : 4408);
      assert.equal(p.flaskMax, tries < 3 ? 3 : 5);
      assert.equal(b.through, tries < 3 ? 0.42 : 0.78);
      assert.equal(b.window.duration, (hard ? 1.65 : 2.15) + (tries < 3 ? 0 : 0.72));
    }
    assert.equal(opens.size, 3);
  }
});

test('贴地冲：受击后能在尾段跳走或穿走。擦伤不重置控制和其他招的免伤', () => {
  for (const hard of [false, true])
    for (const rate of [30, 60, 120])
      for (const action of ['jump', 'dash', 'wait']) {
        const b = start({ hard, move: 'sweep', invincible: false });
        until(() => p.hp < p.maxHp, 6, rate);
        assert.equal(p.maxHp - p.hp, 18);
        until(() => p.st !== 'hurt', 2, rate);
        assert(p.ctl && p.inv > 0.8);
        if (action !== 'wait') {
          bot.set(action === 'dash' ? -1 : 0, 0, action === 'jump');
          g.key(action);
        }
        until(() => !b.sweepRun, 2, rate);
        assert.equal(p.maxHp - p.hp, action === 'wait' ? (hard ? 39 : 32) : 18, [hard, rate, action].join('/'));
        assert.notEqual(p.st, 'hurt');
        assert(p.inv > 0);
        const hp = p.hp;
        p.hurt(99, 1, {}, true);
        assert.equal(p.hp, hp);
      }
});

test('贴地冲：只有扫过本人且已经落低的纸箍能擦伤，每节一次，脱离后不追扣', () => {
  const b = start({ hard: true, invincible: false });
  const seg = b.segs[0];
  b.segs = [seg];
  b.sweepRun = { dir: 1, caught: true, age: 0.52, hits: new Set(), tail: 0 };
  seg.x = p.x;
  seg.vx = 1000;
  seg.y = 320;
  b.sweepContact(0.01);
  assert.equal(p.hp, 100);
  seg.y = 75 - seg.h / 2;
  seg.x = p.x + 300;
  b.sweepContact(0.01);
  assert.equal(p.hp, 100);
  seg.x = p.x;
  b.sweepContact(0.01);
  assert.equal(p.hp, 97);
  b.sweepContact(0.01);
  assert.equal(p.hp, 97);
  p.y = 180;
  b.sweepContact(0.01);
  assert.equal(b.sweepRun, null);
  p.y = 0;
  b.sweepContact(0.01);
  assert.equal(p.hp, 97);
});

test('剑羽分组，普通八至十一枚，挑战多两枚。有油的箭落地会点火，反弹后不点火', () => {
  for (const hard of [false, true])
    for (const phase of [1, 2, 3]) {
      const b = start({ phase, hard, move: 'spit' });
      const list = [];
      const shoot = g.shoot;
      g.shoot = function (...args) {
        shoot.apply(this, args);
        list.push({ t: g.t, oil: !!args.at(-1) });
      };
      try {
        until(() => b.last === 'spit');
        until(() => b.last !== 'spit');
        assert.equal(list.length, [0, 8, 11, 9][phase] + 2 * +hard);
        assert(list.filter((a) => a.oil).length >= 2);
        assert(list[4].t - list[3].t > list[3].t - list[2].t);
      } finally {
        g.shoot = shoot;
      }
    }
  const b = start();
  g.haz = [];
  for (const [oil, back, spent] of [
    [true, true, false],
    [false, false, false],
    [true, false, true],
    [true, false, false],
  ]) {
    const s = { x: p.x + 170, y: 3, v: 940, a: -Math.PI / 2, t: 0, from: b, dmg: 11, oil, back, spent };
    g.blows.arrow(s, 1 / 120);
    assert.equal(g.haz.length, oil && !back && !spent ? 1 : 0);
  }
  assert(g.haz[0].wait >= 0.6);
  b.kindle(g.haz[0].x, 0);
  assert.equal(g.haz.length, 1);
});

test('落火扫场后有一段错拍回燃，先预告再爆，不把火带进放结时间', () => {
  for (const hard of [false, true]) {
    const b = start({ phase: 2, move: 'fire', hard });
    const flames = [];
    const add = g.burstUp;
    g.burstUp = function (...args) {
      add.apply(this, args);
      flames.push(args);
    };
    try {
      until(() => b.last === 'fire');
      until(() => b.last !== 'fire');
      assert(flames.length >= 21);
      assert(flames.every(([x, y, d, h, w, t]) => t >= 0.62));
      const end = flames.slice(-5);
      assert.equal(new Set(end.map((a) => a[5])).size, 5);
      assert(Math.abs(end[2][0] - p.x) <= 150);
      until(() => b.challengeWindow);
      assert(!g.haz.some((h) => h.on));
    } finally {
      g.burstUp = add;
    }
  }
});

test('打满起身仍贴脸会招来回身爪，白光定向后不再翻向，格爪不能直接换取线结', () => {
  for (const hard of [false, true]) {
    const b = start({ hard });
    until(() => b.knot.aim);
    b.unstring();
    b.bladeDamage(20);
    until(() => b.open && !b.haul);
    p.reset(b.px - 133, 0);
    until(() => b.last === 'claw' && !b.open);
    until(() => g.combat.tells.get(b)?.melee && !g.combat.tells.get(b).preparing, 3);
    const pos = [b.px, b.py, b.ang];
    p.x = b.px + 80;
    for (let j = 0; j < 29; j++) step();
    assert.deepEqual([b.px, b.py, b.ang], pos);
    assert.equal(b.pursuit, 0);
    b.onParry(p, true);
    until(() => b.pursuit === 1);
    assert(!b.knot.aim && !b.window);
  }
});

test('每三轮露绽前都见得到飞羽和爪，二相不漏落火，贴身和站远都不会抽空这几手', () => {
  for (const hard of [false, true])
    for (const phase of [1, 2, 3]) {
      const b = start({ phase, hard });
      const seen = new Set();
      for (let i = 0; i < 60 * 52 && b.exchange < 3; i++) {
        if (phase === 3) p.x = b.lock[0] + 88;
        step(60);
        if (b.last) seen.add(b.last);
      }
      assert(b.exchange >= 3);
      assert(seen.has('spit') && seen.has('claw'), [hard, phase, ...seen].join('/'));
      if (phase === 2) assert(seen.has('fire'));
    }
});

test('红绳和银丝按弧长展开，发光有独立材质，零长与满批次不生成坏顶点', () => {
  const thread = [
    [0, 0],
    [30, 40],
    [110, 40],
  ];
  const b = new Batch(500);
  braid(b, thread, 1, 12);
  assert.equal(b.d[10], M.BRAID);
  assert.equal(b.d[11 * STRIDE + 4], 130);
  flightPath(b, 12, 70, 0, 0, 0.75);
  castDown(b, 120, 190, 130, 0, 0.1, 0.3);
  assert.ok(Array.from(b.d.slice(0, b.n * STRIDE)).every(Number.isFinite));
  assert(b.d.some((v, i) => i % STRIDE === 10 && v === M.FLUX));
  const small = new Batch(5);
  braid(small, thread, 0, 4);
  castDown(small, 10, 10, 10, 10, 0.1, 0.3);
  assert.equal(small.n, 0);
});
