import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';
import { frameOf, PAINT, sizeOf } from '../src/figure.js';
import { emptyHanded } from '../src/drawings/standing.js';

test('支离疏举刀时，蝶的画面保留手和衣带，剔除刀、刀镡和穗子', () => {
  const b = new Batch(512);
  emptyHanded(b, { x: 0, y: 0, f: 1 }, 0.5);
  const [x, y] = frameOf('hero', 'idle').r;
  const [w, h] = sizeOf('hero');
  const covered = (u, v) => {
    for (let i = 0; i < b.n; i += 3) {
      const sides = [];
      for (let j = 0; j < 3; j++) {
        const a = (i + j) * STRIDE, c = (i + ((j + 1) % 3)) * STRIDE;
        assert.equal(b.d[a + 10], PAINT.hero);
        const dx = w * (b.d[c + 4] - b.d[a + 4]);
        const dy = h * (b.d[a + 5] - b.d[c + 5]);
        sides.push(dx * (v + y - (1 - b.d[a + 5]) * h) - dy * (u + x - b.d[a + 4] * w));
      }
      if (sides.every(d => d <= 0) || sides.every(d => d >= 0)) return true;
    }
    return false;
  };
  assert(b.n > 0 && b.n < b.max);
  assert(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
  for (const [x, y] of [[11, 295], [88, 246], [149, 204], [154, 238], [137, 252]]) assert(!covered(x, y));
  for (const [x, y] of [[169, 193], [387, 179], [85, 290], [92, 360]]) assert(covered(x, y));
});

test('交刀时翻页、跳过、读回第八句、重进时，刀始终只归一人', async () => {
  const { g, bot } = await boot();
  bot.play(null, 'ding');
  g.fast = false;
  const enter = (had) => {
    g.save.game = { told: { 'ding.li': had } };
    g.load('ding', { x: 10360, y: 0 });
    g.mode = 'play';
    g.player.ctl = true;
    bot.set(0, 0);
  };
  for (const had of [0, 6, 7]) {
    enter(had);
    const li = g.beats.who.li;
    for (let t = 0; t < 600 && g.scn.grip !== li; ++t) {
      if (g.talk.on && t % 20 === 0) g.key('atk');
      g.update(1 / 60);
    }
    assert.equal(g.scn.grip, li);
    assert.equal(li.rig.fr, 'hold');
    assert(!g.player.ctl);
    g.advance(0.6);
    assert.equal(g.scn.grip, li);
    g.key('ok');
    g.advance(0.15);
    assert(!g.scn.grip && g.player.ctl && g.combat.hasHeavy);
    assert.equal(li.rig.fr, 'sit');
  }
  enter(-1);
  g.advance(1);
  assert(!g.scn.grip && g.player.ctl);
});
