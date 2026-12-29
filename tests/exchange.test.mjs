import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';

const { g, bot, store, seedWorld } = await boot({ also: RING });
const p = g.player;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' vs ' + b);
function enter(key, { challenge = false, phase = 1, move, dist = 370, tries = 0 } = {}) {
  delete store['guiqiao.v1'];
  g.save.game = {};
  bot.set(0, 0);
  g.input.atk = false;
  seedWorld(20261224);
  const { boss } = ring.enter(g, { who: [[key, 1]], dist, phase, move: move ? { [key]: move } : {}, challenge, tries });
  g.ts = 1;
  g.acc = g.freeze = g.slow = 0;
  return boss;
}
function until(cond, sec = 10, rate = 120) {
  for (let f = 0; f < sec * rate && !cond(); f++) g.update(1 / rate);
  assert.ok(cond(), g.bossFoe.name + ' ' + cond);
}

for (const key of ['four', 'kun']) {
  for (const challenge of [false, true]) {
    const name = (challenge ? '挑战' : '普通') + ' · ' + (key === 'four' ? '伶人' : '纸鸢');
    test(name + ' · 迎战有实伤，连砍有尽头，层数和破守总额不变', () => {
      const b = enter(key, { challenge });
      const full = b.hp;
      b.onPass(p, 0);
      close(b.hp, full);
      b.bladeDamage(140, false, { S: [{ free: 1 }] });
      close(b.hp, full);
      const strike = () => {
        p.atk = { n: 'a1', hits: new Set() };
        b.onHit({ dmg: 36, dir: 1, from: p, move: 'a1' });
      };
      strike();
      assert.ok(b.hp < full && b.banked > 0);
      for (let i = 0; i < 80; i++) strike();
      close(b.hp, full * 0.965);
      assert.equal(b.breachCount, 0);
      assert.equal(b.left, b.G.n);
      if (key === 'four') {
        b.tear(0.5);
        close(b.hp, full * (0.965 - 0.0175));
        b.tear(2);
      } else {
        b.onFoiled();
        const first = (full * 0.45 + 0.5) / (challenge ? 3 : 2);
        close(full - b.hp, Math.min(full * 0.061, first * 0.4));
        b.expose();
      }
      assert.equal(b.breachCount, 1);
      const due = key === 'four' ? full / 4 + (challenge ? 0 : 0.5) : (full * 0.45 + 0.5) / (challenge ? 3 : 2);
      close(full - b.breakFloor, due);
      b.onButterfly(1);
      for (let i = 0; i < 10; i++) strike();
      close(full - b.hp, due);
      assert.ok(b.hp > 0);
      p.atk = null;
    });
  }
}

test('剩最后一点血时，反复刮伤不能在换相前或终结前代替破守', () => {
  for (const key of ['four', 'kun']) {
    const b = enter(key);
    for (const phase of [1, b.turns.length + 1]) {
      b.phase = phase;
      const end = (b.turns[phase - 1] || 0) * b.maxHp;
      b.hp = end + 1;
      for (let i = 0; i < 10; i++) b.bladeDamage(95, true, {});
      close(b.hp, end + 1);
      assert.ok(!b.open && !b.over && b.left === b.G.n);
    }
  }
});

test('伶人 · 实按白锋，第一层当场掉血，尚未破守时还可穿折袖', () => {
  for (const challenge of [false, true]) {
    const b = enter('four', { move: 'stab', challenge });
    until(() => g.combat.tells.get(b)?.left < 0.075);
    p.f = -b.f;
    g.key('atk');
    until(() => b.fold, 1);
    close(b.hp / b.maxHp, 0.965);
    assert.ok(!b.open && b.off && b.fold.live && b.left === 1);
    assert.equal(g.ui.wardCue.textContent, '斜穿折袖');
    close(g.ui.bossHp, b.hp / b.maxHp);
    g.render(1 / 120);
  }
});

test('伶人 · 裂袖只缩短下一次缠袖，本轮判定与前摇长度一致', () => {
  const lengths = [];
  for (const early of [true, false]) {
    const b = enter('four', { phase: 2, move: 'bind' });
    if (early) b.tear(1);
    until(() => b.level_?.t > 0.5);
    const reach = b.level_.reach;
    if (!early) b.tear(1);
    until(() => b.lash[0]?.k > 0.99);
    close(b.lash[0].L, reach);
    lengths.push(reach);
  }
  close(lengths[0], lengths[1] * 0.8);
});

test('伶人 · 贴身横穿不被胸口吸成斜穿，显式斜穿仍扯下长袖', () => {
  for (const challenge of [false, true]) {
    for (const up of [0, 1]) {
      const b = enter('four', { phase: 2, move: 'bind', challenge });
      until(() => b.lash[0]?.k > 0.99);
      p.reset(b.x + b.f * (up ? 180 : 52), 0);
      assert.ok(p.startDash(-b.f, up));
      close(Math.abs(p.d[1]), up ? Math.SQRT1_2 : 0);
      until(() => !p.dashing, 1);
      assert.equal(p.seams.at(-1).silk === b.costume, !!up);
    }
  }
});

test('伶人 · 一扇落花只裂一层，余下的花瓣不能花掉首击和金痕', () => {
  const b = enter('four', { phase: 4 });
  b.tear(1);
  b.bladeDamage(120);
  const fan = { costume: b.costume },
    hp = b.hp,
    bank = b.banked;
  for (let i = 0; i < 7; i++) b.returnedPetal({ fan });
  assert.ok(fan.torn && b.open && b.firstOpeningHit);
  close(b.banked, bank);
  close(hp - b.hp, 0.035 * b.maxHp);
});

test('纸鸢 · 同一鞘分几帧打到头和纸箍，只用一次出手额度，化蝶独立', () => {
  for (const challenge of [true, false]) {
    const b = enter('kun', { challenge });
    const first = { S: [{ free: 0 }] };
    const other = { S: [{ free: 0 }] };
    b.ribDamage(600, first);
    b.ribDamage(600, other);
    b.ribDamage(600, first);
    close(b.maxHp - b.hp, 0.018 * b.maxHp);
    b.expose();
    const start = b.hp;
    const click = { S: [{}] };
    b.ribDamage(600, click);
    b.base(1 / 30);
    b.bladeDamage(900, true, click);
    b.ribDamage(600, click);
    close(start - b.hp, 0.078 * b.maxHp);
    b.onButterfly(1);
    assert.ok(b.hp < start - 0.078 * b.maxHp && b.hp >= b.breakFloor - 1e-6);
  }
});

test('纸鸢 · 回羽击中才伤，下一枚油羽仍飞但不点火', () => {
  const b = enter('kun', { move: 'spit', dist: 550 });
  const hp = b.hp;
  until(() => g.shots.some((q) => !q.oil && q.from === b));
  const arrow = g.shots.find((q) => !q.oil && q.from === b);
  g.blows.sendBack(arrow);
  close(hp, b.hp);
  until(() => b.repels === 1);
  close(hp - b.hp, hp * 0.026);
  assert.ok(b.doused && !b.open && !b.knot.aim);
  until(() => !b.doused, 1);
  assert.ok(!g.shots.at(-1).oil);
  assert.equal(b.left, 1);
  b.repel();
  b.base(0.5);
  b.repel();
  b.base(0.5);
  b.repel();
  close(hp - b.hp, hp * 0.052);
  b.expose();
  b.recover();
  assert.equal(b.repels, 0);
  assert.equal(b.doused, false);
});

test('破守瞬间按当前落点和设备提示，落地再让她蓄力', () => {
  const b = enter('kun');
  b.expose();
  const show = (device, ps5, ground) => {
    Object.assign(g.input, { device, ps5 });
    p.ground = ground;
    g.gauges(1 / 60, 0);
    return g.ui.wardCue.textContent;
  };
  assert.equal(show('keys', false, false), '↓ J　落斩');
  assert.equal(show('pad', false, false), '↓ X　落斩');
  assert.equal(show('pad', true, false), '△ 落斩');
  assert.equal(show('pad', true, true), '△　重击');
  assert.equal(show('keys', false, true), '↓ J　蓄力');
});

test('纸鸢 · 返爪精格和普通格挡都能自保，只有精格能熄油', () => {
  for (const fine of [false, true]) {
    const b = enter('kun', { challenge: true });
    b.onParry(p, fine);
    close(b.hp / b.maxHp, fine ? 0.974 : 1);
    assert.equal(b.doused, fine);
    assert.equal(b.open, false);
    assert.equal(b.left, 1);
  }
});

test('纸鸢 · 蓄满一击连同断刃奖励按一个动作计费', () => {
  const b = enter('kun');
  b.expose();
  const start = b.hp;
  const a = { n: 'charged', charged: true, committed: true, heavy: true, hits: new Set() };
  p.atk = a;
  b.onHit({ move: 'charged', from: p, dir: 1, dmg: 78, ...a });
  b.segs[1].onHit({ from: p, dir: 1, dmg: 78, heavy: true });
  close((start - b.hp) / b.maxHp, 0.105);
  assert.equal(b.payoff, false);
  p.atk = null;
});

test('纸鸢 · 银弦一根一根付，收窗后重复点击无效，每相保留追击', () => {
  for (const challenge of [true, false]) {
    const b = enter('kun', { phase: 3, challenge });
    const hp = b.hp;
    until(() => b.challengeWindow, 14);
    b.plucked(1);
    close(hp - b.hp, b.maxHp * 0.021);
    assert.equal(b.left, 2);
    b.plucked(8);
    const after = b.hp;
    assert.ok(after < hp && b.left === 1 && !b.open);
    b.plucked(8);
    close(b.hp, after);
    until(() => b.challengeWindow, 20);
    b.plucked(1);
    assert.ok(b.open && b.breakFloor < b.hp);
    close(b.breakFloor, challenge ? hp / 2 : 0);
  }
});

function paper(move, challenge = true) {
  const b = enter('paper', { challenge, phase: 2 });
  b.halt();
  b.onBreak();
  Object.assign(b, { st: 'fight', named: true, force: move, quiet: true, toSay: null });
  p.reset(b.mid - 114, 0);
  b.x = b.mid + 114;
  p.f = 1;
  p.ctl = true;
  b.next(0.01);
  return b;
}

test('惠施 · 六柱归鞘不在旧景展开前就耗完这一幕的血', () => {
  const b = paper('deng', false);
  g.combat.restore({ heavy: true, butterfly: true, pillars: 63 });
  close(g.combat.cutScale, 1.3);
  b.broken.add('tai');
  b.hp = b.stopAt + 100;
  b.halt();
  b.stagger(1.2);
  const hp = b.hp;
  b.onCut(3, [], true, 2, []);
  assert.ok(b.hp < hp && b.hp > b.stopAt + 50);
  assert.ok(b.stunT <= 0.21);
  b.last = 'tai';
  b.hp = b.stopAt + 22;
  assert.ok(b.due_, '不应多拖一整轮无效攻防');
});

test('惠施 · 到旧景保护线不扣化蝶，留有追击余量时能兑现，仍需亲自拆景', () => {
  const b = paper('tai', false);
  b.halt();
  g.combat.hasButterfly = true;
  g.combat.focus = 100;
  b.hp = b.stopAt;
  assert.equal(g.combat.request(), false);
  assert.equal(g.combat.focus, 100);
  b.hp += b.maxHp * 0.055;
  b.stagger(1.4);
  assert.ok(g.combat.request());
  until(() => !g.combat.ultimate, 6);
  assert.equal(g.combat.focus, 0);
  close(b.hp, b.stopAt);
  assert.equal(b.broken.size, 0);
});

test('惠施 · 返鹤取消追加的过身剑，仍要自己应对第一幕', () => {
  const b = paper('yin');
  until(() => b.order?.crane);
  const q = b.order.crane;
  q.onParry(p, true);
  until(() => b.answers);
  assert.equal(b.broken.size, 0);
  until(() => b.scene || (b.action && !b.open));
  assert.ok(b.scene && b.scene === b.action);
  assert.equal(b.broken.size, 0);
});

test('惠施 · 第一袖裂印不跳第二袖，重复格同一袖不叠伤', () => {
  const b = paper('tai');
  until(() => b.sleeve?.i === 0);
  b.hp = b.stopAt;
  const before = b.hp;
  b.onParry(p, true);
  close(before - b.hp, 55);
  assert.equal(b.duelStatus.values[0], 0.5);
  assert.equal(b.duelStatus.cue, '格第二袖');
  b.onParry(p, true);
  close(before - b.hp, 55);
  assert.equal(b.broken.size, 0);
  until(() => b.sleeve?.i === 1);
  b.onParry(p, true);
  close(before - b.hp, 110);
  assert.ok(b.broken.has('tai'));
});

test('惠施 · 截路各付一次，断灯在命中的两端落下，漏答再来不刷伤害', () => {
  const b = paper('deng', false);
  until(() => b.roads.length === 3);
  const y = b.roads[2].a[1],
    x = b.roads[2].a[0] + 25;
  const s = { a: [x, y - 30], b: [x, y + 30], hits: new Set() };
  const old = b.roads.slice(),
    hp = b.hp;
  b.crossed({ ...s, free: 1 });
  close(hp, b.hp);
  b.crossed(s);
  assert.equal(b.torn, 1);
  close(hp - b.hp, 32);
  assert.deepEqual(b.cutLamps.ends, [old[2].a, old[2].b]);
  assert.equal(b.duelStatus.values[1], 0.5);
  const batch = new Batch(60000);
  b.overlay(batch);
  assert.ok(batch.n > 0 && batch.d.subarray(0, batch.n * STRIDE).every(Number.isFinite));
  b.roads = old;
  b.torn = 0;
  b.crossed(s);
  close(hp - b.hp, 32);
  assert.equal(b.broken.size, 0);
});

test('惠施 · 红弦、赠痕不拿提前量，真正穿过活弦先裂印，归鞘才拆完', () => {
  const b = paper('yun');
  until(() => b.strings?.lit);
  const s = b.strings,
    x = s.L[1].b[0],
    hp = b.hp;
  const seam = () => ({ a: [x - 270, 140], b: [x + 270, 140], hits: new Set() });
  b.crossed(seam());
  close(hp, b.hp);
  until(() => s.armed);
  b.crossed({ ...seam(), free: 1 });
  close(hp, b.hp);
  const cut = seam();
  b.crossed(cut);
  close(hp - b.hp, 55);
  assert.equal(b.duelStatus.values[2], 0.5);
  assert.equal(b.broken.size, 0);
  b.onCut(1, [], false, false, [cut]);
  assert.deepEqual([...b.broken], ['yun']);
});

test('纸鸢 · 拽落急弯的纸箍不翻面，贴图修正不挪伤害盒', () => {
  const b = enter('kun');
  const seg = b.segs[2];
  seg.k = 1;
  const dst = new Batch(1024);
  // The rebound after the first pull. The two joins briefly lie on
  // the same side of the rib, then separate in the opposite direction.
  for (const [u, v] of [
    [-31.75, -1.66],
    [-17, -2.38],
    [15, -14],
    [36, 1.2],
    [2, 37],
  ]) {
    const { x, cy } = seg;
    seg.p0 = [x - 17, cy - 2.38];
    seg.p1 = [x + u, cy + v];
    const anchors = [seg.p0.slice(), seg.p1.slice()];
    dst.reset();
    seg.draw(dst);
    assert.deepEqual([seg.p0, seg.p1], anchors);
    assert.deepEqual([seg.x, seg.cy], [x, cy]);
    const d = dst.d;
    const signs = new Set();
    for (let i = 0; i < 30 * STRIDE; i += 3 * STRIDE) {
      const a = i + STRIDE,
        c = i + STRIDE * 2;
      const area = (d[a] - d[i]) * (d[c + 1] - d[i + 1]) - (d[a + 1] - d[i + 1]) * (d[c] - d[i]);
      assert.ok(Number.isFinite(area));
      if (Math.abs(area) > 1e-4) signs.add(Math.sign(area));
    }
    assert.ok(signs.size <= 1, '纸箍翻面 ' + [u, v]);
  }
});
