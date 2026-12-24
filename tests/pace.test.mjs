// 机器慢的时候少画一点像素：有用才降，缓过来就升回去。
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../src/pace.js';

// frame(q, t): how long a frame takes at this sharpness, t seconds in
function play(seconds, frame) {
  const r = { quality: 1, resize() {} },
    p = new Pace(r),
    full = { at: 0, all: 0 };
  let low = 1;
  for (let t = 0; t < seconds; ) {
    const dt = Math.min(0.05, frame(r.quality, t));
    p.step(dt);
    t += dt;
    low = Math.min(low, r.quality);
    full.all += dt;
    if (r.quality === 1) full.at += dt;
  }
  return { q: r.quality, low, full: full.at / full.all };
}

test('浏览器省电，只给三十帧：降了没用，画面几乎一直是清楚的', () => {
  const a = play(300, () => 1 / 30);
  assert.equal(a.q, 1);
  assert.ok(a.full > 0.9, a.full);
});

test('显卡真的慢：降到跑得动为止，并且停在那里', () => {
  const a = play(300, (q) => Math.max(1 / 60, 0.034 * q * q));
  assert.ok(a.q < 1 && a.q > 0.5, a.q);
  assert.ok(0.034 * a.q * a.q < 1 / 46, a.q);
});

test('别的程序忙了二十秒：忙完就回到原样', () => {
  const a = play(120, (q, t) => (t < 20 ? 0.03 * (0.4 + 0.6 * q * q) : 1 / 60));
  assert.ok(a.low < 1);
  assert.equal(a.q, 1);
});

test('跑得动的机器从头到尾不动它', () => assert.equal(play(120, () => 1 / 60).low, 1));
