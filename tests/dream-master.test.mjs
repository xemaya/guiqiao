import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';

const { g, bot, store } = await boot({ also: RING });
const p = g.player,
  step = 1 / 60;
g.render = () => {};
const until = (done, seconds = 5, each) => {
  for (let i = 0; i < seconds * 60; i++) {
    if (done()) return true;
    each?.(i);
    g.tick(step);
  }
  return !!done();
};
function practice(move, dir = 1, phase = 1, named = true, challenge = true, dist = 228) {
  bot.set(0, 0);
  delete store['guiqiao.v1'];
  g.save.game = {};
  const { boss: b } = ring.enter(g, { who: [['paper', 1]], phase, dist, challenge });
  b.halt();
  b.onBreak();
  Object.assign(b, { st: 'fight', named, force: move, quiet: true, toSay: null });
  p.reset(b.mid - (dir * dist) / 2, 0);
  b.x = b.mid + (dir * dist) / 2;
  p.f = dir;
  p.ctl = true;
  p.inv = 0;
  g.god = false;
  b.next(0.01);
  return b;
}
const red = (b) => g.combat.tells.get(b)?.red;
const cue = (b) => {
  assert(until(() => red(b)));
  assert.equal(g.combat.tells.get(b).total, 0.34);
  assert.equal(b.gap, null);
};
function checkBatch(b) {
  const q = new Batch(62000);
  b.draw(q);
  b.overlay(q);
  g.fx.draw(q);
  assert(q.n > 0 && q.n < q.max);
  assert(q.d.subarray(0, q.n * STRIDE).every(Number.isFinite));
}
test('卷地 · 迎红穿，归鞘才扯开，双方互换位置判定不变', () => {
  for (const d of [1, -1])
    for (const delay of [0.18, 0.24, 0.3]) {
      const b = practice('juan', d);
      cue(b);
      const facing = b.f;
      until(() => false, delay);
      bot.set(d, 0);
      p.press('dash');
      assert(
        until(() => p.seams.some((s) => s.fold === b.fold && s.fold), 2),
        d + ' ' + delay,
      );
      assert(b.fold.held && !b.open);
      assert.equal(b.f, facing);
      assert.equal(p.hp, p.maxHp);
      const x = b.hp;
      bot.set(0, 0);
      g.key('sheath');
      assert(until(() => b.open, 3));
      assert.equal(b.foldWins, 1);
      assert(b.hp < x);
      assert(!b.gap && !b.fold);
      assert(b.cutFold);
      checkBatch(b);
    }
});
test('卷地 · 不动吃浪，按住跳无气也能躲，落地再穿一次掌下金缝', () => {
  for (const dir of [1, -1]) {
    const b = practice('juan', dir);
    cue(b);
    checkBatch(b);
    assert(until(() => p.hp < p.maxHp, 1.2));
    assert.equal(p.hp, p.maxHp - 16);
    assert(until(() => !b.fold));
    assert(!b.gap && !b.open);
    const other = practice('juan', dir);
    cue(other);
    p.mp = 0;
    until(() => false, 0.2);
    bot.set(0, 0, true);
    p.press('jump');
    assert(until(() => other.gap, 1.8));
    assert.equal(p.hp, p.maxHp);
    bot.set(0, 0, false);
    assert(until(() => p.ground, 1.2));
    assert(other.gap && !other.fold.held);
    assert(until(() => p.canDash, 0.6));
    bot.set(dir, 0);
    p.press('dash');
    assert(until(() => p.seams.some((s) => s.fold === other.fold && s.gap), 1.6));
    bot.set(0, 0);
    g.key('sheath');
    assert(until(() => other.open));
    assert.equal(other.foldWins, 1);
  }
});
test('同一轮才认这条痕，错过时机、连斩带出的免费痕和上一轮留痕都不能强开', () => {
  const b = practice('juan');
  cue(b);
  const f = b.fold;
  f.shown = true;
  const s = { a: [b.x - 160, 90], b: [b.x + 160, 90], free: true, hits: new Set() };
  b.crossed(s);
  assert(!f.held && !s.fold);
  s.gap = f.gap;
  b.crossed(s);
  assert.equal(s.fold, f);
  b.closeFold();
  b.fold = { ...f, gap: { ...f.gap } };
  b.onCut(1, [], false, 0, [s]);
  assert.equal(b.foldWins, 0);
  assert(!b.open);
});
test('借名 · 破名动作不能被架剑的结束覆盖，首轮反扑保留，化蝶不跳过', () => {
  const b = practice('jia', 1, 1, false);
  b.bladeDamage(1e6);
  assert(b.hp >= b.maxHp * 0.88);
  assert(until(() => b.bind));
  until(() => false, 0.35);
  g.key('atk');
  assert(until(() => b.revealing));
  assert(b.named);
  assert(until(() => b.open, 3));
  assert(b.owedFold);
  b.bladeDamage(1e6);
  assert(b.hp >= b.maxHp * 0.76 - 1e-6);
  assert(until(() => b.fold, 3));
  assert.equal(b.phase, 1);
  assert(!b.revealing);
  assert(!b.onButterfly(1));
});
test('挑战 · 架剑不按 J 不能自动揭名，醒来仍能回到普通交锋', () => {
  const b = practice('jia', 1, 1, false);
  assert(until(() => b.bind));
  assert(until(() => !b.bind, 3));
  assert(!b.named && p.ctl);
  assert(until(() => b.last !== 'jia', 4));
  assert.notEqual(g.slow, 0.08);
});
test('旧景 · 挑战非破绽不能交 U，普通化蝶也不能代做旧景，答对每幕都有真实血量可追', () => {
  for (const hard of [true, false]) {
    const b = practice('tai', 1, 2, true, hard);
    assert(until(() => b.scene === 'tai'));
    b.bladeDamage(1e6);
    assert(b.hp >= b.maxHp * 0.6 - 1e-4);
    assert.equal(b.onButterfly(1), !hard);
    assert.equal(b.broken.size, 0);
    const responses = [];
    for (const k of ['tai', 'deng', 'yun']) {
      assert(
        until(() => b.scene === k, 13),
        '转入 ' + k + ' ' + b.last,
      );
      const hp = b.hp;
      b.lost(k);
      assert(
        until(() => b.open, 3),
        k,
      );
      b.bladeDamage(1e6);
      const cost = (hp - b.hp) / b.maxHp;
      assert(cost > 0.04 && cost < 0.221, k + ' ' + cost);
      if (k !== 'yun') {
        assert(until(() => b.st === 'fight' && !b.reeling && b.replied === b.broken.size, 4));
        responses.push(b.last);
      }
    }
    assert.deepEqual(responses, ['ming', hard ? 'juan' : 'lang']);
    assert(until(() => b.phase === 3));
    assert(b.duelStatus.quiet);
    assert(until(() => b.sword, 2));
    checkBatch(b);
    assert(until(() => b.sword.objects.every((q) => q.landed), 3));
    assert(b.sword.objects.every((q) => q.end > 0 && q.end < 1.4));
    checkBatch(b);
    const hp = b.hp;
    b.hurtBy(1e6);
    assert.equal(b.hp, hp);
  }
});
test('灯路和云弦从实际交点退墨，换幕不能拿旧线冒充新线', () => {
  const b = practice('deng', 1, 2);
  const [x, y] = [b.mid, 144];
  b.scene = 'deng';
  b.roads = [{ a: [x - 202, y], b: [x + 147, y] }];
  const v = { a: [x + 106, 24], b: [x + 106, 390], hits: new Set() };
  b.crossed(v);
  assert.deepEqual(b.answerAt, [x + 106, y]);
  const ray = { a: [x, 760], b: [x, 4] };
  b.strings = { t: 0.4, L: [ray] };
  const cut = { a: [x - 180, 93], b: [x + 22, 93], hits: new Set() };
  b.crossed(cut);
  assert.equal(cut.str, b.strings);
  assert.deepEqual(ray.pin, [x, 93]);
  b.scene = 'yun';
  b.strings = { t: 0, L: [] };
  b.onCut(1, [], false, 0, [cut]);
  assert(!b.broken.has('yun'));
});

test('竖穿截灯时始终看得到两人，破景不能把她的头顶推出画外', () => {
  for (const rate of [30, 60, 120]) {
    const b = practice('deng', 1, 2);
    let high = 0,
      sent = false,
      tracked = 0;
    const frames = rate * 7;
    for (let i = 0; i < frames; i++) {
      if (!sent && b.home && b.home.t > 0.18) {
        sent = true;
        bot.set(0, 1);
        g.key('dash');
      } else if (sent) bot.set(0, 0);
      g.update(1 / rate);
      if (sent && p.y > 120) {
        high = Math.max(high, p.y);
        const [, top] = g.cam.project(g.r, p.x, p.y + 163),
          [, feet] = g.cam.project(g.r, b.x, b.y);
        assert.ok(top <= 0.975 && feet >= 0.105, [rate, p.y, top, feet].join(' '));
        tracked++;
      }
      if (sent && b.broken.has('deng') && p.ground) break;
    }
    assert.ok(tracked > 5 && high > 300 && b.broken.has('deng'), [rate, tracked, high].join(' '));
  }
});

test('借名仍在，红光时给穿行提示，回身白锋才提示出剑', () => {
  for (const m of ['guo', 'lang']) {
    const b = practice(m, 1, 1, false);
    cue(b);
    assert.match(b.duelStatus.cue, /穿/);
    assert.doesNotMatch(b.duelStatus.cue, /格/);
    const tell = () => g.combat.tells.get(b);
    assert(until(() => tell()?.melee && !tell()?.preparing, 6));
    assert.match(b.duelStatus.cue, /格/);
  }
});

test('挑战 · 卷地放过一轮不能磨穿，下一次金缝停得更久，三败不再强制', () => {
  const b = practice('juan');
  b.owedFold = true;
  cue(b);
  const first = b.fold.life;
  assert(until(() => !b.fold, 3));
  b.bladeDamage(1e5);
  assert(b.owedFold && b.hp >= b.maxHp * 0.76 - 1e-6);
  assert(until(() => b.fold, 13));
  assert(b.fold.life > first && b.phase === 1);
  g.tries = 3;
  assert(until(() => !b.fold, 5));
  assert.equal(b.owedFold, false);
});
