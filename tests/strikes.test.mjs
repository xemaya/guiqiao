// Attack paintings must stay in the same world pass as the weapon. A
// recorder listens to the real glint event but must not add a second cue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seed, rnd } from '../src/util.js';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, M, STRIDE } from '../src/batch.js';
import { Renderer } from '../src/render.js';
import { PAINT, SHEETS } from '../src/figure.js';
import { drawSignals } from '../src/combat/signals.js';
import { FX } from '../src/fx.js';
import { mark, satin, sweep, STRIKES } from '../src/drawings/strikes.js';
import atlas from '../src/drawings/strikes.json' with { type: 'json' };
import { paintingsFor, FIRST, PAINTINGS } from '../src/paintings.js';

const { g, seedWorld, bot } = await boot({ also: RING });
const p = g.player,
  testBatch = new Batch(16000);
test('逐招图集有透明通道，分区互不串色，各战斗关加载，标题不抢加载', () => {
  const f = readFileSync(new URL('../assets/art/' + STRIKES + '.webp', import.meta.url));
  assert.equal(f.toString('ascii', 12, 16), 'VP8X');
  assert(f[20] & 16);
  assert.equal(f.readUIntLE(24, 3) + 1, atlas.width);
  assert.equal(f.readUIntLE(27, 3) + 1, atlas.height);
  assert.ok(!FIRST.includes(STRIKES) && PAINTINGS.includes(STRIKES));
  for (const id of ['learn', 'four', 'ding', 'ze', 'jing', 'kun', 'qiao', 'paper'])
    assert(paintingsFor({ id }).includes(STRIKES), id);
  const rects = Object.values(atlas.cells);
  assert.equal(rects.length, 36);
  for (let i = 0; i < rects.length; i++) {
    const [x, y, w, h] = rects[i];
    assert(x >= 0 && y >= 0 && x + w <= atlas.width && y + h <= atlas.height);
    for (const [a, b, c, d] of rects.slice(i + 1))
      assert(x + w + 10 <= a || a + c + 10 <= x || y + h + 10 <= b || b + d + 10 <= y);
  }
});

test('动作与预警在同一批顶点里借用不同的空槽，回放与倒影不覆盖人物', () => {
  const b = testBatch;
  const r = Object.assign(Object.create(Renderer.prototype), {
    tex: { blade_ink: { tex: 'blade' }, [STRIKES]: { tex: 'ink' } },
    seats: {},
    cast: (n) => n,
  });
  const c = [1, 0.2, 0.06, 1];
  for (const remaining of [2, 1, 0]) {
    b.reset();
    mark(b, 'scarlet', 0, 60, 192, 22);
    b.seam(0, 100, 200, 105, 10, c, M.BEAM, 0.7);
    const left = SHEETS.length - remaining;
    for (let i = 0; i < left; i++) b.quad(15, 20, 10, 10, 0, c, PAINT[SHEETS[i]]);
    const seats = r.sheets(b);
    for (let i = 0; i < left; i++) assert.equal(seats['uA' + i], SHEETS[i]);
    if (remaining > 0) assert.equal(seats['uA' + seats.uStrike], 'ink');
    if (remaining > 1) assert.equal(seats['uA' + seats.uBrush], 'blade');
    if (!remaining) assert.equal(seats.uStrike, -1);
  }
  const piece = b.copy(0, 6);
  b.reset();
  assert(!b.stamped);
  b.put(piece, 25, 0, 0.81, 10, 20);
  assert(b.stamped);
  assert(b.copy(0, b.n).every(Number.isFinite));
});

test('光刃、落点和水绸按实际坐标展开，重复绘制不改变状态和随机数', () => {
  const b = testBatch;
  const path = [
    [0, 20],
    [15, 43],
    [15, 43],
    [133, 18],
  ];
  const a = {
    x: 50,
    y: 70,
    rot: -0.5,
    t: 0.015,
    life: 0.22,
    c: [1, 0.24, 0.2, 1],
    rin: 86,
    rout: 240,
    a0: 1.5,
    a1: -0.8,
    sq: 0.74,
  };
  const draw = () => {
    b.reset();
    sweep(b, a);
    satin(b, 'river', path, 32);
    mark(b, 'flareUp', 140, 0, -102, 225, 0.08);
    const d = b.copy(0, b.n);
    assert(d.every(Number.isFinite));
    for (let i = 0; i < d.length; i += STRIDE) assert.equal(d[i + 10], M.STRIKE);
    return d;
  };
  const before = structuredClone([a, path]);
  seed(321);
  const expected = rnd();
  seed(321);
  assert.deepEqual(draw(), draw());
  assert.equal(rnd(), expected);
  assert.deepEqual([a, path], before);
});

test('纸鸢和影主的武器白闪仅留一个跟随点，独立弹道仍有发射提示', () => {
  const b = testBatch,
    fx = new FX(g),
    marker = { f: 1, rig: { j: { tip: [143, 103] } } };
  fx.glint(143, 103, [1, 0.93, 0.78, 1], 1.8, true);
  assert.equal(fx.p.length, 0);
  const signals = {
    g: { player: { ctl: true, x: 0, cy: 75 }, shots: [], haz: [] },
    tells: new Map([[marker, { left: 0.13, total: 0.34, melee: true }]]),
  };
  for (const x of [143, -75, 32]) {
    marker.rig.j.tip[0] = x;
    b.reset();
    drawSignals(signals, b);
    assert.equal(b.omens.length, 1);
    const o = b.omens[0];
    assert.equal(o.sheet, STRIKES);
    assert.ok(Math.abs(o.x + o.w * 0.5 - x) < 1e-6);
    assert.ok(Math.abs(o.y + o.h * 0.5 - 103) < 1e-6);
  }
  fx.glint(143, 103, [1, 0.93, 0.78, 1], 1.8);
  assert.equal(fx.p.length, 1);
  assert.ok(fx.p[0].stamp);
});

test('花下三刺从正下方出锋，向哪边踏步都可格白，站定等着仍会受击', () => {
  for (const x of [-1, 0, 1])
    for (const attack of [true, false]) {
      seedWorld(533);
      bot.set(0, 0);
      g.fast = g.god = false;
      g.t = g.acc = g.slow = g.freeze = 0;
      g.ts = 1;
      const e = ring.enter(g, {
        on: 'jing',
        at: 4880,
        dist: 278,
        who: [['ci', 1]],
        foes: [['ci', 278, {}]],
        move: { ci: 'hua' },
        challenge: false,
        tries: 0,
      }).back[0].e;
      let guard = false;
      const hp = p.hp;
      for (let i = 0; i < 340; i++) {
        const cue = g.combat.tells.get(e);
        if (attack && !guard && cue?.melee && !cue.preparing && cue.left <= 0.12) {
          bot.set(x, 0);
          g.key('atk');
          guard = true;
        }
        g.update(1 / 120);
        if (p.hp < hp || p.st === 'guard' || e.met) break;
      }
      if (attack) assert.ok(guard && p.hp === hp && (p.st === 'guard' || e.met), '方向 ' + x);
      else assert.equal(hp - p.hp, 13);
    }
});

test('庖丁换相中旧石柱落下不得打断收尺，换相后立即能动', () => {
  for (const challenge of [true, false]) {
    bot.set(0, 0);
    const b = ring.enter(g, { who: [['ding', 1]], god: false, challenge, tries: 0 }).boss;
    b.halt();
    b.phase = 2;
    b.run(b.turn(2));
    g.update(1 / 60);
    assert.equal(b.st, 'turn');
    assert.equal(p.ctl, false);
    const hp = b.hp;
    b.crush();
    assert.equal(b.hp, hp);
    assert.equal(b.left, b.G.n);
    assert.equal(b.st, 'turn');
    for (let i = 0; i < 360 && !p.ctl; i++) g.update(1 / 60);
    assert.equal(b.st, 'fight');
    assert.equal(g.cam.look, null);
    assert.equal(p.ctl, true);
    const x = p.x;
    bot.set(1, 0);
    for (let i = 0; i < 9; i++) g.update(1 / 60);
    assert(p.x > x);
  }
});

test('两档纸鸢都要完成追击，盲砍不松线，单靠撞地不扣血，拽落后每次只伤有限几节', () => {
  for (const challenge of [false, true]) {
    bot.set(0, 0);
    const b = ring.enter(g, { who: [['kun', 1]], phase: 1, dist: 560, god: true, challenge }).boss;
    const attacks = [];
    for (let i = 0; i < 12 * 60 && !b.knot.aim; i++) {
      if (b.last && attacks.at(-1) !== b.last) attacks.push(b.last);
      assert.equal(b.blocksUltimate, true);
      assert.equal(b.knot.onHit({ heavy: true }), false);
      g.update(1 / 60);
    }
    assert.deepEqual(attacks, challenge ? ['sweep', 'dive'] : ['spit', 'dive']);
    assert.ok(b.knot.aim && b.window.duration <= 2.15);
    for (let i = 0; i < 6; i++) b.knot.onHit({ heavy: true });
    assert.ok(!b.open && b.left === 1);
    const hp = b.hp,
      len = b.segs.length;
    b.unstring();
    assert(b.open);
    for (let i = 0; i < 50; i++) g.update(1 / 60);
    assert.equal(b.hp, hp);
    assert.equal(b.segs.length, len);
    let accepted = 0;
    const old = b.bladeDamage;
    b.bladeDamage = function (d, ...a) {
      if (d > 0) accepted++;
      return old.call(this, d, ...a);
    };
    g.seq = { hits: [], t: 0.1 };
    try {
      for (const s of b.segs.slice()) s.onCut(1, [[s.x, s.cy, 0]], false, 0);
    } finally {
      g.seq = null;
    }
    assert.equal(accepted, 3);
    assert.equal(len, b.segs.length);
    for (let j = 0; j < 3; j++) for (const s of b.segs.slice()) s.onCut(3, [[s.x, s.cy, 0]], false, 0);
    assert.equal(len - b.segs.length, 2);
    assert(hp - b.hp <= hp * 0.235 + 1);
  }
});

test('十场有守的首领在普通首遇也无法一轮削掉半管，破守后留有正收益', () => {
  for (const key of ['lei', 'four', 'ding', 'hou', 'ze', 'nong', 'jing', 'niao', 'kun', 'shuang']) {
    bot.set(0, 0);
    const b = ring.enter(g, { who: [[key, 1]], god: false, challenge: false, tries: 0 }).boss;
    const hp = b.hp;
    b.expose();
    b.bladeDamage(1e6);
    const ratio = (hp - b.hp) / hp;
    assert(ratio > 0 && ratio < 0.5, key + ' ' + ratio);
  }
});

test('飞仙被自己的羽针命中后仍在封场内，能够继续受击并剪断提线', () => {
  for (const challenge of [false, true]) {
    seedWorld(533);
    bot.set(0, 0);
    const spec = {
      who: [['xian', 1]],
      on: 'kun',
      at: 17480,
      lock: [17400, 18560],
      dist: 320,
      move: { xian: 'zhen' },
      foes: [['xian', 320, {}]],
      challenge,
      tries: 0,
    };
    const e = ring.enter(g, spec).back[0].e;
    let needle;
    for (let f = 0; f < 460 && !needle; f++) {
      g.update(1 / 120);
      needle = g.haz.find((q) => q.from === e && q.onParry);
    }
    assert.ok(needle);
    const hp = e.hp;
    needle.onParry(p, true);
    for (let f = 0; f < 180; f++) {
      g.update(1 / 120);
      assert.ok(Number.isFinite(e.x + e.y + e.ax + e.vx + e.vy));
      assert.ok(e.x >= 17400 && e.x <= 18560);
    }
    assert(e.hp < hp && !e.gone);
    const s = { a: [e.x - 185, e.cy + 170], b: [e.x + 185, e.cy + 170], hits: new Set() };
    e.crossed(s);
    assert(e.strung([s]));
    e.onCut(1, [], false, false, [s]);
    assert(e.gone);
  }
});
