import test from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../src/fx.js';
import { Batch, M, STRIDE } from '../src/batch.js';
import { PAINTINGS, FIRST } from '../src/paintings.js';
import { frameOf, SHEETS, Figure } from '../src/figure.js';
import { readFileSync } from 'node:fs';
import { dreamOf } from '../src/dreams/index.js';
import ART from '../src/art.json' with { type: 'json' };
import CAST from '../src/cast.json' with { type: 'json' };

test('风口、铜镜和落雪的单片粒子都有有限转角，不能出现黑色杂点', () => {
  const b = new Batch(60),
    fx = new FX({});
  fx.add({ x: 8, y: 9, m: M.PETAL, t: 0.25 });
  fx.add({ x: 2, y: 4, m: M.PETAL, t: 0.125, fl: 0 });
  fx.draw(b);
  assert.equal(b.n, 12);
  assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
  assert.equal(b.d[STRIDE * 6 + 2], 0);
});

test('新图集不占首屏，各帧矩形、网格、锚点和左右两向绘制有效', () => {
  assert.ok(SHEETS.length <= 16);
  const b = new Batch(5400);
  for (const key of SHEETS.slice(SHEETS.indexOf('ford') + 1)) {
    const asset = 'cast_' + key;
    assert.ok(PAINTINGS.includes(asset) && !FIRST.includes(asset), asset);
    const bytes = readFileSync(new URL('../assets/art/' + asset + '.webp', import.meta.url));
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8X');
    const [w, h] = CAST[key].size;
    assert.deepEqual([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1], [w, h]);
    for (const [name, q] of Object.entries(CAST[key].frames)) {
      const [x, y, rw, rh] = q.r;
      assert.ok(x >= 0 && y >= 0 && x + rw <= w && y + rh <= h, name);
      assert.ok(q.cells.length > 0 && q.cells.length < 701 && q.w.length < 2400, name);
      for (const a of [q.o, q.h, q.t].filter(Boolean))
        assert.ok(a[0] >= 0 && a[0] <= rw && a[1] >= 0 && a[1] <= rh, name);
      const fig = new Figure(key, '', { first: name });
      fig.still = true;
      for (const f of [-1, 1]) {
        b.reset();
        fig.update(0, 0, 0, f, name);
        fig.draw(b);
        assert.equal(b.n, 6 * q.cells.length, name);
        assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite), name);
      }
    }
  }
});

test('远景、独立陈设、悬岛和落脚材质均可加载', () => {
  for (const id of ['four', 'ding', 'ze', 'jing', 'kun', 'qiao', 'paper']) {
    const d = dreamOf(id),
      lv = d.level();
    for (const n of [
      ...d.look.lights.map((l) => l.far),
      ...lv.props.map((p) => p.n),
      ...lv.plats.map((p) => p.skin),
    ].filter(Boolean)) {
      if (n.startsWith('haoliang/')) continue;
      assert.ok(ART[n] && PAINTINGS.includes(n), id + '/' + n);
    }
  }
  for (const key of ['silt', 'snow', 'reef', 'mirror', 'barge', 'dock', 'jade']) assert.ok(ART['ground_' + key]);
});
