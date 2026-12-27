// Real landmarks in the receive painting and the cut between the two live takes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GRAB, taking } from '../src/opening/arrival.js';
import { CONTACT, stroke } from '../src/opening/half-inch.js';
import { braking, diveAt } from '../src/dreams/four/lamp-motion.js';
import { LAMP } from '../src/dreams/four/lamp.js';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const same = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);

test('接刀：切近景时先屈膝受力，肩绕柄起，前后脚的两段骨长不变', () => {
  const start = taking(GRAB),
    crouch = taking(GRAB - 1 / 120);
  const { scale, joint } = start.pose;
  const local = (x, y) => [(x - joint[0]) * scale, (joint[1] - y) * scale];
  const hip = local(476, 635);
  const legs = [
    [local(340, 765), local(253, 878)],
    [local(554, 765), local(566, 888)],
  ];
  assert(start.shoulder[1] < -15);
  assert(Math.abs(start.y + start.shoulder[1] - crouch.y) < 15);
  let previous = start;
  for (let i = 0; i <= 60; i++) {
    const q = taking(GRAB + i / 120);
    const [sx, sy] = q.shoulder,
      [ax, ay] = local(...q.pose.fingers);
    same(q.x + sx + ax * Math.cos(q.angle) - ay * Math.sin(q.angle), q.hilt[0]);
    same(q.y + sy + ax * Math.sin(q.angle) + ay * Math.cos(q.angle), q.hilt[1]);
    const waist = [
      sx + hip[0] * Math.cos(q.lean) - hip[1] * Math.sin(q.lean),
      sy + hip[0] * Math.sin(q.lean) + hip[1] * Math.cos(q.lean),
    ];
    legs.forEach(([bend, heel], j) => {
      const now = [bend[0] + q.knees[2 * j], bend[1] + q.knees[2 * j + 1]];
      same(distance(now, heel), distance(bend, heel));
      same(distance(now, waist), distance(bend, hip));
    });
    assert(distance(previous.shoulder, q.shoulder) < 1);
    previous = q;
  }
  for (const q of [previous, taking(GRAB, true)]) {
    for (const v of [...q.shoulder, ...q.knees, q.lean]) same(v, 0);
  }
});

test('半寸：两次触木前仍在加速，木声落下才回弹', () => {
  for (const n of [1, 2]) {
    const gap = (t) => stroke(n, t).gap;
    const dt = 1 / 240;
    assert(gap(CONTACT - dt) - gap(CONTACT) > gap(dt * 2) - gap(dt));
    assert(gap(CONTACT + dt) > gap(CONTACT));
    assert(gap(CONTACT) > 0);
  }
});

test('宵烛：提灯停身仍承着来势，换取景后沿用同一批余烬和雪', () => {
  const start = braking(0),
    stop = braking(3.35);
  same(start.x, 0.67);
  same(start.y, 0.92);
  same(start.roll, -0.1);
  assert(braking(0.12).y < start.y && braking(0.12).roll < start.roll);
  assert(Math.abs(stop.roll) < 0.04 && Math.abs(stop.x - 0.12) < 0.01);
  const values = (t) => {
    const sparks = [],
      snow = [],
      ends = [];
    const scene = Object.create(LAMP.Scene.prototype);
    scene.st = {
      t: 9.25 + t,
      dot(...v) {
        sparks.push(v);
      },
      flush() {},
      snow(v) {
        snow.push(v);
      },
      hang() {},
      end(v) {
        ends.push(v);
      },
    };
    const lamp = diveAt(1);
    scene.roofs(lamp);
    scene.afterglow(t, lamp);
    const trail = sparks.slice();
    scene.bank(lamp, t);
    return { trail, snow, ends };
  };
  const a = values(-1e-6),
    b = values(0);
  assert(a.trail.length > 0);
  assert.equal(a.trail.length, b.trail.length);
  for (let i = 0; i < a.trail.length; i++) assert(distance(a.trail[i], b.trail[i]) < 0.01);
  assert.deepEqual(a.snow, b.snow);
  assert(!b.ends[0].flash);
});
