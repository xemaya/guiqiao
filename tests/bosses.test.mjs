// 七个章末首领。旧版把原地连砍能通关当成验收条件；现在要求专属反制有效，单招不能绕过守。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { ROOT, boot } from '../tools/headless.mjs';
import { ORDER } from '../src/dreams/index.js';
import { AIR } from '../src/look.js';

const run = promisify(execFile),
  dir = await mkdtemp(path.join(tmpdir(), 'bouts-')),
  mid = (L) => L.slice().sort((a, b) => a - b)[Math.floor(L.length / 2)],
  play = async (who, more = []) => {
    const out = path.join(dir, `${who}${more.join('')}.json`);
    await run(process.execPath, [
      path.join(ROOT, 'tools/bouts.mjs'),
      ...['four,ding,ze,jing,kun,qiao,paper', '--who', who, '--n', '10', '--jobs', '2', '--out', out, ...more],
    ]);
    return JSON.parse(await readFile(out, 'utf8'));
  };
const [plain, tired] = await Promise.all([play('two,chopL,read'), play('chop', ['--tries', '3'])]);
await rm(dir, { recursive: true });

// 这两个头一回遇上，死循环过不去：七窍魔的钉要答对了才亮、亮了要穿过去；惠施的三幕要一幕一幕照旧法破。细处在 capital、paper 两份测试里
const MIND = ['qiao', 'paper'];
for (const { id } of ORDER.filter((d) => d.boss)) {
  const of = (who) => plain.filter((r) => r.id === id && r.who === who),
    time = (L) => mid(L.map((r) => r.t));
  const special = MIND.includes(id);
  test(`${id} 的首领：十次针对性试打均能通过，打掉真守以后才有输出窗口`, () => {
    const read = of('read');
    assert.equal(read.length, 10);
    for (const r of read) {
      assert.ok(r.over && !r.dead && !r.nan, JSON.stringify(r));
      if (!special) assert.ok(r.breaches > 0, JSON.stringify(r));
    }
    const t = time(read);
    assert.ok(
      t < (id === 'paper' ? 85 : id === 'kun' ? 82 : ['four', 'ze', 'jing'].includes(id) ? 62 : 50),
      `读懂了还要 ${t} 秒`,
    );
    assert.ok(mid(read.map((r) => r.opens)) >= 1, '没有一次可见开窗');
    for (const who of ['two', 'chopL']) {
      const sample = of(who);
      assert.equal(sample.length, 10);
      for (const r of sample) {
        assert(!r.nan);
        if (r.over && !special) assert.ok(r.breaches > 0, JSON.stringify(r));
      }
      if (special) assert(!sample.some((r) => r.over && r.t < t * 2), `${who} 绕过了专属反制`);
      // Time-to-win is unbounded for a loss, not its short time-to-death.
      assert.ok(t < mid(sample.map((r) => (r.over ? r.t : Infinity))) * 0.9, `${who} 与针对打法无差距`);
    }
  });
  test(`${id} 的首领：三次败退保留容错和专属解法，不允许磨穿完整护守`, () => {
    const round = tired.filter((r) => r.id === id);
    assert.equal(round.length, 10);
    for (const r of round) {
      assert.ok(!r.nan && Number.isFinite(r.left), JSON.stringify(r));
      if (special) assert.ok(r.over && !r.dead, JSON.stringify(r));
      if (!special && r.over) assert.ok(r.breaches > 0, JSON.stringify(r));
    }
    if (['ding', 'ze', 'jing'].includes(id))
      assert.ok(
        round.every((r) => !r.over),
        '不能只靠原地连按 J 跳过关节、水脉或截痕',
      );
  });
}

// ---- what takes his guard away, one by one
const G = await boot({ also: "import { seed } from './util.js'; globalThis.__seed = seed;" }),
  { g, bot } = G;
g.render = () => {};
function face(id, tries = 1) {
  bot.play(null, id);
  const p = g.player;
  for (const q of g.groups) q.st = 'done';
  g.god = true;
  globalThis.__seed(3);
  p.reset(g.level.boss.at + 30, 0);
  g.tried = id;
  g.tries = tries; // fast already skips talk; retries can select a different opener
  for (let i = 0; i < 1500 && !(g.bossFoe && g.bossFoe.st === 'fight' && p.ctl); i++) g.update(1 / 60);
  return g.bossFoe;
}
const go = (sec) => {
  for (let i = 0; i < sec * 60; i++) g.update(1 / 60);
};

test('守着的时候，归鞘只进去一部分；破开了，进去的比原来多', () => {
  for (const id of ['four', 'ding', 'paper']) {
    const b = face(id),
      cost = () => {
        const h = b.hp;
        b.onCut(2, [[b.x, b.cy, 0.2]], false, 0, []);
        return h - b.hp;
      },
      shut = cost();
    b.wear(b.left);
    assert.ok(b.open, `${id} 没有破开`);
    const open = cost();
    assert.ok(open > shut * 2.5, `${id} 守着 ${shut} 破开 ${open}`);
  }
});

test('伶人：精准格开两次白袖，他就没了遮挡', () => {
  const b = face('four');
  b.onParry(g.player, true);
  assert.equal(b.left, 1);
  go(1.2);
  b.st = 'fight';
  b.onParry(g.player, true);
  assert.ok(b.open);
});

test('纸鸢：断了线就掉下来，过一阵换一节再系上', () => {
  const b = face('kun', 0),
    on = b.knot.on;
  assert.equal(b.knot.aim, false, '还没出剑羽就露出了结');
  b.unstring();
  assert.ok(!b.open, '还没放出的结不能被斩断');
  const moves = [];
  for (let i = 0; i < 600 && !b.knot.aim; i++) {
    g.update(1 / 60);
    if (b.last && b.last !== moves.at(-1)) moves.push(b.last);
  }
  assert.deepEqual(moves, ['spit', 'dive']);
  assert.ok(b.knot.aim && b.challengeWindow, '两式收招才露结');
  b.unstring();
  assert.ok(b.open);
  go(1);
  assert.ok(b.py < 160, `还在天上 ${b.py}`);
  go(5);
  assert.ok(!b.open && b.left === 1 && b.knot.on !== on);
});

test('惠施：第二幕斜穿他的红路，他归的是空鞘，这一幕就破了；顺着路穿不算', () => {
  const b = face('paper');
  b.quiet = true;
  b.named = true;
  b.toSay = null;
  b.phase = 2;
  b.halt();
  b.st = 'fight';
  b.torn = 0;
  b.roads = [{ a: [0, 90], b: [400, 90], t: 0, sd: 1 }];
  b.crossed({ a: [-50, 95], b: [450, 85] });
  assert.equal(b.roads.length, 1);
  b.roads = [];
  b.force = 'deng';
  b.next(0.05);
  for (let i = 0; i < 600 && !(b.home && b.home.t > 0.1); i++) g.update(1 / 60);
  assert.ok(b.home, '没有等到他归鞘');
  for (const r of b.roads.slice()) {
    const m = [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2];
    b.crossed({ a: [m[0], m[1] - 200], b: [m[0] + 10, m[1] + 200] });
  }
  go(1.5);
  assert.ok(b.broken.has('deng'), [...b.broken].join());
});

test('断柱：伶人守第一根，庖丁守第二根；亲手断了，归鞘永远重半成，重打不再给', () => {
  const c = g.combat,
    p = g.player;
  c.restore({});
  assert.equal(c.cutScale, 1);
  const fell = (id) => {
    const b = face(id);
    b.phase = 4;
    b.hp = 1;
    b.finish();
    for (let i = 0; i < 60 * 40 && !b.parting; i++) {
      if (g.talk.on && i % 20 === 0) g.talk.press('ok');
      g.update(1 / 60);
    }
    assert.ok(b.parting, `${id} 没有露出柱上的缝`);
    p.mp = 0; // the way through a pillar is never shut
    for (let i = 0; i < 60 * 12 && b.parting; i++) {
      const held = p.seams.some((s) => s.gap && s.gap.src === b);
      bot.set(held ? 0 : Math.sign(b.road.x - p.x) || 1, 0);
      if (i % 30 === 0 && !g.seq) p.press(held ? 'sheath' : 'dash');
      g.update(1 / 60);
    }
    bot.set(0, 0);
    assert.ok(!b.parting, `${id} 的柱子断不了`);
  };
  fell('four');
  const sky = [];
  for (let i = 0; i < 60 * 12 && !sky.includes(AIR.flakes); i++) {
    const w = g.fx.weather;
    if (w && !sky.includes(w.kind)) sky.push(w.kind);
    g.update(1 / 60);
  }
  assert.deepEqual(sky, [null, AIR.flakes], '台上的假雪先停，真的雪再落');
  assert.equal(c.record.pillars, 1);
  assert.equal(c.cutScale, 1.05);
  fell('ding');
  assert.equal(c.record.pillars, 3);
  assert.equal(c.cutScale, 1.1);
  fell('four');
  assert.equal(c.cutScale, 1.1);
  c.restore({});
});
