import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Batch, STRIDE } from '../src/batch.js';

const { g, bot, seedWorld } = await boot({
  also: RING + "import {rnd} from './util.js'; globalThis.nextRoll = rnd;",
});
const buffer = new Batch();
const dt = 1 / 120;

function meet(key, move, dist, challenge = false, phase = 1) {
  seedWorld(3);
  bot.set();
  const room = ring.enter(g, { who: [[key, 1]], on: 'four', move: { [key]: move }, dist, phase, challenge });
  g.god = false;
  g.ts = 1;
  return room.boss || room.back[0].e;
}

function until(stop, frames = 600) {
  for (let i = 0; i < frames && !stop(); i++) g.update(dt);
  assert.ok(stop(), String(stop));
}

// Coordinates painted on a key pose, before the stance and facing are applied.
function point(r, x, y) {
  const q = r.frame(r.body.frame);
  return r.to(q, r.body, q.o[0] + x / q.s, q.o[1] - y / q.s, 0);
}

test('枪兵起势后脚踩住，直刺枪尖送到判定前缘，受击向后卸力', () => {
  const e = meet('spear', 'thrust', 205),
    r = e.rig;
  until(() => e.st === 'wind');
  const heel = point(r, -60, 0);
  while (e.st === 'wind') {
    const foot = point(r, -60, 0);
    assert.ok(Math.abs(foot[0] - heel[0]) < 1);
    assert.ok(Math.abs(foot[1] - e.y) < 1);
    g.update(dt);
  }
  assert.equal(r.fr, 'thrust');
  const tip = point(r, r.body.tx, r.body.ty);
  assert.ok(Math.abs((tip[0] - e.x) * e.f - 230) < 4);
  assert.ok(Math.abs(tip[1] - e.y - 92) < 2);

  const other = meet('spear', 'thrust', 205, true);
  until(() => g.combat.tells.get(other)?.left < 0.075);
  g.key('atk');
  until(() => other.st === 'hurt' && other.rig.hit < 0.06);
  const recoil = other.rig.body.shift;
  until(() => other.rig.hit > 0.31);
  assert.ok(other.rig.body.shift > recoil + 4);
  assert.equal(g.player.hp, 100);
});

test('弓手先拉开手与弓的间距，放弦后箭仍能原拍格回', () => {
  const e = meet('bow', 'volley', 540),
    r = e.rig;
  until(() => e.st === 'wind' && e.t > 0.02);
  const draw = () => Math.abs(point(r, 74, 132)[0] - point(r, -1, 132)[0]);
  const start = draw();
  until(() => e.t > 0.78);
  assert.ok(draw() > start + 12);
  until(() => g.shots.some((q) => Math.abs(q.x - g.player.x) < 160));
  g.key('atk');
  until(() => e.gone);
  assert.equal(g.player.hp, 100);
});

test('雷公槌从身后送过肩，落地前过渡，不提前砸中', () => {
  const e = meet('lei', 'zhen', 390, true);
  until(() => e.mark && e.rig.body.frame === 'sweep');
  assert.equal(e.rig.fr, 'over');
  assert.ok(e.mark.T - e.mark.t > 0 && e.mark.T - e.mark.t < 0.073);
  assert.equal(g.player.hp, 100);
  until(() => !e.mark);
  assert.equal(e.rig.body.frame, 'crush');
  assert.equal(g.player.hp, 82);
});

test('可见身段不改碎片原网格、战斗锚点或游戏随机序列', () => {
  const e = meet('chan', 'petals', 310);
  until(() => e.st === 'wind' && Math.abs(e.rig.m.sx) < 0.12);
  const r = e.rig,
    joints = structuredClone(r.j);
  const span = Math.abs(point(r, 42, 88)[0] - point(r, -42, 88)[0]);
  assert.ok(span > 70, '转身不能夹成纸线');
  seedWorld(12);
  const roll = nextRoll();
  seedWorld(12);
  buffer.reset();
  e.draw(buffer);
  assert.equal(nextRoll(), roll);
  assert.deepEqual(r.j, joints);
  e.repaint();
  buffer.reset();
  r.sheet(buffer, r.fr, r.m, 1);
  assert.deepEqual(e.own.copy(0, e.own.n), buffer.copy(0, buffer.n));
});

for (const challenge of [false, true]) {
  test((challenge ? '挑战' : '普通') + ' · 六位敌人每招按 60 帧抽取，预警跟原兵器，画面网格不翻折', () => {
    for (const [key, dist] of Object.entries({ spear: 245, bow: 527, chan: 245, lei: 250, four: 245, ding: 430 })) {
      for (const { id, age } of ring.who(key).moves) {
        const e = meet(key, id, dist, challenge, age),
          r = e.rig;
        let last = 0,
          minimum = Infinity;
        for (let i = 0; i < 540; i++) {
          if (challenge && i - last > 34 && g.combat.tells.get(e)?.left < 0.08) {
            g.key('atk');
            last = i;
          }
          g.update(dt);
          if (i % 2 || !r.active || e.gone) continue;
          const d = r.body,
            q = r.frame(d.frame);
          if (g.combat.tells.has(e)) {
            const tip = r.to(q, d, q.t[0], q.t[1], 0);
            assert.ok(Math.hypot(tip[0] - r.j.tip[0], tip[1] - r.j.tip[1]) < 0.01, key + '/' + id);
          }
          buffer.reset();
          r.sheet(buffer, d.frame, d, 1);
          const v = buffer.d;
          for (let j = 0; j < buffer.n * STRIDE; j += STRIDE * 3) {
            const a = j + STRIDE,
              b = a + STRIDE;
            const cross = (v[a] - v[j]) * (v[b + 1] - v[j + 1]) - (v[a + 1] - v[j + 1]) * (v[b] - v[j]);
            minimum = Math.min(minimum, cross * r.f * d.flip);
          }
        }
        assert.ok(Number.isFinite(minimum) && minimum > 0, key + '/' + id + ' 面积 ' + minimum);
      }
    }
  });
}
