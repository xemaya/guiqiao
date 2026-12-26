import test from 'node:test';
import assert from 'node:assert/strict';
import { bond, bondPose, tassel, tasselPose } from '../src/drawings/touch.js';

function frame(draw, aspect, t) {
  let uniforms;
  draw({
    asp: aspect, tex: { 'close/touch': { tex: 'plate' } }, bg: { tex: 'stage' },
    lampThread: {}, heldHands: {}, full(_, values) { uniforms = values; },
  }, t, draw === bond ? 1.7 : 2.7);
  return uniforms;
}

test('理穗时灯环拴着穗头，每一段弧长守恒，灯火从接触帧起亮', () => {
  for (let n = 0; n <= 324; ++n) {
    const t = n / 120, { lamp, silk, heat } = tasselPose(t);
    const [x, y, a] = lamp;
    assert(Math.abs(silk[0] - x - 260.4 * Math.sin(a)) < 0.001);
    assert(Math.abs(silk[1] - y - 260.4 * Math.cos(a)) < 0.001);
    for (let i = 4; i < silk.length; i += 4) {
      const length = Math.hypot(silk[i] - silk[i - 4], silk[i + 1] - silk[i - 3]);
      assert(Math.abs(length - 29) < 0.001);
      assert(silk[i + 1] > silk[i - 3]);
    }
    assert.equal(heat > 0, t >= 0.7);
  }
  // On source row 709 the right edge is at x=280. The finger starts
  // one texel left of its anchor on row 274.
  const { glove, silk } = tasselPose(0.7);
  assert(Math.abs(glove[0] - 0.93 - (silk[8] + (280 - 248) * 0.61)) < 1);
  assert(Math.abs(glove[1] - silk[9]) < 1);
});

test('松手后穗尾独自回摆，指尖不跟着往回跑', () => {
  const out = tasselPose(1.63), back = tasselPose(2.1), still = tasselPose(2.68);
  assert(out.silk[32] - out.silk[0] > 95);
  assert(back.silk[32] - back.silk[0] < -20);
  assert(Math.abs(still.silk[32] - still.silk[0]) < 7);
  let x = out.glove[0];
  for (let n = 98; n < 156; ++n) {
    const { glove, pressure } = tasselPose(n / 60);
    assert.equal(pressure, 0);
    assert(glove[0] >= x);
    x = glove[0];
  }
});

test('宵烛手指落定后手套才合，承重和抬手始终共用同一点', () => {
  for (let n = 0; n <= 170; ++n) {
    const t = n / 100, { glove, skin, close } = bondPose(t);
    if (n < 68) assert(glove[1] > skin[1]);
    else assert.deepEqual(glove.slice(0, 2), skin.slice(0, 2));
    assert.equal(close > 0, n >= 73);
  }
  assert(bondPose(0.762).skin[1] > bondPose(0.68).skin[1] + 10);
  assert(bondPose(1.38).skin[1] < bondPose(0.68).skin[1] - 10);
});

test('不同画幅中保持灯穗和掌心在画内，跨帧重画不改变袖摆', () => {
  for (const aspect of [16 / 9, 4 / 3, 21 / 9, 9 / 16]) {
    for (const draw of [tassel, bond]) {
      const first = frame(draw, aspect, 0.68);
      for (let i = 0; i < (draw === bond ? 102 : 162); i++) {
        const { uGlove, uSilk, uView, uLag } = frame(draw, aspect, i / 60);
        const [w, h] = uView.map(x => x / 2);
        assert(uLag.every(x => Math.abs(x) <= 12));
        if (uSilk) {
          assert(Math.abs(uSilk[32]) < w && uSilk[33] < h);
        } else if (i >= 41) {
          assert(Math.abs(uGlove[0]) < w && Math.abs(uGlove[1]) < h);
        }
      }
      assert.deepEqual(frame(draw, aspect, 0.68), first);
    }
  }
});
