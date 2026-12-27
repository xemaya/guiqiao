// Stand in range of the actual first hit. Do not fake hurt or remove hit stop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING });
const trials = [
  ['chop', 'cleave', 'ding', 5480, 166, 17, 'crush'],
  ['chop', 'snip', 'ding', 5480, 486, 17, 'crush'],
  ['ward', 'slam', 'ding', 17380, 155, 26, 'crush'],
  ['brute', 'slam', 'four', 6700, 165, 28, 'crush'],
  ['gong', 'chui', 'qiao', 9250, 180, 22, 'crush'],
  ['jian', 'pi', 'ding', 11370, 219, 18, 'slam'],
  ['ward', 'antiair', 'ding', 17380, 145, 22, 'over'],
  ['brute', 'antiair', 'four', 6700, 130, 24, 'over'],
];

function play(key, move, on, at, dist, challenge) {
  seedWorld(533);
  bot.set();
  g.fast = g.god = false;
  g.t = g.acc = g.slow = g.freeze = 0;
  g.ts = 1;
  const room = ring.enter(g, {
    who: [[key, 1]],
    on,
    at,
    dist,
    challenge,
    move: { [key]: move },
  });
  const e = room.back[0].e,
    p = g.player;
  let start,
    contact,
    blade,
    sound,
    wave,
    minimum = 1,
    pose,
    flash,
    tick = 0;
  const fx = g.fx.slash,
    slam = g.sfx,
    light = g.fx.glint;
  g.fx.slash = function (o) {
    if (!o.stroke) blade ??= tick;
    return fx.call(this, o);
  };
  g.sfx = function (name, ...args) {
    if (name === 'slam') sound ??= tick;
    return slam.call(this, name, ...args);
  };
  g.fx.glint = function (...args) {
    flash ??= tick;
    return light.apply(this, args);
  };
  try {
    for (tick = 1; tick < 450; tick++) {
      if (move === 'snip' && tick === 2) {
        bot.set(1);
        g.key('dash');
      }
      if (move === 'snip' && tick === 6) bot.set();
      if (move === 'antiair' && tick - start === 32) {
        bot.set(0, 0, true);
        g.key('jump');
      }
      g.update(1 / 120);
      if (e.st === 'wind' && start == null) {
        start = tick;
      }
      if (e.st === 'hit') minimum = Math.min(minimum, Math.abs(e.rig.m.sx));
      if (p.hp < p.maxHp && contact == null) {
        contact = tick;
        pose = e.rig.fr;
      }
      if (g.waves.length) wave ??= tick;
      if (e.st === 'rest') break;
    }
  } finally {
    bot.set();
    g.fx.slash = fx;
    g.sfx = slam;
    g.fx.glint = light;
  }
  return {
    flash,
    contact,
    blade,
    sound,
    wave,
    pose,
    damage: p.maxHp - p.hp,
    minimum,
  };
}

for (const [key, move, on, at, dist, damage, pose] of trials)
  test(key + '.' + move + ' · 首次扣血时已到接触姿势，地面余波仍在后拍', () => {
    for (const challenge of [false, true]) {
      const x = play(key, move, on, at, dist, challenge);
      assert.equal(x.damage, damage);
      assert.equal(x.pose, pose);
      assert.ok(x.contact > x.flash);
      assert.equal(x.sound, x.contact);
      if (move !== 'antiair') assert.equal(x.blade, x.contact);
      if (move === 'slam' || move === 'chui') assert.ok(x.wave > x.contact);
    }
  });

test('玉骨剑侍回身两剑之间保留身宽', () => {
  const x = play('jian', 'hui', 'ding', 11370, 214, false);
  assert.equal(x.damage, 13);
  assert.ok(x.minimum > 0.7);
});
