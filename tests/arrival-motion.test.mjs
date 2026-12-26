import assert from 'node:assert/strict';
import test from 'node:test';
import { taking, GRAB, DISTANCE } from '../src/opening/arrival.js';
import { drawMotion, drawSteel } from '../src/opening/draw.js';
import { Batch, STRIDE } from '../src/batch.js';
import { boot } from '../tools/headless.mjs';

const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const close = (a, b) => assert(Math.abs(a - b) < 1e-6, String([a, b]));

test('落碑取刀逐帧检查，腕到柄、握紧再提，鞘尖不穿过脚', () => {
  const feet = [];
  for (let i = 0; i < 140; ++i) {
    const t = i / 120;
    const q = taking(t);
    const { joint, scale, fingers, sole } = q.pose;
    close(q.y - (sole - joint[1]) * scale, 0);
    const toe = q.x + ((q.standing ? 631 : 1395) - joint[0]) * scale;
    feet.push(toe);
    const tip = [q.hilt[0] + 130 * Math.sin(q.tilt), q.hilt[1] - 130 * Math.cos(q.tilt)];
    assert(tip[0] > toe + 10 && tip[1] >= -1e-6);
    if (t < GRAB) {
      assert(q.hand[0] <= DISTANCE && q.forearm.ex < DISTANCE);
      assert.deepEqual(q.hilt, [DISTANCE, 130]);
      const { elbow, ex, ey } = q.forearm;
      close(length([ex, ey], [q.x, q.y]), length(elbow, joint) * scale);
      close(length([ex, ey], q.hand), length(elbow, fingers) * scale);
    } else {
      close(length(q.hand, q.hilt), 0);
      close(length([q.x, q.y], q.hand), length(joint, fingers) * scale);
    }
  }
  close(length(taking(GRAB - 0.001).hand, taking(GRAB).hand), 0);
  assert(Math.max(...feet) - Math.min(...feet) < 0.1);
});

test('刀尖离开鞘口以前共轴，刀穗跟镡，落势与可控站姿相接', () => {
  const b = new Batch(640);
  const shoulder = [-7.2, 124], elbow = [-30.4, 104.8], grip = [-47.6, 89.6], tip = [-113, 48];
  for (let i = 30; i < 91; ++i) {
    const t = i / 100;
    const q = drawMotion(t);
    close(length(q.upper(...shoulder), shoulder), 0);
    close(length(q.upper(...elbow), q.lower(...elbow)), 0);
    close(length(q.lower(...grip), q.weapon(...grip)), 0);
    close(length(q.weapon(...tip), q.fist), length(tip, grip));
    close(length(q.fringe(-49.2, 83.2), q.weapon(-49.2, 83.2)), 0);
    const [x, y] = q.weapon(...tip);
    assert(y > 0);
    if (t <= 0.69) {
      const [mx, my, a] = q.sheath;
      close((x - mx) * Math.sin(a) - (y - my) * Math.cos(a), 0);
      if (t === 0.69) assert(x < mx - 6);
    }
    b.reset();
    drawSteel(b, { x: 0, y: 0, f: 1 }, t);
    assert(b.n > 100 && b.n < b.max);
    assert(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
  }
  const rest = drawMotion(0.91);
  close(length(rest.weapon(...tip), tip), 0);
  close(length(rest.elbow, elbow), 0);
});

test('握刀近景直接起步时脚在画内，手上是唯一一把刀', async () => {
  const { g } = await boot();
  g.fast = false;
  g.menu.close();
  g.save.game = {};
  delete g.book.seen.learn;
  g.flow.start('new');
  g.advance(2.78);
  assert(g.pro?.lifted && g.cam.zoom > 4);
  g.key('r');
  g.advance(0.02);
  assert(!g.pro && g.player.ctl && g.scn.state.swordTaken);
  const [x, y] = g.cam.project(g.r, g.player.x, g.player.y);
  assert(x > 0.05 && x < 0.95 && y > 0.05 && y < 0.95);
});
