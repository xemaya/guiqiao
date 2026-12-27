// Rehearse the combat poses against the actual game clock. The collision
// volume stays in Player. These checks cover only the painted contact points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, M, STRIDE } from '../src/batch.js';
import { Sound } from '../src/sound.js';

const { g, bot, seedWorld } = await boot({ also: RING });
const p = g.player,
  r = p.rig;
const dt = 1 / 120;
function rehearsal() {
  seedWorld(26);
  globalThis.ring.enter(g, { on: 'ding', at: 16985, lock: [15560, 18650], who: [['spear', 1]], foes: [], calm: true });
  p.reset(p.x, 0);
  bot.set();
  g.input.atk = false;
  g.fast = false;
  g.acc = g.slow = g.freeze = 0;
  g.ts = 1;
  advance(6);
}
function advance(ticks, each) {
  for (let i = 0; i < ticks; i++) {
    g.update(dt);
    each?.(i);
  }
}
const distance = ([x, y], [a, b]) => Math.hypot(x - a, y - b);

test('奔跑的支撑脚钉在同一个世界位置，换向有刹步，没有一帧立正', () => {
  rehearsal();
  for (const facing of [1, -1, 1]) {
    bot.set(facing);
    let anchor = null,
      planted = 0;
    advance(120, (i) => {
      if (i > 1 && !r.brake && i < 11 && facing !== r.f) assert.equal(r.fr, 'skid');
      if (i > 1) assert.notEqual(r.fr, 'idle', i);
      if (!r.pose?.leg || r.pose.leg.lift || i < 16) {
        anchor = null;
        return;
      }
      if (anchor) assert.ok(distance(anchor, r.j.foot) < 0.05, r.fr + ' ' + distance(anchor, r.j.foot));
      anchor = r.j.foot;
      assert.ok(Math.abs(anchor[1] - p.y) < 0.01);
      planted++;
    });
    assert.ok(planted > 35);
  }
  bot.set();
  advance(2);
  assert.equal(r.fr, 'skid');
  advance(21);
  assert.equal(r.fr, 'idle');
});

test('落地先屈膝再蹬出，移动中落地不直切跑姿，也不强制停步', () => {
  rehearsal();
  bot.set(1);
  advance(19);
  g.key('jump');
  let land = -1,
    x = p.x;
  advance(132, (i) => {
    if (i === 0) assert.ok(p.vy > 0 && !p.ground);
    assert.ok(Math.abs(p.x - x - p.vx * dt) < 0.01, '平地不触发搭沿前移');
    x = p.x;
    if (p.ground && land < 0) {
      land = i;
      assert.equal(r.fr, 'glide');
      assert.ok(Math.abs(r.j.foot[1] - p.y) < 0.01);
    }
    if (land >= 0) assert.ok(p.vx > 460);
  });
  assert.ok(land > 8 && land < 120);
  assert.match(r.fr, /^run/);
});

test('离台阶差半步时脚尖仍能搭上去', () => {
  rehearsal();
  const x = p.x;
  const old = g.level.plats;
  try {
    g.level.plats = [{ x0: x + 12, x1: x + 120, y: 32, t: 'stone' }];
    p.y = 12;
    p.ground = false;
    p.vy = -65;
    p.to('air');
    bot.set(1);
    advance(1);
    assert.equal(p.y, 32);
    assert.ok(p.ground && p.x > x + 12);
  } finally {
    g.level.plats = old;
  }
});

test('四刀命中帧始终有实体，剑身不伸缩，第三刀不会翻折成黑线', () => {
  rehearsal();
  const cuts = new Set(),
    spans = new Map();
  const b = new Batch(4600);
  for (let i = 0; i < 130; i++) {
    if (i % 23 === 0 && i < 90) g.key('atk');
    advance(1);
    if (!p.atk?.n) continue;
    b.reset();
    r.draw(b);
    const q = r.frame();
    assert.equal(b.n, q.cells.length * 6, r.fr + ' 只画一层');
    const len = distance(r.j.tip, r.j.hF);
    if (!spans.has(r.fr)) spans.set(r.fr, len);
    assert.ok(len > 42 && Math.abs(len - spans.get(r.fr)) < 0.001, r.fr);
    if (!p.atk.swung) continue;
    const n = p.atk.n;
    if (!cuts.has(n)) {
      cuts.add(n);
      assert.equal(r.fr, { a1: 'cut1', a2: 'cut2', a3: 'spin', a4: 'heavy' }[n]);
      const trail = new Batch(5200);
      g.fx.edges(trail);
      assert.ok(trail.brushed && trail.n > 100);
      assert.ok(trail.d.subarray(0, trail.n * STRIDE).every(Number.isFinite));
    }
    let lo = Infinity,
      hi = -Infinity;
    for (let k = 0; k < b.n; k++) {
      const x = b.d[k * STRIDE];
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
    assert.ok(hi - lo > 140, r.fr + ' 宽 ' + (hi - lo));
    assert.ok(Math.abs(r.j.foot[1] - p.y) < 0.01);
  }
  assert.deepEqual([...cuts], ['a1', 'a2', 'a3', 'a4']);
});
test('蓄重斩两脚不离地，力沿握柄聚到金色剑尖，提前松手可打出未蓄满的重击', () => {
  for (const full of [false, true]) {
    rehearsal();
    bot.set(0, -1);
    g.input.atk = true;
    g.key('atk');
    const b = new Batch();
    let struck = false;
    advance(100, (i) => {
      if (!full && i === 23) g.input.atk = false;
      if (p.atk?.charging && p.t > 0.15) {
        b.reset();
        g.combat.draw(b);
        const mats = Array.from({ length: b.n }, (_, k) => b.d[k * STRIDE + 10]);
        assert.ok(mats.includes(M.TRACE));
      }
      if (r.pose?.feet) {
        const a = r.pose.feet;
        for (let k = 0; k < a.length; k += 2) assert.ok(Math.abs(r.to(r.frame(), r.m, a[k], a[k + 1])[1] - p.y) < 0.02);
      }
      if (p.atk?.swung) {
        assert.equal(p.atk.charged, full);
        struck = true;
        assert.equal(r.fr, 'heavy');
      }
    });
    assert.ok(struck);
  }
});

test('普通归鞘和多道归鞘都在咔哒那一步合手，退出时不残留特写', () => {
  for (const n of [1, 3]) {
    rehearsal();
    for (let i = 0; i < n; i++) p.freeSeam(p.x - 280, 105 + i * 16, p.x, p.cy, []);
    g.key('sheath');
    const batch = new Batch();
    let gap = 0,
      clicked = 0,
      last;
    advance(144, () => {
      const q = g.seq;
      if (!q) return;
      if (r.fr === 'sh1') {
        const d = distance(r.j.hF, r.j.mouth);
        assert.ok(d <= (last ?? Infinity) + 0.1);
        last = d;
        gap = Math.max(gap, d);
      }
      if (q.done && !clicked) {
        clicked++;
        assert.equal(r.fr, 'sh2');
        assert.ok(distance(r.j.hF, r.j.mouth) < 7);
        batch.reset();
        q.draw(batch);
        assert.deepEqual(batch.guard, [...r.j.head, ...r.j.mouth]);
        assert.ok(batch.n > 0 && batch.d.slice(0, batch.n * STRIDE).every(Number.isFinite));
      }
    });
    assert.equal(clicked, 1);
    assert.ok(gap > 25 && last < 15);
    assert.ok(p.ctl && !g.seq && !r.j.mouth);
  }
});

test('格开与受击在顿帧第一刻就换姿，战斗结束后过场仍可直接接管画面', () => {
  rehearsal();
  g.key('atk');
  advance(1);
  p.parried(-1, null, true);
  assert.equal(r.fr, 'guard');
  assert.ok(g.freeze > 0);
  advance(2);
  assert.equal(r.mt, 0);
  p.inv = 0;
  p.atk = null;
  p.hurt(5, -1, null, true);
  assert.equal(r.fr, 'hurt');
  assert.ok(g.freeze > 0);
  r.stop();
  r.update(0.04, p.x, p.y, 1, 'sh1');
  assert.equal(r.fr, 'sh1');
  assert.equal(r.pose, null);
});

test('四次挥刀的风声起落跟着刀向，第四刀前蓄得最久，音高和包络有限', () => {
  const sound = new Sound(),
    tones = [];
  sound.n = (o) => tones.push(o);
  for (const n of ['a1', 'a2', 'a3', 'a4']) sound._swing(n);
  assert.ok(tones[0].f > tones[0].f1 && tones[1].f < tones[1].f1);
  assert.ok(tones.at(-2).a > tones[2].a);
  for (const o of tones) assert.ok(['v', 'a', 'd', 'f', 'f1', 'sw'].every((k) => Number.isFinite(o[k]) && o[k] > 0));
});

test('第一步就有落脚声，站着不响，之后每半个步幅只响一次', () => {
  rehearsal();
  const notes = [],
    old = g.sfx;
  g.sfx = function (n, v) {
    if (n === 'step') notes.push([p.run, !!v]);
    return old.call(this, n, v);
  };
  try {
    advance(24);
    assert.equal(notes.length, 0);
    bot.set(1);
    advance(2);
    assert.ok(notes[0][1] && notes[0][0] < 0.01);
    advance(112);
    assert.equal(notes.filter((q) => q[1]).length, 1);
    assert.deepEqual(
      notes.map(([run]) => Math.floor(run * 2 + 0.1)),
      [0, 1, 2, 3],
    );
  } finally {
    g.sfx = old;
  }
});
