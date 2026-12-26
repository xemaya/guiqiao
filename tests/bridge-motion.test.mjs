import assert from 'node:assert/strict';
import test from 'node:test';
import { Batch, STRIDE } from '../src/batch.js';
import { Stride } from '../src/dreams/paper/stride.js';
import { HERE, THERE } from '../src/dreams/paper/half.js';
import { boot } from '../tools/headless.mjs';

test('桥上移步按实际路程交替落脚，短步和长步都有一只脚钉在地上', () => {
  const b = new Batch(512);
  for (const f of [-1, 1]) {
    for (const length of [21, 203, 597]) {
      const p = { x: 4600, y: 0, f };
      const walk = new Stride(p, p.x + f * (length + 7));
      const first = [walk.foot(0), walk.foot(1)];
      const planted = [];
      const lifted = new Set();
      for (let d = 0; d <= length; d++) {
        p.x = 4600 + f * d;
        let contact = 0;
        for (const i of [0, 1]) {
          const { x, y } = walk.foot(i);
          assert(Number.isFinite(x + y) && y >= 0 && y <= 12);
          if (y < 1e-6) {
            const groundX = p.x + x * f;
            if (planted[i] !== undefined) assert(Math.abs(groundX - planted[i]) < 0.01);
            planted[i] = groundX;
            contact++;
          } else {
            lifted.add(i);
            planted[i] = undefined;
          }
        }
        assert(contact >= 1);
        b.reset();
        walk.draw(b);
        assert(b.n > 0 && b.n < b.max && b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
      }
      assert.equal(lifted.size, 2);
      assert.deepEqual([walk.foot(0), walk.foot(1)], first);
    }
  }
});

test('两个结局都按时落座或离开，灯火在画内还人，起身归来再坐下', async () => {
  const { g, bot } = await boot();
  bot.play(null, 'paper');
  g.fast = false;
  g.menu.close();
  bot.set(0, 0);
  const campaign = JSON.stringify(g.save.game);
  for (const [key, x] of [['dash', THERE], ['sheath', HERE]]) {
    g.flow.start('half');
    const p = g.player;
    const zhu = g.beats.who.zhu;
    g.advance(1);
    p.reset(x, 0);
    g.update(1 / 60);
    g.key(key);
    const poses = new Set(), dance = new Set();
    let walking = 0, first = true;
    for (let i = 0; i < 80 * 60 && g.mode === 'play'; i++) {
      if (i % 20 === 0 && g.talk.on) g.key('atk');
      g.update(1 / 60);
      if (g.scn.stride) walking++;
      for (const actor of g.beats.things) {
        if (!actor.n?.startsWith?.('fan.')) continue;
        assert(!('sy' in actor));
        dance.add(actor.n);
      }
      if (zhu.alpha > 0.2) {
        poses.add(zhu.pose);
        if (first) {
          first = false;
          const [u, v] = g.cam.project(g.r, ...zhu.lamp());
          assert(u > 0.05 && u < 0.95 && v > 0.05 && v < 0.95);
        }
      }
    }
    assert.equal(g.mode, 'end');
    assert(walking > 30 && !g.scn.stride);
    assert.equal(JSON.stringify(g.save.game), campaign);
    if (key === 'dash') {
      assert.deepEqual(poses, new Set(['stand', 'fly', 'sit']));
      assert.deepEqual(dance, new Set(['fan.sleep', 'fan.guard', 'fan.wind', 'fan.whirl']));
    }
  }
});
