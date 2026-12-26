// Observe the actual combat clock without a renderer. The bot hears fx.glint,
// so a longer visual cue must not produce another light, sound or hit.
import assert from 'node:assert/strict';
import test from 'node:test';
import { boot, RING } from '../tools/headless.mjs';

const { g } = await boot({ also: RING });
const { ring } = globalThis;
const dt = 1 / 120;

function watch(who, move, count = 1) {
  globalThis.__seed(5);
  const bout = ring.enter(g, { who: [[who, 1]], dist: 150, move: { [who]: move } });
  const enemy = bout.boss || bout.back[0].e;
  if (bout.boss) {
    if (g.lesson) g.lesson.hold = () => false;
    enemy.since = 1e9;
    enemy.left = enemy.G.n;
    enemy.toldFaces = 1;
    enemy.next(0.05);
  }
  g.ts = 1;
  const p = g.player, x = p.x;
  const rows = [], lights = [], sounds = [], hits = [];
  const seen = new Map();
  const sfx = g.sfx, glint = g.fx.glint;
  let frame = 0, flashes = 0;
  g.sfx = function (name, ...args) {
    if (name === 'glint') sounds.push(frame);
    return sfx.call(this, name, ...args);
  };
  g.fx.glint = function (...args) {
    lights.push(frame);
    return glint.apply(this, args);
  };
  p.hurt = () => {
    if (!hits.length || frame - hits.at(-1) > 18) hits.push(frame);
    return null;
  };
  try {
    for (frame = 1; frame <= 120 * 7; frame++) {
      p.x = x;
      g.update(dt);
      for (const [e, m] of g.combat.tells) {
        const point = m.point ? m.point() : e.rig.j.tip;
        assert.ok(point.every(Number.isFinite), who + '.' + move);
        if (!seen.has(m)) {
          const row = { ...m, at: frame, last: frame, hidden: e.hidden };
          rows.push(row);
          seen.set(m, row);
          if (!m.preparing) flashes++;
        }
        seen.get(m).last = frame;
      }
      if (count === 0 ? lights.length && frame > lights[0] + 40 : flashes >= count && frame >= rows.at(-1).at + 47)
        break;
    }
  } finally {
    g.sfx = sfx;
    g.fx.glint = glint;
    delete p.hurt;
  }
  return { rows, lights, sounds, hits };
}

for (const [who, move] of [
  ['ge', 'heng'], ['four', 'stab'], ['ding', 'pi'], ['ze', 'wei'], ['jing', 'xiu'],
  ['kun', 'claw'], ['qiao', 'bi'], ['paper', 'zheng'], ['deng', 'gan'], ['spear', 'thrust'],
]) {
  test(who + '.' + move + ' 白招先亮约 0.14 秒，原声与主闪仍在原拍', () => {
    const { rows, lights, sounds } = watch(who, move);
    const [a, b] = rows;
    assert.ok(a?.melee && a.preparing && !a.red);
    assert.ok(b?.melee && !b.preparing && !b.red);
    assert.ok(a.pre > 0.12 && a.pre <= 0.14 + 1e-8, a.pre);
    assert.ok(Math.abs(a.left - a.total - a.pre) < 1e-9);
    assert.ok(Math.abs((b.at - a.at) * dt - a.pre) < dt + 1e-8);
    assert.equal(a.last + 1, b.at);
    assert.ok(Math.abs(b.total - 0.34) <= dt);
    assert.equal(b.at, lights[0]);
    assert.equal(b.at, sounds[0]);
    assert.ok(Math.abs((b.last - b.at + 1) * dt - b.total) <= dt + 1e-8);
  });
}

test('伶人连袖和三枪逐段显示，短暂回手不拖长，三枪跟着手中枪尖', () => {
  for (const [move, expected] of [['stab', [47, 167]], ['spear', [50, 128, 232]]]) {
    const { rows, lights, sounds, hits } = watch('four', move, expected.length);
    assert.deepEqual(lights, expected);
    assert.deepEqual(sounds, expected);
    assert.deepEqual(hits, move === 'stab' ? [89, 209] : [89, 167, 272]);
    assert.equal(rows.length, expected.length * 2);
    for (const [i, at] of expected.entries()) {
      const a = rows[2 * i], b = rows[2 * i + 1];
      assert.ok(a.melee && a.preparing && b.melee && !b.preparing);
      assert.equal(a.last + 1, b.at);
      assert.equal(b.at, at);
      if (move === 'spear') assert.ok(a.point && b.point);
      if (i === 1) assert.ok(a.pre > 0 && a.pre <= (move === 'stab' ? 0.1 : 0.08) + 1e-8);
    }
  }
});

test('连段按下一刀算剩余时间，回扫和短连刺不补声音或旧闪光', () => {
  for (const [who, move, count] of [
    ['spear', 'triple', 3], ['brute', 'sweep', 2], ['chan', 'sleeves', 3],
    ['jian', 'hui', 2], ['wei', 'san', 3], ['ci', 'hua', 3], ['han', 'rake', 2],
  ]) {
    const { rows, lights, sounds, hits } = watch(who, move, count);
    const main = rows.filter((m) => m.melee && !m.preparing);
    assert.equal(main.length, count, who);
    assert.equal(hits.length, count, who);
    for (const [i, m] of main.entries()) {
      assert.ok(Math.abs((hits[i] - m.at) * dt - m.left) < 0.025, who + '.' + i);
      if (who === 'ci') assert.ok(m.hidden && m.point && m.last - m.at > 36);
    }
    if (who === 'spear') {
      assert.deepEqual(lights, [main[0].at, hits[1], hits[2]]);
      assert.deepEqual(sounds, [main[0].at]);
    }
    if (who === 'brute') assert.deepEqual(sounds, [main[0].at]);
  }
});

test('非标准出手按各自提前量，短蓄势不强拖到 0.48 秒', () => {
  for (const [who, move, count] of [
    ['kun', 'dive', 1], ['dove', 'stoop', 1], ['ze', 'bai', 2], ['nong', 'lun', 3],
    ['jing', 'lian', 4], ['ding', 'sang', 5], ['shuang', 'fan', 2], ['qiao', 'zhao', 1],
  ]) {
    const { rows, lights } = watch(who, move, count);
    assert.deepEqual(rows.filter((m) => m.melee && !m.preparing).map((m) => m.at), lights, who);
    assert.equal(rows.filter((m) => m.preparing).length, count, who);
    if (move === 'dive') assert.equal(rows[1].total, 0.06);
    if (move === 'stoop') assert.ok(Math.abs(rows[1].total - 0.15) < dt);
  }
});

test('红招、抛射、地面音环没有白色近战前奏，原有信号仍在', () => {
  for (const [who, move] of [
    ['ge', 'ci'], ['spear', 'leap'], ['bow', 'volley'], ['four', 'bloom'], ['chan', 'petals'],
    ['ze', 'zhu'], ['ze', 'pao'], ['kun', 'spit'], ['qiao', 'huan'], ['niao', 'yan'],
  ]) {
    const { rows, lights } = watch(who, move, 0);
    assert.ok(lights.length, who);
    assert.ok(rows.every((m) => !m.preparing && !m.melee), who);
    if (move === 'ci' || move === 'leap') assert.ok(rows.some((m) => m.red));
    if (move === 'petals' || move === 'spit') assert.ok(rows.some((m) => !m.red));
  }
});

test('中断、替身离场、换相、重开均清理挂起的近战提示', () => {
  const c = g.combat;
  const { boss } = ring.enter(g, { who: [['nong', 1]] });
  boss.run(boss.white(0.7));
  boss.drive(dt);
  assert.ok(boss.preFlash);
  boss.halt();
  assert.equal(boss.preFlash, null);
  const paper = boss.standing[0];
  c.prepare(paper, 0.46);
  assert.ok(c.tells.has(paper));
  boss.halt();
  assert.equal(c.tells.size, 0);
  c.prepare(boss, 0.46);
  boss.phase++;
  c.step(dt);
  assert.equal(c.tells.size, 0);
  const enemy = ring.enter(g, { who: [['spear', 1]] }).back[0].e;
  enemy.thrust();
  c.prepare(enemy, 0.46);
  enemy.leap();
  assert.equal(c.tells.size, 0);
  enemy.thrust();
  c.prepare(enemy, 0.46);
  enemy.to('hurt');
  assert.equal(c.tells.size, 0);
  c.signal(enemy, true);
  c.cancelWhite(enemy);
  assert.ok(c.tells.get(enemy).red);
  g.load('four');
  assert.equal(c.tells.size, 0);
});
