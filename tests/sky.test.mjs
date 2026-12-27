// 第五章的路：风标点三次才着；桥上的人过完了才归鞘；八根线一次断；金笼顺着金线穿；崖边她自己敲刀鞘；满天的线斜着断；断柱之后回头等她
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Sound } from '../src/sound.js';
import { cover } from '../src/foes/zhong.js';
import { REST, dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: RING }),
  { g, bot, store } = G,
  { ring } = globalThis,
  p = g.player,
  D = dreamOf('kun'),
  W = D.words.said,
  L0 = D.level();
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (each) each(i);
    if (g.talk.reading) g.key('atk'); // 捡到旧信：放回去
    g.tick(1 / 60);
    if (stop && stop()) return true;
  }
  return false;
};
const render = g.render;
let frames = 0;
g.render = function (real) {
  if (frames++ % 12 === 0) render.call(this, real);
};
let said = [],
  low = [];
const line = g.talk.line;
g.talk.line = function (who, s, foe, soft) {
  (soft ? low : said).push(s);
  return line.call(this, who, s, foe, soft);
};
const told = (id, d = 'kun') => g.save.told(d + '.' + id) === -1,
  all = (...k) => k.flatMap((q) => W[q].map((l) => l[1])),
  of = (...k) => said.filter((s) => all(...k).includes(s));
const begin = (x, { keep = false, calm = true, id = 'kun' } = {}) => {
  if (!keep) {
    g.save.game = {};
    delete store['guiqiao.v1'];
    g.combat.restore({});
  }
  bot.play(null, id);
  said = [];
  low = [];
  g.fast = false;
  g.god = false;
  g.tries = 0;
  g.load(id, { x, y: 0 });
  p.ctl = true;
  bot.set(0, 0);
  if (calm) for (const q of g.groups) q.st = 'done';
};
const press = (i) => i % 20 === 0 && g.talk.on && g.talk.press('ok'); // 跳过整段
const key = (k, x = 0, sec = 0.4) => {
  bot.set(x, 0);
  p.press(k);
  go(sec);
  bot.set(0, 0);
};

test('开头：走过去就说，不停人；手里只是指了指他们背后', () => {
  begin(L0.start[0]);
  bot.set(1, 0);
  assert.ok(
    go(
      30,
      () => assert.ok(p.ctl),
      () => told('see'),
    ),
  );
  assert.deepEqual(of('see'), all('see'));
  assert.equal(p.stroll, 1);
});

test('风标：点到第三次才着；着了，风把人送上钟台', () => {
  const U = L0.updraft;
  begin(U.x - 260);
  p.reset(U.x - 260, 60);
  const air = () => g.rules.find((r) => r.up).up;
  bot.set(1, 0);
  go(1.6);
  assert.ok(!air().on, '头一下就着了');
  assert.ok(go(12, null, () => air().on));
  let high = 0;
  go(6, () => {
    high = Math.max(high, p.y);
    bot.set(p.x < 7640 ? 1 : 0, 0, true);
  });
  assert.ok(high > 440 && p.y >= 415, `${high} ${p.y}`);
  bot.set(0, 0);
  assert.ok(go(9, null, () => told('vane')));
});

const span = () => g.rules.find((r) => r.folk);
test('浮桥：不归鞘，三个人就走得过来；早归鞘，桥塌回去，人不掉，重来', () => {
  const B = L0.crossing;
  begin(B.a - 170);
  const R = span();
  key('dash', 1, 0.3);
  assert.ok(p.seams.some((s) => s.gap === R.gap) && R.seam, '没顺着金线穿过去');
  go(2);
  assert.ok(
    R.folk.some((q) => q.x < B.b),
    '没有人上桥',
  );
  p.press('sheath');
  go(2);
  assert.ok(!R.done && R.st === 'hang');
  assert.ok(
    R.folk.every((q) => q.y > -30),
    '掉下去人了',
  );
  p.reset(B.a - 170, 0);
  go(3);
  key('dash', 1, 0.3);
  assert.ok(
    go(16, null, () => R.folk.every((q) => q.x < B.from)),
    '没过完',
  );
  assert.deepEqual(of('bridge'), all('bridge'));
  p.press('sheath');
  assert.ok(go(4, null, () => R.done));
  assert.ok(go(30, null, () => told('arm')));
  assert.deepEqual(of('arm'), all('arm'));
});

test('八个睡着的飞仙：从线上穿过去，一次归鞘全断；人坐在地上，不是尸首', () => {
  begin(12300, { calm: false });
  for (const q of g.groups) if (q.at < 12400) q.st = 'done';
  bot.set(1, 0);
  assert.ok(go(2, null, () => g.foes.filter((e) => e.kind === 'xian').length === 8));
  bot.set(0, 0);
  const L = g.foes.filter((e) => e.kind === 'xian');
  p.reset(12720, 230);
  for (let n = 0; n < 3; n++) key('dash', 1, 0.22);
  p.press('sheath');
  go(2.5);
  const n = L.filter((e) => e.gone).length;
  assert.ok(n >= 6, `断了 ${n}`);
  assert.ok(g.stat.kills >= n, '没算数');
});

const alone = (k, o = {}) => {
  ring.enter(g, { who: [[k, 1]], god: true, dist: 330, ...o });
  return g.foes.find((e) => e.kind === k);
};
test('提线飞仙：砍倒了又被提起来；越过头顶斜着穿，归鞘，线就断了', () => {
  let e = alone('xian', { move: { xian: 'zhen' } });
  e.hp = 1;
  e.onHit({ dmg: 30, dir: 1, move: 'atk' });
  go(1.6);
  assert.ok(!e.gone && e.hp > 50, '没被提起来');
  e = alone('xian', { move: { xian: 'zhen' } });
  p.reset(e.x - 210, 0);
  bot.set(1, 1);
  p.press('dash');
  go(0.3);
  bot.set(0, 0);
  assert.ok(
    p.seams.some((s) => e.nicked.has(s)),
    '没碰到线',
  );
  p.press('sheath');
  go(1.5);
  assert.ok(e.gone);
});

test('九韶钟官：音环打回去，钟哑了，罩着别人的那口也碎', () => {
  const e = alone('zhong', {
      move: { zhong: 'huan' },
      foes: [
        ['zhong', 330],
        ['dove', 520],
      ],
    }),
    d = g.foes.find((q) => q.kind === 'dove');
  cover(d);
  e.under.push(d);
  assert.ok(d.bell);
  assert.ok(
    go(
      14,
      () => {
        const q = g.haz.find((h) => h.from === e && h.onParry && !h.back);
        if (q && Math.abs(q.x - p.x) < 110) q.onParry(p, true);
      },
      () => e.st === 'hurt' && e.stun > 1,
    ),
    '钟没哑',
  );
  assert.ok(!d.bell, '罩子还在');
  // The same state for the fraction of a frame after a string is cut.
  e.under.push(d);
  assert.doesNotThrow(() => g.render(0));
  e.update(1 / 120);
  assert.ok(!e.under.includes(d));
});

test('鲁侯入场：琴声的两个声部都能提交给 Web Audio，随即进入对白', () => {
  begin(L0.mids[0].at + 2);
  const play = g.snd.play,
    heard = [],
    sound = new Sound();
  sound.ctx = { state: 'running', currentTime: 1 };
  sound.pluck = (f, d, v) => {
    assert.ok(
      [f, d, v].every((n) => Number.isFinite(n) && n > 0),
      [f, d, v].join(','),
    );
    heard.push(f);
  };
  g.snd.play = (name, data) => {
    if (name === 'qin') sound.play(name, data);
  };
  try {
    assert.ok(go(3, null, () => g.talk.on));
    assert.equal(heard.length, 2);
    assert.ok(go(4, press, () => g.bossFoe?.st === 'fight' && p.ctl));
  } finally {
    g.snd.play = play;
  }
});

test('即使浏览器拒绝播放入场音效，下一拍仍会还给玩家操作权', (t) => {
  begin(L0.mids[0].at + 2);
  const sound = new Sound();
  sound.ctx = { state: 'running', currentTime: 1 };
  const warn = t.mock.method(console, 'warn', () => {});
  sound.pluck = () => {
    throw new TypeError('AudioParam');
  };
  const play = g.snd.play;
  g.snd.play = (name, data) => {
    if (name === 'qin') sound.play(name, data);
  };
  try {
    assert.ok(go(4, press, () => g.bossFoe?.st === 'fight' && p.ctl));
    assert.equal(warn.mock.callCount(), 1);
    assert.equal(warn.mock.calls[0].arguments[1], 'qin');
  } finally {
    g.snd.play = play;
  }
});

test('浮桥：走近桥头，宵烛先说那头有人；怎么办不说', () => {
  begin(L0.crossing.from - 700);
  bot.set(1, 0);
  assert.ok(go(8, null, () => told('far')));
  assert.deepEqual(of('far'), all('far'));
  assert.equal(g.hintNow, null);
});

test('鲁侯：顺着栏杆里的金线穿，断三圈，笼顶砸下来；散场，路放开', () => {
  begin(L0.mids[0].at - 60);
  bot.set(1, 0);
  assert.ok(go(4, null, () => g.bossFoe));
  bot.set(0, 0);
  g.god = true;
  const b = g.bossFoe;
  assert.ok(go(60, null, () => b.st === 'fight' && p.ctl));
  const C = b.cage;
  assert.ok(
    go(9, null, () => C.w && !C.from),
    '笼子没合上',
  );
  // 头一圈先开放一次，错过收起；等宝座撞到栏杆再露金缝。
  const lit = () => g.hintNow && /笼子/.test(g.hintNow.big || '');
  assert.ok(lit(), '头一圈落下来没有提示');
  assert.ok(C.loose);
  assert.ok(
    go(5.6, null, () => !C.loose),
    '第一道缝到了时限必须收回',
  );
  assert.ok(!lit() && !g.gaps().some((q) => q.src === C));
  for (let n = 0; n < 3 && !b.open; n++) {
    assert.ok(
      go(18, null, () => C.loose && !g.seq && p.ctl && p.canDash),
      '等不到笼子',
    );
    const q = C.sides[1].gap;
    p.reset(q.x - 180, 0);
    if (n === 2) {
      assert.ok(!p.thread(1, 0), '最后一道金缝应该抬起');
      assert.ok(g.hintNow?.big.includes('往上飞'));
      assert.equal(p.thread(Math.SQRT1_2, Math.SQRT1_2)?.q, q);
      bot.set(1, 1);
      p.press('dash');
      go(0.3);
      bot.set(0, 0);
    } else key('dash', 1, 0.3);
    assert.ok(
      p.seams.some((s) => s.gap && s.gap.src === C),
      `第 ${n + 1} 圈没顺着穿`,
    );
    p.press('sheath');
    go(1.6);
    assert.ok(!lit(), `断了 ${n + 1} 圈还写着`);
  }
  assert.ok(b.open, '三圈断了还守着');
  b.whole = true;
  b.hurtBy(1e6);
  assert.ok(!b.over && b.hp >= b.maxHp * 0.6);
  // Subsequent cages need the chair to strike first. Follow the real
  // raising, spring and release clocks, then finish each opening.
  for (let i = 0; i < 2; i++) {
    assert.ok(go(4, null, () => b.st === 'fight'));
    assert.equal(b.left, 2);
    assert.ok(b.shuts);
    for (let j = 0; j < 2; j++) {
      assert.ok(go(25, null, () => C.loose && !g.seq && p.ctl && p.canDash));
      const q = C.sides[1].gap;
      p.reset(q.x - 180, 0);
      bot.set(1, C.raised ? 1 : 0);
      p.press('dash');
      go(0.3);
      bot.set(0, 0);
      assert.ok(p.seams.some((s) => s.gap?.src === C));
      p.press('sheath');
      go(1.1);
    }
    assert.ok(b.open);
    b.hurtBy(1e6);
  }
  assert.ok(go(60, null, () => b.st === 'gone' || b.gone));
  go(0.5);
  assert.ok(p.ctl && !g.arena && !g.cam.look);
  for (const [, s] of [...D.words.mid.niao.in, ...D.words.mid.niao.out]) assert.ok(said.includes(s), s);
});

test('鲁侯合笼：站在圈里没事，站在栏杆落下来的地方要挨', () => {
  for (const [dx, hurt] of [
    [0, false],
    [1, true],
  ]) {
    ring.enter(g, { who: [['niao', 1]], dist: 420, move: { niao: 'long' } });
    const C = g.bossFoe.cage;
    assert.ok(go(12, null, () => C.next));
    const q = C.next;
    p.reset(q.x + dx * q.w, 0);
    g.god = false;
    p.inv = 0;
    const hp = (p.hp = p.maxHp);
    assert.ok(go(4, null, () => C.next !== q));
    assert.equal(p.hp < hp, hurt, `${dx}`);
  }
});

test('风崖：站着看，她自己敲了三下刀鞘；蝶亮了，按 U，风开，路通', () => {
  begin(L0.edge - 700, { calm: false });
  for (const q of g.groups) if (q.at < 1e6) q.st = 'done';
  assert.ok(!g.combat.hasButterfly);
  bot.set(1, 0);
  assert.ok(
    go(9, null, () => !p.ctl),
    '没停下来看',
  );
  bot.set(0, 0);
  assert.ok(go(12, null, () => p.ctl && g.foes.some((e) => e.awake)));
  assert.ok(g.combat.hasButterfly && g.combat.focus >= 100 && g.hintNow);
  g.god = true;
  go(0.6);
  g.key('ult');
  assert.ok(
    go(1, null, () => g.combat.ultimate),
    '按了没反应',
  );
  assert.ok(
    go(
      60,
      (i) => {
        const e = g.targets().filter((q) => !q.lamp)[0];
        if (e && i % 40 === 0 && !g.combat.ultimate) e.kill([[e.x, e.cy, 0.3]], 1, 0.5, true);
      },
      () => told('cliff'),
    ),
  );
  assert.deepEqual(of('cliff'), all('cliff'));
  assert.ok(!g.hintNow && !g.cam.look);
  bot.set(1, 0);
  assert.ok(
    go(4, null, () => p.x > L0.edge + 200 || g.player.x > L0.edge + 100),
    '风还挡着',
  );
  bot.set(0, 0);
});

const kite = (o) => {
  ring.enter(g, { who: [['kun', 1]], god: true, ...o });
  return g.bossFoe;
};
test('纸鸢第三相：拨弦之后才能斜穿，提前化蝶不消耗，露弦时一蝶只剪一根', () => {
  let b = kite({ phase: 3 });
  assert.ok(go(9, null, () => b.st === 'fight' && b.harp.L.length === 9 && b.harp.L.every((q) => q.k > 0.8)));
  assert.ok(go(12, null, () => b.challengeWindow));
  const L = b.harp.L,
    q = L[4];
  p.reset(q.x - 190, 0);
  bot.set(1, 1);
  p.press('dash');
  go(0.3);
  bot.set(0, 0);
  p.press('sheath');
  assert.ok(
    go(2, null, () => L.filter((s) => s.cut).length >= 1),
    '一根也没断',
  );
  b = kite({ phase: 3 });
  assert.ok(go(9, null, () => b.st === 'fight' && b.harp.L.length === 9));
  assert.equal(b.onButterfly(1), false);
  assert.equal(b.left, 3);
  assert.ok(go(12, null, () => b.challengeWindow));
  assert.equal(b.onButterfly(1), true);
  assert.equal(b.left, 2);
  assert.equal(b.harp.L.filter((q) => q.cut).length, 1);
  assert.ok(!b.open);
});

test('纸鸢散场：断柱，牵着的人一个个放下来；回头等她，两个人坐一会儿；庭院，再往下', () => {
  begin(L0.end - 420);
  bot.set(1, 0);
  go(1);
  bot.set(0, 0);
  go(16, press);
  g.god = true;
  const b = g.bossFoe;
  assert.ok(b);
  assert.ok(
    go(
      200,
      (i) => {
        if (!b.over && b.st === 'fight' && i % 60 === 0) b.hurtBy(1e6);
        if (b.bare && b.hang) {
          assert.equal(b.x, b.axle.x, '龙头退场后，纸鸢本人仍在母轴上');
          assert.ok(Math.abs(b.her.x - b.axle.x - b.offset) <= 9.1, '丝的下端跟着人');
        }
        if (!b.parting || !p.ctl) return bot.set(0, 0);
        const held = p.seams.some((s) => s.gap);
        bot.set(held ? 0 : Math.sign(b.road.x - p.x) || 1, 0);
        if (i % 12 === 0) p.press(held ? 'sheath' : 'dash');
      },
      () => b.over && g.beats.live.some((r) => r.b.id === 'home'),
    ),
  );
  for (const [, s] of D.words.talk.out) assert.ok(said.includes(s), s);
  // 回头
  const { zhu } = g.beats.who;
  bot.set(0, 0);
  go(1.5);
  assert.ok(
    go(
      20,
      () => bot.set(Math.sign(zhu.x - p.x), 0),
      () => of('back').length > 0,
    ),
  );
  assert.ok(
    go(
      40,
      () => bot.set(1, 0),
      () => zhu.sits,
    ),
    '没有坐下',
  );
  bot.set(0, 0);
  assert.ok(go(60, null, () => said.includes(all('brink').at(-1))));
  go(2);
  assert.ok(zhu.sits, '坐不住');
  bot.set(1, 0);
  assert.ok(go(9, null, () => told('home')));
  assert.ok(!zhu.sits && g.exit);
  assert.ok(go(40, null, () => g.level.id === 'yard'));
  said = [];
  go(2);
  bot.set(0, 0);
  assert.ok(go(90, null, () => told('kun', 'yard')));
  assert.deepEqual(
    said,
    REST.words.said.kun.map((l) => l[1]),
  );
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'qiao' && g.mode === 'play'));
});

test('续梦：旧扶摇海的浮岛挪过，空处退到前一岛，低处站回岛面，原有进度不变', () => {
  const combat = { vitality: 1, breath: 2, pillars: 7, heavy: true, butterfly: false };
  g.menu.close();
  g.god = g.fast = false;
  bot.set(0, 0);
  // 9890 was the checkpoint before the old boss. 8190 is below the new bell island.
  for (const [x, y] of [
    [9890, 0],
    [8190, 0],
    [1120, 60],
    [2460, 80],
    [6860, 0],
    [8190, 420],
    [5920, 262],
  ]) {
    g.save.put({ id: 'kun', x, y, reach: 'kun', learnt: 1, combat, stat: { deaths: 0 } });
    g.flow.start('go');
    const checkpoint = { ...g.check };
    assert.ok(checkpoint.x <= x && checkpoint.x > x - 500, String(x));
    assert.equal(g.level.floorAt(checkpoint.x, checkpoint.y), checkpoint.y, String(x));
    if (L0.floorAt(x, y) === y) assert.deepEqual(checkpoint, { x, y });
    for (let i = 0; i < 2; i++) {
      if (i) g.flow.wake();
      go(1.5, press);
      assert.ok(p.ground && p.hp === p.maxHp, String(x));
      assert.deepEqual(g.check, checkpoint);
      assert.deepEqual(g.combat.record, combat);
    }
  }
});

test('风墙只在迎风面推人，跳进纸鸢试招场身后没有暗流', () => {
  const { boss } = ring.enter(g, { who: [['kun', 1]], dist: 560 });
  const wind = g.rules.find((q) => q.edge != null && q.up);
  assert.ok(boss && wind);
  wind.shut = true;
  const at = p.x;
  assert(at > wind.edge && at - wind.edge < 1300);
  for (let i = 0; i < 120; i++) wind.step(1 / 60);
  assert.equal(p.x, at);
  p.x = wind.edge - 65;
  wind.step(1 / 60);
  assert(p.x < wind.edge - 65);
});

test('斜穿在第一帧撞风墙时，同样守住天空上界，松手能落回岸上', () => {
  for (const hz of [30, 60, 120]) {
    begin(18720);
    const { edge, top } = g.level;
    // Use the bounds from the live crowd so the arrival scene cannot
    // capture the input before the first diagonal crossing.
    g.arena = { lock: g.groups.find((q) => q.cliff).lock, t: 0 };
    p.reset(edge - 21, top - 161);
    p.ground = false;
    bot.set(1, 1, true);
    g.key('dash');
    let frames = 0;
    do {
      g.update(1 / hz);
      assert.ok(p.y <= top - 160 + 1e-6, '撞墙时越过天空 ' + p.y);
    } while (p.dashing && ++frames < 30);
    assert.ok(!p.dashing && p.mp < p.maxMp, JSON.stringify([hz, p.st, p.x, p.y, p.ctl, p.mp, g.mode, g.talk.on]));
    assert(p.x <= edge - 20);
    bot.set(0, 0, false);
    assert.ok(go(3, null, () => p.ground && !p.dead));
  }
});
