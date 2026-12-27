// Exercise the actual generators, telegraphs, projectiles and stone physics.
// Only the stationary observer is invulnerable; parries still need a live blade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING }),
  dt = 1 / 120;
const { ring } = globalThis;

function enter(key, phase = 1, tries = 0, challenge = true) {
  seedWorld(1);
  const { boss: b } = ring.enter(g, { who: [[key, 1]], dist: 560, phase, tries, challenge });
  bot.set(0, 0);
  g.god = true;
  g.ts = 1;
  const moves = [];
  for (const name of Object.keys(b.constructor.is.moves)) {
    const original = b[name];
    b[name] = function (...args) {
      moves.push(name);
      return original.apply(this, args);
    };
  }
  return { b, p: g.player, moves };
}

function until(f, seconds = 15) {
  for (let i = 0; i < seconds * 120 && !f(); i++) g.update(dt);
  assert.ok(f(), g.bossFoe?.name + ' ' + f);
}

function sheath(b, seam = {}) {
  b.onCut(1, [[b.x, b.cy, 0]], false, 0, [{ a: [b.x - 100, b.cy], b: [b.x + 100, b.cy], hits: new Set([b]), ...seam }]);
}

for (const [key, first] of [
  ['lei', ['zhen', 'lun', 'san']],
  ['four', ['leap', 'stab']],
  ['hai', ['chong']],
  ['ding', ['dao', 'pi']],
  ['hou', ['yin', 'fei']],
  ['ze', ['wei', 'zhu', 'li']],
]) {
  test('挑战 · ' + key + ' 有前手，再给正确的拆防时机', () => {
    const { b, moves } = enter(key);
    assert.equal(b.challengeWindow, false);
    const hp = b.hp;
    sheath(b);
    assert.equal(b.hp, hp);
    assert.equal(b.breachCount, 0);
    until(() => b.challengeWindow);
    assert.deepEqual(moves, first);
    assert.equal(b.left, b.G.n);
    if (b.G.school) assert.notEqual(g.ui.wardCue.textContent, '等破绽');
    assert.ok(!b.open);
  });
}

test('挑战 · 雷公抡槌可以精格，不能代替返环，也不打断接下来的两拍举鼓', () => {
  const { b, p, moves } = enter('lei');
  until(() => b.move === 'lun' && g.combat.tells.get(b)?.left < 0.09);
  p.reset(b.x + b.f * 160, 0);
  p.f = -b.f;
  p.press('atk');
  until(() => b.st === 'stun', 1);
  assert.ok(b.off && !b.open);
  assert.equal(b.left, 2);
  until(() => b.challengeWindow);
  assert.deepEqual(moves, ['zhen', 'lun', 'san']);
  const note = () => g.haz.find((h) => h.from === b && h.lit && !h.spent && !h.back);
  note().onParry(p, true);
  until(() => b.left === 1);
  until(() => b.challengeWindow);
  note().onParry(p, true);
  until(() => b.open);
  assert.equal(b.breachCount, 1);
  until(() => b.st === 'fight');
  assert.equal(b.left, 1);
  assert.ok(!b.challengeWindow);
  until(() => moves.length === 4);
  assert.equal(moves[3], 'zhen');
});

test('挑战 · 夏相低扫不是绷直的长袖，真正穿过长袖可以等它缩回再收', () => {
  const { b, moves } = enter('four', 2);
  const cross = () => {
    const x = b.x + b.f * 210,
      s = { a: [x, 0], b: [x, 305], hits: new Set() };
    b.crossed(s);
    return s;
  };
  until(() => b.last === 'sweep' && b.lash[0]?.k > 0.6);
  const early = cross();
  assert.equal(early.silk, undefined);
  sheath(b, early);
  assert.equal(b.left, 2);
  until(() => b.last === 'bind' && b.lash[0]?.k > 0.75);
  assert.deepEqual(moves, ['sweep', 'bind']);
  const s = cross();
  assert.equal(s.silk, b.costume);
  until(() => !b.lash.length);
  sheath(b, s);
  assert.equal(b.left, 1);
});

test('挑战 · 秋相现身前的旧刀痕不能猜中真身；找到真身的那一穿可以晚收', () => {
  const { b } = enter('four', 3);
  until(() => b.faced);
  sheath(b);
  assert.ok(b.faced && !b.open);
  const s = { hits: new Set([b]) };
  b.crossed(s);
  until(() => !b.faced);
  sheath(b, s);
  assert.ok(b.open);
  assert.equal(b.breachCount, 1);
});

test('挑战 · 玉骸只砍不会开缝，U 在无缝时保留，亮颈后只拆颈下这一节', () => {
  const { b, p } = enter('hai');
  for (let i = 0; i < 25; i++) b.onHit({ dir: 1, dmg: 11, move: 'a1', from: p });
  assert.equal(b.gap, null);
  g.combat.hasButterfly = true;
  g.combat.focus = 100;
  assert.equal(g.combat.request(), false);
  assert.equal(g.combat.focus, 100);
  until(() => b.gap?.part === 'neck');
  assert.ok(!b.blocksUltimate);
  assert.equal(g.combat.request(), true);
  until(() => !g.combat.ultimate);
  assert.deepEqual([b.has.leg, b.has.neck, b.has.spine], [2, 1, 2]);
  assert.ok(b.blocksUltimate);
});

test('挑战 · 庖丁先走完两刀，过期前穿到的关节有效且同一刀痕不得重用', () => {
  const { b } = enter('ding');
  until(() => b.challengeWindow);
  const gap = b.gap,
    hp = b.hp;
  until(() => !b.challengeWindow);
  sheath(b, { gap });
  assert.equal(b.left, 1);
  assert.equal(hp - b.hp, b.maxHp * 0.045);
  sheath(b, { gap });
  assert.equal(b.left, 1);
  until(() => b.challengeWindow);
  assert.ok(Math.abs(b.gap.a) > 0.6);
  sheath(b, { gap: b.gap });
  assert.ok(b.open && !b.gap);
  b.bladeDamage(b.maxHp * 2);
  until(() => b.phase === 2 && b.left === 2);
  assert.equal(b.breachCount, 1);
  assert.equal(b.challengeWindow, false);
});

for (const challenge of [false, true]) {
  test((challenge ? '挑战' : '普通') + ' · 庖丁真破时石柱落下仍扣血，不会丢失起身后的骨节', () => {
    const { b } = enter('ding', 1, 0, challenge);
    const stones = g.rules.find((r) => r.raise);
    b.expose();
    const hp = b.hp;
    const stone = stones.raise({
      k: 'wall',
      n: 'pier',
      x: b.x - 210,
      y: -20,
      w: 84,
      h: 520,
      gap: [0, 106, 0],
      temp: 9,
    });
    stone.part(1, 0.03);
    until(() => b.hp < hp);
    assert.ok(b.open && !b.off);
    assert.equal(b.breachCount, 1);
    until(() => b.st === 'fight');
    assert.equal(b.left, challenge ? 1 : 2);
    until(() => b.gap);
    sheath(b, { gap: b.gap });
    assert.equal(b.left, challenge ? 0 : 1);
  });
}

test('挑战 · 监河侯先盖印，飞诏一轮至多一张，墙的重建次数逐轮减少', () => {
  const { b, p, moves } = enter('hou');
  for (const need of [3, 2, 1]) {
    assert.equal(b.left, need);
    const start = moves.length;
    for (let k = need; k > 0; k--) {
      until(() => b.challengeWindow);
      const fan = g.haz.filter((h) => h.from === b && h.volley && !h.volley.one && !h.spent && !h.back);
      assert.ok(fan.length);
      for (const q of fan) q.onParry(p, true);
      until(() => b.left === k - 1);
    }
    assert.equal(moves[start], 'yin');
    assert.ok(b.open);
    until(() => b.st === 'fight');
  }
});

test('挑战 · 鲋鱼王两次前手中已经穿出的湿泥仍能接住犁沙', () => {
  const { b, p, moves } = enter('ze');
  const v = b.veins.list[1];
  p.reset(v.x - 255, 0);
  v.open();
  until(() => v.t > 7.05);
  assert.equal(v.coverage, 1);
  until(() => b.open);
  assert.deepEqual(moves, ['wei', 'zhu', 'li']);
  assert.equal(v.st, 'gone');
  assert.equal(b.breachCount, 1);
  assert.equal(b.gap, b.belly);
});

test('挑战 · 吸气前把整串泡都打回去只能蓄伤，普通档仍可消耗血量', () => {
  for (const challenge of [true, false]) {
    const { b } = enter('ze', 2, 0, challenge);
    const bubbles = () => g.haz.filter((q) => q.turnBack && !q.back);
    until(() => !b.inhale && bubbles().length >= 3, 24);
    const hp = b.hp;
    for (const q of bubbles()) {
      q.turnBack();
      b.gotBack(q);
    }
    assert.ok(!b.open);
    if (challenge) {
      assert.equal(b.hp, hp);
      assert(b.banked > 0 && b.banked <= b.bankLimit);
    } else assert.ok(b.hp < hp);
  }
});

test('挑战 · 幻海的返泡可以在合口后抵达，同一轮其余泡不能连破', () => {
  const { b, moves } = enter('ze', 2);
  until(() => b.inhale && g.combat.tells.get(b)?.left < 0.05, 24);
  assert.deepEqual(moves, ['lang', 'bai', 'pao', 'tun']);
  const bubbles = g.haz.filter((q) => q.turnBack && !q.back);
  assert.ok(bubbles.length >= 2);
  for (const q of bubbles) q.turnBack();
  until(() => b.open);
  until(() => !b.open);
  assert.equal(b.breachCount, 1);
  assert.equal(b.left, 2);
});

test('挑战 · 抡槌后的第一圈仍要精格，重试放宽不串进普通场', () => {
  for (const [challenge, tries, returns] of [
    [true, 0, false],
    [true, 2, true],
    [false, 2, false],
  ]) {
    const { b, p } = enter('lei', 1, tries, challenge);
    const note = () => g.haz.find((h) => h.from === b && h.lit && !h.back && !h.spent);
    until(() => note());
    note().onParry(p, false);
    assert.equal(
      g.haz.some((h) => h.from === b && h.back),
      returns,
    );
    if (returns) until(() => b.left === 1);
    else assert.equal(b.left, 2);
  }
});

test('挑战 · 庖丁后手被精格只能露缝，接一穿一收才拆一节', () => {
  const { b, p } = enter('ding');
  until(() => b.last1 === 'pi' && g.combat.tells.get(b)?.left < 0.09);
  p.reset(b.x + b.f * 155, 0);
  p.f = -b.f;
  p.press('atk');
  until(() => b.st === 'stun', 1);
  assert.ok(b.off && !b.open && b.challengeWindow);
  assert.equal(b.left, 2);
  assert.equal(b.breachCount, 0);
  const hp = b.hp;
  sheath(b, { gap: b.gap });
  assert.equal(b.left, 1);
  assert.equal(hp - b.hp, b.maxHp * 0.045);
});

test('挑战 · 玉骸腿缝在冲锋停下后才露出，未及时归鞘仍认已穿中的缝', () => {
  const { b } = enter('hai');
  until(() => b.going);
  assert.ok(!b.gap);
  until(() => b.gap);
  assert.equal(b.going, false);
  const gap = b.gap,
    T = b.lit_.T;
  until(() => !b.gap);
  sheath(b, { gap });
  sheath(b, { gap });
  assert.equal(b.has.leg, 1);
  const again = enter('hai', 1, 3).b;
  until(() => again.gap);
  assert.ok(again.lit_.T > T);
});
