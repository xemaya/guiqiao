// Directional play through the real input buffer. Select only the next move
// in the sparring room. No calls to wear, onParry, hurt or forced openings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
const { g, bot, seedWorld } = await boot({ also: RING }),
  p = g.player;
const dt = 1 / 120;
function enter(key, move, { dist = 370, phase = 1, challenge = false } = {}) {
  seedWorld(1);
  bot.set(0, 0);
  g.input.atk = false;
  const { boss: b } = ring.enter(g, { who: [[key, 1]], phase, challenge, dist, move: move ? { [key]: move } : {} });
  g.ts = 1;
  g.t = 0;
  g.god = false;
  assert.equal(p.hp, p.maxHp);
  assert.equal(b.paintedBreak, true);
  return b;
}
function go(seconds) {
  for (let f = 0; f < Math.round(seconds * 120); f++) g.update(dt);
}
function until(fn, t = 6) {
  for (let i = 0; i < t / dt && !fn(); i++) g.update(dt);
  assert.ok(fn(), g.bossFoe?.name + ' ' + fn);
}
function dash(x, y = 0) {
  bot.set(x, y);
  p.press('dash');
  go(0.24);
  bot.set(0, 0);
  return p.seams.at(-1);
}

for (const challenge of [false, true]) {
  test((challenge ? '挑战' : '普通') + ' · 精格后穿过折袖，等袖落下再收，平穿不能代替斜穿', () => {
    for (const [angle, delay] of [
      [0, 0.22],
      [1, 0.11],
      [1, 0.65],
    ]) {
      const b = enter('four', 'stab', { challenge });
      until(() => g.combat.tells.get(b)?.left < 0.075);
      p.f = -b.f;
      p.press('atk');
      until(() => b.fold);
      assert.equal(b.left, 1);
      assert.equal(g.ui.wardCue.textContent, '斜穿折袖');
      assert.equal(p.hp, p.maxHp);
      go(delay);
      const s = dash(-b.f, angle);
      assert.equal(!!s.folded, !!angle);
      until(() => !b.fold);
      p.press('sheath');
      go(0.52);
      assert.equal(b.breachCount, angle);
      assert.equal(b.open, !!angle);
      if (b.open) {
        assert.ok(b.torn > 0);
        g.render(dt);
        b.bladeDamage(b.maxHp);
        if (challenge) assert.ok(b.hp >= b.maxHp * 0.75 - 1e-6);
      }
    }
  });
}

test('伶人 · 头拍拢袖，远追近探，二拍换低势，白光一亮不再追着转', () => {
  const measure = (dist) => {
    const b = enter('four', 'stab', { dist });
    until(() => b.aimAt?.t > 0.15);
    assert.equal(b.rig.fr, 'gather');
    until(() => g.combat.tells.get(b)?.left < 0.3);
    const { a, length } = b.aimAt;
    bot.set(0, 1, true);
    p.press('jump');
    go(0.18);
    assert.equal(b.aimAt.a, a);
    until(() => b.aimAt?.T < 0.5);
    assert.equal(b.rig.fr, 'wind');
    return length;
  };
  assert.ok(measure(670) > measure(180) + 60);
});

test('庖丁 · 白闪后穿断悬丝，回刀劈空；抢早穿会被追身，断丝仍须另穿金缝', () => {
  for (const early of [true, false]) {
    const b = enter('ding', 'pi', { dist: 420 });
    until(() => b.thread);
    const f = b.f;
    if (!early) until(() => g.combat.tells.get(b)?.left < 0.21);
    dash(-f);
    assert.equal(!!b.thread?.crossed, !early);
    if (!early) assert.ok(b.fray?.P.length);
    until(() => g.combat.tells.get(b)?.left < 0.175 && b.rig.fr === 'wind');
    assert.equal(b.f, early ? -f : f);
    until(() => b.gap);
    assert.equal(b.left, b.G.n);
    if (early) {
      assert.ok(p.hp < p.maxHp);
      continue;
    }
    assert.equal(p.hp, p.maxHp);
    assert.equal(Math.abs(b.gap.a), 0);
    const direction = Math.sign(b.x - p.x);
    bot.set(direction, 0);
    until(() => p.thread(direction, 0)?.q === b.gap);
    const seam = dash(direction);
    assert.equal(seam.gap?.src, b);
    p.press('sheath');
    until(() => b.left === 1);
    assert.ok(b.fray?.joint);
    g.render(dt);
  }
});

test('庖丁 · 精格奏刀露骨节，未穿缝前不会判作真破', () => {
  const b = enter('ding', 'zou', { dist: 280 });
  until(() => g.combat.tells.get(b)?.left < 0.075);
  p.f = -b.f;
  p.press('atk');
  until(() => b.st === 'stun', 1);
  assert.ok(b.off && !b.open && b.gap);
  assert.equal(b.breachCount, 0);
  assert.equal(p.hp, p.maxHp);
});

test('鲋鱼王 · 红闪定向前换边会犁偏，隔泥引鱼则先停头再甩尾，金缝跟着实际腹节', () => {
  for (const early of [true, false]) {
    const b = enter('ze', 'li'),
      v = b.veins.list[1];
    p.reset(v.x - 200, 0);
    assert.equal(dash(1).gap, v.gap);
    p.press('sheath');
    until(() => v.st === 'wet');
    bot.set(1, 0);
    until(() => p.x > v.x + 245);
    bot.set(0, 0);
    until(() => b.ridge?.t > 0.12);
    if (early) {
      dash(-1);
      bot.set(-1, 0);
    }
    until(() => b.ridge?.locked);
    const end = b.ridge.end;
    assert.equal(b.ridge.bait === v, !early);
    if (!early) assert.ok(Math.abs(b.ridge.x - g.cam.x) + 115 < g.r.halfW / g.cam.zoom);
    go(0.1);
    bot.set(0, 0);
    assert.equal(b.ridge.end, end);
    until(() => b.open || b.move !== 'li');
    assert.equal(b.open, !early);
    assert.equal(g.cam.look, null);
    if (early) {
      assert.equal(v.st, 'wet');
      continue;
    }
    assert.equal(v.st, 'gone');
    const y = b.J[3][1];
    until(() => b.heave?.t > 0.18);
    assert.notEqual(b.J[3][1], y);
    assert.equal(b.belly.x, b.J[2][0]);
    assert.equal(p.hp, p.maxHp);
    g.render(dt);
  }
});

test('鲋鱼王 · 吸气时必须出刀，返泡后呛住，随后水花随它起身退尽', () => {
  for (const challenge of [false, true]) {
    const b = enter('ze', null, { phase: 2, challenge });
    until(() => b.inhale > 0.13, 22);
    const nearest = () => g.haz.find((q) => q.turnBack && !q.back && Math.hypot(q.x - p.x, q.y - p.cy) < 152);
    until(() => nearest() && p.st !== 'hurt', 1.7);
    assert.equal(b.breachCount, 0);
    p.f = Math.sign(nearest().x - p.x) || p.f;
    p.press('atk');
    until(() => b.open, 1.5);
    assert.ok(b.heave.sea && b.gap === b.belly);
    assert.equal(b.breachCount, 1);
    until(() => b.heave?.t > 0.17);
    g.render(dt);
    until(() => !b.open);
    assert.equal(b.heave, null);
  }
});

test('鲋鱼王 · 试招换到沙下新路线时，旧鱼头不再顶出一截折返的鱼身', () => {
  const b = enter('ze', 'li');
  const v = b.veins.list[1];
  p.reset(v.x - 200, 0);
  g.update(dt);
  assert.ok(b.hidden && b.py < -150);
  assert.ok(b.J.every(([, y]) => y < -150));
  assert.ok(b.path[0][1] < -150);
});

test('鲋鱼王 · 红光定向时与鱼鳍在泥的同侧，鱼在泥边停住，不能蹭湿泥直接破', () => {
  for (const challenge of [false, true]) {
    const b = enter('ze', 'li', { challenge }),
      v = b.veins.list[1];
    p.reset(v.x - 200, 0);
    v.open();
    until(() => !!b.ridge);
    const side = Math.sign(b.ridge.x - v.x);
    p.reset(v.x + side * 85, 0);
    until(() => b.ridge?.locked);
    assert.equal(b.ridge.bait, null);
    assert((b.ridge.end - v.x) * side >= 90);
    until(() => b.open || b.move !== 'li');
    assert.ok(!b.open && v.st === 'wet');
  }
});
