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

test('覆印 · 朱印先锁定，追过去不会重置落点，白鹤真正飞回才是破绽', () => {
  for (const hard of [false, true])
    for (const d of [1, -1]) {
      const b = practice('yin', d, 2, true, hard);
      assert(until(() => b.order?.t > 0.58));
      const o = b.order,
        x = o.x,
        hp = b.hp;
      bot.set(-d, 0);
      assert(until(() => o.stage === 'land'));
      bot.set(0, 0);
      assert.equal(o.x, x);
      assert(Math.abs(p.x - x) > 104);
      assert.equal(p.hp, p.maxHp);
      assert(!b.open);
      b.bladeDamage(b.maxHp);
      assert.equal(b.hp, hp);
      assert(until(() => o.crane));
      const q = o.crane;
      assert.equal(q.originMove, 'yin');
      assert.equal(q.x < p.x, d < 0);
      assert(until(() => Math.abs(q.x - p.x) < Math.abs(q.vx) * 0.16 + 32));
      p.f = Math.sign(q.x - p.x);
      g.key('atk');
      assert(until(() => q.back, 0.4));
      assert(!b.open);
      assert(until(() => b.open, 0.8));
      assert.equal(b.broken.size, 0);
      assert.equal(b.answers, 1);
      assert(b.hp < hp);
      assert(!b.order && !g.haz.includes(q));
    }
});

test('归鹤 · 贴近放鹤的手，先从肩上盘出去。中断后不能留伤害或白光', () => {
  const b = practice('yin', 1, 2);
  assert(until(() => b.order?.stage === 'unfold'));
  const o = b.order;
  p.reset(o.source, 0);
  assert(until(() => o.stage === 'bank'));
  const x = o.source;
  assert(until(() => o.crane));
  assert(Math.abs(o.crane.x - x) > 260);
  b.halt();
  b.onBreak();
  assert(!b.order);
  assert(until(() => !g.haz.includes(o.crane), 0.1));
  assert.equal(p.hp, p.maxHp);
});

test('归鹤 · 躲过仍会遇追剑，乱挥只挡下，不能隔空返印', () => {
  const b = practice('yin', -1, 2);
  assert(until(() => b.order?.crane));
  const q = b.order.crane;
  q.onParry({ fine: false }, false);
  assert(!q.back);
  assert(until(() => b.action === 'return' && g.combat.tells.get(b)?.melee, 2));
  assert(!b.open && !b.order && !b.answers);
});

test('云霞 · 先闪红弦，银弦亮起后才能横穿留痕，收刀只破这一幕', () => {
  const b = practice('yun', 1, 2);
  assert(until(() => b.strings?.lit));
  const s = b.strings;
  const x = s.L[1].b[0];
  const pass = () => ({ a: [x - 260, 130], b: [x + 260, 130], hits: new Set() });
  const early = pass();
  b.crossed(early);
  assert.equal(early.str, undefined);
  assert(!s.L.some((q) => q.cut));
  assert(until(() => s.armed));
  const late = pass();
  b.crossed(late);
  assert.equal(late.str, s);
  b.onCut(1, [], false, false, [early]);
  assert(!b.broken.size);
  b.onCut(1, [], false, false, [late]);
  assert.deepEqual([...b.broken], ['yun']);
});

test('戏台 · 挑战首袖只挡，第二次亲自格开才破景，普通仍可一次破景', () => {
  for (const hard of [true, false]) {
    const b = practice('tai', 1, 2, true, hard);
    assert(until(() => b.sleeve?.i === 0));
    b.onParry(p, true);
    if (hard) {
      assert.equal(b.broken.size, 0);
      assert(b.firstSleeve);
      assert(until(() => b.sleeve?.i === 1));
      b.onParry(p, true);
    }
    assert.deepEqual([...b.broken], ['tai']);
  }
});

test('断剑 · 故城的灯在手上灭去，既不抢操作也不改变结局', () => {
  const b = practice('lan', 1, 3);
  b.metT = -1e9;
  b.age3 = b.t;
  b.worn('meet');
  assert.equal(b.met_, 1);
  assert.equal(b.ember.lamp, 0);
  assert(until(() => b.ember?.t > 0.25));
  const q = new Batch(62000);
  b.draw(q);
  assert(q.relics);
  assert(q.d.subarray(0, q.n * STRIDE).every(Number.isFinite));
  assert(p.ctl && !b.over);
  assert(until(() => !b.ember));
});

test('挑战 · 迎穿鹤与跳鹤引出不同旧景。普通按原序，亮弦前不误报可以穿', () => {
  for (const [challenge, avoid, next] of [
    [true, 'cross', 1],
    [true, 'jump', 2],
    [false, 'jump', 0],
  ]) {
    const b = practice('yin', -1, 2, true, challenge);
    assert(until(() => b.order?.stage === 'unfold'));
    assert.equal(b.duelStatus.cue, '等鹤近身');
    assert(until(() => b.order?.crane));
    if (avoid === 'jump') {
      assert(until(() => b.order?.crane.t > 0.26));
      bot.set(0, 0, true);
      g.key('jump');
    } else {
      bot.set(-1, 0);
      g.key('dash');
    }
    assert(until(() => !b.order));
    bot.set(0, 0);
    assert.equal(b.next_, next, avoid);
  }
  const b = practice('yun', 1, 2);
  assert(until(() => b.scene === 'yun'));
  assert(!b.duelStatus.cue.includes('穿'));
  assert(until(() => b.strings));
  assert.equal(b.duelStatus.cue, '先避红弦');
  assert(until(() => b.strings.armed));
  assert.equal(b.duelStatus.cue, '穿弦归鞘');
});

test('临墙破名 · 落字在两扇封场线以内，断剑前各退到看得见手的位置', () => {
  for (const d of [1, -1]) {
    const b = practice('zheng', d, 1, false);
    b.x = b.lock[d === 1 ? 1 : 0] - d * 69;
    p.reset(b.x - d * 36, 0);
    b.unname();
    assert(until(() => b.scriptName));
    assert(b.scriptName.x > b.lock[0] + 95 && b.scriptName.x < b.lock[1] - 95);
    assert(Math.abs(b.scriptName.x - p.x) > 122);
    b.halt();
    b.onBreak();
    b.x = p.x;
    b.ages(3);
    assert(until(() => b.sword, 2));
    assert(Math.abs(b.x - p.x) > 184);
    assert(p.ctl);
  }
});

test('覆印与断剑 · 无法兑现的化蝶不会扣掉整槽，返鹤后的真实反击仍能发动', () => {
  const b = practice('yin', 1, 2, true, false);
  assert(until(() => b.order));
  g.combat.hasButterfly = true;
  g.combat.focus = 100;
  assert.equal(g.combat.request(), false);
  assert.equal(g.combat.focus, 100);
  assert(until(() => b.order?.crane));
  b.order.crane.onParry(p, true);
  assert(until(() => b.open));
  assert(!b.blocksUltimate);
  b.ages(3);
  assert(b.blocksUltimate);
  assert.equal(g.combat.focus, 100);
});
