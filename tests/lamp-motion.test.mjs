import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAMP } from '../src/dreams/four/lamp.js';
import { expression, LEAP_LIGHT, PIN, WICK, FIRE } from '../src/dreams/four/lamp-motion.js';
import { Stage, Take } from '../src/live/stage.js';

// Use the actual mesh, camera and take metadata. Only omit GL submission.
const noop = () => {};
function setup() {
  const cards = {};
  const st = Object.assign(Object.create(Stage.prototype), {
    W: 1920, H: 1080, tex: {}, takes: {},
    gl: new Proxy({}, { get: () => noop }),
    card: (name, m, o) => (cards[name] = { m, o }),
    to: noop, dot: noop, flush: noop, snow: noop, end: noop, hang: noop,
  });
  for (const [name, w, h] of [['leap', 1600, 1600], ['hand', 2348, 1915], ['lamp', 1536, 2048]]) {
    st.tex[name] = { w, h };
  }
  const path = new URL('../assets/live/lamp/zhuSwoop.take', import.meta.url);
  const file = readFileSync(path);
  const take = new Take(st, 'zhuSwoop');
  Object.assign(take, JSON.parse(file.subarray(4, file.readUInt32LE(0) + 4)));
  Object.assign(take, { n: take.size.length, at: 0, warm: noop, show: noop });
  st.takes.zhuSwoop = take;
  const scene = new LAMP.Scene(st);
  const onScreen = (fig, uv) => st.see(...fig.world(cards[fig.name].m, ...uv)).slice(0, 2)
    .map((v, i) => v * (i ? st.H : st.W) / 2);
  return { scene, cards, st, take, onScreen };
}
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));

test('俯冲全程脸部局部比例稳定，切到落裙段时灯的位置与大小相接', () => {
  const { scene, cards, st, onScreen, take } = setup();
  let oldLight;
  for (let i = 0; i <= 32; i++) {
    const p = i / 32;
    scene.dive(8.15 + 1.1 * p, p, 1.1 * p);
    const point = (u, v) => onScreen(scene.leap, [u, v]);
    const w = distance(point(0.235, 0.364), point(0.295, 0.364));
    const h = distance(point(0.265, 0.334), point(0.265, 0.394));
    assert(Math.abs(w / h - 1) < 0.065, 'face ' + p + ' ' + w / h);
    oldLight = onScreen(scene.leap, LEAP_LIGHT);
  }
  const before = distance(onScreen(scene.leap, [0.074, 0.654]), onScreen(scene.leap, [0.186, 0.654]));
  scene.brake(9.25, 0, 0);
  const { m, o } = cards.zhuSwoop;
  const light = st.see(...o.lamp).slice(0, 2).map((v, i) => v * (i ? st.H : st.W) / 2);
  assert(distance(oldLight, light) < 1);
  const [u, v] = take.lamp[0];
  const edge = (x) => st.see(...[0, 1, 2].map(i =>
    m[i] * (x - 0.5) + m[4 + i] * (1 - v) + m[12 + i])).slice(0, 2)
    .map((z, i) => z * (i ? st.H : st.W) / 2);
  const after = distance(edge(u - 0.044), edge(u + 0.044));
  assert(Math.abs(before / after - 1) < 0.05, 'glass ' + before / after);
});

test('影片降帧或跨循环时，灯光跟住实际显示帧和转角', () => {
  const { take } = setup();
  take.at = take.n + 3;
  const q = take.position(1.5, 3, 4, 5, { h: 2, loop: true, roll: Math.PI / 2 });
  const [u, v] = take.lamp[3];
  assert.deepEqual(q.lamp, [u, v]);
  assert(distance(q.light, [3 - (1 - v) * 2, 4 + (u - 0.5) * 2, 5]) < 1e-6);
});

test('针碰到灯芯后再抬起，松手后回弹，光焰从芯尖发出', () => {
  const { scene, cards, onScreen } = setup();
  const gaps = [];
  for (const s of [0, 0.5, 1.12, 1.23, 1.6, 1.99, 2.27, 2.35, 2.6, 3]) {
    scene.wick(12.6 + s, s / 3.3, s);
    const d = distance(onScreen(scene.handFig, PIN), onScreen(scene.lampFig, WICK));
    gaps.push(d);
    if (s >= 1.12 && s <= 2.35) assert(d < 0.05, 'contact ' + s + ' ' + d);
    const fire = scene.lampFig.world(cards.lamp.m, ...FIRE);
    assert(distance(fire, cards.hand.o.lamp.slice(0, 3)) < 1e-6);
    assert(distance(fire, cards.lamp.o.lamp.slice(0, 3)) < 1e-6);
  }
  assert(gaps[0] > gaps[1] && gaps[1] > 50);
  assert(gaps.at(-1) > gaps.at(-2) && gaps.at(-2) > 50);
});

test('满城灯亮仍为 32 秒，两次闭眼都落在七个音节的空隙', () => {
  assert.equal(LAMP.long, 32);
  assert.equal(LAMP.times.length, 5);
  let eyes = 0, syllables = 0, last = expression(0);
  for (let i = 1; i <= 5.1 * 120; i++) {
    const now = expression(i / 120);
    // The end of the eyelid opening may overlap the lead-in to a word.
    // Count actual closures and fully revealed mouth poses, as in CARD.
    if (now.lid >= 0.95 && last.lid < 0.95) eyes++;
    if (now.mouth >= 0.19 && last.mouth < 0.19) syllables++;
    if (now.lid >= 0.95) assert.equal(now.mouth, 0);
    last = now;
  }
  assert.deepEqual([eyes, syllables], [2, 7]);
});
