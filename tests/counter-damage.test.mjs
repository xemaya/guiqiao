// Follow the same piece of armour from the first contact to its actual break.
// The lessons, jade and seven nails count pieces rather than a shared wound.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, M, STRIDE } from '../src/batch.js';
import { FX } from '../src/fx.js';

const { g, bot, store, seedWorld } = await boot({ also: RING });
const p = g.player;

test('无厚 · 迎红金锋沿穿行方向散开，停帧不漂移，不叠加圆环', () => {
  const fx = new FX(g),
    batch = new Batch(200);
  for (const [dx, dy] of [
    [-1, 0],
    [0, 1],
    [1, -1],
  ]) {
    fx.slip(275, 160, [dx, dy]);
    fx.update(0.12, 0.12);
    const draw = () => {
      batch.reset();
      fx.draw(batch);
      return batch.d.slice(0, batch.n * STRIDE);
    };
    const a = draw();
    assert.ok(a.length > 0 && a.every(Number.isFinite));
    for (let k = 10; k < a.length; k += STRIDE) assert.equal(a[k], M.STRIKE);
    const tilt = Math.atan2(a[STRIDE + 1] - a[1], a[STRIDE] - a[0]);
    assert.ok(Math.cos(tilt - Math.atan2(dy, dx)) > 0.94);
    fx.update(0, 0.4);
    assert.deepEqual(draw(), a);
    fx.update(0.23, 0.23);
    assert.equal(draw().length, 0);
  }
});
function start(key, { challenge = false, phase = 1, tries = 0, move } = {}) {
  delete store['guiqiao.v1'];
  g.save.game = {};
  bot.set(0, 0);
  g.input.atk = false;
  seedWorld(20261224);
  const { boss } = ring.enter(g, {
    who: [[key, 1]],
    dist: 380,
    phase,
    challenge,
    tries,
    move: move ? { [key]: move } : {},
    god: true,
  });
  g.ts = 1;
  g.acc = g.slow = g.freeze = 0;
  return boss;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' vs ' + b);
const until = (f, seconds = 10) => {
  for (let i = 0; i < seconds * 120 && !f(); i++) g.update(1 / 120);
  assert.ok(f(), g.bossFoe.name + ' ' + f);
};
const close = (b, gap) => b.onCut(1, [], false, 0, [{ gap }]);

for (const challenge of [false, true]) {
  const mode = challenge ? '挑战' : '普通';
  for (const [key, name] of Object.entries({
    lei: '雷公',
    ding: '庖丁',
    hou: '监河侯',
    ze: '鲋鱼王',
    nong: '弄影',
    jing: '影主',
    niao: '鲁侯',
    shuang: '守阙双剑',
  })) {
    test(mode + ' · ' + name + ' · 迎战、反制、追击共用本轮血量，同一刀不能叠算', () => {
      const b = start(key, { challenge });
      if (key === 'nong') b.recognised = true;
      const full = b.maxHp,
        n = b.left;
      const phaseEnd = (b.turns?.[0] || 0) * full;
      const budget = Math.min(full * (challenge ? 0.25 : b.G.punishLimit || 1), full - phaseEnd + (phaseEnd ? 0.5 : 0));
      b.bladeDamage(36, false);
      b.bladeDamage(90, false, { S: [{ free: true }] });
      b.bladeDamage(36, true, { reflected: true });
      near(b.hp, full);
      const edge = {};
      b.bladeDamage(10, true, edge);
      near(full - b.hp, 4.5);
      b.bladeDamage(1000, true, edge);
      near(full - b.hp, 0.009 * full);
      for (let i = 0; i < 50; i++) b.bladeDamage(500, true, {});
      near(full - b.hp, 0.035 * full);
      assert(b.banked > 0 && b.banked <= b.bankLimit);
      assert.equal(b.left, n);
      assert(!b.open);
      b.advance(full);
      near(full - b.hp, 0.4 * budget);
      b.expose();
      near(b.breakFloor, full - budget);
      const open = b.hp,
        charge = { charged: true };
      b.bladeDamage(9999, true, charge);
      b.hurtBy(9999, charge);
      near(open - b.hp, Math.min(full * 0.105, budget * 0.6));
      const after = b.hp,
        line = { S: [{ free: false }] };
      b.bladeDamage(9999, true, line);
      b.bladeDamage(9999, true, line);
      near(after - b.hp, Math.min(full * 0.078, after - b.breakFloor));
      for (let i = 0; i < 8; i++) b.bladeDamage(9999, true, {});
      near(full - b.hp, budget);
      assert.equal(b.breachCount, 1);
    });
  }

  test(mode + ' · 断戈卫 · 掉甲与穿胸缝分开见血，错过归鞘不能重领或补收旧缝', () => {
    const b = start('ge', { challenge });
    const full = b.hp;
    const suit = challenge ? 0.25 : 0.35;
    b.drop('white');
    near(b.hp, full * (1 - 0.25 * suit));
    b.drop('red');
    near(b.hp, full * (1 - 0.5 * suit));
    const gap = b.gap;
    b.onThread(p, gap);
    b.onThread(p, gap);
    near(b.hp, full * (1 - 0.75 * suit));
    b.up();
    close(b, gap);
    assert.equal(b.round, 0);
    const before = b.hp;
    b.drop(b.plates.white ? 'white' : 'red');
    b.onThread(p, b.gap);
    near(b.hp, before);
    close(b, b.gap);
    near(b.hp, full * (challenge ? 0.75 : 0.65));
  });

  test(mode + ' · 玉骸 · 红冲迎穿裂腿，走金后留伤，刀痕只结在同一片玉上', () => {
    const b = start('hai', { challenge });
    const full = b.hp,
      cell = full / 6;
    b.move = 'chong';
    b.onFoiled();
    b.onFoiled();
    near(b.hp, full - cell * 0.18);
    b.opens('leg');
    until(() => b.gap);
    const gap = b.gap;
    b.onThread(p, gap);
    b.onThread(p, gap);
    near(b.hp, full - cell * 0.42);
    assert(b.guardDisplay.values.some((v) => Math.abs(v - 0.79) < 0.001));
    until(() => !b.gap);
    b.opens('leg');
    until(() => b.gap);
    near(b.hp, full - cell * 0.42);
    close(b, gap);
    near(b.hp, full - cell);
    b.opens('leg');
    until(() => b.gap);
    close(b, gap);
    near(b.hp, full - cell);
    assert.equal(b.has.leg, 1);
  });

  test(mode + ' · 七窍魔 · 正答裂钉，漏穿不回血，重答不重复掉血，放宽亮金保留完整的一钉', () => {
    const b = start('qiao', { challenge });
    const [q, r] = b.nails;
    b.won(q);
    near(b.hp, 6.65);
    assert.equal(b.marks_, 0);
    near(b.guardDisplay.values[0], 0.65);
    q.lit = 0;
    b.syncNails();
    near(b.hp, 6.65);
    b.won(q);
    near(b.hp, 6.65);
    b.onThread(p, q.gap);
    b.onThread(p, q.gap);
    near(b.hp, 6);
    assert.equal(b.marks_, 1);
    b.won(r, false);
    near(b.hp, 6);
    assert.ok(r.lit > 0 && !r.cracked);
    b.onButterfly(1);
    near(b.hp, 5);
    assert.equal(b.marks_, 2);
  });
}

test('雷公 · 精格槌柄不破鼓皮，晚段第一声照旧，单敲只消一次余响', () => {
  const b = start('lei', { challenge: true });
  b.move = 'lun';
  b.onParry(p, true);
  near(b.hp, b.maxHp * 0.981);
  assert.equal(b.left, 2);
  assert(b.off && b.muffled);
  b.hp = b.maxHp * 0.45;
  b.halt();
  b.st = 'fight';
  b.off = false;
  p.reset(b.x - 480, 0);
  let notes = 0;
  b.hitDrum = () => {
    notes++;
    return [{ x: b.x, dir: -1 }];
  };
  const strike = () => {
    b.beat = 8;
    const d = b.drum(1);
    for (let i = 0; i < 80 && !d.next().done; i++) b.beat += 0.25;
  };
  strike();
  assert.equal(notes, 1);
  assert(!b.muffled);
  strike();
  assert.equal(notes, 3);
});

test('玉骸 · 迎着抬蹄跳过落点才裂脊，在外侧空跳不碰骨头', () => {
  for (const nearHoof of [false, true]) {
    const b = start('hai', { move: 'ta' });
    until(() => b.mark?.t > b.mark?.T - 0.26);
    p.reset(b.mark.x + (nearHoof ? 0 : -b.f * 300), 0);
    g.key('jump');
    g.input.jump = true;
    until(() => b.gap?.part === 'spine');
    g.input.jump = false;
    near(b.split.spine, nearHoof ? 0.18 : 0);
    assert.equal(b.has.spine, 2);
  }
});

test('翻墨定格只保留底栏护印，画面上不留黑色圆点', () => {
  const b = start('shuang');
  b.shown = 1;
  const batch = b.own;
  batch.reset();
  g.v.ink = 1;
  b.pips(batch);
  assert.equal(batch.omens.length, 0);
  g.v.ink = 0;
  b.pips(batch);
  assert.equal(batch.omens.length, 3);
});

test('庖丁 · 截丝、斜入和收刀有先后，重新露出同一骨节不能再伤', () => {
  const b = start('ding', { challenge: true });
  b.settle();
  b.loosen();
  b.loosen();
  const gap = b.gap;
  gap.a = 0.72;
  b.onThread(p, gap);
  near(b.hp, b.maxHp * (1 - 0.021 - 0.04));
  b.settle();
  b.onThread(p, b.gap);
  near(b.hp, b.maxHp * (1 - 0.021 - 0.04));
  assert.equal(b.left, 2);
  close(b, b.gap);
  assert.equal(b.left, 1);
  near(b.hp, b.maxHp * (1 - 0.021 - 0.04 - 0.045));
});

test('庖丁 · 残血时石柱提前换相，下轮可以重新出刀，旧伤不重复扣除', () => {
  const b = start('ding', { challenge: true });
  b.hp = b.maxHp * b.turns[0] + 100;
  for (let i = 0; i < 8; i++) b.bladeDamage(300, true, {});
  const firstHp = b.hp;
  b.crush();
  assert(b.hp < firstHp && !b.open);
  until(() => b.phase === 2 && b.st === 'fight');
  const hp = b.hp;
  for (let i = 0; i < 8; i++) b.bladeDamage(300, true, {});
  near(hp - b.hp, b.maxHp * 0.035);
  b.expose();
  near(hp - b.breakFloor, b.maxHp * 0.25);
});

test('监河侯 · 同轮只收回第一张飞诏，三轮真破时不叠领整管蓄积', () => {
  const b = start('hou');
  const full = b.hp,
    volley = {};
  for (let i = 0; i < 3; i++) b.gotBack({ volley });
  near(b.hp, full * 0.955);
  assert.equal(b.left, 2);
  b.gotBack({ volley: {} });
  near(b.hp, full * 0.91);
  b.gotBack({ volley: {} });
  assert(b.open);
  near(b.hp, full * 0.865);
  near(b.breakFloor, 0.66 * full);
});

test('鲋鱼王 · 两道湿泥只记一次引水，陷住与切腹分开，第二次翻倒不能花掉上一道痕', () => {
  const b = start('ze'),
    [a, c] = b.veins.list;
  b.veins.click({}, [a, c]);
  near(b.hp, b.maxHp * 0.979);
  assert(!b.open);
  b.sink(a, 1);
  near(b.hp, b.maxHp * (1 - 0.021 - 0.052));
  const first = b.gap;
  b.lieDown(c.x, -1);
  assert.notEqual(first, b.gap);
  close(b, first);
  assert(!b.slit);
  close(b, b.gap);
  assert(b.slit);
});

test('弄影 · 挥刀不泄露真身，躲进纸人留下的判笔缺口只反墨一次，不算认出真身', () => {
  const b = start('nong', { challenge: true });
  b.halt();
  b.move = 'lun';
  b.bladeDamage(36, true, {});
  near(b.hp, b.maxHp);
  b.standing[0].onParry(p, true);
  assert(!b.recognised);
  b.run(b.bi());
  until(() => b.line);
  p.reset(b.line.slit, 0);
  until(() => !b.line);
  near(b.hp, b.maxHp * 0.976);
  assert.equal(b.left, 6);
  assert(!b.recognised);
});

test('影主 · 半裂的旧相记在各自护印上，一张皮只能先裂一次', () => {
  const b = start('jing', { challenge: true });
  b.be('ling');
  b.fray();
  b.fray();
  near(b.hp, b.maxHp * 0.986);
  assert(b.guardDisplay.values.includes(0.5));
  b.be('pao');
  b.bare();
  b.onThread(p, b.gap);
  b.onThread(p, b.gap);
  near(b.hp, b.maxHp * 0.972);
  assert.equal(b.left, 3);
  b.be('fu');
  b.hooked({ hits: new Set(), free: true });
  near(b.hp, b.maxHp * 0.972);
  b.hooked({ hits: new Set() });
  near(b.hp, b.maxHp * 0.958);
  assert.equal(b.left, 3);
});

test('影主 · 末相斜截两条旧路逐条扣血，空处再穿不重复计伤', () => {
  const b = start('jing', { phase: 2 });
  const before = b.hp;
  b.roads = [75, 120].map((y) => ({ a: [b.x - 220, y], b: [b.x + 220, y] }));
  const seam = { a: [b.x - 110, 0], b: [b.x + 110, 220], hits: new Set() };
  b.crossed(seam);
  assert.equal(b.roads.length, 0);
  near(b.hp, before - b.maxHp * 0.05);
  b.crossed(seam);
  near(b.hp, before - b.maxHp * 0.05);
});

test('鲁侯 · 同盘赐宴、左右两扇金笼各记一次，未开锁的旧痕收不动新笼', () => {
  const b = start('niao', { challenge: true }),
    c = b.cage,
    feast = {};
  b.gotBack({ feast });
  b.gotBack({ feast });
  near(b.hp, b.maxHp * 0.977);
  c.mark(b.x, 390, 0.7);
  c.close(1);
  const gap = c.sides[0].gap;
  c.onThread(p, gap);
  near(b.hp, b.maxHp * 0.977);
  c.rushed = true;
  c.spring();
  near(b.hp, b.maxHp * 0.953);
  for (const s of c.sides) c.onThread(p, s.gap);
  near(b.hp, b.maxHp * 0.935);
  assert(c.sheath([{ gap }]));
  c.off(true);
  c.mark(b.x, 310, 0.7);
  c.close(1);
  c.spring();
  assert(!c.sheath([{ gap }]));
  assert.equal(b.left, 3);
});

test('双剑 · 一刀扫两人不算换手，换刃才扯绳，相撞后多一拍解索', () => {
  const b = start('shuang', { challenge: true });
  const hit = { from: p, dir: 1, dmg: 900, move: 'a1' };
  p.atk = { n: 'a1' };
  b.onHit(hit);
  b.hitOther(b.big, hit);
  near(b.hp, b.maxHp * 0.991);
  p.atk = { n: 'a2' };
  b.hitOther(b.big, hit);
  near(b.hp, b.maxHp * (1 - 0.009 * 2 - 0.018));
  assert.equal(b.left, 3);
  b.pincer = b.loose = 0;
  b.clash();
  assert.equal(b.left, 2);
  near(b.stunT, 0.68 + 0.24);
  assert(b.off && !b.open);
  p.atk = null;
});
