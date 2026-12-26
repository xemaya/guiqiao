// 敌人自检：每个梦有自己的兵、相邻两处考的不一样、「两痕一收」不再通吃；每种兵，对的打法管用，乱打不管用。
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { boot, RING } from '../tools/headless.mjs';
import { ORDER, dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: RING }),
  { g, bot } = G;
g.render = () => {};
const AT = { four: 11300, ding: 17470, ze: 5600, jing: 9000, kun: 17800, qiao: 10000, paper: 3000 },
  HOME = {
    ding: ['chop', 'hook', 'ward', 'jian', 'lu'],
    ze: ['han', 'jiao', 'nu', 'shi', 'zui'],
    jing: ['ti', 'ci', 'deng'],
    kun: ['dove', 'gale', 'xian', 'zhong'],
    qiao: ['ji', 'she', 'wei', 'gong'],
    paper: ['shade', 'penumbra', 'skull'],
  };
const fights = (id) =>
    dreamOf(id)
      .level()
      .groups.filter((q) => !(q.foes || []).some((f) => f.husk)) // 空玉壳不算敌人
      .flatMap((q) => q.waves || [q.foes]),
  kinds = (id) =>
    fights(id)
      .flat()
      .map((f) => f.k),
  go = (sec) => {
    for (let i = 0; i < sec * 60; i++) g.update(1 / 60);
  };

// put her down on flat ground with these around her: [kind, how far], everybody awake and past the first surprise
function meet(id, foes, { ring = 700, wait = 0.9 } = {}) {
  bot.play(null, id);
  const p = g.player,
    X = AT[id];
  for (const q of g.groups) q.st = 'done';
  p.maxWings = 6;
  p.reset(X, 0);
  p.wings = 6;
  g.check = { x: X - 30, y: 0 };
  g.god = true;
  globalThis.__seed(7);
  g.arena = { lock: [X - ring, X + ring], t: 0 };
  const L = foes.map(([k, dx]) => g.stage.spawn({ k, x: X + dx, y: 0, f: -Math.sign(dx) }, true));
  bot.set(0, 0);
  go(wait);
  return { p, L };
}
const key = (k, x = 0, y = 0, sec = 0.3) => {
  bot.set(x, y);
  g.player.press(k);
  go(sec);
  bot.set(0, 0);
};
// K K L: through whoever it is and back again, then home
function twoAndHome(p, e) {
  for (let i = 0; i < 2; i++) key('dash', Math.sign(e.x - p.x) || 1);
  p.press('sheath');
  go(1.4);
}

test('四个梦都有自己的兵，别的梦里没有；自己的兵占大头', () => {
  for (const [id, own] of Object.entries(HOME)) {
    const K = kinds(id);
    for (const k of own) {
      assert.ok(K.includes(k), `${id} 没有 ${k}`);
      for (const d of ORDER) if (d.id !== id) assert.ok(!kinds(d.id).includes(k), `${k} 跑到 ${d.id} 去了`);
    }
    assert.ok(K.filter((k) => own.includes(k)).length > K.length / 2, `${id} 自己的兵不到一半`);
  }
});

test('枪兵退成配角：四个梦合起来不到三成', () => {
  const all = ORDER.flatMap((d) => kinds(d.id)),
    n = all.filter((k) => k === 'spear').length;
  assert.ok(n / all.length < 0.3, `${n}/${all.length}`);
});

test('相邻两处的敌人不是同一拨', () => {
  for (const d of ORDER) {
    const F = fights(d.id).map((w) => [...new Set(w.map((f) => f.k))].sort().join('+'));
    // 第一个梦开头四处都是枪兵：睡着的教无声和成界，醒着的教格和穿
    for (let i = d === ORDER[0] ? 4 : 1; i < F.length; i++) assert.notEqual(F[i], F[i - 1], `${d.id} 第 ${i + 1} 处`);
  }
});

test('新兵头一回露面都是单独一个', () => {
  for (const id of ['jing', 'kun', 'qiao', 'paper']) {
    const seen = new Set();
    for (const w of fights(id)) {
      const fresh = [...new Set(w.map((f) => f.k))].filter((k) => HOME[id].includes(k) && !seen.has(k));
      if (!fresh.length) continue;
      // 雪里的仪仗是跪着的一整列，不拦人
      if (fresh.every((k) => ['ji', 'she'].includes(k))) {
        fresh.forEach((k) => seen.add(k));
        continue;
      }
      assert.equal(fresh.length, 1, `${id} 一处冒出 ${fresh}`);
      // 罔两要有人可描，不能真的一个人站着
      if (fresh[0] !== 'penumbra') assert.equal(w.length, 1, `${id} ${fresh[0]}`);
      seen.add(fresh[0]);
    }
    assert.equal(seen.size, HOME[id].length);
  }
});

test('两痕一收：枪兵照样断，新兵一个都不断', () => {
  const { p, L } = meet('four', [['spear', 230]]);
  twoAndHome(p, L[0]);
  assert.ok(L[0].gone, '枪兵还活着');
  for (const id of ['kun', 'paper'])
    for (const k of HOME[id].filter((q) => q !== 'penumbra')) {
      const { p, L } = meet(id, [[k, 230]], { ring: 2400 }); // 墙要远：御风撞上墙就是对的打法了
      twoAndHome(p, L[0]);
      assert.ok(!L[0].gone, `${k} 被两痕一收打掉了`);
    }
});

test('睡着的都是一刀的事', () => {
  for (const id of ['kun', 'paper'])
    // 钟官一百年没敢停手，从来不睡
    for (const k of HOME[id].filter((q) => q !== 'zhong')) {
      bot.play(null, id);
      const p = g.player,
        X = AT[id];
      for (const q of g.groups) q.st = 'done';
      p.reset(X, 0);
      g.god = true;
      const e = g.stage.spawn({ k, x: X + 200, y: 0, f: 1 });
      key('dash', 1);
      p.press('sheath');
      go(1.2);
      assert.ok(e.gone, `${k} 睡着还没断`);
    }
});

test('御风：吹到墙上就断得了', () => {
  const { p, L } = meet('kun', [['gale', 230]], { ring: 420 });
  twoAndHome(p, L[0]);
  assert.ok(L[0].gone);
});

test('景：她站住不动，它也只好站住，这时候一刀就断', () => {
  const { p, L } = meet('paper', [['shade', 200]], { wait: 0.9 });
  const e = L[0];
  for (let i = 0; i < 40 && !e.fixed; i++) go(0.05);
  assert.ok(e.fixed > 0, '站了两秒它还没停');
  key('dash', Math.sign(e.x - p.x));
  p.press('sheath');
  go(1.2);
  assert.ok(e.gone);
});

test('髑髅：散了架才断得了', () => {
  const { p, L } = meet('paper', [['skull', 200]]);
  const e = L[0];
  e.collapse(1);
  go(0.2);
  key('dash', Math.sign(e.x - p.x));
  p.press('sheath');
  go(1.2);
  assert.ok(e.gone);
});

test('罔两：它在，断了的人会站起来；它没了，就不会', () => {
  for (const alive of [true, false]) {
    const { L } = meet('paper', [
      ['penumbra', 460],
      ['spear', 260],
    ]);
    if (!alive) L[0].kill([[L[0].x, L[0].cy, 0.3]], 1, 0.5, true);
    L[1].kill([[L[1].x, L[1].cy, 0.3]], 1, 0.5, true);
    go(2.4);
    assert.equal(
      g.foes.some((e) => e.kind === 'spear' && !e.gone),
      alive,
    );
  }
});

test('学鸠：追着穿它就飞高，格开它扑下来那一下它就落地', () => {
  const { L } = meet('kun', [['dove', 260]]),
    e = L[0];
  for (let i = 0; i < 160 && e.st !== 'hit'; i++) go(1 / 30);
  assert.equal(e.st, 'hit', '五秒里没有扑过一次');
  e.onParry(g.player, true);
  go(0.5);
  assert.ok(e.felled && e.hp <= 8);
});

// the hand that knows what each is afraid of, and the one that does not (tools/duel.js)
vm.runInThisContext(
  await (await import('node:fs/promises')).readFile(new URL('../tools/duel.js', import.meta.url), 'utf8'),
);
const duel = globalThis.duel || globalThis.window.duel,
  bouts = (id, who, o = {}, seeds = [1, 2, 3, 4, 5]) => seeds.map((seed) => duel(id, { who, seed, ...o }));

test('答白光、躲红光的手，三十秒内收拾得了任何一种新兵', () => {
  for (const [id, foes] of [
    ['kun', ['dove']],
    ['kun', ['gale']],
    ['kun', ['xian']],
    ['kun', ['zhong']],
    ['paper', ['shade']],
    ['paper', ['skull']],
    ['paper', ['penumbra', 'spear', 'spear']],
  ])
    for (const r of bouts(id, 'light', {
      at: AT[id],
      max: 30,
      foes: foes.map((k, i) => [k, (i & 1 ? -1 : 1) * (330 + i * 60)]),
    }))
      assert.ok(r.over && !r.dead, `${foes} ${JSON.stringify(r)}`);
});
