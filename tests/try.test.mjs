// 试招场自检：谁都在名单里、谁都进得去；说只出这一招就只出这一招；不死、木桩、网址都管用；正式的包里没有它。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { ROOT, RING, boot } from '../tools/headless.mjs';
import { ORDER, BEFORE } from '../src/dreams/index.js';

const G = await boot({
    also: RING + "import { Meter } from '../tools/try/meter.js'; globalThis.Meter = Meter;",
  }),
  { g, bot } = G,
  { ring } = globalThis,
  p = g.player;
g.render = () => {};
bot.set(0, 0);
const meter = new globalThis.Meter(g),
  all = ring.cast(),
  start = (o) => {
    globalThis.__seed(11);
    const b = ring.enter(g, o);
    meter.start(b);
    return b;
  },
  go = (b, sec, each) => {
    for (let i = 0; i < sec * 60; i++) {
      if (each && each(i)) return true;
      g.update(1 / 60);
      b.step(1 / 60);
    }
  };

test('名单从代码里来：关卡里摆了的、写了的都在，都有中文名字，招数都是真有的招', () => {
  const kinds = [BEFORE, ...ORDER].flatMap((D) => {
    const lv = D.level();
    return [
      ...lv.groups.flatMap((q) => [...(q.foes || []), ...(q.waves || []).flat()].map((f) => f.k)),
      ...Object.keys(D.foes || {}),
      ...(lv.mids || []).map((q) => q.k),
      ...(D.boss ? [D.id] : []),
    ];
  });
  for (const k of new Set(kinds)) assert.ok(ring.who(k), `${k} 不在名单里`);
  assert.equal(new Set(all.map((c) => c.key)).size, all.length);
  for (const c of all) {
    assert.match(c.name, /^[一-龥 ·]+$/, `${c.key} 没有名字，在它的类里写 static is = { name, moves }`);
    assert.ok(c.moves.length || c.K.is.asleep, `${c.name} 没写招`);
    assert.equal(c.turn.length, Math.max(0, c.ages.length - 1), c.name);
    for (const m of c.moves) {
      assert.equal(typeof c.K.prototype[m.id], 'function', `${c.name} 没有 ${m.id} 这一招`);
      assert.match(m.sign, /^[白红弹地无]$/);
      assert.ok(m.age >= 1 && m.age <= Math.max(1, c.ages.length), `${c.name} ${m.name}`);
    }
  }
});

for (const c of all)
  test(`${c.name}：每一相都进得去；说只出哪一招，就反复只出那一招`, () => {
    for (let phase = 1; phase <= Math.max(1, c.ages.length); phase++) {
      const b = start({ who: [[c.key, 1]], phase, calm: true });
      if (b.boss && c.ages.length) assert.equal(b.s.phase, phase);
      assert.ok(!b.over && p.ctl && p.hp > 0);
    }
    for (const m of c.moves) {
      const b = start({ who: [[c.key, 1]], move: { [c.key]: m.id }, god: true, dist: 300 }),
        e = b.boss || b.back[0].e,
        did = [];
      for (const q of c.moves) {
        const was = e[q.id];
        e[q.id] = function (...a) {
          did.push(q.id);
          return was.apply(this, a);
        };
      }
      // she walks up to him now and then, or some would wait for ever; 斫 has to be given a seam
      go(b, 14, (i) => {
        if (i % 60 === 0 && Math.abs(e.x - p.x) > 420) p.x = e.x - Math.sign(e.x - p.x) * 300;
        if (m.id === 'snip' && !p.seams.length)
          p.seams.push({ a: [p.x - 60, p.cy], b: [p.x + 90, p.cy], t: 0, hits: new Set() });
        return did.filter((q) => q === m.id).length >= 2;
      });
      assert.ok(did.filter((q) => q === m.id).length >= 2, `${m.name} 没有反复出：${did}`);
      assert.equal(did[0], m.id, `${m.name}：先出了 ${did[0]}`);
    }
  });

test('木桩：谁都站着不动手', () => {
  for (const c of all) {
    const b = start({ who: [[c.key, 1]], calm: true, dist: 150 }),
      e = b.boss || b.back[0].e;
    go(b, 3);
    const x = e.x;
    go(b, 6);
    assert.equal(meter.n.hits, 0, `${c.name} 动手了`);
    assert.ok(Math.abs(e.x - x) < (e.fly ? 460 : 60), `${c.name} 走开了 ${e.x - x}`); // 纸鸢 goes round in one place
  }
});

test('敌人不死：倒了就再来一个，首领停在这一相；她不死：挨打照记，血掉不光', () => {
  let b = start({ who: [['chan', 2]], keep: true });
  for (const q of b.back) q.e.gone = true;
  go(b, 2);
  assert.equal(b.fallen, 2);
  assert.equal(b.back.filter((q) => !q.e.gone).length, 2);
  assert.ok(!b.over);
  for (const c of all.filter((q) => q.sort !== 'foe')) {
    b = start({ who: [[c.key, 1]], keep: true, phase: c.ages.length || 1, god: true });
    const hp = b.boss.hp;
    for (let i = 0; i < 30; i++) {
      b.boss.hurtBy(90);
      go(b, 0.1);
    }
    assert.ok(!b.over && b.boss.hp > 0 && b.boss.hp <= hp, `${c.name} ${b.boss.hp}`);
  }
  b = start({ who: [['spear', 1]], god: true });
  meter.god = true;
  for (let i = 0; i < 20; i++) {
    p.inv = 0;
    p.hurt(18, 1, null);
    go(b, 0.1);
  }
  assert.ok(p.hp > 0 && !meter.n.dead);
  assert.ok(meter.n.hits >= 10, JSON.stringify(meter.n));
});

test('七窍魔启用敌人不死，亮钉仍有真实高度，能顺缝穿进第一枚', () => {
  for (const challenge of [false, true]) {
    const b = start({ who: [['qiao', 1]], keep: true, god: true, dist: 560, challenge });
    const boss = b.boss,
      hand = bot.tactics.hand({ key: 'qiao' });
    bot.set(0, 0);
    const glint = g.fx.glint;
    g.fx.glint = function (x, y, c, r) {
      if (!this.mute) hand.flash(x, y, c);
      return glint.call(this, x, y, c, r);
    };
    try {
      assert.ok(
        go(b, 24, (frame) => {
          assert(Number.isFinite(boss.rise));
          if (boss.gap) assert(Number.isFinite(boss.gap.x + boss.gap.y));
          if (boss.marks_ > 0) return true;
          hand.step(frame);
        }),
      );
      assert(!b.again);
    } finally {
      g.fx.glint = glint;
      bot.set(0, 0);
    }
  }
});

test('练招计数保留弹物和手动归鞘标记', () => {
  start({ who: [['bow', 1]] });
  p.to('dash');
  p.d = [1, 0];
  let count = 0;
  const before = g.combat.perfect;
  try {
    g.combat.perfect = () => count++;
    assert.equal(p.hurt(8, -1, {}, true, true), 'pass');
    assert.equal(count, 0);
    p.hurt(8, -1, {}, true);
    assert.equal(count, 1);
  } finally {
    g.combat.perfect = before;
  }
  p.to('idle');
  p.freeSeam(p.x - 10, 80, p.x + 40, 80, []);
  g.sheath(true);
  assert.equal(g.seq.manual, true);
  assert.equal(meter.n.sheaths, 1);
});

test('打完了知道：小兵都倒下、首领倒下，都算这一场完了；她倒下也算', () => {
  let b = start({ who: [['spear', 1]] });
  for (const q of b.back) q.e.gone = true;
  go(b, 0.2);
  assert.ok(b.over);
  for (const c of all.filter((q) => q.sort !== 'foe')) {
    b = start({ who: [[c.key, 1]] });
    b.boss.finish();
    go(b, 12, () => b.over);
    assert.ok(b.over, c.name);
  }
  b = start({ who: [['spear', 1]] });
  meter.god = false;
  p.inv = 0;
  p.hurt(1e4, 1, null);
  go(b, 3, () => meter.n.dead);
  assert.ok(meter.n.dead);
});

test('网址写得出来，也读得回去；乱写的不会坏', () => {
  for (const q of [
    '?who=chan:2,wu&dist=450&god=1&show=1',
    '?who=four&move=four.rain&phase=4&speed=0.25&keep=1',
    '?who=ding,chop:3&phase=2&calm=1&mute=1',
    '?who=ti&on=four&move=ti.road',
  ])
    assert.equal(ring.format(ring.parse(q)), ring.format(ring.parse(ring.format(ring.parse(q)))), q);
  assert.deepEqual(ring.parse('?who=four&move=four.rain').phase, 4); // he only knows it in his last age
  const s = ring.parse('?who=nobody,four,ding&phase=99&move=chan.sleeves,ding.nothing&speed=x&dist=-5');
  assert.deepEqual(s.who, [['ding', 1]]);
  assert.deepEqual(s.move, {});
  assert.equal(s.phase, 3);
  assert.equal(s.speed, 1);
  start(s);
});

test('试招场自己的键和正式游戏的不撞', async () => {
  const src = await readFile(path.join(ROOT, 'src/input.js'), 'utf8'),
    page = await readFile(path.join(ROOT, 'tools/try/page.js'), 'utf8'),
    codes = (t) => [...t.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]),
    game = codes(src.slice(src.indexOf('const MAP'), src.indexOf('};'))),
    mine = codes(page.slice(page.indexOf('const KEYS = {'), page.indexOf('\n};', page.indexOf('const KEYS = {'))));
  assert.ok(game.includes('KeyJ') && mine.includes('KeyR') && mine.length >= 11, mine.join());
  assert.deepEqual(
    mine.filter((k) => game.includes(k)),
    [],
  );
});

test('正式的包里没有试招场', async () => {
  const r = await esbuild.build({
      entryPoints: [path.join(ROOT, 'src/main.js')],
      bundle: true,
      format: 'esm',
      write: false,
      metafile: true,
      loader: { '.css': 'text' },
      external: ['assets/*'],
      logLevel: 'silent',
    }),
    from = Object.keys(r.metafile.inputs);
  assert.ok(from.length > 20);
  assert.deepEqual(
    from.filter((f) => !f.startsWith('src/')),
    [],
  );
  assert.ok(!r.outputFiles[0].text.includes('试招场'));
  assert.ok(!(await readFile(path.join(ROOT, 'index.html'), 'utf8')).includes('try'));
});
