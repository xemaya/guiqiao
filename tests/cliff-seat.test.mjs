import assert from 'node:assert/strict';
import test from 'node:test';
import { Batch, STRIDE } from '../src/batch.js';
import { PAINT } from '../src/figure.js';
import { Zhu } from '../src/people/zhu.js';

test('扶摇海崖边同坐，宵烛的衣摆和灯都在，起身后仍按断柱数褪色', () => {
  const g = { scn: { seated: true }, player: { x: 62, vx: 0 } };
  const zhu = new Zhu(g, { x: 0, y: 2 });
  zhu.sits = true;
  zhu.pale = 0.84;
  const b = new Batch(2048);
  for (const t of [0.01, 0.8, 2.4]) {
    zhu.update(t);
    b.reset();
    zhu.paint(b);
    const [lx, ly] = zhu.lamp();
    let hem = false, lamp = false;
    for (let j = 0; j < b.n * STRIDE; j += STRIDE) {
      assert.equal(b.d[j + 10], PAINT.sky);
      assert(Math.abs(b.d[j + 9] - 0.65) < 1e-5);
      if (b.d[j + 1] < zhu.y) hem = true;
      if (Math.hypot(b.d[j] - lx, b.d[j + 1] - ly) < 15) lamp = true;
    }
    assert(hem && lamp);
  }
  g.scn.seated = zhu.sits = false;
  zhu.update(0.2);
  b.reset();
  zhu.paint(b);
  assert(b.n > 0);
  assert.equal(b.d[10], PAINT.people);
  assert(b.d.subarray(0, b.n * STRIDE).some((v, i) => i % STRIDE === 9 && v === 0));
});
