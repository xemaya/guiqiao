import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, RING } from '../tools/headless.mjs';
import { frameOf, PAINT, sizeOf } from '../src/figure.js';
import { PAINTINGS, FIRST } from '../src/paintings.js';
import { Batch, STRIDE } from '../src/batch.js';
import { drawPlate } from '../src/drawings/ford.js';

const { g, bot } = await boot({ also: RING });
const { ring } = globalThis;
const poses = ['walk0', 'walk1', 'side', 'sweep', 'coil', 'thrust', 'over', 'crush'];
const mesh = new Batch(12000);
function start() {
  bot.set(0, 0);
  globalThis.__seed(42);
  const { boss } = ring.enter(g, { who: [['ge', 1]], god: true, dist: 300 });
  boss.halt();
  boss.rig.still = true;
  return boss;
}

test('守渡：独立图集含十个动作。矩形、头、刃端与甲片都在画内，标题不等这张图', () => {
  const image = readFileSync(new URL('../assets/art/cast_ford.webp', import.meta.url));
  assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X');
  const [W, H] = sizeOf('ford');
  assert.deepEqual([image.readUIntLE(24, 3) + 1, image.readUIntLE(27, 3) + 1], [W, H]);
  assert(W <= 4096 && H <= 4096);
  assert(PAINTINGS.includes('cast_ford') && !FIRST.includes('cast_ford'));
  for (const n of [...poses, 'sleep', 'hurt']) {
    const q = frameOf('ford', 'ge.' + n);
    const [x, y, w, h] = q.r;
    assert(x >= 0 && x + w <= W && y >= 0 && y + h <= H);
    assert(q.cells.length > 0 && q.cells.length * 6 + 80 < 9000);
    const points = [q.o, q.h, q.t, ...Object.values(q.plates || {}).flat(), ...(q.relief || []).flat()];
    for (const [u, v] of points) assert(u >= 0 && v >= 0 && u <= w && v <= h, n);
  }
});

test('守渡：左右朝向和八张动作的两片胸甲可单独取下，旧帧不会重现', () => {
  const b = start();
  assert.equal(b.rig.cast, 'ford');
  assert.deepEqual([b.w, b.h], [44, 236]);
  for (const f of [-1, 1])
    for (const n of poses) {
      b.rig.stop();
      b.rig.update(1 / 60, b.x, 0, f, n, null, 9999);
      const counts = {};
      for (const [white, red] of [
        [1, 1],
        [0, 1],
        [1, 0],
        [0, 0],
      ]) {
        b.plates = { white, red };
        mesh.reset();
        b.draw(mesh);
        assert.equal(mesh.n, b.own.n);
        counts['' + white + red] = mesh.n;
        const vertices = mesh.d.subarray(0, mesh.n * STRIDE);
        assert(vertices.every(Number.isFinite));
        for (let i = 0; i < vertices.length; i += STRIDE) {
          assert.equal(vertices[i + 10], PAINT.ford);
          assert(vertices[i + 4] > 0 && vertices[i + 4] < 1 && vertices[i + 5] > 0 && vertices[i + 5] < 1);
        }
      }
      assert(counts['11'] > counts['10'] && counts['11'] > counts['01']);
      assert(counts['01'] > counts['00'] && counts['10'] > counts['00']);
      assert.equal(counts['11'] + counts['00'], counts['01'] + counts['10']);
      assert.equal(counts['00'], b.rig.frame().cells.length * 6);
      for (const plate of ['white', 'red']) {
        mesh.reset();
        drawPlate(mesh, b.rig, plate);
        const fr = b.rig.frame();
        const quad = fr.plates[plate].map(([x, y]) => b.rig.to(fr, b.rig.m, x, y));
        for (let i = 0; i < mesh.n * STRIDE; i += STRIDE) {
          const x = mesh.d[i],
            y = mesh.d[i + 1];
          assert(Math.abs(x - b.x) < 2 * b.w && y > b.y + b.h / 4 && y < b.y + b.h, n);
          // UV triangles must stay inside the authored socket even when mirrored.
          for (let j = 0; j < quad.length; j++) {
            const [u, v] = quad[j],
              [s, t] = quad[(j + 1) % quad.length];
            assert(f * ((s - u) * (y - v) - (t - v) * (x - u)) < 0.08, n + ' / ' + plate);
          }
        }
      }
    }
});

test('守渡：横戈蓄在身后，直刺收在腰前，出手和顿地各与判定对齐', () => {
  for (const f of [1, -1])
    for (const [move, wind, hit, reach] of [
      ['heng', 'side', 'sweep', 320],
      ['ci', 'coil', 'thrust', 270],
      ['dun', 'over', 'crush', 150],
    ]) {
      const b = start();
      b.x = b.mid;
      b.f = f;
      b.vx = b.vy = 0;
      g.player.reset(b.x + f * 375, 0);
      b.move = move;
      b.run(b[move]());
      let prep = null,
        attempt = null;
      for (let i = 0; i < 175; i++) {
        b.update(1 / 120);
        const [x, y] = b.rig.j.tip,
          dx = (x - b.x) * f;
        if (b.rig.fr === wind) prep = [dx, y];
        if (b.rig.fr === hit) {
          attempt = [dx, y];
          break;
        }
      }
      assert(prep && attempt, move);
      if (move === 'heng') assert(prep[0] < -100 && prep[1] > 160);
      if (move === 'ci') assert(prep[0] > 80 && prep[1] < 115);
      assert(Math.abs(attempt[0] - reach) < 10, move + ' ' + attempt);
      assert(Math.abs(attempt[1] - (move === 'dun' ? 0 : 100)) < 12, move + ' ' + attempt);
    }
});

test('守渡：每次只落对应的一片，金缝仍在离地 86，散场后不再穿回整甲', () => {
  const b = start();
  b.rig.update(0.1, b.x, 0, b.f, 'walk0', null, 9999);
  const before = g.fx.debris.length;
  b.drop('red');
  b.drop('red');
  assert.equal(g.fx.debris.length, before + 1);
  assert.deepEqual(b.plates, { white: 1, red: 0 });
  b.drop('white');
  assert.equal(g.fx.debris.length, before + 2);
  assert(b.open);
  b.update(0.08);
  assert.equal(b.rig.fr, 'hurt');
  assert.equal(b.gap.y - b.y, 86);
  b.finish();
  b.to_('sleep');
  assert.equal(b.fr, 'hurt');
});
