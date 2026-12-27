import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';
import { HERE, THERE } from '../src/dreams/paper/half.js';

const { g, bot, seedWorld, store } = await boot({ also: RING });
const p = g.player;
const close = (a, b, e = 0.04) => Math.hypot(a[0] - b[0], a[1] - b[1]) < e;
const point = (r, u) => [0, 1].map((i) => r.j.hF[i] + u * (r.j.tip[i] - r.j.hF[i]));
function start(move, face = 1, distance = 120, phase = 1, challenge = true) {
  seedWorld(20261229);
  bot.set();
  delete store['guiqiao.v1'];
  g.save.game = {};
  const { boss: h } = ring.enter(g, { who: [['paper', 1]], phase, dist: distance, challenge });
  h.halt();
  h.onBreak();
  Object.assign(h, { st: 'fight', named: phase > 1, force: move, quiet: true, toSay: null });
  p.reset(h.mid - (face * distance) / 2, 0);
  h.x = h.mid + (face * distance) / 2;
  p.f = face;
  g.god = false;
  g.fast = false;
  g.acc = g.slow = g.freeze = 0;
  g.ts = 1;
  h.next(0.01);
  return h;
}
function until(fn, n = 450, hz = 60) {
  while (n-- > 0) {
    g.update(1 / hz);
    if (fn()) return true;
  }
  return false;
}
test('架剑·左右相迎，不同间距都让同一对钢刃在交点上受力，火星从交点迸出', () => {
  for (const face of [-1, 1])
    for (const d of [29, 118, 237, 611]) {
      const h = start('jia', face, d);
      const fx = g.fx.spark;
      let spark;
      g.fx.spark = function (x, y, a, n, ...rest) {
        if (n === 16) spark = { point: [x, y], cross: h.rig.cross.slice() };
        return fx.call(this, x, y, a, n, ...rest);
      };
      try {
        assert.ok(
          until(() => h.bind),
          [face, d].join(),
        );
        assert.ok(close(spark.point, spark.cross));
        for (let i = 0; i < 45; i++) {
          assert.ok(h.bind && !p.ctl);
          const a = h.rig.cross;
          assert.ok(close(point(h.rig, 0.55), a));
          assert.ok(close(point(p.rig, 0.54 + 0.06 * Math.sin(h.rig.mt * 15)), a));
          const sword = point(p.rig, 0.25);
          assert.ok(a[1] > sword[1] && a[1] < p.rig.j.tip[1] - 8);
          assert.ok(h.dimMarks);
          g.update(1 / 60);
        }
        g.key('atk');
        assert.ok(until(() => h.named));
        assert.ok(!h.bind && p.ctl && !h.rig.against);
      } finally {
        g.fx.spark = fx;
      }
    }
});

test('莲灯·贴墙贴身横穿不被瞄准吸成斜线，手动向上仍然切得断', () => {
  for (const side of [-1, 1]) {
    const h = start('deng', -side, 120, 2);
    h.halt();
    h.scene = 'deng';
    h.torn = 0;
    p.x = h.lock[side > 0 ? 1 : 0] - side * 72;
    p.f = side;
    h.x = p.x + side * 11;
    h.y = p.y = 0;
    p.ground = true;
    const x = p.x + side * 42;
    h.roads = [
      { a: [x - 118, 125], b: [x + 118, 125] },
      { a: [x - 118, 173], b: [x + 118, 173] },
    ];
    assert.equal(h.aside, 2);
    p.startDash(side, 0);
    assert.equal(p.d[1], 0);
    while (p.dashing) p.dashStep(1 / 120);
    assert.equal(h.roads.length, 2);
    assert.equal(h.torn, 0);
    p.startDash(0, 1);
    while (p.dashing) p.dashStep(1 / 120);
    assert.equal(h.torn, 2);
    assert.equal(h.duelStatus.cue, '');
    assert.equal(h.roads.length, 0);
    assert.equal(h.aside, 0);
  }
});

test('莲灯·第一次没有额外指示，失手再来只在真实断口相交时亮灯', () => {
  const h = start('deng', 1, 210, 2);
  h.scene = 'deng';
  h.roads = [];
  assert.equal(h.lotus, null);
  h.roads = [
    { a: [3950, 12], b: [4450, 312] },
    { a: [3950, 312], b: [4450, 12] },
  ];
  assert.equal(h.lotus, null);
  h.fails.deng = 1;
  assert.deepEqual(h.lotus, [4200, 162]);
  h.roads.pop();
  assert.equal(h.lotus, null);
});
test('命中停帧有剑意抵达，赤手拦人时墨落在手上，第三相仍不致死', () => {
  const h = start('zheng', 1, 226, 1, false);
  assert.ok(until(() => p.st === 'hurt'));
  assert.ok(h.sweep.reach >= Math.abs(p.x - h.sweep.x) - 10);
  assert.ok(g.v.ab <= 0.4);
  const bare = start('zhua', -1, 124, 3, true);
  p.hp = 5;
  assert.ok(until(() => p.st === 'hurt'));
  assert.equal(p.hp, 2);
  assert.ok(g.v.hurt < 0.3);
  const hand = bare.handPrint;
  assert.ok(hand.held && close([hand.x, hand.y], bare.rig.j.hF, 8));
  assert.ok(g.fx.p.slice(-9).every((q) => close([q.x, q.y], [hand.x, hand.y], 14) && q.c[0] < 0.2));
});

test('最后半寸·静待时手还在镡上，能随时离开，走到另一侧不会替玩家选择', () => {
  bot.set();
  g.menu.close();
  g.flow.start('half');
  assert.ok(until(() => g.scn.choice?.free));
  const h = g.scn.choice,
    page = g.scn.page;
  const b = new Batch(),
    pose = new Batch();
  for (let n = 0; n < 100; n++) g.update(1 / 60);
  assert.ok(
    h.atHandle && h.on && p.ctl && !g.hintNow,
    JSON.stringify([h.atHandle, h.on, p.ctl, p.x, p.vx, g.hintNow, p.st]),
  );
  h.actor(b);
  page.posture(pose, null);
  assert.ok(b.n > 0 && b.n === pose.n);
  assert.deepEqual(b.d.slice(0, b.n * STRIDE), pose.d.slice(0, b.n * STRIDE));
  assert.equal(h.means('sheath'), 'l');
  assert.equal(h.means('dash'), null);
  bot.set(1);
  assert.ok(until(() => p.x > THERE));
  bot.set();
  for (let i = 0; i < 50; i++) g.update(1 / 60);
  assert.ok(h.on && !h.atHandle && !g.hintNow && p.ctl);
  assert.equal(h.means('dash'), 'k');
  assert.equal(h.means('sheath'), null);
  assert.ok(Math.abs(p.x - HERE) > 210);
});

test('架剑·在空中连斩、反复跳或一路按住滑翔，都能落稳后相接，不带入旧按键', () => {
  for (const challenge of [false, true])
    for (const airborne of ['连斩', '跳', '滑翔']) {
      const h = start('jia', 1, 195, 1, challenge);
      h.bladeDamage(1e6);
      assert.ok(h.owes_);
      p.y = 470;
      p.ground = false;
      p.to('air');
      p.hang = 1.15;
      let requests = 0,
        entered = 0;
      const jia = h.jia;
      h.jia = function* () {
        requests++;
        return yield* jia.call(this);
      };
      for (let f = 0; f < 840 && !h.bind; f++) {
        bot.set(airborne === '跳' ? (Math.floor(f / 32) % 2 ? 1 : -1) : 0, 0, true);
        if (!p.ctl) {
          entered++;
          if (f % 5 === 0) for (const k of ['jump', 'dash', 'sheath', 'atk']) g.key(k);
        } else if (airborne === '连斩') {
          if (f % 8 === 0) g.key('atk');
          if (f % 21 === 0 && p.seams.length) g.key('sheath');
        } else if (p.ground || (p.vy <= 0 && p.jumps > 0)) g.key('jump');
        g.update(1 / 60);
      }
      const info = [challenge, airborne, requests, entered, p.y, p.st].join('/');
      assert.ok(h.bind && !h.approaching && p.ground && !g.seq, info);
      assert.equal(requests, 1, info);
      assert.ok(!p.ctl && p.hp === 100);
      if (airborne === '滑翔') assert.ok(entered > 0, info);
      bot.set();
      until(() => g.t - h.bind.t0 > 0.39, 70);
      g.key('atk');
      assert.ok(until(() => h.named && p.ctl, 180));
      assert.equal(p.ground, true);
      assert.equal(p.st, 'idle');
    }
});
test('旧景·只剩一幕时允许立即重试，连续两次没答上换真招。三败后维持原来的放宽', () => {
  for (const move of ['tai', 'deng', 'yun']) {
    const h = start(move, 1, 230, 2);
    h.phase = 2;
    h.broken = new Set(['tai', 'deng', 'yun'].filter((v) => v !== move));
    h.hp = h.stopAt;
    h.last = move;
    h.fails[move] = 1;
    assert.equal(h.due_, true);
    h.fails[move] = 2;
    assert.equal(h.due_, false);
    h.last = 'zheng';
    assert.equal(h.due_, true);
    h.last = move;
    g.tries = 3;
    assert.equal(h.due_, true);
  }
});
