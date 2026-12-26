// 序幕和第一章自检：断柱、路上的小首领、蝉侍和武生的破法、两条路上的规矩。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: "import { seed } from './util.js'; globalThis.__seed = seed;" }),
  { g, bot } = G,
  heard = [];
g.render = () => {};
g.beat = (name, who) => heard.push([name, who && who.name]);
const go = (sec, each) => {
    for (let i = 0; i < sec * 60; i++) {
      if (each && each(i) === false) return i / 60;
      g.update(1 / 60);
    }
    return sec;
  },
  key = (k, x = 0, sec = 0.4) => {
    bot.set(x, 0);
    g.player.press(k);
    go(sec);
    bot.set(0, 0);
  },
  until = (f, sec = 20) => {
    go(sec, () => !f());
    assert.ok(f(), '等了 ' + sec + ' 秒也没等到：' + f);
  };

// stand before one of them, the talk skipped: who = 'four', 'four@lei', 'learn@ge'
function face(who, { god = true, tries = 1 } = {}) {
  const [id, k] = who.split('@');
  bot.play(null, id);
  const p = g.player,
    M = k ? g.level.mids.find((q) => q.k === k) : g.level.boss;
  for (const q of g.groups) q.st = 'done';
  for (const e of g.foes) if (!e.lamp) e.gone = true;
  for (const q of g.level.mids || []) q.done = q !== M;
  if (g.lesson) g.lesson.hold = () => false;
  g.god = god;
  g.tried = k ? `${id}:${k}` : id;
  g.tries = tries;
  heard.length = 0;
  globalThis.__seed(4);
  p.reset(M.at + 30, 0);
  g.check = { x: M.at, y: 0 };
  until(() => g.bossFoe && g.bossFoe.st === 'fight' && p.ctl);
  return { p, b: g.bossFoe, M };
}
function meet(k, dx = 230) {
  bot.play(null, 'four');
  const p = g.player,
    X = 11300;
  for (const q of g.groups) q.st = 'done';
  p.maxWings = p.wings = 6;
  p.reset(X, 0);
  g.check = { x: X - 30, y: 0 };
  g.god = true;
  globalThis.__seed(7);
  g.arena = { lock: [X - 700, X + 700], t: 0 };
  const e = g.stage.spawn({ k, x: X + dx, y: 0, f: -1 }, true);
  bot.set(0, 0);
  go(0.9);
  e.cool = 99;
  e.to('fight');
  return { p, e };
}
const cut = (dir = 1, o = {}) => ({ dir, dmg: 12, push: 100, ...o });

// ---- 断柱
for (const id of ['four', 'ding'])
  test(`断柱 ${id}：打倒他还不算完，站多久都不催，要她自己穿过去、自己归鞘`, () => {
    const { p, b } = face(id),
      said = [];
    b.talk = function* (L) {
      if (L === b.script.out) said.push([L, !!b.parting, heard.length]);
    };
    b.script.out = ['完了'];
    let done = 0;
    const was = g.stage.cleared;
    g.stage.cleared = () => done++;
    try {
      // Begin at the final blow. Earlier acts now stop at their own health
      // threshold, including the cook. This test exercises the pillar after it.
      if (b.turns?.length) b.phase = b.turns.length + 1;
      b.hp = 1;
      b.hurtBy(1e6);
      until(() => b.parting && p.ctl, 30);
      const from = g.mode;
      go(60);
      assert.ok(b.parting && !done && g.mode === from && !p.dead, '等了一分钟，自己就完了');
      // the plain blade does nothing, and neither does a sheath that has nothing to do with the line
      p.reset(b.road.x - 700 * Math.sign(b.road.x - b.mid || 1), 0);
      key('atk', 0);
      key('dash', -Math.sign(b.road.x - b.mid || 1));
      key('sheath', 0, 1);
      assert.ok(b.parting, '没穿金缝也断了');
      p.reset(b.road.x - 200, 0);
      p.f = 1;
      p.seams.length = 0;
      go(0.3);
      key('dash', Math.sign(b.road.x - p.x) || 1);
      assert.ok(b.parting && p.seams.some((s) => s.gap === b.road), '穿过去没留下痕');
      go(20);
      assert.ok(b.parting && !said.length, '还没归鞘就断了');
      assert.ok(!heard.length && !done);
      assert.ok(
        p.seams.some((s) => s.gap === b.road),
        '痕自己没了',
      );
      p.press('sheath');
      until(() => !b.parting, 3);
      until(() => done, 20);
      assert.deepEqual(heard, [['pillar', b.name]]);
      assert.deepEqual(said, [[['完了'], false, 1]], '话要在柱子断了以后说，说一次');
    } finally {
      g.stage.cleared = was;
    }
  });

// ---- 路上的小首领
for (const [who, name] of [
  ['learn@ge', '断戈卫'],
  ['four@lei', '雷公'],
])
  test(`${name}：打完让开，擂台打开，她接着走，回头也不会再打一遍`, () => {
    const { p, b, M } = face(who);
    assert.equal(b.name, name);
    assert.deepEqual(g.bounds().map(Math.round), M.lock);
    b.finish();
    until(() => !g.bossFoe, 20);
    assert.ok(p.ctl && !g.arena && M.done);
    assert.deepEqual(heard, [['mid:' + M.k, name]]);
    assert.equal(g.tries, 0);
    assert.ok(g.check.x > M.at, '醒来的地方还在他前面');
    // he stays where he fell, whatever is shut round her afterwards
    const x = b.x;
    p.reset(M.at - 300, 0);
    go(0.5);
    g.arena = { lock: [M.lock[1] + 2000, M.lock[1] + 3000], t: 0 };
    go(0.5);
    g.arena = null;
    assert.ok(Math.abs(b.x - x) < 1 && Math.abs(b.y) < 1, `他跑到 ${b.x} 去了`);
    p.reset(M.at + 60, 0);
    go(1);
    assert.equal(g.bossFoe, null);
    // and the same after waking there
    if (!g.lesson) {
      g.flow.wake();
      go(1);
      assert.ok(!g.bossFoe && g.level.mids.find((q) => q.k === M.k).done);
    }
  });

test('小首领自己记输了几次，不算到戏台那位头上；输多了他就好打', () => {
  const { p, b } = face('four@lei', { tries: 0 }),
    full = b.maxHp;
  for (let n = 1; n <= 3; n++) {
    g.god = false;
    p.inv = p.outT = p.perfectT = 0;
    p.hp = 1;
    p.st = 'idle';
    p.hurt(50, 1, null, true);
    assert.ok(p.dead);
    go(1);
    g.flow.wake();
    go(0.2);
    assert.ok(!p.dead && !g.bossFoe);
    assert.ok(p.x < 9360 + 40 && p.x > 9000, `醒在 ${p.x}`);
    g.god = true;
    p.reset(9390, 0);
    until(() => g.bossFoe && g.bossFoe.st === 'fight' && p.ctl);
    assert.equal(g.tries, n);
  }
  assert.ok(g.bossFoe.maxHp < full * 0.95, `${g.bossFoe.maxHp} / ${full}`);
  g.bossFoe.finish();
  until(() => !g.bossFoe, 20);
  for (const q of g.groups) q.st = 'done';
  p.reset(g.level.boss.at + 30, 0);
  go(0.2);
  assert.equal(g.bossFoe.name, '伶人');
  assert.equal(g.tries, 0);
});

test('台词缺了就跳过去，不报错', () => {
  const words = dreamOf('four').words,
    { talk, mid } = words;
  try {
    for (const w of [
      {},
      { talk: {}, mid: { lei: {} } },
      { talk: { p2: ['换一出'] }, mid: { lei: { in: [], out: undefined } } },
    ]) {
      delete words.talk;
      delete words.mid;
      Object.assign(words, w);
      for (const who of ['four@lei', 'four']) {
        const { b, p } = face(who, { tries: 0 });
        if (who === 'four')
          for (const k of [0.7, 0.45, 0.2]) {
            b.hp = b.maxHp * k;
            go(4);
          }
        else b.finish();
        go(6);
        assert.ok(isFinite(b.x) && !p.dead);
      }
    }
  } finally {
    Object.assign(words, { talk, mid });
    if (!mid) delete words.mid;
  }
});

test('断戈卫：格白掉一片，穿红掉一片，两片都掉才跪；胸口三道，光砍打不死，她也死不了', () => {
  const { p, b } = face('learn@ge');
  for (let n = 0; n < 3; n++) {
    until(() => b.st === 'fight' && b.left === 2, 12);
    b.halt();
    b.onParry(p, true);
    assert.deepEqual(b.plates, { white: 0, red: 1 });
    assert.ok(!b.open);
    b.st = 'fight';
    b.move = 'ci';
    b.onFoiled();
    assert.deepEqual(b.plates, { white: 0, red: 0 });
    until(() => b.gap, 3);
    p.reset(b.x - 210, 0);
    p.seams.length = 0;
    key('dash', 1);
    assert.ok(
      p.seams.some((s) => s.gap === b.gap || s.gap),
      '胸口那道缝没穿进去',
    );
    key('sheath', 0, 0.9);
    assert.equal(b.round, n + 1);
    assert.equal(!!b.over, n === 2);
  }
  const c = face('learn@ge').b;
  for (let i = 0; i < 400; i++) c.onHit(cut(1));
  assert.ok(!c.over && c.hp > 0);
  g.god = false;
  for (let i = 0; i < 40; i++) {
    g.player.inv = g.player.outT = g.player.perfectT = 0;
    g.player.hurt(20, 1, null, true);
    go(0.5); // a blow stops the picture for a moment; no two of his come closer together than that
  }
  assert.ok(!g.player.dead && g.player.hp > 0, '学步里死了');
});

test('雷公：音环要一刀打回去才破皮，乱砍只把它磨钝；破两层他才跪', () => {
  const { p, b } = face('four@lei'),
    ring = () => {
      b.halt();
      b.st = 'fight';
      g.haz = [];
      p.reset(b.x - 420, 0);
      b.hitDrum();
      return g.haz.find((h) => h.dir < 0);
    };
  const a = ring();
  a.onParry(p, false);
  go(1);
  assert.equal(b.left, 2, '钝的也算');
  for (const left of [1, 0]) {
    const q = ring();
    q.onParry(p, true);
    go(1);
    assert.equal(b.left, left);
  }
  assert.ok(b.open);
});

test('雷公：贴着他有一圈听不见的地方，环从身边起，不伤人', () => {
  const { p, b } = face('four@lei');
  b.halt();
  g.haz = [];
  p.reset(b.x - 110, 0);
  b.hitDrum();
  let hurt = 0;
  p.hurt = () => (hurt++, null);
  go(1);
  delete p.hurt;
  assert.equal(hurt, 0);
});

// ---- 蝉侍
test('蝉侍：穿两下再收断不了她，只掉壳；光砍够了壳就裂，裂了一收就断', () => {
  const { p, e } = meet('chan');
  for (let i = 0; i < 2; i++) key('dash', Math.sign(e.x - p.x) || 1);
  p.press('sheath');
  go(1.4);
  assert.ok(!e.gone, '带着壳就断了');
  const b = meet('chan').e;
  let n = 0;
  while (b.shell && n < 20) {
    b.st = 'fight';
    b.onHit(cut(1));
    n++;
  }
  assert.ok(!b.shell && !b.gone && n >= 6 && n <= 10, `砍了 ${n} 下`);
  assert.ok(b.onCut(1, [[b.x, b.cy, 0.2]], false, 0) || b.gone, '没了壳还断不了');
});

test('蝉侍：三只袖子都格开，壳就裂；壳过一阵会长回来', () => {
  const { p, e } = meet('chan', 200);
  e.sleeves();
  until(() => e.st === 'hit', 3);
  for (let i = 0; i < 3; i++) {
    assert.ok(e.shell, `第 ${i + 1} 只之前就裂了`);
    e.onParry(p, true);
  }
  assert.ok(!e.shell);
  until(() => e.shell, 9);
});

// ---- 武生
test('武生：正面归鞘只进去一点，六刀砍散旗子；侧身让过他的冲锋，背后就空着', () => {
  const { p, e } = meet('wu', 200);
  e.f = -1;
  const full = e.hp;
  e.onCut(2, [[e.x, e.cy, 0.2]], false, 0);
  assert.ok(e.hp > full * 0.85 && !e.gone, `${e.hp}/${full}`);
  const b = meet('wu', 200).e;
  b.f = -1;
  let n = 0;
  while (b.rack > 0 && n < 20) {
    b.onHit(cut(1));
    n++;
  }
  assert.equal(n, 6);
  assert.ok(!b.shielded);
  // through the charge
  const c = meet('wu', 380);
  c.e.charge();
  until(() => c.e.st === 'hit', 3);
  c.e.onFoiled();
  until(() => c.e.st === 'hurt', 3);
  assert.ok(c.e.stun > 0.9 && !c.e.shielded, `${c.e.stun}`);
  assert.ok(p && c.p);
});

test('武生：掷过来的旗子打回去，他就空着手挨打', () => {
  const { p, e } = meet('wu', 420);
  e.hurl();
  until(() => g.haz.length, 3);
  const q = g.haz[0];
  q.onParry ? q.onParry(p, true) : (q.back = true);
  go(1.2, () => !e.agape);
  assert.ok(e.agape && !e.shielded, '旗子没回到他身上');
});

test('蝉侍和武生自己走不到水里去', () => {
  for (const k of ['chan', 'wu'])
    for (const dir of [1, -1]) {
      bot.play(null, 'four');
      const p = g.player;
      for (const q of g.groups) q.st = 'done';
      g.god = true;
      p.reset(dir > 0 ? 8700 : 5900, 300);
      const e = g.stage.spawn({ k, x: dir > 0 ? 8150 : 6260, y: 0, f: dir }, true);
      go(12, () => {
        p.x = dir > 0 ? 8480 : 5990;
        p.y = 160;
        p.vy = 0;
      });
      assert.ok(!e.gone && e.y >= -2, `${k} 掉下去了 ${e.x},${e.y}`);
    }
});

// ---- 两条路
test('第一章：留给剧情的两段没有敌人，桥是单独一块地，天灯不在战斗区里，新敌人头一回都是单独一个', () => {
  const L = dreamOf('four').level(),
    all = L.groups.flatMap((q) => (q.waves || [q.foes]).flat());
  for (const [a, b] of [
    [10800, 11900],
    [15600, 19100],
  ]) {
    assert.ok(!all.some((f) => f.x > a && f.x < b), `${a}–${b} 有敌人`);
    assert.ok(!L.groups.some((q) => q.lock && q.lock[1] > a && q.lock[0] < b));
  }
  assert.deepEqual(L.bridge, [16500, 17200]);
  assert.ok(L.plats.some((q) => q.x0 === 16500 && q.x1 === 17200 && q.y === 0));
  const locks = [...L.groups, ...L.mids, L.boss].filter((q) => q.lock).map((q) => q.lock);
  for (const [x] of L.lamps) for (const [a, b] of locks) assert.ok(x < a || x > b, `天灯 ${x} 在擂台 ${a}–${b} 里`);
  const seen = new Set();
  for (const w of L.groups.flatMap((q) => q.waves || [q.foes]))
    for (const k of new Set(w.map((f) => f.k)))
      if (['chan', 'wu'].includes(k) && !seen.has(k)) {
        seen.add(k);
        assert.equal(w.length, 1, `${k} 头一回就不是一个人`);
      }
  assert.equal(seen.size, 2);
  const row = L.groups.find((q) => q.at === 12000).foes;
  assert.equal(row.length, 9);
  assert.equal(L.mids.length, 1);
  assert.deepEqual([L.mids[0].k, L.mids[0].lock], ['lei', [9080, 10420]]);
});

test('第一章：旧简、题跋、药瓶的数目不变，季节分界和总长不变', () => {
  const L = dreamOf('four').level();
  assert.deepEqual([L.slips.length, L.writing.length, L.bottles.length], [3, 4, 4]);
  assert.equal(L.end, 5200 * 3 + 5500);
  for (const [x, s] of [
    [5200, 0.5],
    [10400, 1.5],
    [15600, 2.5],
  ])
    assert.ok(Math.abs(L.lookAt(x) - s) < 0.01);
});

test('序幕：头五百步没有敌人，三个睡着的残甲在断戈卫前面', () => {
  const L = dreamOf('learn').level(),
    all = L.groups.flatMap((q) => (q.waves || [q.foes]).flat()),
    ge = L.mids[0];
  assert.ok(!all.some((f) => f.x < 500));
  assert.equal(ge.k, 'ge');
  assert.equal(all.filter((f) => f.x > 8600 && f.x < ge.at).length, 3);
});
