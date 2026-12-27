import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';

const { g, bot, auto, seedWorld } = await boot();
const p = g.player;
const crowd = () => g.groups.find((q) => q.cliff);
const wind = () => g.rules.find((r) => r.edge === g.level.edge);
const told = () => g.beats.done('cliff');

function start(x, challenge, fast = false) {
  seedWorld(11);
  g.fast = fast;
  g.challenge = challenge;
  g.god = false;
  g.t = g.acc = g.freeze = g.slow = g.tries = 0;
  g.ts = 1;
  g.save.game = { id: 'kun', x, y: 0, told: {} };
  g.combat.restore({ pillars: 15, heavy: true, butterfly: false });
  g.input.atk = false;
  bot.set();
  bot.play(x, 'kun');
}

function until(seconds, done, each) {
  for (let i = 0; i < seconds * 60 && !done(); i++) {
    each?.(i);
    g.update(1 / 60);
  }
  assert.ok(done(), '未到达 ' + done);
}

function approach(skip) {
  bot.set(1);
  until(4, () => !p.ctl);
  bot.set();
  if (skip) {
    until(4, () => g.scn.insert?.timed);
    g.key('ok');
    assert.ok(g.scn.insert.skipped);
  }
  until(8, () => crowd().st === 'on');
  assert.ok(p.ctl && wind().shut && !told());
  assert.equal(crowd().live.length, 5);
  assert.ok(g.combat.hasButterfly && g.combat.focus === 100);
  assert.equal(g.hintNow.k[0][0], 'U');
}

function transform() {
  g.key('ult');
  assert.ok(g.combat.ultimate);
  until(8, () => !g.combat.ultimate && !g.hintNow);
  assert.ok(wind().shut && crowd().st === 'on');
}

test('挑战通篇从上一战走来，化蝶后先回场清敌再过沟，不在风墙边反复起跳', () => {
  start(17320, true);
  const q = crowd();
  // Only exercise the road to the next arena. In this seed the old hand
  // kept jumping at the wall with two living foes on the ground.
  auto('kun', { fromHere: true, skill: 0.8, max: 36 });
  assert.equal(q.st, 'done');
  assert.ok(q.live.every((e) => e.gone));
  assert.ok(!wind().shut && p.x > g.level.edge && !p.dead);
});

test('崖战死亡重来，跳过敲鞘仍补满蝶气，久战只在清场后开风', () => {
  start(18720, false);
  approach(false);
  transform();
  p.die();
  until(8, () => !p.dead);
  assert.ok(!told() && wind().shut && !g.arena);
  approach(true);

  // Survive beyond the old two-minute timeout without killing a foe.
  g.god = true;
  bot.set(1);
  until(140, () => g.arena.t > 123);
  bot.set();
  assert.ok(wind().shut && !told() && g.hintNow.k[0][0] === 'U');
  assert.ok(g.bounds()[1] < g.level.edge && g.level.floorAt(g.bounds()[1], 0) !== null);
  assert.ok(p.ground && p.x <= g.bounds()[1]);
  g.god = false;
  transform();
  until(15, () => crowd().st === 'done', (i) => {
    if (i % 40 !== 0) return;
    for (const e of crowd().live) if (!e.gone) e.kill([[e.x, e.cy, 0.3]], 1, 0.5, true);
  });
  until(6, () => g.talk.along);
  g.key('ok');
  until(2, told);
  assert.ok(!wind().shut && !g.arena && !g.hintNow);
  g.flow.wake();
  assert.ok(told() && g.combat.hasButterfly && !wind().shut);
  bot.set(1);
  until(4, () => p.x > g.level.edge + 100);
});

test('无对白单章试跑仍学会化蝶并放行，不留风墙或群战', () => {
  start(18720, true, true);
  bot.set(1);
  until(5, () => p.x > g.level.edge + 100);
  assert.ok(told() && g.combat.hasButterfly && !wind().shut && !g.arena);
});
