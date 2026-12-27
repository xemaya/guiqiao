import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';
import { PAINT } from '../src/figure.js';
import { drawSignals } from '../src/combat/signals.js';
import { STRIKES } from '../src/drawings/strikes.js';
import { OMENS, paintOmens } from '../src/combat/omens.js';
import { FIRST, paintingsFor } from '../src/paintings.js';

const { g } = await boot({ also: RING });
const b = new Batch(32000);
test('银锋随兵器走，红招只有一对朱锋；水面和下一帧没有第二份提示', () => {
  const tex = readFileSync(new URL('../assets/art/' + OMENS + '.webp', import.meta.url));
  assert.equal(tex.toString('ascii', 12, 16), 'VP8X');
  assert.ok(tex[20] & 16);
  assert.equal(tex.readUIntLE(24, 3) + 1, 768);
  assert.equal(tex.readUIntLE(27, 3) + 1, 512);
  assert(!FIRST.includes(OMENS));
  for (const id of ['learn', 'four', 'ding', 'ze', 'jing', 'kun', 'qiao', 'paper'])
    assert(paintingsFor({ id }).includes(OMENS));
  const p = { x: 0, cy: 82, ctl: true },
    e = { f: -1, rig: { j: { tip: [160, 89] } } };
  const m = { total: 0.34, left: 0.42, melee: true, preparing: true, pre: 0.14 };
  const combat = { g: { player: p, shots: [], haz: [] }, tells: new Map([[e, m]]) };
  b.reset();
  drawSignals(combat, b);
  assert.ok(b.n > 0);
  assert.equal(b.omens.length, 0);
  const frame = (t, red = false) => {
    b.reset();
    assert.equal(b.omens.length, 0);
    Object.assign(m, { preparing: false, left: t, red });
    drawSignals(combat, b);
    const calls = [];
    paintOmens(
      { sprite: (name, x, y, w, h, z, o) => calls.push({ name, x: x + w / 2, y: y + h / 2, w, h, z, uv: o.uv }) },
      b,
    );
    assert.equal(calls.length, 1);
    const c = calls[0];
    assert.equal(c.name, STRIKES);
    assert.equal(c.z, 1);
    assert.deepEqual([c.x, c.y], e.rig.j.tip);
    assert(c.uv.every((v) => v >= 0 && v <= 1));
    return c;
  };
  const start = frame(0.34);
  e.rig.j.tip = [189, 160];
  const ready = frame(0.176),
    edge = frame(0.003),
    hot = frame(0.17, true);
  assert(start.w > 170 && ready.w > start.w && edge.w > 200);
  assert.notDeepEqual(hot.uv, start.uv);
  b.reset();
  p.ctl = false;
  drawSignals(combat, b);
  assert.equal(b.omens.length, 0);
});

test('专属动作每一拍都有身体，跨图集的缠袖、丑角和背鼓用自己的材质', () => {
  assert(paintingsFor({ id: 'four' }).includes('cast_festival'));
  assert(!paintingsFor({ id: 'four' }).includes('cast_ding'), '第一柱只取本章朱漆柱');
  assert(!paintingsFor({ id: 'ding' }).includes('cast_festival'));
  for (const [who, move, dist, phase, expected] of [
    ['wu', 'charge', 398, 1, ['slam', 'walk1']],
    ['wu', 'hurl', 390, 1, ['leap', 'thrust']],
    ['wu', 'sweep', 179, 1, ['wind', 'thrust']],
    ['chan', 'sleeves', 205, 1, ['dance', 'throw']],
    ['chan', 'petals', 426, 1, ['wind', 'throw']],
    ['lei', 'dan', 480, 1, ['over', 'crush']],
    ['lei', 'lun', 182, 1, ['side', 'sweep']],
    ['four', 'bind', 380, 2, ['gather', 'cast']],
    ['four', 'reel', 260, 4, ['wind', 'strike']],
  ]) {
    globalThis.__seed(53);
    const a = globalThis.ring.enter(g, { who: [[who, 1]], move: { [who]: move }, phase, dist, god: true });
    const e = a.boss || a.back[0].e;
    if (a.boss) {
      e.next(0.05);
      e.since = 1e9;
    }
    g.god = true;
    const seen = new Set();
    for (let k = 0; k < 300; k++) {
      g.update(1 / 60);
      const r = e.rig,
        pose = r.fr,
        key = who + '.' + move + ' ' + pose + ' @' + k;
      assert(r.frame(), key);
      if (seen.has(pose) || !expected.includes(pose)) continue;
      b.reset();
      r.sheet(b, r.fr, r.m, 1);
      assert(b.n > 0 && b.n < b.max, key);
      assert.equal(b.d[10], PAINT.festival, key);
      assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite), key);
      assert(r.j.tip.every(Number.isFinite), key);
      seen.add(pose);
      b.reset();
      e.draw(b);
      e.overlay(b);
      assert.ok(b.n > 0 && b.n < b.max, key);
      if (e.own) assert.ok(e.own.n < e.own.max, key);
      if (seen.size === expected.length) break;
    }
    assert.deepEqual([...seen].sort(), [...expected].sort(), who + '.' + move);
  }
});

test('学格 · 起势不催按，真正能挡时 J 亮，第一刀停在枪杆上，第二刀要自己接', () => {
  g.fast = g.god = false;
  g.mode = 'play';
  g.pro = null;
  g.load('learn', { x: 6015, y: 0 });
  g.player.ctl = true;
  const L = g.lesson;
  assert.equal(L.i, 4);
  const go = (until, frames = 450) => {
    for (let f = 0; f < frames; f++) {
      g.update(1 / 60);
      if (until()) return true;
    }
    return false;
  };
  const cue = () => g.combat.tells.get(L.master);
  assert.ok(go(() => cue()?.preparing));
  assert.equal(g.ui.lk, -1);
  assert.ok(go(() => cue()?.left < 0.17));
  assert.equal(g.ui.lk, 0);
  assert.ok(go(() => L.frozen === 'parry'));
  assert.equal(g.v.ab, 0);
  for (const dt of [0, 0.5, 2]) {
    g.update(dt);
    b.reset();
    drawSignals(g.combat, b);
    assert.equal(b.omens.length, 1);
    const o = b.omens[0],
      centre = o.x + o.w / 2;
    assert.ok(centre > g.player.x + 42 && centre < L.master.x);
  }
  g.key('atk');
  assert.ok(go(() => L.n === 1));
  assert.ok(go(() => g.ui.lk === 0 && cue()?.left <= 0.16 && !L.frozen));
  g.key('atk');
  assert.ok(go(() => L.n === 2 && L.done));
  assert.equal(g.player.hp, g.player.maxHp);
});

test('从序幕指定位置续梦，不会被之前的教学墙拖回第二课', () => {
  g.fast = g.god = false;
  g.mode = 'play';
  g.pro = null;
  for (const [x, i] of [
    [153, 0],
    [1630, 1],
    [2800, 2],
    [4080, 3],
    [5550, 4],
    [6015, 4],
    [7070, 5],
    [10140, 6],
  ]) {
    g.load('learn', { x, y: 0 });
    g.player.ctl = true;
    for (let f = 0; f < 24; f++) g.update(1 / 60);
    assert.equal(g.lesson.i, i);
    assert(Math.abs(g.player.x - x) < 8, '起点漂移 ' + x + ' → ' + g.player.x);
  }
});
