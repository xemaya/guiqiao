import assert from 'node:assert/strict';
import test from 'node:test';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING }),
  p = g.player;
g.render = () => {};
const tick = () => g.update(1 / 120);
function until(pred, limit = 18) {
  for (let i = 0; i < limit * 120 && !pred(); i++) tick();
  assert.ok(pred(), String(pred));
}
function fight(phase = 1) {
  seedWorld(20261224);
  bot.set(0, 0);
  g.input.atk = false;
  const b = globalThis.ring.enter(g, { who: [['kun', 1]], dist: 420, phase, god: true, challenge: true }).boss;
  g.ts = 1;
  g.acc = g.freeze = g.slow = 0;
  return b;
}
function cross(b, phase) {
  const x = phase === 3 ? b.harp.L[4].x : b.knot.x;
  const side = x > b.mid ? -1 : 1;
  p.reset(x - 195 * side, 0);
  bot.set(side, 1);
  g.key('dash');
  tick();
  assert.ok(p.dashing);
}

test('挑战纸鸢 · 先贴地扫再俯冲，不能用开局满槽化蝶跳过追击', () => {
  const b = fight();
  g.combat.hasButterfly = true;
  g.combat.focus = 100;
  const first = [];
  until(() => {
    if (b.last && first.at(-1) !== b.last) first.push(b.last);
    if (b.challengeWindow) return true;
    assert.ok(!b.knot.aim && !b.open && b.left === 1);
    return false;
  }, 12);
  assert.deepEqual(first, ['sweep', 'dive']);
  assert.ok(b.knot.aim);
  assert.ok(Math.abs(b.knot.x - p.x) < 360 && b.knot.cy < 310);
  assert.equal(b.hp, b.maxHp);
  assert.equal(g.combat.request(), true);
  until(() => !g.combat.ultimate, 4);
  assert.ok(b.open && !b.knot.aim);
  assert.equal(g.combat.focus, 0);
});

for (const phase of [1, 2, 3])
  test('挑战纸鸢 · 第' + phase + '相错过一次就要重新躲招，暗线、旧痕和提前 U 都不能结算', () => {
    const b = fight(phase);
    const hp = b.hp,
      left = b.left;
    g.combat.hasButterfly = true;
    g.combat.focus = 100;
    assert.equal(g.combat.request(), false);
    assert.equal(g.combat.focus, 100);
    assert.equal(b.onButterfly(1), false);
    b.unstring();
    b.plucked(3);
    assert.equal(b.left, left);
    assert.equal(b.hp, hp);
    until(() => b.challengeWindow);
    const w = b.window;
    cross(b, phase);
    until(() => p.seams.length > 0);
    bot.set(0, 0);
    const seam = p.seams[0];
    assert.ok(b.ownsEnd(seam));
    if (phase === 3) assert.ok(seam.harp.length);
    else assert.ok(seam.hits.has(b.knot));
    until(() => !b.challengeWindow);
    assert.ok(!b.knot.aim && !b.ownsEnd(seam));
    until(() => b.challengeWindow);
    assert.notEqual(b.window, w);
    assert.ok(!b.ownsEnd(seam));
    assert.equal(b.harp.sheath([seam]), null);
    assert.equal(b.hp, hp);
    assert.equal(b.left, left);
  });

for (const phase of [1, 3])
  test('挑战纸鸢 · 第' + phase + '相临近收线的那一步碰到才续时，留出按 L 的时间', () => {
    const b = fight(phase);
    until(() => b.challengeWindow);
    const w = b.window;
    cross(b, phase);
    until(() => p.dgone > (phase === 1 ? 142 : 210));
    assert.ok(p.dashing && !w.caught);
    w.left = 0.05;
    until(() => w.caught, 0.2);
    assert.ok(p.dashing && w.left > 0.8);
    until(() => !p.dashing);
    bot.set(0, 0);
    for (let i = 0; i < 60; i++) tick();
    assert.ok(b.window === w);
    g.key('sheath');
    until(() => b.left < b.G.n, 2);
    if (phase === 1) assert.ok(b.open);
  });

test('挑战纸鸢 · 迎着扫尾穿过后，后到的纸箍不会再打一次', () => {
  const b = fight();
  const f = b.stage || b.lock;
  p.reset((f[0] + f[1]) / 2 - 150, 0);
  g.god = false;
  until(() => b.floor && b.floor.T - b.floor.t < 0.09);
  bot.set(1, 1);
  g.key('dash');
  tick();
  assert.ok(p.dashing);
  bot.set(0, 0);
  until(() => b.last === 'dive');
  assert.equal(p.hp, p.maxHp);
});
