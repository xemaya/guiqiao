import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { gesture } from '../src/drawings/farewell.js';
const { g, bot } = await boot();
test('拂眉心、藏灯芯 · 碰到才落雪，手松开后衣襟才透光', () => {
  const reach = gesture('brow', 0.76),
    touch = gesture('brow', 1.34),
    held = gesture('brow', 1.65),
    lift = gesture('brow', 2.66);
  assert(reach.x > touch.x && reach.pose !== touch.pose && held.x === touch.x && held.snow === 1);
  assert(lift.x > touch.x && lift.snow === 0);
  assert.equal(gesture('ember', 1.715).heat, 0);
  assert(gesture('ember', 1.94).heat > 0.6);
  assert.notEqual(gesture('ember', 1.54).pose, gesture('ember', 2.3).pose);
});
test('铜门 · 逐句读和跳过特写都会带走灯芯，跳过没有补播音效，按键不串到操作段', () => {
  for (const skip of [true, false]) {
    g.save.game = {};
    bot.play(13500, 'qiao');
    g.fast = false;
    g.god = false;
    bot.set(1, 0);
    const d = g.rules.find((r) => 'carries' in r),
      events = [],
      seen = new Set();
    const sound = g.sfx;
    g.sfx = function (k, ...rest) {
      if (g.scn.insert) events.push(k);
      return sound.call(g, k, ...rest);
    };
    try {
      for (let i = 0; i < 40 * 60 && !d.open; i++) {
        if (g.talk.on && i % 12 === 0) g.key(skip ? 'ok' : 'atk');
        const m = g.scn.insert;
        if (m) {
          seen.add(m.key);
          if (skip) {
            g.key('ok');
            g.key('dash');
          }
        }
        g.update(1 / 60);
      }
      assert.deepEqual([...seen], ['brow', 'ember']);
      assert.ok(d.open && d.carries && g.player.ctl && !g.scn.insert);
      assert(!g.ui.el.classList.contains('closeView'));
      assert.deepEqual(
        events.filter((k) => k === 'lamp' || k === 'drip'),
        skip ? [] : ['drip', 'lamp'],
      );
      for (let i = 0; i < 540 && (!g.level.inside || !g.player.ctl); i++) g.update(1 / 60);
      assert(g.level.inside && g.player.ctl && g.beats.who.zhu.alpha === 0);
    } finally {
      g.sfx = sound;
      bot.set(0, 0);
    }
  }
});
