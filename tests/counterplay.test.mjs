// Focused checks for decisions that are easy to miss in a victory/time
// comparison. All timings here are world seconds except Sheath.step.
import assert from 'node:assert/strict';
import test from 'node:test';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, seedWorld } = await boot({ also: RING });
const p = g.player,
  dt = 1 / 120;
g.render = () => {};
const enter = (id, move, dist = 225, tries = 0, phase = 1) => {
  bot.set(0, 0);
  g.input.atk = false;
  seedWorld(20261224);
  const b = globalThis.ring.enter(g, { who: [[id, 1]], dist, tries, phase, move: move ? { [id]: move } : {} }).boss;
  g.ts = 1;
  g.god = false;
  g.slow = g.freeze = g.acc = 0;
  return b;
};
function until(f, timeout = 3) {
  for (let i = 0; i < timeout / dt && !f(); i++) g.update(dt);
  assert.ok(f(), String(f));
}

test('单按白光还是 0.20 秒。接着连斩只能靠挥中的一段挡，三败后放宽', () => {
  function guard(when, linked, tries = 0) {
    enter('lei', null, 300, tries);
    p.press('atk');
    p.attack(0, 0);
    if (linked) {
      p.t = p.atk.next;
      p.lastCut = p.t;
      if (linked === 'tap') p.press('atk');
      p.attack(0, 0);
    }
    p.t = when;
    return p.hurt(10, -1, null, false);
  }
  assert.equal(guard(0.199, false), 'foil');
  assert.equal(guard(0.2, false), 'hit');
  for (const mode of ['tap', 'hold']) {
    assert.equal(guard(0.04, mode), 'hit');
    assert.equal(guard(0.08, mode), 'foil');
    assert.equal(guard(0.16, mode), 'hit');
    assert.equal(guard(0.16, mode, 3), 'foil');
  }
});

test('白锋亮起后主动按的第一刀能接住同一招。连按不能刷新时机，银弧阶段不代按', () => {
  function answer(mode) {
    const b = enter('four');
    b.halt();
    p.reset(b.x - 148, 0);
    const c = g.combat;
    c.tells.clear();
    c.prepare(b, 0.4, 0.34);
    if (mode === 'early') p.press('atk');
    c.signal(b, false);
    if (mode === 'mash') {
      p.press('atk');
      for (let i = 0; i < 26; i++) p.step(dt, { x: 0, y: 0 });
    }
    // The previous strike is still recovering. The new one starts as
    // the fourth cut and its blade isn't out when the white sleeve arrives.
    p.atk = { hits: new Set(), t0: 0.065, t1: 0.15, next: 0.19, end: 0.36 };
    p.combo = 3;
    p.comboT = 0.4;
    p.lastCut = p.t = 0.21;
    p.f = 1;
    if (mode !== 'early') p.press('atk');
    p.attack(0, 0);
    p.t = 0.06;
    assert.ok(p.atk.linked && p.atk.n === 'a4' && p.t < p.atk.t0);
    return p.hurt(11, -1, mode === 'other' ? {} : b, mode === 'red');
  }
  assert.equal(answer('read'), 'foil');
  for (const mode of ['early', 'mash', 'red', 'other']) assert.equal(answer(mode), 'hit', mode);
});

test('归鞘反照全程受保护，空耗一线只缩短合鞘后的保护，金痕和真破保留原收势', () => {
  for (const how of ['guard', 'gold', 'open', 'real', 'prior']) {
    const b = enter('lei');
    if (how === 'open') b.wear(b.left);
    if (how === 'prior') p.inv = 0.47;
    p.freeSeam(b.x - 110, 84, b.x + 100, 84, [b]);
    if (how === 'gold') p.seams[0].gold = true;
    g.sheath(true);
    const seq = g.seq;
    seq.step(0.05);
    assert.ok(p.safe && !seq.done);
    seq.step(seq.click);
    assert.ok(seq.done && p.safe && g.v.flash > 0);
    if (how === 'real') b.wear(1);
    seq.step(0.8);
    assert.equal(g.seq, null);
    if (how === 'guard' || how === 'prior') {
      assert.equal(g.slow, 0);
      assert.equal(p.inv, how === 'guard' ? 0.08 : 0.47);
    } else {
      assert.equal(p.inv, 0.25);
      assert.equal(g.slow, 0.16);
    }
  }
});

test('雷公近墙先腾出击鼓间距，落定再出环，英雄和鼓都在画内', () => {
  for (const [width, height] of [
    [1280, 720],
    [746, 785],
  ]) {
    g.r.resize({ width, height, dpr: 1 });
    const b = enter('lei', 'dan', 110);
    const [l, r] = b.stage;
    b.x = r - 130;
    p.reset(b.x - 98, 0);
    b.next(0.05);
    until(() => b.fly);
    until(() => g.haz.some((e) => e.from === b && e.calm === false));
    assert.ok(!b.fly && b.y === 0);
    assert.ok(b.x > l && b.x < p.x - 300);
    for (const x of [p.x, b.x]) assert.ok(Math.abs(x - g.cam.x) + 88 < g.r.halfW / g.cam.zoom);
    assert.equal(p.hp, p.maxHp);
  }
  g.r.resize({ width: 1280, height: 720, dpr: 1 });
});

test('伶人贴身缠袖、地袖不漏判，已见主闪的白袖不再反向追身', () => {
  for (const move of ['bind', 'sweep']) {
    const b = enter('four', move, 90, 0, 2);
    b.halt();
    b.vx = 0;
    p.reset(b.x - 60, 0);
    b.run(b[move](1));
    until(() => p.hp < p.maxHp, 1);
  }
  const b = enter('four', 'stab');
  until(() => g.combat.tells.get(b)?.preparing === false);
  const f = b.f;
  p.reset(b.x - f * 135, 0);
  until(() => b.lash.length > 0, 0.48);
  assert.equal(b.f, f);
  assert.equal(p.hp, p.maxHp);
});

test('玉骸的提示跟随前腿、脖子和脊背，已经穿进金缝就提示归鞘', () => {
  const b = enter('hai');
  for (const [joint, text] of [
    ['leg', '前腿'],
    ['neck', '颈下'],
    ['spine', '脊背'],
  ]) {
    b.opens(joint);
    until(() => g.hintNow?.big === text);
    assert.ok(g.hintNow.k.some((k) => Array.isArray(k) && k.includes('K')));
    if (joint === 'neck') assert.ok(g.hintNow.k.some((k) => Array.isArray(k) && k.includes('W')));
    if (joint === 'spine') assert.match(g.hintNow.k.join(''), /跳/);
  }
  const q = b.gap;
  p.reset(q.x - 230, q.y - 82);
  p.ground = false;
  p.vy = 0;
  bot.set(1, 0);
  g.key('dash');
  until(() => p.seams.some((s) => s.gap === q));
  until(() => g.hintNow?.k.includes('归鞘断骨'));
});

test('飞诏必须另起一刀才能送回。连斩挡落仍然无伤，反射回来的诏书追着椅子走', () => {
  for (const clean of [false, true]) {
    const b = enter('hou', 'fei', 430);
    until(() => g.haz.some((e) => e.volley));
    const x = b.x;
    const q = g.haz.filter((e) => e.volley)[2]; // center of a real fan
    g.haz = [q];
    let travel = 0;
    until(() => {
      travel = Math.max(travel, Math.abs(b.x - x));
      return Math.abs(q.x - p.x) < 80;
    });
    assert.ok(travel > 60);
    p.fine = clean;
    q.onParry(p, clean);
    assert.equal(!!q.back, clean);
    until(() => !g.haz.includes(q));
    assert.equal(p.hp, p.maxHp);
    assert.equal(b.left, clean ? 2 : 3);
  }
});

test('鲋鱼王须在吸气时送回泡，不能提前挥刀让在途的泡自动呛住他', () => {
  for (const early of [true, false]) {
    const b = enter('ze', 'pao', 420, 0, 2);
    until(() => g.haz.some((q) => q.turnBack), 5);
    const q = g.haz.find((q) => q.turnBack);
    b.inhale = early ? 0 : 0.5;
    q.turnBack();
    b.inhale = 1;
    b.gotBack(q);
    assert.equal(b.open, !early);
  }
});

test('银弦从天而降，真正落到刀痕高度才能剪，没落下的部分不会提前算', () => {
  const b = enter('kun', null, 400, 0, 3);
  const harp = b.harp,
    q = harp.L[4],
    s = { a: [q.x - 60, 220], b: [q.x + 60, 220] };
  q.k = 0.67;
  harp.trace(s, ...s.a, ...s.b);
  assert.ok(!s.harp);
  q.k = 1;
  harp.trace(s, ...s.a, ...s.b);
  assert.deepEqual(s.harp, [q]);
});

test('纸鸢贴近高空目标时，白光到俯冲也有反应时间。翻飞到场外时，线结留在场内', () => {
  const b = enter('kun');
  b.halt();
  b.onBreak();
  b.window = { x: b.lock[1] - 120, y: 265, left: 1.8, duration: 2 };
  b.payOut();
  const anchor = b.knot.on;
  anchor.x = b.lock[1] + 550;
  b.knot.follow(0);
  assert.ok(b.knot.x < b.lock[1]);
  b.px = b.mid + 105;
  b.py = 400;
  b.spd = 0;
  b.ang = Math.PI;
  b.place();
  p.reset(b.mid, 313);
  b.run(b.dive(1, true));
  // Keep both at the same height to exercise contact on the very first
  // active step. Only normal player motion is omitted.
  let glint, hit;
  for (let i = 0; i < 120; i++) {
    p.x = b.mid;
    p.y = 313;
    p.vy = 0;
    const hp = p.hp;
    g.update(dt);
    if (glint === undefined && g.combat.tells.get(b)?.preparing === false) glint = i;
    if (p.hp < hp) {
      hit = i;
      break;
    }
  }
  assert.ok((hit - glint) * dt >= 0.32, JSON.stringify({ glint, hit }));
});

test('纸鸢断掉纸箍不会误报破刃，也不取消已经扬起的剑羽', () => {
  const b = enter('kun');
  until(() => b.last === 'spit');
  for (const s of [...b.segs]) b.lost(s);
  assert.equal(b.st, 'fight');
  assert.ok(!b.open && !b.knot.aim);
  until(() => b.segs.length > 0);
  until(() => b.knot.aim, 10);
  assert.equal(b.left, 1);
});

test('双剑要从一侧贯穿两人，原路擦到衣角不算。穿过以后换位不影响收刀', () => {
  const b = enter('shuang');
  const make = (x, y) => ({ a: [x, 82], b: [y, 82], hits: new Set([b, b.big]) });
  b.x = b.mid;
  b.big.x = b.mid + 165;
  const graze = make(b.x + 30, b.big.x + 20),
    pass = make(b.big.x + 80, b.x - 55);
  b.crossed(graze);
  b.crossed(pass);
  b.x += 35;
  b.big.x += 105;
  assert.equal(b.both([graze]), false);
  assert.ok(b.both([pass]));
});

test('七窍魔跃起时地面空刀不回气，镜头保留影子与身体，落地判定回到地面', () => {
  const b = enter('qiao', 'fan', 200);
  until(() => b.lift > 288);
  assert.equal(b.y, b.lift);
  const hh = g.r.halfH / g.cam.zoom;
  assert.ok(g.cam.y + hh > b.y + 420);
  assert.ok(g.cam.y - hh < 0);
  p.reset(b.x - 80, 0);
  p.mp = 0;
  p.press('atk');
  p.attack(0, 0);
  p.hitScan(p.atk);
  assert.ok(!p.atk.hits.has(b));
  assert.equal(p.mp, 0);
  until(() => b.lift === 0);
  assert.equal(b.y, 0);
});
