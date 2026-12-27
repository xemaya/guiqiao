import test from 'node:test';
import assert from 'node:assert/strict';
import { Batch, STRIDE, M } from '../src/batch.js';
import { Renderer } from '../src/render.js';
import { SHEETS, PAINT, solid } from '../src/figure.js';
import { Blows } from '../src/blows.js';
import { drawSignals } from '../src/combat/signals.js';
import { seed, rnd } from '../src/util.js';

const warn = [1, 0.13, 0.05, 0.85];
const marks = [M.AIM, M.BEAM, M.FAN, M.TRACE];

test('预警、射线、扇面与飞矢各用独立笔触，画锋以外的散墨不改变方向与端点', () => {
  assert.equal(new Set(marks).size, 4);
  const b = new Batch(1024);
  for (const m of marks) {
    for (const [x, y] of [
      [1200, 0],
      [-560, 430],
      [0, -900],
      [14, 6],
    ]) {
      b.reset();
      assert.equal(b.brushed, false);
      b.seam(73, 47, x + 73, y + 47, 10, warn, m, 1.3, 1, 3);
      assert(b.brushed && b.n >= 18 && b.n <= 108 && b.n % 6 === 0);
      for (let i = 0; i < b.n; i++) {
        const start = STRIDE * i;
        assert.equal(b.d[start + 10], m);
        const u = b.d[start + 4],
          dx = b.d[start] - 73,
          dy = b.d[start + 1] - 47;
        assert(Math.abs((dx * x + dy * y) / (x * x + y * y) - u) < 1e-5);
      }
      const piece = b.copy(0, b.n);
      assert(piece.every(Number.isFinite));
      b.reset();
      b.put(piece, 45, 0, Math.PI / 2, 10, 20);
      assert(b.brushed && b.d[2] === 3 && b.d[3] === piece[3]);
    }
    b.reset();
    b.seam(1, 2, 1, 2, 7, warn, m, 1);
    b.seam(1, 2, 3, 4, 0, warn, m, 1);
    b.seam(1, 2, 3, 4, 9, [0, 0, 0, 0], m, 1);
    assert.equal(b.n, 0);
    assert(!b.brushed);
  }
});

test('试招全图集同驻，笔触只借用本批空槽，拷入的实色剪影和下一批人物不串图', () => {
  const b = new Batch(500);
  const r = Object.assign(Object.create(Renderer.prototype), {
    seats: {},
    tex: { blade_ink: { tex: 'stroke' } },
    cast: (n) => n,
  });
  const art = new Batch(100);
  const stamp = (i) => art.quad(0, 0, 16, 20, 0, warn, i % 2 ? solid(PAINT[SHEETS[i]]) : PAINT[SHEETS[i]]);
  const ink = () => b.seam(17, 0, 24, 44, 12, warn, M.BEAM, 0.5);
  for (let missing = -1; missing < SHEETS.length; missing++) {
    art.reset();
    b.reset();
    for (let i = 0; i < SHEETS.length; i++) if (i !== missing) stamp(i);
    ink();
    b.d.set(art.copy(0, art.n), b.n * STRIDE);
    b.n += art.n;
    const seats = r.sheets(b);
    assert.equal(seats.uBrush, missing);
    SHEETS.forEach((n, i) => assert.equal(seats['uA' + i], i === missing ? 'stroke' : n));
    b.reset();
    assert.equal(r.sheets(b).uBrush, -1);
    SHEETS.forEach((n, i) => assert.equal(r.seats['uA' + i], n));
  }
  delete r.tex.blade_ink;
  ink();
  assert.equal(r.sheets(b).uBrush, -1);
});

test('三连箭提示留空露尖，靠近缩小，已穿过或已弹回的箭不再提示', () => {
  const b = new Batch(4096);
  const g = { player: { x: 0, cy: 85, ctl: true }, shots: [], haz: [], waves: [] };
  const blows = new Blows(g),
    combat = { g, tells: new Map() };
  for (const delta of [-0.14, 0, 0.14]) blows.shoot(310, 85 + delta * 190, Math.PI + delta, 1400, 14, {});
  const start = structuredClone(g.shots);
  seed(971);
  blows.draw(b);
  assert(b.brushed && b.copy(0, b.n).every(Number.isFinite));
  assert.deepEqual(g.shots, start);
  const next = rnd();
  seed(971);
  assert.equal(next, rnd());
  const radius = () => {
    b.reset();
    drawSignals(combat, b);
    const corners = b.copy(0, b.n);
    assert(corners.every(Number.isFinite));
    for (let i = 10; i < corners.length; i += STRIDE) assert.equal(corners[i], M.RETURN);
    return b.n && Math.hypot(b.d[0] - g.shots[0].x, b.d[1] - g.shots[0].y);
  };
  const full = radius();
  assert(full > 20 && full < 32);
  assert.equal(b.n, 18);
  g.shots[1].spent = true;
  g.shots[2].back = true;
  g.shots[0].x = 80;
  assert(radius() < full && b.n === 6);
  g.shots[0].back = true;
  assert.equal(radius(), 0);
});
