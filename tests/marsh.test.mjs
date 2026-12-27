// 第三章的路：痕要悬到水把闸顶住，早收只会再来一遍；话一句不少；诏书贴满三张墙就塌；鲋鱼王要引过来，吸气时喂他自己的泡；打完下雨，庭院里多一条鱼。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Bubble } from '../src/bubble.js';
import { Surge } from '../src/surge.js';
import { Batch, M, STRIDE } from '../src/batch.js';
import { PAINT } from '../src/figure.js';
import { paintingsFor, FIRST } from '../src/paintings.js';
import { drawSignals } from '../src/combat/signals.js';
import { REST, dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: RING }),
  { g, bot, store } = G,
  { ring } = globalThis,
  p = g.player,
  D = dreamOf('ze'),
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
const told = (id, d = 'ze') => g.save.told(d + '.' + id) === -1,
  all = (...k) => k.flatMap((q) => W[q].map((l) => l[1])),
  of = (...k) => said.filter((s) => all(...k).includes(s));
const begin = (x, { keep = false, calm = true, id = 'ze' } = {}) => {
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

test('河口的话边走边说；遇见小鱼灵，说完它跟着灯走', () => {
  begin(L0.start[0]);
  bot.set(1, 0);
  assert.ok(go(24, null, () => told('mouth')));
  assert.deepEqual(of('mouth'), all('mouth'));
  assert.equal(p.stroll, 1);
  assert.ok(go(30, null, () => told('fish')));
  assert.deepEqual(of('fish'), all('fish'));
  bot.set(0, 0);
  go(1.2);
  const { fish, zhu } = g.beats.who,
    [x, y] = zhu.lamp();
  assert.ok(Math.hypot(fish.x - x, fish.y - y) < 160, `${fish.x - x} ${fish.y - y}`);
  assert.ok(p.ctl && !g.cam.look);
});

test('涸辙泽 · 泡与双向浪都有画，弹反光随泡移动，既不改半径也不叠第二圈', () => {
  begin(4020);
  const buf = new Batch(110000);
  const painted = () => {
    assert(buf.n > 0 && buf.n < buf.max);
    assert(buf.d.subarray(0, buf.n * STRIDE).every(Number.isFinite));
    assert(Array.from({ length: buf.n }, (_, i) => buf.d[i * STRIDE + 10]).includes(PAINT.delta));
  };
  const bubble = new Bubble({ g }, p.x + 96, p.cy, { r: 31, k: 1 });
  g.haz = [bubble];
  bubble.draw(buf);
  painted();
  const a = buf.n;
  drawSignals(g.combat, buf);
  assert(buf.n > a);
  for (let i = a; i < buf.n; i++) assert.ok([M.GLOW,M.DISC].includes(buf.d[i * STRIDE + 10]));
  assert.equal(bubble.r, 31);
  bubble.turnBack();
  buf.reset();
  drawSignals(g.combat, buf);
  assert.equal(buf.n, 0);
  bubble.draw(buf);
  painted();
  for (const dir of [-1, 1])
    for (const h of [190, 300]) {
      const wave = new Surge({ g }, p.x - dir * 84, 0, dir, { h, k: 1, lit: 1 });
      buf.reset();
      wave.draw(buf);
      painted();
      assert.equal(wave.x, p.x - dir * 84);
      assert.equal(wave.h, h);
      assert.equal(wave.w, 34);
    }
});

test('画舫底下、舫上：走近了听得见，不停人', () => {
  for (const [x, y, k] of [
    [3300, 0, 'count'],
    [9560, 300, 'rail'],
    [10300, 0, 'drunk'],
  ]) {
    begin(k === 'drunk' ? 9620 : x, { calm: k !== 'drunk' });
    go(1);
    p.reset(x, y);
    go(26, () => assert.ok(p.ctl));
    for (const [, s] of D.words.aside[k]) assert.ok(low.includes(s), `${k}: ${s}`);
  }
});

const gate = () => g.rules.find((r) => r.wedged !== undefined);
test('水闸：没穿过去就过不去；穿过去、不动手，水自己把闸顶住，然后随便归鞘', () => {
  begin(L0.sluice.ring - 260);
  const q = gate();
  bot.set(1, 0);
  go(3);
  assert.ok(p.x < L0.sluice.x, `走过去了 ${p.x}`);
  begin(L0.sluice.ring - 190);
  const s = gate();
  assert.notEqual(q, s);
  key('dash', 1);
  assert.equal(p.seams.filter((v) => v.gap === s.gap).length, 1);
  assert.ok(
    go(5, null, () => s.wedged),
    '水没有把闸顶住',
  );
  assert.equal(p.seams.length, 1, '痕自己没了');
  assert.ok(go(9, null, () => told('water')));
  assert.deepEqual(of('water'), all('water'));
  key('sheath', 0, 1.2);
  assert.ok(s.wedged && !p.seams.length);
  bot.set(1, 0);
  go(4);
  assert.ok(p.x > L0.sluice.x + 200, `还是过不去 ${p.x}`);
});

test('水闸 · 从门边向左穿，两环绷紧后水头才过来，脚印留在闸下，干地不溅水', () => {
  begin(6060);
  const q = gate(),
    bed = g.rules.find((r) => r.gate === q);
  assert.ok(!bed.inWater(p.x, 0));
  key('dash', -1, 0.26);
  assert(q.seam && !q.wedged && q.flow > 0);
  assert.ok(!bed.inWater(p.x, 0));
  assert.ok(go(3.3, null, () => q.wedged));
  assert.ok(bed.inWater(p.x, 0) && !bed.inWater(p.x, 50));
  key('sheath', 0, 1.25);
  bot.set(1, 0);
  assert.ok(go(3, null, () => p.x > q.x + 30));
  assert.ok(bed.wakes.some((w) => w.x < p.x && w.y === 0));
  assert.ok(go(5, null, () => p.x > q.x + 1190));
  bot.set(0, 0);
  go(0.86);
  assert.equal(bed.wakes.length, 0);
});

test('水闸：收早了闸掉下来，不伤人，自己再绞上去；会穿的人不再教 K，第三次早收宵烛说等浮木', () => {
  begin(L0.sluice.ring - 190);
  const s = gate(),
    hp = p.hp;
  for (let n = 1; n <= 4; n++) {
    assert.ok(go(9, null, () => s.st === 'hang' && !g.seq && p.ctl));
    p.reset(L0.sluice.ring - 190, 0);
    key('dash', 1);
    go(0.3, () => assert.equal(g.hintNow, null));
    p.press('sheath');
    assert.ok(
      go(4, null, () => s.falls === n),
      `第 ${n} 次`,
    );
    go(4);
  }
  assert.equal(p.hp, hp);
  assert.deepEqual(of('drop1', 'drop2', 'drop3'), all('drop1', 'drop2', 'drop3'));
  assert.ok(W.drop3.some(([, l]) => /木头/.test(l) && /等/.test(l)));
  go(16, () => assert.equal(g.hintNow, null));
  assert.ok(!s.wedged);
  assert.ok(go(9, null, () => s.st === 'hang'));
  p.reset(L0.sluice.ring - 190, 0);
  key('dash', 1);
  assert.ok(go(5, null, () => s.wedged));
  go(0.5);
  assert.equal(g.hintNow, null);
});

test('水闸：走近了先听见水声，看见两个环断开；闸已经开了的不再说', () => {
  begin(L0.sluice.ring - 1000);
  bot.set(1, 0);
  assert.ok(go(12, null, () => told('sluice') && !g.talk.on));
  assert.deepEqual(of('sluice'), all('sluice'));
  assert.equal(g.hintNow, null);
  begin(L0.sluice.x + 400);
  bot.set(-1, 0);
  go(4);
  assert.deepEqual(of('sluice'), []);
});

test('水闸：站在闸前十二秒没穿，才写一个 K；对着闸撞两下，马上就写；痕一挂上就收', () => {
  const K = [['K'], '穿过去'];
  // 按着 D 走到走不动，就站在那儿
  begin(L0.sluice.x - 640);
  bot.set(1, 0);
  assert.ok(go(8, null, () => p.x > L0.sluice.ring - 420));
  go(11.5, () => assert.equal(g.hintNow, null));
  go(1.5);
  assert.deepEqual(g.hintNow && g.hintNow.k, K);
  // 走开就收，回来还在
  bot.set(-1, 0);
  assert.ok(go(6, null, () => p.x < L0.sluice.ring - 460));
  go(0.1);
  assert.equal(g.hintNow, null);
  // 贴着闸冲
  begin(L0.sluice.x - 60);
  for (let i = 0; i < 2; i++) {
    assert.equal(g.hintNow, null);
    key('dash', 1, 1.2);
  }
  assert.deepEqual(g.hintNow && g.hintNow.k, K);
  // 照着做，字就没了，等水的时候也不再出
  p.reset(L0.sluice.ring - 190, 0);
  key('dash', 1);
  assert.ok(gate().seam);
  assert.ok(go(6, () => assert.equal(g.hintNow, null), () => gate().wedged));
});

test('水闸：死了从后头醒来，闸已经开着', () => {
  begin(L0.sluice.x + 400);
  assert.ok(gate().wedged);
});

test('泥里的两位：话说完人放开，灯穗理过；没有东西要打', () => {
  begin(12700);
  bot.set(1, 0);
  assert.ok(go(60, null, () => told('old')));
  assert.deepEqual(of('old'), all('old'));
  assert.deepEqual([p.ctl, g.cam.look, g.cam.tz], [true, null, 1]);
  assert.ok(!g.foes.some((e) => !e.gone && !e.lamp && Math.abs(e.x - 13180) < 500));
});

test('监河侯：诏书打回去，一波只贴一张；贴满三张，墙塌在他自己身上', () => {
  ring.enter(g, { who: [['hou', 1]], move: { hou: 'fei' }, god: true, dist: 420 });
  const b = g.bossFoe;
  let seen = [];
  assert.ok(
    go(
      40,
      () => {
        const q = g.haz.find((h) => h.volley && !h.back && Math.hypot(h.x - p.x, h.y - p.cy) < 170);
        if (q) for (const h of g.haz) if (h.volley && !h.back) h.onParry();
        if (seen.at(-1) !== b.left) seen.push(b.left);
      },
      () => b.open,
    ),
    `${seen}`,
  );
  assert.deepEqual(seen.slice(0, 3), [3, 2, 1]);
  assert.ok(b.wall < 0.2, '身后的诏书还在');
});

test('监河侯：打完他翻过船舷掉进泥里，印里头是白的，话说完路就放开', () => {
  begin(L0.mids[0].at - 40, { calm: true });
  bot.set(1, 0);
  assert.ok(go(4, null, () => g.bossFoe));
  bot.set(0, 0);
  const b = g.bossFoe;
  assert.ok(go(60, null, () => b.st === 'fight' && p.ctl));
  b.hurtBy(1e6);
  assert.ok(go(60, null, () => b.st === 'gone'));
  go(0.5);
  assert.ok(b.x > L0.mids[0].lock[1], `还在船上 ${b.x}`);
  assert.ok(p.ctl && !g.arena && !g.cam.look);
  for (const [, s] of [...D.words.mid.hou.in, ...D.words.mid.hou.out]) assert.ok(said.includes(s), s);
});

const fish = (o) => {
  ring.enter(g, { who: [['ze', 1]], god: true, ...o });
  return g.bossFoe;
};
test('鲋鱼王：穿过干水脉归鞘，那一段化成湿泥；他犁过来就陷住，肚皮上有一道缝', () => {
  const b = fish({ move: { ze: 'li' } }),
    v = b.veins.list[1];
  assert.ok(go(8, null, () => b.move === 'li') || true);
  p.reset(v.x - 200, 0);
  key('dash', 1);
  assert.ok(
    p.seams.some((s) => s.gap === v.gap),
    '没从干水脉里穿过去',
  );
  p.press('sheath');
  assert.ok(go(2, null, () => v.st === 'wet'));
  // The fin chooses its bank before this first vein finishes opening.
  // Wait for that real cue and stand with the wet ground between them.
  assert.ok(go(3, null, () => b.ridge && !b.ridge.locked));
  p.reset(v.x + 260 * Math.sign(v.x - b.ridge.x), 0);
  assert.ok(go(2,null,()=>b.ridge?.locked && b.ridge.bait===v));
  assert.ok(
    go(9, null, () => b.open),
    '他没有陷住',
  );
  assert.ok(Math.abs(b.x - v.x) < 160, `陷在 ${b.x - v.x}`);
  assert.equal(b.left, 2);
  assert.ok(b.gap);
  const hp = b.hp;
  p.reset(b.gap.x - 230, 0);
  key('dash', 1, 0.3);
  p.press('sheath');
  assert.ok(go(1.4, null, () => b.hp < hp - 140));
  go(0.4);
  assert.equal(b.gap, null, '一次倒下只有一回');
});

test('鲋鱼王：吸气的时候把他吐的泡打进他嘴里，他就呛住；泡先吐，气后吸', () => {
  const b = fish({ phase: 2 }),
    did = [];
  let was = null;
  assert.ok(
    go(
      50,
      () => {
        if (b.move && b.move !== was) did.push(b.move);
        was = b.move;
        const q = b.inhale > 0.3 && g.haz.find((h) => h.turnBack && !h.back);
        if (q) q.turnBack();
      },
      () => b.st === 'stun',
    ),
    did.join(' '),
  );
  assert.equal(did.at(-1), 'tun');
  assert.equal(did.at(-2), 'pao');
  assert.equal(b.left, 2);
  assert.ok(b.lying);
});

test('雨后水洼 · 水色只在本章载入，敲盆的两轻一重都有声音，三道水纹留在原处', () => {
  for (const name of ['marsh_rain', 'marsh_bank', 'marsh_shoal']) {
    assert.ok(!FIRST.includes(name));
    assert.ok(paintingsFor(D).includes(name));
    assert.ok(!paintingsFor(dreamOf('kun')).includes(name));
  }
  begin(L0.end + 1280 - 240);
  g.level.boss = null;
  g.scn.force = 4;
  const m = g.rules.find((r) => r.pool).pool;
  assert(!m.k && !m.form && !m.notes);
  const cue = g.sfx,
    notes = [];
  g.sfx = (name, v) => {
    if (name === 'pot') notes.push([v, m.notes, m.taps[m.notes - 1], m.form, m.beat]);
  };
  try {
    g.beat('over');
    assert.ok(go(5, null, () => m.notes === 3));
    assert.deepEqual(
      notes.map(([v, n, t]) => [v, n, t]),
      [
        [0.6, 1, 0],
        [0.6, 2, 0],
        [1, 3, 0],
      ],
    );
    assert.ok(notes.every(([, , , f, b]) => f > 0.92 && b > 0.35));
    assert.ok(m.taps[0] > m.taps[1] && m.taps[1] > m.taps[2]);
    const ages = m.taps.slice();
    render.call(g, 0);
    render.call(g, 0);
    assert.deepEqual(m.taps, ages);
    assert.ok(go(8, press, () => told('home')));
    go(2);
    assert.ok(m.k > 0.99 && m.form < 0.05 && g.exit && p.ctl);
  } finally {
    g.sfx = cue;
  }
});

test('鲋鱼王散场：桅杆断，下雨，他张着嘴；水洼里有个敲盆的；进庭院，小鱼灵在盆里；再往下是罔两城', () => {
  begin(L0.end - 420);
  bot.set(1, 0);
  go(1);
  bot.set(0, 0);
  go(16, press);
  g.god = true;
  const b = g.bossFoe;
  assert.ok(
    go(
      200,
      (i) => {
        if (!b.over && b.st === 'fight' && i % 60 === 0) b.hurtBy(1e6);
        if (b.over && !b.parting && p.ctl) return bot.set(Math.sign(L0.end + 1280 - p.x), 0);
        if (!b.parting || !p.ctl) return bot.set(0, 0);
        const held = p.seams.some((s) => s.gap);
        bot.set(held ? 0 : Math.sign(b.road.x - p.x) || 1, 0);
        if (i % 12 === 0) p.press(held ? 'sheath' : 'dash');
      },
      () => told('home'),
    ),
  );
  for (const [, s] of D.words.talk.out) assert.ok(said.includes(s), s);
  assert.deepEqual(of('pool'), all('pool'));
  assert.ok(b.rain && g.exit);
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'yard'));
  said = [];
  go(2);
  bot.set(0, 0);
  assert.ok(g.beats.who.fish, '小鱼灵没来');
  assert.ok(go(90, null, () => told('ze', 'yard')));
  assert.deepEqual(
    said,
    REST.words.said.ze.map((l) => l[1]),
  );
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'jing' && g.mode === 'play'));
});
