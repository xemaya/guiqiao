// Run the chapter placements, including the boundary between a patrol and
// a sealed wave. A single combat sandbox cannot catch a cross-seal spawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot(),
  p = g.player;
const dt = 1 / 120;
g.render = () => {};
function start(id, x, y = 0) {
  seedWorld(1);
  g.r.resize({ width: 1280, height: 720, dpr: 1 });
  bot.play(x, id);
  bot.set(0, 0);
  g.input.atk = false;
  g.god = false;
  g.t = g.slow = g.freeze = g.acc = 0;
  g.ts = 1;
  p.reset(x, y);
  g.cam.cut(x);
  g.cam.bx = g.cam.by = undefined;
}

test('从左边跑过巡兵封场，不把旧敌和箭钳入新擂台，也不发补给', () => {
  for (const [id, from, to] of [
    ['four', 2500, 3930],
    ['ding', 10390, 11040],
    ['qiao', 6000, 6660],
    ['four', 13500, 14520],
  ]) {
    start(id, from - 30);
    const patrol = g.groups.find((q) => q.at === from),
      wave = g.groups.find((q) => q.at === to);
    g.stage.group(patrol);
    const foe = patrol.live[0];
    g.shoot(foe.x, foe.cy, 0, 600, 9, foe);
    g.wave(foe.x, foe.y, 1, 9);
    g.fall(foe.x, 0.7, 9, foe);
    assert.ok(g.shots.length && g.waves.length);
    p.flask = 0;
    const checkpoint = g.check;
    // Start one step before closure so an ordinary bottle on the road
    // cannot be mistaken for a free refill from the abandoned encounter.
    p.x = to + 1;
    p.y = wave.y || 0;
    g.stage.direct(dt);
    assert.equal(g.arena?.lock, wave.lock, id);
    assert.equal(patrol.st, 'done');
    assert.ok(patrol.live.every((e) => e.gone));
    assert.ok(!g.shots.length && !g.waves.length && !g.haz.length);
    assert.ok(g.foes.every((e) => e.gone || e.lamp || wave.live.includes(e)));
    assert.equal(p.flask, 0);
    assert.equal(g.check, checkpoint);
  }
});

test('右锁线挡住后续巡兵，等最后一波打完再放行', () => {
  for (const [id, at, after] of [
    ['four', 6420, 7800],
    ['ding', 9280, 10390],
    ['ze', 8700, 9700],
    ['kun', 4160, 5500],
    ['qiao', 4560, 6000],
  ]) {
    start(id, at - 40);
    const wave = g.groups.find((q) => q.at === at),
      later = g.groups.find((q) => q.at === after);
    p.reset(at + 4, wave.y || 0);
    g.stage.direct(dt);
    assert.equal(g.arena?.lock, wave.lock, id);
    p.x = wave.lock[1] - 5;
    for (let i = 0; i < wave.waves.length; i++) {
      g.stage.direct(dt);
      assert.equal(later.st, 'wait', id);
      for (const e of wave.live) e.gone = true;
      g.stage.direct(dt);
    }
    assert.equal(wave.st, 'done');
    assert.ok(!g.arena);
    g.stage.direct(dt);
    assert.equal(later.st, 'on');
    assert.ok(later.live.every((e) => e.x > wave.lock[1]));
  }
});

function waveAt(id, at, index, x) {
  start(id, at + 3);
  for (const q of g.groups) q.st = 'done';
  const q = g.level.groups.find((q) => q.at === at);
  g.arena = { lock: q.lock, t: 0 };
  p.reset(x, q.y || 0);
  g.cam.cut(x);
  seedWorld(1);
  return q.waves[index];
}

test('扶摇海高台的学鸠在镜头内蓄势，不靠偶尔下沉才有机会扑击', () => {
  const list = waveAt('kun', 7960, 1, 7810);
  const e = g.stage.spawn(list[1], true);
  let count = 0;
  for (let i = 0; i < 12 / dt; i++) {
    const before = e.st;
    g.update(dt);
    if (e.st === 'wind' && before !== 'wind') {
      count++;
      assert.ok(e.inView());
    }
  }
  assert.ok(count >= 3, count);
});

test('两斫一扇轮流进身，墙边收招的让出位置，后排短斧也够得着', () => {
  for (const x of [3790, 5110]) {
    const L = waveAt('ding', 3950, 2, x).map((o) => g.stage.spawn(o, true));
    const active = new Set();
    let streak = 0,
      longest = 0;
    for (let i = 0; i < 12 / dt && !p.dead; i++) {
      g.update(dt);
      for (const e of L) if (e.st === 'hit') active.add(e);
      const close = L.filter((e) => Math.abs(e.x - p.x) < 70 && Math.abs(e.y - p.y) < 130).length;
      streak = close >= 2 ? streak + dt : 0;
      longest = Math.max(streak, longest);
    }
    assert.equal(active.size, 3);
    assert.ok(longest < 0.6, x + ' / ' + longest);
  }
});
