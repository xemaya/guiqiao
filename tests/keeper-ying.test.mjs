// 影主 · 自缚：它只会走她走过的路。两道痕交叉，它走到第二道就缠在自己的线上；补一刀，它被自己的红路裁开。没有交叉，一切照旧。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING }),
  p = g.player,
  dt = 1 / 60;
g.render = () => {};
const step = (n = 1) => {
  while (n--) g.update(dt);
};
const until = (f, sec = 9) => {
  let n = 0;
  while (n < sec * 60 && !f()) step(), n++;
  return f() ? n * dt : null;
};
const X = [
    [-160, 82, 120, 362],
    [140, 82, -140, 362],
  ],
  FLAT = [
    [-160, 82, 120, 82],
    [140, 82, -140, 82],
  ];
// 第二相，她先走了这几道，它马上循痕。她自己站在远处
function walk(roads, { challenge = false, tries = 0, at = -470 } = {}) {
  seedWorld(20261226);
  bot.set(0, 0);
  const b = globalThis.ring.enter(g, { who: [['jing', 1]], phase: 2, dist: 400, god: true, challenge, tries }).boss;
  g.tries = tries;
  g.ts = 1;
  g.acc = g.freeze = g.slow = 0;
  until(() => b.st === 'fight' && b.shape === 'die');
  b.halt();
  b.st = 'fight';
  b.tick = b.fr = null;
  p.reset(b.mid + at, 0);
  p.seams.length = 0;
  b.x = b.mid + 380;
  b.steps = [];
  for (const [ax, ay, bx, by] of roads) b.crossed({ a: [b.mid + ax, ay], b: [b.mid + bx, by], hits: new Set() });
  b.force = 'xun';
  b.next(0.02);
  return b;
}

for (const challenge of [false, true]) {
  const say = challenge ? '挑战' : '普通';
  test(`${say}：两道痕交叉，它缠在自己的线上；穿过去归鞘，它就破了`, () => {
    const b = walk(X, { challenge });
    assert.ok(until(() => b.trace));
    assert.ok(b.trace.K, '起势时就看得见结');
    assert.ok(until(() => b.tied, 3));
    assert.equal(b.roads.length, 0, '线松了，不再割人');
    assert.ok(Math.abs(b.x - b.mid - 0) < 60);
    assert.ok(!b.open && b.left === 1);
    if (challenge) assert.ok(b.challengeWindow);
    step(20);
    const hp = b.hp;
    p.reset(b.x - 170, 0);
    bot.set(1, 0);
    g.key('dash');
    until(() => !p.dashing && p.seams.length, 1);
    bot.set(0, 0);
    assert.ok(!b.open, '穿过去还不算');
    g.key('sheath');
    assert.ok(until(() => b.open, 2));
    assert.equal(b.steps.length, 0, '这三道已经裁断，下一次要重新走');
    assert.ok(Math.abs(hp - b.hp - 130) < 1, '自断那一下就要掉血');
    if (challenge) {
      b.hurtBy(1e6);
      assert.ok(Math.abs(hp - b.hp - b.maxHp * 0.25) < 1, '连它在内，一次最多四分之一');
    }
    until(() => !b.open, 9);
    assert.equal(b.left, 1);
  });
  test(`${say}：缠住了没人理，它自己松开，血和守势都不变`, () => {
    const b = walk(X, { challenge });
    assert.ok(until(() => b.tied, 4));
    const hp = b.hp,
      T = until(() => !b.tied, 5);
    assert.ok(T > 1.3 && T < 2.2, `${T}`);
    assert.ok(!b.open && b.left === 1 && b.hp === hp && b.st === 'fight');
    assert.ok(until(() => b.y === 0 && !b.fr, 2));
    assert.ok(
      until(() => b.last !== 'xun' || b.trace, 4),
      '接着出招',
    );
  });
  test(`${say}：平着来回走不算交叉，亮线、收刀的时长照旧`, () => {
    const b = walk(FLAT, { challenge });
    assert.ok(until(() => b.trace));
    assert.equal(b.trace.K, null);
    const lit = until(() => !b.trace, 3);
    assert.ok(Math.abs(lit - 1) < 0.05, `${lit}`);
    assert.ok(until(() => b.home, 2));
    assert.equal(b.roads.length, 2);
    const home = until(() => !b.home, 3);
    assert.ok(Math.abs(home - 0.95) < 0.06, `${home}`);
    assert.ok(!b.tied && !b.open);
  });
}

test('缠住的时候一记 J 也算；U 也算', () => {
  for (const how of ['atk', 'wing']) {
    const b = walk(X);
    assert.ok(until(() => b.tied, 4));
    step(24);
    if (how === 'wing') assert.ok(b.onButterfly(1));
    else {
      p.reset(b.x - 90, 0);
      p.f = 1;
      p.press('atk');
      until(() => b.open, 0.6);
    }
    assert.ok(b.open, how);
  }
});

test('它走到第一道时被她斜着切断，就没有线可缠，仍按空鞘算', () => {
  const b = walk(X, { challenge: true });
  assert.ok(until(() => b.roads.length === 1, 4));
  const r = b.roads[0],
    m = [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2];
  b.crossed({ a: [m[0] - 90, m[1] + 90], b: [m[0] + 90, m[1] - 90], hits: new Set() });
  assert.equal(b.roads.length, 0);
  let tied = false;
  assert.ok(
    until(() => ((tied ||= !!b.tied), b.open), 4),
    '切掉一半就是空鞘',
  );
  assert.ok(!tied);
});

test('输过几次，缠得久一些', () => {
  const T = [0, 3].map((tries) => {
    const b = walk(X, { challenge: true, tries });
    until(() => b.tied, 4);
    return b.tied.T;
  });
  assert.ok(T[1] > T[0] + 0.5, `${T}`);
});

test('借相：每脱一张皮，地上留一张；三张脱完它露着，重新聚起来时地上就干净了', () => {
  const b = globalThis.ring.enter(g, { who: [['jing', 1]], dist: 400, god: true }).boss;
  until(() => b.st === 'fight');
  ['ling', 'pao', 'fu'].forEach((k, i) => {
    b.halt();
    b.st = 'fight';
    b.be(k);
    b.shed(k);
    assert.equal(b.skins.length, i + 1);
  });
  assert.ok(b.open);
  until(() => !b.open, 9);
  assert.equal(b.skins.length, 0);
});

test('新写的字，毛笔字体里都有', () => {
  const has = new Set(readFileSync(new URL('../assets/font/mashan.txt', import.meta.url), 'utf8')),
    src = readFileSync(new URL('../src/bosses/ying.js', import.meta.url), 'utf8'),
    words = [...src.matchAll(/(?:big: |popAt\([^']*)'([^']+)'/g)].map((m) => m[1]);
  assert.ok(words.includes('缠住了') && words.includes('自断') && words.includes('走出两道交叉的痕'));
  assert.equal([...new Set(words.join(''))].filter((c) => !has.has(c)).join(''), '');
});

test('借鲋鱼王 · 同一次迎红 K，无论先成痕还是先撞上鱼身，金痕都能在 L 时破相', () => {
  for (const challenge of [false, true])
    for (const dir of [-1, 1])
      for (const dist of [100, 240, 400, 500, 700])
        for (const delay of [14, 16, 18]) {
          bot.set(0, 0);
          seedWorld(20261224);
          const { boss: b } = ring.enter(g, { who: [['jing', 1]], dist, challenge, move: { jing: 'li' } });
          b.halt();
          b.st = 'fight';
          b.x = b.mid + (dir * dist) / 2;
          p.reset(b.mid - (dir * dist) / 2, 0);
          b.next(0.02);
          const detail = [challenge, dir, dist, delay].join(' ');
          assert(until(() => g.combat.tells.get(b)?.red));
          step(delay);
          bot.set(dir, 0);
          g.key('dash');
          step(18);
          const s = p.seams.find((q) => q.gold);
          assert(s && s.hits.has(b) && b.hook > 0, detail);
          assert(b.catchLine === s);
          assert(!b.torn_.has('fu'));
          assert.equal(p.hp, p.maxHp);
          bot.set(0, 0);
          g.key('sheath');
          assert(
            until(() => b.torn_.has('fu'), 2),
            detail,
          );
          assert.notEqual(g.hintNow?.big, '鱼已上钩');
        }
});

test('借鲋鱼王 · 只按 J 留下的免费痕不能假装迎穿', () => {
  const { boss: b } = ring.enter(g, { who: [['jing', 1]], dist: 300, move: { jing: 'li' } });
  assert(until(() => b.charge));
  p.freeSeam(b.x + b.f * 80, b.cy, b.x - b.f * 160, b.cy, [b]);
  step(1);
  assert.equal(b.hook, 0);
  g.key('sheath');
  step(48);
  assert(!b.torn_.has('fu'));
});

test('借伶人跃砸，出红光时手、发顶、蝶和落点同时在画内', () => {
  for (const rate of [30, 60, 120])
    for (const side of [-1, 1]) {
      seedWorld(20261224);
      const b = ring.enter(g, { who: [['jing', 1]], challenge: true, dist: 560, move: { jing: 'pu' } }).boss;
      p.reset(b.mid + side * 550, 0);
      bot.set(0, 0);
      let samples = 0;
      for (let i = 0; i < rate * 6; ++i) {
        g.update(1 / rate);
        if (!b.spot && samples) break;
        if (!b.spot || !g.combat.tells.get(b)?.red) continue;
        samples++;
        for (const [x, y] of [b.rig.j.tip, [b.x, b.y + b.h + 56], [p.x, p.y], [b.spot.x, 0]]) {
          const [u, v] = g.cam.project(g.r, x, y);
          assert(u > 0.018 && u < 0.982 && v > 0.125 && v < 0.975, [rate, side, u, v].join(' '));
        }
      }
      assert(samples >= rate * 0.22);
    }
});
