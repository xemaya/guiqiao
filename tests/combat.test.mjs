import test from 'node:test';
import { existsSync } from 'node:fs';
import { PAINTINGS, FIRST, paintingUrl } from '../src/paintings.js';
import { butterflyClips } from '../src/combat/sound.js';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { dreamOf } from '../src/dreams/index.js';
import { TUNE, progress, skills } from '../src/combat/tuning.js';
import { keepSeam, breathe, ordinary } from '../src/combat/qi.js';
import { placed } from '../src/combat/blade.js';
import { strength } from '../src/combat/butterfly.js';
import { Batch, M, STRIDE } from '../src/batch.js';
import { Input } from '../src/input.js';

const { g, bot, seedWorld, store } = await boot();
const p = g.player,
  c = g.combat;
const dt = 1 / 120;
const { click: sealAt, duration: ultimateEnd } = TUNE.ultimate;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b);

function room(id = 'ding') {
  seedWorld(20261225);
  c.restore({ heavy: id !== 'four' }); // 第二章的树洞里学的
  g.tries = g.slow = g.freeze = g.acc = g.t = 0;
  g.ts = 1;
  g.input.atk = false;
  g.input.h = {};
  bot.set(0, 0);
  bot.play(10200, id);
  g.god = false;
  g.groups = [];
  g.level.boss = null;
  g.level.x0 = 8500;
  g.level.x1 = 13000;
  g.level.plats = [{ x0: 8500, x1: 13000, y: 0, t: 'stone' }];
  g.level.hints = [];
  g.foes = [];
  g.shots = [];
  g.haz = [];
  g.rules = [];
  g.arena = null;
  g.lesson = null;
  g.words.wait = [];
  g.combat.focus = 0;
}
function seconds(s) {
  for (let i = 0; i < Math.round(s * 60); i++) g.update(1 / 60);
}
function dash(x = 1, y = 0) {
  bot.set(x, y);
  g.key('dash');
  seconds(0.15);
  bot.set();
}
function foe(x = p.x + 120, k = 'brute') {
  const e = g.spawn({ k, x, y: 0, f: -1 }, true);
  e.hp = e.maxHp = 1000;
  e.awake = true;
  return e;
}
// 庖丁 has a guard of his own (bosses/guard.js): it stands in for the common one, and what it lets through is `through`, or `worth` once it is open
function cook() {
  room();
  const at = dreamOf('ding').level().boss.at;
  bot.play(at + 100, 'ding');
  g.update(1 / 60);
  const b = g.bossFoe;
  assert.equal(b.hp, b.maxHp);
  b.halt();
  b.onBreak();
  b.st = 'fight';
  b.x = at + 400;
  b.y = 0;
  b.f = -1;
  // The fixture moves the boss out of the intro. Match the pose to its collision box before freezing.
  b.rig.stop();
  b.rig.update(0.001, b.x, b.y, b.f, 'stand');
  p.reset(at + 280, 0);
  p.ctl = true;
  return b;
}
function path(x = p.x + 230, extra = {}) {
  const q = { x, y: 82, len: 220, a: 0, src: { onThread() {} }, ...extra };
  g.rules.push({
    gaps: (out) => out.push(q),
    block() {},
    threaded() {},
    crossed() {},
    step() {},
    sheath() {},
    click() {},
    landed() {},
    fell() {},
    draw() {},
    overlay() {},
  });
  return q;
}

test('普通 K 每次仅耗 25，第四穿能出，第五穿不留痕、不移动、不变无敌', () => {
  room();
  for (const value of [75, 50, 25, 0]) {
    dash();
    close(p.mp, value);
  }
  assert.equal(p.dashN, 4);
  assert.equal(p.seams.length, 4);
  assert.equal(p.wings, 0);
  const before = [p.x, p.y, p.st, p.inv, p.dashN, p.seams.length];
  assert.equal(p.startDash(1, 0), false);
  assert.deepEqual([p.x, p.y, p.st, p.inv, p.dashN, p.seams.length], before);
  assert.equal(p.canDash, false);
  assert(p.qiWarning > 0);
});

test('恢复以世界时间计算。战中约 1.59 秒回第一穿，跑图约 0.95 秒', () => {
  for (const combat of [true, false]) {
    room();
    if (combat) foe();
    p.mp = 0;
    p.breathDelay = TUNE.breathDelay;
    const duration = TUNE.breathDelay + TUNE.dash / (combat ? TUNE.regen : TUNE.travelRegen);
    for (let t = 0; t + dt < duration - 0.001; t += dt) breathe(p, dt);
    assert(!p.canDash);
    breathe(p, dt * 2);
    assert(p.canDash);
    breathe(p, 30);
    assert.equal(p.mp, p.maxMp);
  }
});

test('归鞘、空鞘、回蝶、暂停、对白、失控不直接返气', () => {
  room();
  dash();
  g.key('sheath');
  seconds(0.1);
  assert(g.seq);
  close(p.mp, 75);
  p.gain(4);
  close(p.mp, 75);
  seconds(0.16);
  close(p.mp, 75);
  room();
  p.mp = 0;
  p.emptySheath();
  close(p.mp, 0);
  g.mode = 'pause';
  breathe(p, 3);
  g.mode = 'play';
  g.talk.on = true;
  breathe(p, 3);
  g.talk.on = false;
  p.ctl = false;
  breathe(p, 3);
  assert(!p.startDash(1, 0));
  close(p.mp, 0);
  p.ctl = true;
  p.dead = true;
  assert(!p.startDash(1, 0));
  close(p.mp, 0);
  p.dead = false;
});

test('四蝶只表示挂痕余量。提升上限后第五穿替换最早普通痕，保留结构痕', () => {
  room();
  c.setRanks({ breath: 3 });
  const held = { t: 0, a: [10000, 82], b: [10001, 82], gap: { bearing: true }, free: 1, hits: new Set() };
  p.seams.push(held);
  dash();
  const first = p.seams.at(-1);
  for (let i = 0; i < 3; i++) dash();
  assert.equal(p.wings, 0);
  assert(p.canDash);
  dash(-1);
  assert.equal(p.dashN, 5);
  close(p.mp, 5);
  assert.equal(p.seams.filter(ordinary).length, 4);
  assert(p.seams.includes(held) && !p.seams.includes(first));
});

test('承重断口不花气也不超时，普通痕到期独立退去，手动收鞘会断', () => {
  room();
  p.mp = 0;
  const q = path(undefined, { bearing: true });
  assert(p.startDash(1, 0));
  close(p.mp, 0); // Check at dispatch, before out-of-combat regeneration resumes.
  p.dashStep(1);
  assert.equal(p.seams[0].gap, q);
  p.freeSeam(p.x, 82, p.x + 60, 82, []);
  seconds(10);
  assert.equal(p.seams.length, 1);
  assert.equal(p.seams[0].gap, q);
  g.key('sheath');
  seconds(1);
  assert.equal(p.seams.length, 0);
});

test('战斗弱点用气，最后一穿无气可用，重试不重复发放断柱成长', () => {
  room();
  const q = path();
  p.mp = 0;
  assert(!p.startDash(1, 0));
  assert(c.armPillar(2, q));
  dash();
  assert.equal(p.seams.at(-1).gap, q);
  g.sheath();
  seconds(0.8);
  assert.equal(c.record.pillars, 0);
  assert(c.armed);
  p.reset(10200, 0);
  p.mp = 0;
  dash();
  g.key('sheath');
  seconds(0.8);
  assert.equal(c.record.pillars, 2);
  close(c.cutScale, 1.05);
  assert(!c.armPillar(2, q));
  assert(!c.armPillar(7, q));
  c.restore({ pillars: 63 });
  close(c.cutScale, 1.3);
});

test('迎红只退当前一次，白招闪避、背身逃离、可返弹体都不给金痕', () => {
  for (const [red, dir, projectile, reward] of [
    [true, -1, false, true],
    [false, -1, false, false],
    [true, 1, false, false],
    [true, -1, true, false],
  ]) {
    room();
    const e = foe();
    p.mp = 25;
    assert(p.startDash(1, 0));
    assert.equal(p.hurt(25, dir, e, red, projectile), 'pass');
    p.hurt(25, dir, e, red, projectile);
    close(p.mp, reward ? 25 : 0);
    assert.equal(!!p.goldDash, reward);
    p.dashStep(1);
    assert.equal(!!p.seams[0].gold, reward);
    close(p.hp, 100);
  }
});

test('穿后宽限只点亮刚才那道痕，不把金痕串给下一穿', () => {
  room();
  assert(p.startDash(1, 0));
  p.dashStep(1);
  const e = foe();
  p.hurt(10, -1, e, true);
  assert.equal(p.seams[0].gold, true);
  assert.equal(p.mp, 100);
  assert(p.startDash(-1, 0));
  p.dashStep(1);
  assert.equal(!!p.seams[1].gold, false);
  close(p.mp, 75);
});

test('提前出手只算普通格，新按 J 命中精格。红光无法格挡', () => {
  for (const [t, gain] of [
    [0.04, TUNE.precise],
    [0.15, TUNE.parry],
  ]) {
    room();
    const e = foe();
    p.mp = 0;
    p.press('atk');
    p.attack(0, 0);
    p.t = t;
    assert.equal(p.hurt(10, -1, e, false), 'foil');
    close(p.mp, gain);
  }
  room();
  p.press('atk');
  p.attack(0, 0);
  assert.equal(p.hurt(10, -1, foe(), true), 'hit');
  close(p.hp, 90);
});

test('斩回箭一次返气，连发同一时刻只给一次，普攻空挥无奖励', () => {
  room();
  const e = foe(p.x + 360);
  p.mp = 0;
  p.press('atk');
  p.attack(0, 0);
  p.t = 0.07;
  p.hitScan(p.atk);
  close(p.mp, 0);
  for (let i = 0; i < 2; i++) {
    g.shoot(p.x + 85, p.cy, Math.PI, 800, 10, e);
    const s = g.shots.at(-1);
    g.blows.arrow(s, dt);
    assert(s.back);
  }
  close(p.mp, TUNE.reflect);
});

test('一刀扫到三人只回一次气，格盾拒伤时不会回气', () => {
  room();
  p.mp = 0;
  const targets = [foe(), foe(), foe()];
  p.press('atk');
  p.attack(0, 0);
  p.hitScan(p.atk);
  assert.equal(p.atk.hits.size, 3);
  close(p.mp, TUNE.strike);
  for (const e of targets) e.onHit = () => false;
  p.to('idle');
  p.press('atk');
  p.attack(0, 0);
  p.hitScan(p.atk);
  close(p.mp, TUNE.strike);
});

test('第二章下方向加 J 松手和蓄满两档，第一章不提前开放，按住普通 J 仍四连', () => {
  room('four');
  bot.set(0, -1);
  g.input.atk = true;
  g.key('atk');
  seconds(0.1);
  assert.equal(p.atk.n, 'a1');
  room();
  bot.set(0, -1);
  g.key('atk');
  seconds(0.16);
  assert(p.atk.committed && !p.atk.charged);
  room();
  bot.set(0, -1);
  g.input.atk = true;
  g.key('atk');
  seconds(0.52);
  assert(p.atk.committed && p.atk.charged);
  seconds(0.9);
  assert(!p.atk);
  room();
  g.input.atk = true;
  g.key('atk');
  seconds(0.73);
  assert.equal(p.atk.n, 'a4');
  assert(!p.atk.committed);
});

test('蓄势时 K 能取消，气不足拒绝 K 时不吞正在蓄的刀', () => {
  for (const mp of [100, 0]) {
    room();
    p.mp = mp;
    bot.set(0, -1);
    g.input.atk = true;
    g.key('atk');
    seconds(0.12);
    assert(p.atk.charging);
    bot.set(1, 0);
    g.key('dash');
    seconds(0.05);
    assert.equal(p.dashing, !!mp);
    if (!mp) assert(p.atk.charging);
  }
});

test('四连累计 24% 破刃，破刃奖励仅属于一记蓄满的主动重击', () => {
  const b = cook();
  for (const n of ['a1', 'a2', 'a3', 'a4']) b.onHit({ dmg: 1, dir: 1, from: p, move: n, heavy: n === 'a4' });
  close(b.poise / b.need, 0.24 * b.through ** 2);
  b.stagger();
  for (const a of [
    { move: 'a4', heavy: 1 },
    { move: 'slam', heavy: 1 },
    { move: 'reflect', heavy: 1, reflected: true },
    { move: 'charged', committed: true, charged: false },
  ]) {
    b.onHit({ ...a, dmg: 10, dir: 1, from: p });
    assert(b.payoff);
  }
  const a = { dmg: 78, dir: 1, from: p, move: 'charged', committed: true, charged: true };
  const old = b.hp;
  b.onHit(a);
  assert(!b.payoff);
  close(old - b.hp, (78 * b.G.worth + TUNE.breakBonus) * 1.35);
  const next = b.hp;
  // A second stroke, not a second hit box belonging to the first stroke.
  b.onHit({ ...a });
  close(next - b.hp, 78 * b.G.worth * 1.35);
});

test('同路折返不算交痕，红穿、穿弱点与交叉成界分别有效', () => {
  const a = { a: [0, 0], b: [1, 0] },
    e = {};
  assert(!placed([a, { a: a.b, b: a.a }], e, 0, true));
  assert(placed([a, { a: [0, 0], b: [0, 2] }], e, 0, true));
  assert(placed([a], e, 1, false));
  assert(placed([{ ...a, gap: { src: e } }], e, 0, false));
});

test('庖丁临时石柱可由完整重击推倒，普通第四刀与永久解谜石不触发', () => {
  const b = cook();
  const stones = g.rules.find((r) => r.raise);
  const p0 = { k: 'wall', n: 'pier', x: p.x + 90, y: -20, w: 84, h: 520, gap: [0, 106, 0] };
  const far = stones.raise({ ...p0, x: p.x + 200, temp: 8 }),
    temp = stones.raise({ ...p0, temp: 8 }),
    fixed = stones.raise(p0);
  p.combo = 3;
  p.comboT = 1;
  p.attack(0, 0);
  p.hitScan(p.atk);
  assert(!temp.open);
  p.beginCharge();
  p.t = TUNE.chargeFull;
  p.heavy();
  p.hitScan(p.atk);
  p.hitScan(p.atk); // the same attack is active for several physics ticks
  assert(temp.open && !fixed.open && !far.open);
  assert(!b.over);
});

test('HP 和气使用独立的绝对等级，重复应用不回血，不靠读档叠加', () => {
  room();
  g.flow.store();
  p.hp = 60;
  p.mp = 36;
  c.setRanks({ vitality: 2, breath: 3 });
  assert.deepEqual([p.hp, p.maxHp, p.mp, p.maxMp], [80, 120, 66, 130]);
  c.setRanks({ vitality: 2, breath: 3 });
  assert.deepEqual([p.hp, p.maxHp, p.mp, p.maxMp], [80, 120, 66, 130]);
  const saved = JSON.parse(store['guiqiao.v1']);
  assert.deepEqual([saved.combat.vitality, saved.combat.breath], [2, 3]);
  g.flow.wake();
  assert.deepEqual([p.hp, p.maxHp, p.mp, p.maxMp], [120, 120, 130, 130]);
  g.save.game = saved;
  g.flow.start('go');
  assert.deepEqual([p.maxWings, p.maxHp, p.maxMp], [4, 120, 130]);
  g.flow.start('new');
  assert.deepEqual([p.maxWings, p.maxHp, p.maxMp], [4, 100, 100]);
});

test('旧版无气存档和错误字段不会带入无限上限或已断柱子', () => {
  room();
  g.save.game = { id: 'four', x: 100, y: 0, stat: {}, wings: 11, learnt: 1 };
  g.flow.start('go');
  assert.deepEqual([p.maxWings, p.maxMp, p.maxHp, p.mp], [4, 100, 100, 100]);
  const record = progress({ pillars: -1, breath: Infinity, vitality: -20, heavy: 1 });
  assert.deepEqual(record, progress());
  assert.equal(progress({ breath: 999 }).breath, 6);
  assert.equal(skills({ id: 'ding', chapter: 2 }, record).heavy, false);
  assert.equal(skills({ id: 'kun', chapter: 5 }, record).butterfly, false);
  assert(c.unlock('heavy'));
  assert(!c.unlock('heavy'));
  assert(c.unlock('butterfly'));
  assert(!c.unlock('other'));
});

test('化蝶笔触和音效都能随游戏载入，不挤占标题首屏', () => {
  for (const key of ['blade_ink', 'break_ink']) {
    assert(PAINTINGS.includes(key));
    assert(!FIRST.includes(key));
    assert(existsSync(new URL('../' + paintingUrl(key), import.meta.url)));
  }
  for (const cue of butterflyClips) assert(existsSync(new URL('../assets/sfx/' + cue + '.wav', import.meta.url)), cue);
});

test('化蝶未解锁、无目标、对白、首领收尾、承重或断柱中按 U 不消耗', () => {
  room();
  c.focus = 100;
  assert(!c.activate());
  c.unlock('butterfly');
  assert(!c.activate());
  assert.equal(c.focus, 100);
  const b = cook();
  c.unlock('butterfly');
  c.focus = 100;
  g.talk.on = true;
  assert(!c.activate());
  g.talk.on = false;
  b.parting = true;
  assert(!c.activate());
  b.parting = false;
  p.seams.push({ gap: { bearing: true } });
  assert(!c.activate());
  p.seams = [];
  assert(c.armPillar(5, { src: b }));
  assert(!c.activate());
  assert.equal(c.focus, 100);
});

test('单按 U 自动三穿。无控制指令也能打完，归鞘前不结算，K/L 不会抢断或排队', () => {
  const b = cook();
  c.unlock('butterfly');
  c.focus = 100;
  p.mp = 12;
  const start = [p.x, p.y];
  g.key('ult');
  const move = c.ultimate;
  assert(move && move.trails.length === 3);
  assert.equal(c.focus, 0);
  for (let i = 0; i < Math.round(sealAt * 60) - 1; i++) {
    if (i % 4 === 0) for (const k of ['dash', 'sheath', 'jump', 'atk', 'ult', 'drink']) g.key(k);
    g.update(1 / 60);
    if (i % 6 === 0) g.render(1 / 60);
    assert.equal(b.hp, b.maxHp);
    assert.equal(p.dashN, 0);
    close(p.mp, 12);
  }
  assert.equal(move.cuts, 3);
  assert.equal(move.hit, false);
  g.update(1 / 60);
  g.render(1 / 60);
  assert(move.hit);
  close(b.hp, b.maxHp * 0.96);
  close(b.poise, b.need * 0.4);
  move.resolve();
  close(b.hp, b.maxHp * 0.96);
  seconds(ultimateEnd - sealAt);
  assert.equal(c.ultimate, null);
  assert(move.crossed && p.x > b.x && start[0] < b.x);
  assert.deepEqual([p.x, p.y], [move.exit[0], start[1]]);
  assert.equal(p.dashN, 0);
  assert(!g.seq);
  assert.equal(p.flask, p.flaskMax);
  assert.equal(g.v.ink, 0);
  assert.equal(g.v.dark, 0);
  assert.equal(g.v.sat, 1);
});

test('手动触发大招后地面、近身和空中目标都被同一道刀痕来回穿过，暂停不会偷跑', () => {
  for (const [dx, dy] of [
    [100, 0],
    [0, 0],
    [-180, 80],
    [420, 300],
    [6, 320],
    [0, 360],
    [-720, 140],
    [-350, 10],
  ]) {
    const b = cook();
    b.x = p.x + dx;
    b.y = p.y + dy;
    c.unlock('butterfly');
    c.focus = 100;
    g.key('ult');
    const u = c.ultimate;
    assert(u);
    assert.equal(strength(u.trails, b), 1);
    for (const line of u.trails) assert.equal(strength([line], b), 0.5, '三道刀痕都要穿过锁定目标');
    seconds(0.4);
    const time = u.t;
    g.mode = 'pause';
    for (let i = 0; i < 4; i++) g.tick(1 / 60);
    assert.equal(u.t, time);
    g.mode = 'play';
    seconds(ultimateEnd - 0.4);
    assert.equal(c.ultimate, null);
    assert.equal(u.power, 1);
    assert(Number.isFinite(g.cam.x + g.cam.y + g.cam.zoom + g.cam.roll));
  }
});

test('两轻一重。一条直线连续往、返、往，三击之间真正停住', () => {
  cook();
  c.unlock('butterfly');
  c.focus = 100;
  const audio = [];
  const prior = c.audio.play;
  try {
    c.audio.play = (name, i = 0) => audio.push(name + i);
    g.key('ult');
    const u = c.ultimate;
    assert.equal(u.trails.length, 3);
    assert.deepEqual([...u.at(0)], [p.x, p.cy]);
    const [one, two, three] = u.trails;
    for (const s of u.trails) {
      close(s.a[1], u.centre[1]);
      close(s.b[1], u.centre[1]);
    }
    assert.deepEqual(one.a, two.b);
    assert.deepEqual(one.b, two.a);
    assert.deepEqual(three.a, one.a);
    assert.deepEqual(three.b, one.b);
    assert(one.a[0] < one.b[0] && two.b[0] < two.a[0]);
    assert.equal(strength([one, one], u.target), 0.5);
    assert.equal(strength([one, two], u.target), 1);
    assert(two.start - one.end >= 0.18 && three.start - two.end >= 0.4);
    close(one.end - one.start, 0.13);
    close(two.end - two.start, 0.13);
    close(three.end - three.start, 0.1);
    close(TUNE.ultimate.turn - one.end, 0.45);
    close(TUNE.ultimate.charge - two.end, 0.28);
    for (let i = 0; i < 27; i++) assert.deepEqual([...u.at(one.end + 0.005 + i / 60)], [...one.b]);
    for (let i = 0; i < 17; i++) assert.deepEqual([...u.at(two.end + 0.005 + i / 60)], [...two.b]);
    assert.deepEqual([...u.at(TUNE.ultimate.charge + 0.19)], [...u.at(three.start - 0.08)]);
    for (const line of u.trails) {
      const { start, end, at, a, b } = line;
      assert.ok(end - start <= 0.14 && end - start >= 0.09);
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const progress = (t) => Math.hypot(u.at(t)[0] - a[0], u.at(t)[1] - a[1]) / length;
      close(progress(start), 0);
      close(progress(end), 1);
      close(u.at(at)[0], u.centre[0]);
      close(u.at(at)[1], u.centre[1]);
      assert.ok((progress(at + 0.01) - progress(at - 0.01)) / 0.02 > 1.1 / (end - start));
      let prev = 0;
      for (let t = start; t <= end; t += 1 / 240) {
        const current = progress(t);
        assert.ok(current >= prev - 1e-6 && current <= 1.000001);
        prev = current;
      }
      for (const v of [start, end]) {
        const [x, y] = u.at(v - 0.00001),
          [x1, y1] = u.at(v + 0.00001);
        assert.ok(Math.hypot(x - x1, y - y1) < 0.08);
      }
    }
    const final = u.trails.at(-1);
    assert.deepEqual([...u.at(sealAt)], [...final.b]);
    seconds(1.12);
    assert.equal(u.cuts, 2);
    assert.equal(u.hit, false);
    seconds(ultimateEnd - 1.12);
    assert.equal(u.cuts, 3);
    assert.deepEqual(audio, ['slice0', 'slice1', 'wing0', 'gust0', 'latch0', 'seal0']);
  } finally {
    c.audio.play = prior;
  }
});

// A collider check alone would miss the floating dash and the drop on braking.
// Read the lower edge of the opaque character mesh, excluding afterimages.
function checkFooting(u, mesh) {
  mesh.reset();
  g.r.back.reset();
  u.draw(mesh);
  let foot = Infinity;
  for (let j = 0; j < mesh.n * STRIDE; j += STRIDE) {
    if (mesh.d[j + 9] > 0.5) foot = Math.min(foot, mesh.d[j + 1]);
  }
  assert(Math.abs(foot - p.y) < 7, '足点偏离地面，时刻 ' + u.t + '，高度 ' + foot);
}

test('化蝶两轻贴地长穿，左右起手都稳住双脚，重穿保留原有安全收刀距离', () => {
  const mesh = new Batch(16000);
  for (const face of [1, -1]) {
    const b = cook();
    p.reset(b.x - face * 373, 0);
    g.cam.cut(p.x);
    p.ctl = true;
    c.unlock('butterfly');
    c.focus = 100;
    g.key('ult');
    const u = c.ultimate;
    const [out, back] = u.trails;
    close(out.a[0], p.x);
    close((out.b[0] - b.x) * face, TUNE.ultimate.reach);
    assert((out.b[0] - out.a[0]) * face > 760);
    assert.deepEqual(back.b, out.a);
    assert.deepEqual(back.a, out.b);
    close((u.exit[0] - b.x) * face, 246);
    const floor = g.cam.y;
    const wingFrame = Math.round(u.trails[2].start * 60);
    for (let frame = 1; frame < wingFrame; frame++) {
      g.update(1 / 60);
      if (u.t < TUNE.ultimate.charge) close(g.cam.y, floor);
      const [x, y] = u.at(u.t);
      close(y, p.cy);
      if (u.t < out.start) close(x, p.x);
      checkFooting(u, mesh);
    }
    seconds(ultimateEnd - u.t);
    close(p.x, u.exit[0]);
    close(p.y, 0);
  }
});

test('化蝶以蝶的出刀高度为准，极矮或悬空目标只改变刀气，脚底不追目标', () => {
  const mesh = new Batch(16000);
  for (const [h, y] of [
    [420, 0],
    [246, 0],
    [106, 0],
    [82, 0],
    [46, 0],
    [110, 240],
    [165, -120],
  ]) {
    const b = cook();
    b.h = h;
    b.y = y;
    c.unlock('butterfly');
    c.focus = 100;
    g.key('ult');
    const u = c.ultimate;
    const cut = u.centre[1];
    if (y <= p.cy && y + h >= p.cy) close(cut, p.cy);
    else assert(cut > y && cut < y + h);
    close(u.brace[1], p.cy);
    close(b.x - u.trails[0].a[0], TUNE.ultimate.minApproach);
    close(u.trails[0].b[0] - b.x, TUNE.ultimate.reach);
    for (const s of u.trails) {
      close(s.a[1], cut);
      close(s.b[1], cut);
    }
    assert.equal(strength(u.trails, b), 1);
    for (const t of [0.21, 0.29, 0.81, 0.92, 1, 1.35]) {
      u.step(t - u.t);
      checkFooting(u, mesh);
    }
    u.step(ultimateEnd - u.t);
    assert.equal(u.power, 1);
  }
});

test('化蝶两次过身后人物和镜头各有清晰的停顿，再开始下一拍', () => {
  cook();
  c.unlock('butterfly');
  c.focus = 100;
  g.key('ult');
  const u = c.ultimate;
  const camera = () => [g.cam.x, g.cam.y, g.cam.roll, g.cam.zoom];
  const holds = [[], []];
  for (let i = 1; i <= Math.round(ultimateEnd * 60); i++) {
    g.update(1 / 60);
    const k = i >= 17 && i <= 43 ? 0 : i >= 59 && i <= 75 ? 1 : -1;
    if (k < 0) continue;
    assert.equal(u.cuts, k + 1);
    const pose = [...u.at(u.t), ...camera()];
    if (holds[k].length) assert.deepEqual(pose, holds[k][0]);
    holds[k].push(pose);
  }
  assert.deepEqual(
    holds.map((h) => h.length),
    [27, 17],
  );
  assert.equal(c.ultimate, null);
});

test('化蝶先定五帧白线，第六帧才归鞘、裁裂和扣血，回彩后仍有反应', () => {
  const foe = cook(),
    pos = [foe.x, foe.y],
    start = g.t;
  c.unlock('butterfly');
  c.focus = 100;
  g.key('ult');
  const u = c.ultimate,
    b = new Batch(16000);
  const { paper, hold } = TUNE.ultimate;
  close(hold, 5 / 60);
  close(paper + hold, sealAt);
  seconds(paper - 1 / 60);
  assert.equal(g.v.ink, 0);
  let fixed;
  for (let i = 0; i < 5; i++) {
    g.update(1 / 60);
    g.render(1 / 60);
    close(g.t, start);
    close(u.displayTime, paper);
    assert.equal(u.hit, false);
    assert.equal(foe.hp, foe.maxHp);
    assert.equal(g.v.ink, 1);
    assert.equal(g.v.paper, 1);
    assert.deepEqual([foe.x, foe.y], pos);
    const view = [g.cam.x, g.cam.y, g.cam.zoom, g.cam.roll, g.player.rig.mt];
    if (i === 0) fixed = view;
    assert.deepEqual(view, fixed);
    assert.equal(u.wake, null);
    assert.equal(g.snd.ducked, false);
  }
  g.update(1 / 60);
  g.render(1 / 60);
  assert.equal(u.hit, true);
  close(u.t, sealAt);
  close(foe.hp, foe.maxHp * 0.96);
  assert.equal(g.freeze, 0);
  assert.equal(u.view.cracks.data.length, 2);
  const fracture = u.view.cracks;
  g.update(1 / 60);
  g.render(1 / 60);
  assert.equal(u.view.cracks, fracture);
  assert(u.wake && u.wake[2] > 0);
  seconds(14 / 60);
  assert.equal(g.v.ink, 0);
  assert.equal(g.v.paper, 0);
  foe.draw(b);
  const before = b.d.slice(0, b.n * STRIDE);
  u.view.recoil(b, foe, 0);
  let feet = 0,
    head = 0;
  for (let j = 0; j < before.length; j += STRIDE) {
    const y = before[j + 1] - foe.y,
      dx = b.d[j] - before[j];
    if (y < 18) feet = Math.max(feet, dx);
    if (y > foe.h * 0.7) head = Math.max(head, dx);
  }
  assert(feet > 20 && head > feet + 25, '回彩后脚底还在滑退，肩背应比脚下后仰更多');
  assert.deepEqual([foe.x, foe.y], pos);
  seconds(ultimateEnd - sealAt - 0.25);
  assert.equal(c.ultimate, null);
  assert.equal(g.v.ink, 0);
});

test('三次接触都有白闪、微颤和短暂钉住，画面停住时生命与碰撞保持不变', () => {
  const e = cook(),
    pos = [e.x, e.y];
  c.unlock('butterfly');
  c.focus = 100;
  g.key('ult');
  const u = c.ultimate,
    b = new Batch(16000);
  for (const s of u.trails) {
    u.step(s.at - u.t);
    b.reset();
    e.draw(b);
    const orig = b.d.slice(0, b.n * STRIDE);
    u.view.recoil(b, e, 0);
    assert.ok(orig.some((v, i) => i % STRIDE === 11 && b.d[i] > v + 0.23));
    assert.ok(orig.some((v, i) => i % STRIDE === 0 && Math.abs(b.d[i] - v) > 1.5));
    assert.equal(e.hp, e.maxHp);
    assert.deepEqual([e.x, e.y], pos);
    const x = b.d.slice(0, b.n * STRIDE);
    u.step(1 / 60);
    b.reset();
    e.draw(b);
    u.view.recoil(b, e, 0);
    assert(x.some((v, i) => i % STRIDE === 0 && Math.abs(b.d[i] - v) > 3));
  }
  u.step(ultimateEnd - u.t);
});

test('化蝶只在同段安全擂台落到敌后。悬崖、石墙、承重机关和离地时都保住原位', () => {
  const cases = [
    [
      '左侧敌人',
      (b) => {
        b.x = p.x - 205;
      },
      true,
    ],
    ['右侧敌人', () => {}, true],
    [
      '墙边',
      (b) => {
        g.arena.lock = [p.x - 300, b.x + 100];
      },
    ],
    [
      '离地',
      () => {
        p.ground = false;
        p.y = 175;
      },
    ],
    [
      '分段平台',
      (b) => {
        g.level.plats = [
          { x0: 11000, x1: b.x + 35, y: 0 },
          { x0: b.x + 85, x1: 13000, y: 0 },
        ];
      },
    ],
    [
      '障碍',
      () => {
        g.rules.push({ block: () => ({ x: 11980 }) });
      },
    ],
    [
      '有机关痕',
      () => {
        p.seams = [{ gap: {}, hits: new Set() }];
      },
    ],
    [
      '危险区域',
      (b) => {
        g.haz = [{ x: b.x + 246, w: 118 }];
      },
    ],
    [
      '飞箭',
      (b) => {
        g.shots = [{ x: b.x + 246 }];
      },
    ],
    [
      '非战斗擂台',
      () => {
        g.arena = null;
      },
    ],
  ];
  for (const [label, arrange, allowed = false] of cases) {
    const b = cook();
    arrange(b);
    const start = [p.x, p.y];
    c.unlock('butterfly');
    c.focus = 100;
    g.key('ult');
    const u = c.ultimate;
    assert.equal(u.crossed, allowed, label);
    seconds(sealAt);
    assert.deepEqual([p.x, p.y], start, label);
    seconds(ultimateEnd - sealAt);
    if (allowed) assert.ok((p.x - b.x) * (start[0] - b.x) < 0, label);
    else assert.deepEqual([p.x, p.y], start, label);
    assert.equal(p.dashN, 0);
    assert.equal(p.mp, 100);
  }
});

test('化蝶收招后每只散蝶和光晕均有有效透明度，直至散尽', () => {
  cook();
  c.unlock('butterfly');
  c.focus = 100;
  g.fx.clear();
  g.key('ult');
  seconds(ultimateEnd);
  assert.equal(c.ultimate, null);
  assert.equal(g.fx.flies.length, 16);
  const quad = new Batch(15000);
  for (let f = 0; f < 90; f++) {
    quad.reset();
    g.fx.draw(quad);
    let wings = 0,
      lights = 0;
    for (let i = 0; i < quad.n * STRIDE; i += STRIDE) {
      const mat = quad.d[i + 10];
      if (mat === M.FLY) wings++;
      if (mat === M.DISC) lights++;
      assert.ok(Number.isFinite(quad.d[i + 9]), '顶点缺少透明度，材质 ' + mat + '，收招后第 ' + f + ' 帧');
    }
    if (!f) {
      assert.equal(wings, 16 * 6);
      assert.ok(lights >= 16 * 6);
    }
    g.update(1 / 60);
  }
  assert.equal(g.fx.flies.length, 0);
});

test('破刃化蝶最多削一成，跨阶段处只到前一线，保住最后一击', () => {
  const b = cook();
  b.stagger();
  const remain = b.stunT;
  c.unlock('butterfly');
  c.focus = 100;
  assert(c.activate());
  seconds(sealAt + 0.18);
  close(b.hp, b.maxHp * 0.9);
  close(b.stunT, remain);
  b.hp = b.maxHp * b.turns[0] + 14;
  b.onButterfly(1);
  close(b.hp, b.maxHp * b.turns[0] + 1);
  b.phase = 3;
  b.hp = 90;
  b.stagger(); // this phase has its own opening and life floor
  b.onButterfly(1);
  close(b.hp, 1);
  assert(!b.over);
});

test('多部位同属一个首领只结一次，命中多个普通目标各结一次', () => {
  const b = cook();
  const part = { boss: true, d: b, awake: true, x: b.x + 1, cy: b.cy, y: 0, w: 44, h: 200 };
  g.foes.push(part);
  const e1 = foe(b.x + 14),
    e2 = foe(b.x - 40),
    far = foe(b.x + 360),
    outside = foe(b.x + 530);
  const got = [];
  for (const e of [e1, e2, far, outside])
    e.onHit = (v) => {
      assert(v.move === 'butterfly' && !v.committed);
      got.push(e);
      return true;
    };
  c.unlock('butterfly');
  c.focus = 100;
  g.key('ult');
  seconds(sealAt - 1 / 60);
  assert.equal(got.length, 0);
  seconds(5 / 60);
  close(b.hp, b.maxHp * 0.96);
  assert.equal(got.length, 3);
  assert(got.includes(e1) && got.includes(e2) && got.includes(far));
  assert(!got.includes(outside));
});

test('远距离发动化蝶，越过普通锁定距离的刀尾仍能命中同场敌人', () => {
  const b = cook();
  p.reset(b.x - 610, 0);
  p.ctl = true;
  const tail = foe(b.x + 360, 'hook');
  const beyond = foe(b.x + 520, 'hook');
  const asleep = foe(b.x + 350, 'hook');
  asleep.awake = false;
  const outsideArena = foe(b.x + 405, 'hook');
  g.arena.lock[1] = b.x + 385;
  c.unlock('butterfly');
  c.focus = 100;
  assert(!g.targets().includes(tail));
  g.key('ult');
  const u = c.ultimate;
  assert.equal(u.target, b);
  assert.equal(strength(u.trails, tail), 1);
  seconds(sealAt - 1 / 60);
  assert.equal(tail.hp, 1000);
  g.update(1 / 60);
  assert.equal(tail.hp, 1000 - TUNE.ultimate.normal);
  assert.equal(beyond.hp, 1000);
  assert.equal(asleep.hp, 1000);
  assert.equal(outsideArena.hp, 1000);
  assert.equal(u.struck.size, 2);
});

test('化蝶定住换姿中的敌人时不把上一帧残影留在画面上', () => {
  const b = cook();
  const hook = foe(b.x - 210, 'hook');
  hook.rig.update(1 / 60, hook.x, hook.y, -1, 'walk0');
  assert(hook.rig.oldT > 0);
  const state = [hook.rig.fr, hook.rig.t, hook.x, hook.y, hook.hp];
  c.unlock('butterfly');
  c.focus = 100;
  g.key('ult');
  seconds(0.5);
  const mesh = new Batch(16000);
  hook.draw(mesh);
  let fades = 0;
  for (let j = 0; j < mesh.n * STRIDE; j += STRIDE) {
    if (mesh.d[j + 10] >= 16 && mesh.d[j + 9] < 1) fades++;
  }
  assert.equal(fades, 0);
  assert.deepEqual([hook.rig.fr, hook.rig.t, hook.x, hook.y, hook.hp], state);
});

test('化蝶不进机关回调，不自动收起机关痕，重开不遗留镜头或蓄力', () => {
  const b = cook();
  c.unlock('butterfly');
  c.focus = 100;
  const q = path();
  let clicks = 0;
  g.rules.at(-1).click = () => {
    clicks++;
  };
  const protectedLine = { gap: q, a: [p.x, 82], b: [b.x, 82], free: 1, hits: new Set(), t: 0, sd: 0, ph: 0 };
  p.seams = [protectedLine];
  g.key('ult');
  seconds(sealAt + 0.22);
  assert(p.seams.includes(protectedLine));
  assert.equal(clicks, 0);
  g.load('four');
  assert(!c.ultimate && !p.atk);
  assert.equal(g.cam.zoom, 1);
  assert.equal(g.v.ink, 0);
  assert.equal(g.v.sat, 1);
});

test('手柄按下右摇杆只触发一次，B 和 RT 仍为普通穿行', () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  const hits = [],
    input = new Input((k) => hits.push(k));
  const original = navigator.getGamepads;
  navigator.getGamepads = () => [{ axes: [0, 0], buttons, connected: true }];
  try {
    for (const idx of [11, 1, 7]) {
      buttons[idx].pressed = true;
      input.poll();
      input.poll();
      buttons[idx].pressed = false;
      input.poll();
    }
    assert.deepEqual(hits, ['ult', 'dash', 'dash']);
  } finally {
    navigator.getGamepads = original;
  }
});

test('一轮只有九道痕时，新增第四刀也不会把承重痕提前挤走', () => {
  room();
  const seam = { gap: { bearing: true }, free: 1 };
  p.seams.push(seam);
  for (let i = 0; i < 15; i++) keepSeam(p, { free: 1 });
  assert.equal(p.seams.length, 9);
  assert.ok(p.seams.includes(seam));
});

test('在 K 尾段按 U 不打断穿行，失败和暂停时不会留下待发大招', () => {
  cook();
  c.unlock('butterfly');
  c.focus = 100;
  g.key('dash');
  seconds(0.05);
  assert(p.dashing);
  g.key('ult');
  assert(!c.ultimate && c.queued > 0);
  seconds(0.15);
  assert(c.ultimate);
  assert.equal(p.mp, 75);
  assert.equal(p.dashN, 1);
  g.load('four');
  assert.equal(g.snd.ducked, false);
  assert.equal(c.queued, 0);
  room();
  c.unlock('butterfly');
  c.focus = 100;
  g.key('dash');
  seconds(0.05);
  g.key('ult');
  g.flow.pause();
  assert.equal(c.queued, 0);
  assert.equal(c.focus, 100);
  g.mode = 'play';
  g.menu.close();
});

test('灯是探索接力。一次 K 只退一次，战斗中灯不吸走瞄准也不回气', () => {
  room();
  bot.play(null, 'four');
  const lamp = g.foes.find((e) => e.lamp && e.constructor.name === 'Lamp');
  assert(lamp);
  g.foes = [lamp];
  g.arena = null;
  g.groups = [];
  p.mp = 50;
  assert(p.startDash(1, 0));
  assert.equal(p.mp, 25);
  lamp.onPass(p);
  lamp.onPass(p);
  assert.equal(p.mp, 50);
  lamp.off = 0;
  g.arena = { lock: [-5000, 5000], t: 0 };
  assert(!lamp.aim);
  lamp.onPass(p);
  assert.equal(p.mp, 50);
});

test('穿行不足时拒绝的输入不会因下一次回气自动触发', () => {
  room();
  p.mp = 20;
  g.key('dash');
  seconds(0.28);
  assert(p.canDash && p.dashN === 0);
  g.key('dash');
  seconds(0.08);
  assert.equal(p.dashN, 1);
});

test('化蝶没有朝空处浪费，三种采样率均只在合鞘时结算一次', () => {
  for (const fps of [30, 60, 120]) {
    const b = cook();
    c.unlock('butterfly');
    c.focus = 100;
    const base = b.onButterfly.bind(b);
    let n = 0;
    b.onButterfly = (value) => {
      n++;
      return base(value);
    };
    g.key('ult');
    let i = 0;
    while (c.ultimate && i < Math.ceil(ultimateEnd * fps) + 1) {
      g.update(1 / fps);
      i++;
      assert.equal(n, i / fps < sealAt - 1e-6 ? 0 : 1);
    }
    assert.equal(n, 1);
    assert.equal(c.ultimate, null);
    assert(Math.abs(i / fps - TUNE.ultimate.duration) <= 1 / fps + 1e-6);
  }
});
