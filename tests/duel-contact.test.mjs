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
