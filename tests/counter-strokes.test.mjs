// Each bonus is attached to the move answered, not generic damage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';
import { TUNE } from '../src/combat/tuning.js';
import { PS5, combatCue } from '../src/controller.js';

const { g, bot, seedWorld } = await boot({ also: RING });
const p = g.player;
g.render = () => {};
function start(key, { phase = 1, dist = 395, move, challenge = false, tries = 0 } = {}) {
  bot.set(0, 0, false);
  seedWorld(20261225);
  const { boss: b } = ring.enter(g, {
    who: [[key, 1]],
    phase,
    dist,
    move: move ? { [key]: move } : {},
    challenge,
    tries,
    god: true,
  });
  g.god = true;
  g.ts = 1;
  g.acc = g.freeze = g.slow = 0;
  return b;
}
const wait = (f, sec = 8) => {
  for (let i = 0; i < sec * 120 && !f(); i++) g.update(1 / 120);
  assert(f(), f.toString());
};
const result = (b) => [b.maxHp, p.flaskMax, b.through];

test('正篇首领前两次重战维持原血量、药量和护守，第三次仍有退路', () => {
  for (const c of ring.cast().filter((q) => q.sort !== 'foe' && q.key !== 'ge')) {
    const full = result(start(c.key));
    for (const tries of [1, 2]) assert.deepEqual(result(start(c.key, { tries })), full, c.key);
    const b = start(c.key, { tries: 3 });
    assert.equal(b.relief, 3, c.key);
    assert.equal(p.flaskMax, 5, c.key);
  }
  assert.equal(start('ge', { tries: 1 }).relief, 1);
});

test('残甲 · 两件课都答过才有顿地垫步，沿着尚未脱落的那片出招', () => {
  const b = start('ge');
  assert.equal(b.choose(), 'heng');
  b.learnt.heng = true;
  assert.equal(b.choose(), 'ci');
  b.learnt.ci = true;
  b.round = 1;
  assert.equal(b.choose(), 'dun');
  b.last = 'dun';
  b.plates.white = 0;
  b.left = 1;
  assert.equal(b.choose(), 'ci');
});

test('雷公 · 半血单槌隔一拍追响，首环已经折返时取消追响', () => {
  for (const send of [false, true]) {
    const b = start('lei', { dist: 505 });
    b.halt();
    b.hp = b.maxHp * 0.45;
    b.move = 'dan';
    b.beat = 6;
    const strokes = [];
    const hit = b.hitDrum;
    b.hitDrum = () => {
      strokes.push(b.t);
      return hit.call(b);
    };
    b.run(b.drum(1));
    wait(() => b.echo);
    if (send) b.echo.onParry(p, true);
    wait(() => !b.echo);
    assert.equal(strokes.length, send ? 1 : 2);
    if (!send) assert(strokes[1] - strokes[0] > 1);
  }
});

test('伶人 · 落袖要等金结，四连的自动痕无效，一排只能扯开一层', () => {
  const b = start('four', { phase: 4, move: 'rain' });
  wait(() => b.rains?.some((q) => q.t > 0.19));
  const q = b.rains.find((v) => v.t > 0.19);
  const seam = () => ({ a: [q.x - 124, 100], b: [q.x + 136, 100], hits: new Set() });
  q.crossing = p.dashN;
  const a = seam();
  b.crossed({ ...a, free: 1 });
  assert(!b.hemTaken);
  b.crossed(a);
  assert(a.silk === b.costume && a.hits.has(b) && b.hemTaken);
  const c = seam();
  b.crossed(c);
  assert.equal(c.silk, undefined);
  const n = b.left;
  b.onCut(1, [], false, false, [a]);
  assert.equal(b.left, n - 1);
});

test('玉骸 · 穿中的那一节可以晚收，下一次亮起同一处也不能拿旧痕再断一节', () => {
  for (const challenge of [false, true]) {
    const b = start('hai', { challenge });
    b.opens('leg');
    wait(() => b.gap);
    const trace = { gap: b.gap };
    const close = () => b.onCut(1, [], false, false, [trace]);
    wait(() => !b.gap);
    close();
    assert.equal(b.has.leg, 1);
    b.opens('leg');
    wait(() => b.gap);
    assert.notEqual(b.gap, trace.gap);
    close();
    assert.equal(b.has.leg, 1);
  }
});

test('庖丁 · 两块石头不能替最后一刀，斜穿收鞘可断，三败保留老办法', () => {
  for (const tries of [0, 3]) {
    const b = start('ding', { tries });
    b.crush();
    assert.equal(b.left, 1);
    const hp = b.hp;
    b.crush();
    if (!tries) {
      assert(!b.open && b.left === 1 && b.gap);
      assert.equal(hp, b.hp);
      assert(Math.abs(b.gapA) > 0.6);
      b.onCut(1, [], false, false, [{ gap: b.gap }]);
    }
    assert(b.open);
  }
});

test('监河侯 · 砸碎空印只钉住步辇，仍要亲手返诏', () => {
  const b = start('hou', { move: 'yin' });
  wait(() => b.seals?.length);
  const seal = b.seals[0],
    left = b.left;
  p.x = seal.x - 70;
  p.f = 1;
  p.st = 'atk';
  p.atk = { committed: true, charged: true, t0: 0 };
  p.t = 0.2;
  seal.step(0.01, g);
  assert(!g.level.plats.includes(seal.plat));
  assert(b.stuck > 0);
  assert.equal(b.choose(), 'fei');
  assert.equal(b.left, left);
});

test('鲋鱼王 · 迎浪截断水势才免回浪，两边站位都留得出读招距离', () => {
  for (const turn of [false, true]) {
    const b = start('ze', { phase: 2, move: 'lang', challenge: true });
    wait(() => g.haz.some((q) => q.from === b && q.originMove === 'lang'));
    const wave = g.haz.find((q) => q.from === b && q.originMove === 'lang');
    if (turn) wave.onFoiled();
    wait(() => b.backwash || b.move !== 'lang');
    assert.equal(!!b.backwash, !turn);
    if (!turn) assert.equal(b.backwash.dir, -wave.dir);
  }
});

test('弄影 · 纸人的白刃能留一格避笔的水面，不替玩家认出真身', () => {
  const b = start('nong', { challenge: true });
  b.halt();
  b.move = 'lun';
  const fake = b.standing[0];
  fake.onParry(p, true);
  assert(Number.isFinite(b.slit));
  assert(!b.recognised && b.left === 6);
  b.run(b.bi());
  wait(() => b.line);
  assert.equal(b.slit, null);
  p.reset(b.line.slit, 0);
  g.god = false;
  wait(() => !b.line);
  assert.equal(p.hp, p.maxHp);
  assert.equal(b.left, 6);
});

test('影主 · 借过一张皮后也会学庖丁留斜缝，平穿不能代答', () => {
  const b = start('jing');
  b.be('pao');
  b.torn_.add('ling');
  b.x = p.x + 170;
  b.bare();
  assert.equal(p.thread(1, 0), null);
  assert.equal(p.thread(Math.SQRT1_2, Math.SQRT1_2)?.q, b.gap);
  b.onCut(1, [], false, false, [{ gap: { ...b.gap } }]);
  assert(!b.torn_.has('pao'));
  b.onCut(1, [], false, false, [{ gap: b.gap }]);
  assert(b.torn_.has('pao'));
});

test('鲁侯 · 迎穿宝座才延长一次松扣，撞击之前不能切，旧窗口不可续满', () => {
  for (const turn of [false, true]) {
    const b = start('niao', { challenge: true, dist: 442 });
    const c = b.cage;
    b.halt();
    c.mark(b.mid, 660, 0.5);
    c.close(14);
    b.x = b.mid - 320;
    p.reset(b.mid + 50, 0);
    b.run(b.zuo());
    wait(() => b.chair);
    const seat = b.chair;
    assert(!c.loose);
    wait(() => seat.go);
    if (turn) {
      bot.set(-1, 0);
      g.key('dash');
    }
    wait(() => c.loose);
    bot.set(0);
    assert.equal(c.collision.turned === true, turn);
    assert(Math.abs(c.span - (turn ? 4.32 : 3.6)) < 0.001);
    c.left = 1;
    c.spring();
    assert.equal(c.left, 1);
  }
});

test('守阙双剑 · 贴着一人追砍三刀由同伴接招，已有白光不会换手', () => {
  const b = start('shuang');
  b.n = 1;
  b.last = 'fan';
  b.move = 'dian';
  for (let i = 0; i < 3; i++) b.cover(b.big);
  assert.equal(b.move, 'dian');
  assert.equal(b.answerTo(p, false), 'fan');
  for (let i = 0; i < 3; i++) b.cover(b);
  assert.equal(b.answerTo(p, false), 'pi');
});

test('七窍魔 · 右目的光从穿行四分之一处截开，自动痕、追踪中、延长线都不算', () => {
  const b = start('qiao');
  const L = (b.look_ = { x0: 235, x1: 235, y0: 260, y1: 0, t: 0.58, T: 1 });
  const line = { a: [135, 120], b: [535, 120], hits: new Set() };
  b.crossed({ ...line, free: 1 });
  b.crossed({ ...line, a: [135, 480], b: [535, 480] });
  assert(!L.cut);
  L.t = 0.21;
  b.crossed(line);
  assert(!L.cut);
  L.t = 0.62;
  b.crossed(line);
  assert(L.cut);
  assert.equal(L.cx, 235);
  assert.equal(L.cy, 120);
  const t = L.cut;
  for (let i = 0; i < 4; i++) {
    const o = new Batch(50000);
    b.overlay(o);
    assert(o.d.subarray(0, o.n * STRIDE).every(Number.isFinite));
  }
  assert.equal(L.cut, t, '重绘不走逻辑时钟');
});

test('七窍魔 · 站稳干地储气，不能代替穿钉', () => {
  const b = start('qiao');
  b.halt();
  for (const q of b.nails) q.done = ['huan', 'lang'].includes(q.m);
  p.reset(b.x + 150, 0);
  b.run(b.stirred('guan'));
  wait(() => b.wet);
  wait(() => b.wet.kept != null);
  assert.equal(b.wet.kept, 1);
  wait(() => !b.wet);
  p.mp = 0;
  p.breathDelay = 10;
  wait(() => b.lit);
  assert(b.respite);
  assert.equal(p.mp, TUNE.dash);
  assert.equal(b.marks_, 2);
});

test('新增的反制输入沿用手柄分键，不把格挡教成斩击', () => {
  assert.match(combatCue('跳过判笔', PS5), /○/);
  assert.match(combatCue('一穿双剑', PS5), /×/);
  assert.match(combatCue('格白　穿红', PS5), /R1.*×/);
  assert.match(combatCue('单按 J 返鹤', PS5), /R1/);
  assert.match(combatCue('格第二袖', PS5), /R1/);
  assert.match(combatCue('横穿落袖', PS5), /×/);
  assert.match(combatCue('穿弦归鞘', PS5), /×.*L2/);
});

test('最后一片残甲 · 挑战两侧均从低端斜穿，过期旧缝和收刀的重复结算无效', () => {
  for (const d of [1, -1]) {
    const b = start('ge', { challenge: true });
    b.round = 3;
    b.learnt = { ci: 1, heng: 1 };
    b.x = b.mid;
    p.reset(b.mid - d * 153, 0);
    b.expose();
    const old = b.gap;
    b.up();
    b.expose();
    const q = b.gap;
    assert.notEqual(q, old);
    assert.equal(p.thread(d, 0), null);
    assert.equal(p.thread(d * Math.SQRT1_2, Math.SQRT1_2)?.q, q);
    b.onCut(1, [], false, false, [{ gap: old }]);
    assert.equal(b.round, 3);
    b.onCut(1, [], false, false, [{ gap: q }]);
    b.onCut(1, [], false, false, [{ gap: q }]);
    assert.equal(b.round, 4);
    assert(b.over);
  }
});

test('伶人 · 见过缠袖后，整段袖口无人截断才跟地扫', () => {
  for (const catchIt of [true, false]) {
    const b = start('four', { phase: 2 });
    b.halt();
    b.st = 'fight';
    b.castSeen = true;
    b.last = 'bind';
    let swept = false;
    b.sweep = function* () {
      swept = true;
    };
    b.run(b.bind(1));
    wait(() => b.lash.some((q) => q.k > 0.7));
    if (catchIt) p.seams.push({ silk: b.costume, t: 0, hits: new Set(), a: [p.x, 0], b: [p.x, 312] });
    wait(() => !b.co);
    assert.equal(swept, !catchIt);
  }
});

test('空印 · 监河侯的第二扇飞诏可用及时反弹第一扇拦下', () => {
  for (const send of [true, false]) {
    const b = start('hou', { dist: 582 });
    b.halt();
    b.st = 'fight';
    b.hp = b.maxHp * 0.4;
    b.move = b.last = 'fei';
    b.run(b.fei());
    wait(() => g.haz.some((q) => q.volley));
    const first = g.haz.filter((q) => q.volley);
    assert.equal(first.length, 5);
    const cast = new Set(first);
    if (send) first[2].onParry(p, true);
    for (let f = 0; f < 171; f++) {
      for (const h of g.haz) if (h.volley) cast.add(h);
      g.update(1 / 120);
    }
    assert.equal(cast.size, send ? 5 : 8);
  }
});

test('玉骸 · 靠墙转身也能看清头、三处金缝和蝶，不挪封场边界', () => {
  for (const [width, height] of [[1280, 720], [1920, 1080], [720, 785], [390, 844]]) {
    g.r.resize({ width, height, dpr: 1 });
    const b = start('hai');
    const [l, r] = b.stage;
    for (const d of [-1, 1]) {
      b.f = d;
      b.x = d > 0 ? r - 60 : l + 60;
      p.reset(b.x - d * 56, 0);
      b.lay();
      for (let i = 0; i < 80; i++) g.cam.update(g, 1 / 60);
      for (const x of [p.x, b.x + d * 331, ...Object.values(b.lines).map((q) => q.x)]) {
        const [u] = g.cam.project(g.r, x, 138);
        assert(u > 0.05 && u < 0.95, width + ' at ' + u);
      }
      assert.deepEqual(g.bounds(), [l, r]);
    }
  }
});
