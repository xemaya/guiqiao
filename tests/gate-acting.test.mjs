import assert from 'node:assert/strict';
import test from 'node:test';
import { boot } from '../tools/headless.mjs';
import { gesture } from '../src/drawings/farewell.js';

test('铜门的食指压稳后才扫雪，松指迟于灯声，换势不跳腕', () => {
  for (const key of ['brow', 'ember']) {
    let prev;
    for (let i = 0; i <= 380; ++i) {
      const s = i / 120, hand = gesture(key, s);
      if (prev) {
        assert(Math.abs(hand.angle - prev.angle) < 0.01);
        assert(Math.abs(hand.flex - prev.flex) < 0.014);
        assert(Math.hypot(hand.x - prev.x, hand.y - prev.y) < 8);
      }
      if (key === 'brow') {
        if (s >= 1.3 && s <= 1.68) assert.deepEqual([hand.x, hand.y], [620, 315]);
        if (s < 1.7) assert.equal(hand.snow, 1);
      } else if (s < 1.72) {
        assert.equal(hand.flex, 0);
        assert.equal(hand.heat, 0);
      }
      prev = hand;
    }
  }
  assert(gesture('ember', 2.1).flex > 0.3);
});

test('铜门两次退回对话时稳住取景，离场还原控制与 HUD', async () => {
  const { g, bot } = await boot();
  g.save.game = {};
  bot.play(13500, 'qiao');
  g.fast = false;
  g.god = false;
  const d = g.rules.find(r => 'carries' in r);
  const returns = [];
  let shown = '', bridge = null;
  for (let i = 0; i < 1800 && !d.open; ++i) {
    bot.set(!d.parting ? 1 : 0, 0);
    if (g.talk.on && i % 19 === 0) g.key('atk');
    g.update(1 / 60);
    const key = g.scn.insert?.key;
    if (key) shown = key;
    else if (shown) {
      bridge = { key: shown, zoom: g.cam.zoom, count: 0 };
      returns.push(bridge);
      shown = '';
    }
    if (bridge && !g.talk.on) {
      assert.equal(g.scn.grip, d);
      assert.equal(+g.ui.hp.style.opacity, 0);
      assert(Math.abs(g.cam.zoom - bridge.zoom) < 0.015);
      bridge.count++;
    } else bridge = null;
  }
  assert.deepEqual(returns.map(r => r.key), ['brow', 'ember']);
  assert(returns.every(r => r.count >= 30));
  assert(d.open && d.carries && g.player.ctl && !g.scn.grip);
  assert.equal(+g.ui.hp.style.opacity, 1);
  assert.equal(g.cam.tz, 1);
});
