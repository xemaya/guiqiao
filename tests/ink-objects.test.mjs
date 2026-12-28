import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAINT, SHEETS } from '../src/figure.js';
import { Renderer } from '../src/render.js';
import { M, Batch, STRIDE } from '../src/batch.js';
import { mark } from '../src/drawings/strikes.js';
import { relic, brush, rupture, inkPath } from '../src/drawings/relics.js';
import { BEFORE, ORDER } from '../src/dreams/index.js';
import { PAINTINGS, paintingsFor } from '../src/paintings.js';

const plate = 'close/relics',
  town = 'close/liang';
const props = 'seal slips crane lantern ink silk drum jade sleeve wave carp mirror'.split(' ');
const trails = ['cinnabar', 'moon', 'soot', 'celadon'];
const b = new Batch(8192);
test('专属画纸 · 十二件物和四笔互不串格，梁城只随末章进入', () => {
  const sheet = readFileSync(new URL('../assets/art/close/relics.webp', import.meta.url));
  assert.equal(sheet.toString('ascii', 12, 16), 'VP8X');
  assert.deepEqual([sheet.readUIntLE(24, 3) + 1, sheet.readUIntLE(27, 3) + 1], [960, 1920]);
  assert(PAINTINGS.includes(plate) && PAINTINGS.includes(town));
  for (const level of [BEFORE, ...ORDER]) {
    const list = paintingsFor(level);
    assert(list.includes(plate), level.id);
    assert.equal(list.includes(town), level.id === 'paper');
  }
  for (const [i, k] of props.concat(trails).entries()) {
    b.reset();
    if (i < 12) relic(b, k, 23, 51, -45, 62, 0.52);
    else
      brush(
        b,
        k,
        [
          [0, 0],
          [84, -4],
          [247, 80],
        ],
        [17, 45, 4],
      );
    assert(b.relics);
    const col = i < 12 ? i % 3 : 0,
      band = i < 12 ? Math.floor(i / 3) * 2 : 8 + i - 12;
    for (let t = 0; t < b.n * STRIDE; t += STRIDE) {
      const u = b.d[t + 4],
        v = 1 - b.d[t + 5];
      if (i < 12) assert(u > col / 3 && u < (col + 1) / 3, k);
      assert(v > band / 12 && v < (band + (i < 12 ? 2 : 1)) / 12, k);
      assert.equal(b.d[t + 10], M.RELIC);
    }
  }
});

test('凝帧与倒影 · 拷回批次时保留两种图集，重画不漂，耗尽顶点时不切出半个三角', () => {
  const paint = () => {
    b.reset();
    rupture(b, 70, 136, 233, 0.41, -1, 'jade');
    inkPath(b, 89, 372, -55, 120, 0.71);
    assert(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
    return b.copy(0, b.n);
  };
  const a = paint();
  assert.deepEqual(a, paint());
  b.reset();
  assert(!b.relics && !b.stamped);
  b.put(a, 0, 0, 0, 0, 0);
  assert(b.relics && b.stamped);
  const tiny = new Batch(8);
  relic(tiny, 'carp', 0, 10, 104);
  inkPath(tiny, 0, 1, 100, 0, 0.9);
  assert.equal(tiny.n, 6);
});

test('十六人物纹理全满时分段借槽，下一位人物仍读原图，刀锋、回环与物件各读自己的图', () => {
  for (let free = 0; free <= 3; free++) {
    b.reset();
    const trace = [],
      seats = {};
    const prog = { use: (v) => Object.assign(seats, v), set: (v) => Object.assign(seats, v) };
    const r = Object.assign(Object.create(Renderer.prototype), {
      cast: (n) => n,
      seats: {},
      cam: {},
      detail: {},
      P: { batch: prog },
      tex: { [plate]: { tex: 'prop' }, 'close/strikes': { tex: 'strike' }, blade_ink: { tex: 'ink' } },
      gl: {
        bindBuffer() {},
        bindVertexArray() {},
        bufferData() {},
        drawArrays(kind, off, len) {
          assert.equal(off, trace.length);
          for (let i = off; i < off + len; i++) {
            const m = b.d[i * STRIDE + 10];
            if (m === M.RELIC) assert.equal(seats['uA' + seats.uRelic], 'prop');
            if (m === M.STRIKE || m === M.RETURN) assert.equal(seats['uA' + seats.uStrike], 'strike');
            if (m >= 16)
              assert.equal(seats['uA' + (((m - 16) >> 3) * 4 + (m & 3))], SHEETS[((m - 16) >> 3) * 4 + (m & 3)]);
            if (m === M.BEAM && free >= 2) assert.equal(seats['uA' + seats.uBrush], 'ink');
            trace.push(m);
          }
        },
      },
    });
    const c = [1, 1, 1, 1];
    const person = (i) => b.quad(i, 50, 220, 260, 0, c, PAINT[SHEETS[i]]);
    for (let j = 0; j < SHEETS.length - free; j++) person(j);
    mark(b, 'silver', 35, 72, 154, 22);
    relic(b, 'lantern', 40, 94, 87);
    person(0);
    mark(b, 'loop', 60, 140, 136, 136);
    relic(b, 'drum', 20, 124, 138);
    b.seam(0, 3, 70, 6, 17, c, M.BEAM, 0.4);
    person(0);
    r.tris(b, {});
    assert.equal(trace.length, b.n);
    assert.equal(seats.uA0, SHEETS[0]);
  }
});
