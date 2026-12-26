import assert from 'node:assert/strict';
import test from 'node:test';
import { boot } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';
import { frameOf } from '../src/figure.js';
import { bearing, lastInch, paperDetail, searching } from '../src/dreams/paper/detail.js';
import { Depart } from '../src/dreams/paper/flight.js';
import { HERE, THERE } from '../src/dreams/paper/half.js';
import { knockPose } from '../src/drawings/knocks.js';

test('接住刀时保留半寸，最后一次合口才让刀镡与鞘口相接', () => {
  for (let i = 0; i < 180; i++) {
    const t = i / 120;
    const [height, _, gap] = bearing(t, t >= 0.24 ? 0.24 : null);
    assert(gap > 0);
    if (t >= 0.24) assert.equal(height, 0);
    assert(lastInch(t, null)[0] > 0);
    if (t >= 0.27) assert.equal(lastInch(t, 0.27)[0], 0);
  }
  const [x, y] = searching(0.68);
  assert(Math.hypot(x - 549, y - 862) < 6);
  const g = { mode: 'play', scn: {}, t: 0 };
  const detail = paperDetail(g, 'home', 1.2);
  g.scn.insert = { key: 'other' };
  detail.end();
  assert.equal(g.scn.insert.key, 'other');
});

test('衣襟先散，面具和长袖的蝶从各自的位置起飞，不切成碎片', () => {
  const g = { r: { tex: {} } };
  const mark = new Depart(g, b => b.quad(0, 80, 100, 155, 0, [1, 1, 1, 1], 1), 0, 80, 26);
  assert(mark.release(14, 28) < mark.release(-40, -60));
  const b = new Batch(400);
  let many = 0;
  for (let i = 0; i < 36; i++) {
    mark.update(0.1);
    b.reset();
    mark.draw(b);
    assert(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
    let live = 0;
    mark.travel((...args) => {
      assert(args.every(Number.isFinite));
      if (args.at(-1) > 0) live++;
    });
    many = Math.max(many, live);
    if (i === 35) assert.equal(live, 0);
  }
  assert.equal(many, 26);
  assert.equal(mark.body, null);
});

test('两条结局始终各持其物，选择前无镜头，重看保留原有进度', async () => {
  const { g, bot } = await boot();
  bot.play(null, 'paper');
  g.fast = false;
  g.menu.close();
  bot.set(0, 0);
  const saved = JSON.stringify(g.save.game);
  for (const [key, x, end] of [['dash', THERE, 'k'], ['sheath', HERE, 'l']]) {
    g.flow.start('half');
    const p = g.player;
    g.advance(1);
    p.reset(x, 0);
    g.update(1 / 60);
    assert(!g.scn.grip && !g.scn.insert && !g.hintNow && p.ctl);
    const sounds = [], shots = new Set(), old = g.sfx;
    g.sfx = (id, v) => {
      if (id === 'click') sounds.push([id, v, g.scn.insert?.key]);
      if (g.scn.insert?.key === 'morning') {
        const t = g.t - g.scn.insert.begin;
        assert.equal(knockPose(t, false, true).gap, 0);
        sounds.push([id]);
      }
    };
    try {
      g.key(key);
      for (let i = 0; i < 78 * 60 && g.mode === 'play'; ++i) {
        if (i % 20 === 0 && g.talk.on) g.key('atk');
        g.update(1 / 60);
        if (g.scn.insert) shots.add(g.scn.insert.key);
        if (g.scn.grip?.bearing) {
          const hand = frameOf('last', 'end.take');
          assert(Math.abs(p.x - (hand.t[0] - hand.o[0]) * hand.s - g.scn.grip.crack.x) < 0.01);
          assert(!g.scn.grip.closed);
        }
        if (g.scn.grip?.closed) {
          assert(!g.scn.grip.bearing && !g.scn.grip.mouth.out);
          assert.notEqual(p.rig.fr, 'sip0');
        }
      }
    } finally {
      g.sfx = old;
    }
    assert.equal(g.mode, 'end');
    assert.equal(g.book.end, end);
    assert.equal(JSON.stringify(g.save.game), saved);
    assert(!g.scn.insert);
    if (end === 'k') {
      assert.deepEqual([...shots], ['release']);
      assert.deepEqual(sounds, []);
      assert(g.scn.grip.bearing && g.scn.flight.still);
    } else {
      assert.deepEqual([...shots], ['home', 'empty-lapel', 'morning']);
      assert.deepEqual(sounds, [['click', 3, 'home'], ['wood'], ['wood'], ['wood'], ['pot']]);
      assert(p.hide && g.scn.grip.closed && g.scn.flock.wings.length === 26);
    }
  }
});
