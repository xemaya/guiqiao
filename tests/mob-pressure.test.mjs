// Measure attack releases and the quiet time between them in the real fixed-step
// world. The stationary target acknowledges each hit without being pushed away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot();
g.render = () => {};
const dt = 1 / 120;
const places = { four: 11300, ding: 17470, jing: 9000, qiao: 10000, kun: 17800 };

function meet(id, foes, seed = 1, width = 700) {
  const x = places[id];
  seedWorld(seed);
  bot.play(x, id);
  bot.set(0, 0);
  g.input.atk = false;
  g.acc = g.freeze = g.slow = g.t = 0;
  g.ts = 1;
  g.god = true;
  g.arena = { lock: [x - width, x + width], t: 0 };
  for (const q of g.groups) q.st = 'done';
  seedWorld(seed);
  return foes.map(([k, dx]) => g.stage.spawn({ k, x: x + dx, y: 0, f: -Math.sign(dx) }, true));
}

function count(id, list, seed) {
  const actors = meet(id, list, seed),
    p = g.player,
    strikes = list.map(() => 0);
  let started = false,
    empty = 0,
    gap = 0,
    longest = 0,
    frame = 0,
    last,
    overlap = false;
  p.hurt = (dmg, dir, from, red, reflectable) => {
    const dash = !!red && !reflectable;
    if (last && dash !== last.dash && frame - last.frame < 12) overlap = true;
    last = { dash, frame };
    return 'hit';
  };
  try {
    for (frame = 1; frame <= 24 / dt; frame++) {
      const before = actors.map((e) => e.st);
      g.update(dt);
      let busy = 0;
      for (const [i, e] of actors.entries()) {
        if (before[i] === 'wind' && e.st === 'hit') strikes[i]++;
        if (e.st === 'wind' || e.st === 'hit') busy++;
      }
      assert.ok(busy <= 2);
      assert.ok(g.combat.tells.size <= 1, id + ' 的反应提示撞在一起');
      if (busy) {
        started = true;
        gap = 0;
      } else if (started) {
        empty += dt;
        gap += dt;
        longest = Math.max(longest, gap);
      }
    }
  } finally {
    delete p.hurt;
  }
  assert.ok(!overlap, id + ' 的红招和可格招在 0.1 秒内同时到达');
  return { strikes, total: strikes.reduce((a, b) => a + b, 0), empty, longest };
}

test('枪兵保留出招和收招，单兵不再额外等一拍，双兵轮番跟进', () => {
  for (const seed of [1, 3, 5]) {
    const single = count('four', [['spear', 250]], seed),
      pair = count('four', [['spear', 250], ['spear', -250]], seed);
    assert.ok(single.total >= 11 && single.longest < 1.1, JSON.stringify(single));
    assert.ok(pair.total >= 20 && pair.empty < 3 && pair.strikes.every((n) => n >= 8), JSON.stringify(pair));
  }
});

test('枪扇弓混排都有出手机会，箭雨落地、墨线弹出和影刺连段不会撞上另一个提示', () => {
  const mix = count('four', [['spear', 300], ['fan', -280], ['bow', 530]], 4);
  assert.ok(mix.total >= 22 && mix.strikes.every((n) => n >= 5) && mix.longest < 0.5, JSON.stringify(mix));
  for (const [id, list] of [
    ['jing', [['ci', -280], ['ci', 310], ['deng', 520]]],
    ['qiao', [['wei', 330], ['gong', 540]]],
    ['kun', [['dove', -350], ['dove', 470], ['xian', 150], ['zhong', 590]]],
  ]) {
    const result = count(id, list, 2);
    assert.ok(result.strikes.every((n) => n > 0), id + JSON.stringify(result));
  }
});

test('冷却和高台不占进攻位，前排收枪时先让对面的人跟上，同侧后排能挺枪穿到另一边', () => {
  const [front, next, left, bow] = meet('four', [['spear', 145], ['spear', 305], ['spear', -345], ['bow', 440]]);
  for (const e of [front, next, left, bow]) {
    e.to('fight');
    e.cool = 0;
  }
  front.cool = left.cool = 1;
  next.y = 310;
  assert.ok(g.token(bow));
  next.y = front.cool = left.cool = 0;
  front.thrust();
  assert.equal(g.token(left), false);
  front.to('hit');
  front.t = 0.15;
  assert.ok(g.token(left));
  assert.equal(g.token(next), false);
  left.cool = 1;
  assert.ok(g.token(next));
  next.begin(305);
  assert.equal(next.lastMove, 'charge');
  assert.equal(g.token(bow), false);
});

test('屏外弓手会靠近，进画面才搭弓，搭弓后出画也不再放出新箭', () => {
  const [e] = meet('four', [['bow', -880]], 7, 1100);
  for (let i = 0; i < 480 && e.st !== 'wind'; i++) {
    const visible = e.inView();
    g.update(dt);
    if (e.st === 'wind') assert.ok(visible);
  }
  assert.equal(e.st, 'wind');
  assert.ok(e.x > g.player.x - 600);
  e.x = g.player.x - 960;
  for (const f of ['volley', 'rain']) {
    e[f]();
    e.act.go();
  }
  assert.equal(g.shots.length, 0);
  assert.equal(g.haz.length, 0);
});

test('贴脸连按和长按 J 都能砍中前两刀，枪兵与弓手能离开硬直再出手', () => {
  for (const [k, held] of [['spear', false], ['spear', true], ['bow', false], ['bow', true]]) {
    const [e] = meet('four', [[k, 90]], 9);
    e.to('fight');
    e.cool = 0;
    g.god = false;
    g.input.atk = held;
    let stepped = false;
    for (let i = 0; i < 240 && e.st !== 'hit' && !e.gone; i++) {
      if (!i || (!held && i % 12 === 0)) g.player.press('atk');
      g.update(dt);
      if (e.st === 'sidestep') {
        stepped = true;
        assert.equal(e.cracks.length, 2);
        assert.ok(e.hp < e.maxHp);
      }
    }
    assert.ok(stepped && e.st === 'hit' && e.x < g.player.x, k);
  }
});

test('格开后的连击不被滑步打断，临崖和夹墙时不强行退场', () => {
  for (const situation of ['parry', 'cliff', 'wall', 'lesson']) {
    const [e] = meet('four', [['spear', 90]], 3, situation === 'wall' ? 200 : 700);
    e.to('fight');
    if (situation === 'parry') e.onParry(g.player, true);
    if (situation === 'cliff') g.level.plats = [{ x0: e.x - 100, x1: e.x + 100, y: 0 }];
    if (situation === 'lesson') g.lesson = {};
    for (const move of ['a1', 'a2']) e.onHit({ move, from: g.player, dir: 1, dmg: 11, push: 190 });
    assert.equal(e.st, 'hurt', situation);
  }
  g.lesson = null;
});

test('滑步不能穿墙，也没有无敌，转身追击能截住', () => {
  const [e] = meet('four', [['spear', 90]], 3);
  e.to('fight');
  g.arena.lock[0] = g.player.x - 100;
  for (const move of ['a1', 'a2']) e.onHit({ move, from: g.player, dir: 1, dmg: 11, push: 190 });
  assert.equal(e.st, 'sidestep');
  assert.ok(e.vx > 0);
  e.onHit({ move: 'up', from: g.player, dir: 1, dmg: 13, push: 60, lift: 1010, launch: true });
  assert.equal(e.st, 'hurt');
  assert.equal(e.vy, 1010);
  assert.equal(e.hp, 7);
});
