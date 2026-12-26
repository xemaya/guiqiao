// The page on which a live scene is looked at and recorded. window.__live.at(t) draws one moment, play() runs it, record() sends every frame to tools/live.mjs.
import { initGL } from '../../src/gl.js';
import { clamp } from '../../src/util.js';
import { Stage, Take } from '../../src/live/stage.js';
import { cut } from '../../src/live/live.js';
import { LAMP } from '../../src/dreams/four/lamp.js';
import words from '../../src/dreams/four/words.js';
import { render } from '../../src/dreams/four/lamp-sound.js';
import { Sound } from '../../src/sound.js';

const out = document.getElementById('out'),
  cx = out.getContext('2d'),
  glc = document.createElement('canvas');
const W = 1920,
  H = 1080;
glc.width = W;
glc.height = H;
const st = new Stage(initGL(glc));
st.size(W, H);
const { Scene, long: LONG, art, takes: moves, id } = LAMP,
  CAPS = LAMP.times.map(([a, b], i) => [a, b, words.said.lamp[i][1].replaceAll('|', ''), words.said.lamp[i][0] !== 'me']);
const files = Object.fromEntries(art.map((n) => [n, `assets/live/${id}/${n}.webp`]));
st.takes = {};
const takes = Promise.all(moves.map(async (n) => (st.takes[n] = await new Take(st, n).load(`assets/live/${id}/${n}.take`))));
const ready = Promise.all([st.load(files), takes, document.fonts.load('60px MSZ', '灯'), before]).then(() => new Scene(st));

// What was on the screen when she put the sword away. In the game this is the game itself; here it is a recorded second of it.
const FPS = 60,
  GAME = 77,
  T0 = GAME / FPS;
const past = [];
const before = Promise.all(
  Array.from({ length: GAME }, async (_, i) => {
    const im = new Image();
    await new Promise((r, no) => {
      im.onload = r;
      im.onerror = no;
      im.src = 'assets/live/before/h_' + String(i).padStart(3, '0') + '.jpg';
    });
    past[i] = im;
  }),
).catch(() => (past.length = 0));
function draw(sc, clock) {
  const t = clock - (past.length ? T0 : 0);
  if (t < 0) return cx.drawImage(past[Math.max(0, Math.floor(clock * FPS + 0.01))], 0, 0, W, H);
  if (past.length && !st.held)
    st.hold((gl) => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, past[GAME - 1]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    });
  sc.open = past.length ? cut(t) : {};
  sc.at(t);
  cx.drawImage(glc, 0, 0);
  for (const [a, b, words, warm] of CAPS) {
    const k = clamp((t - a) / 0.35) * clamp((b - t) / 0.35);
    if (k <= 0) continue;
    cx.save();
    cx.globalAlpha = k;
    cx.font = '66px MSZ, "Kaiti SC", serif';
    cx.textAlign = 'center';
    cx.letterSpacing = '9px';
    cx.shadowColor = '#000c';
    cx.shadowBlur = 20;
    cx.lineJoin = 'round';
    cx.lineWidth = 5;
    cx.strokeStyle = '#0a0a12b0';
    cx.strokeText(words, W / 2 + 4, H * (1 - 0.095));
    cx.fillStyle = warm ? '#ffe9c4' : '#f4f6ff';
    for (let i = 0; i < 2; i++) cx.fillText(words, W / 2 + 4, H * (1 - 0.095));
    cx.restore();
  }
}
// one moment drawn exactly: the frames of the takes that are asked for are opened first
async function exact(sc, t) {
  draw(sc, t);
  await Promise.all(Object.values(st.takes).map((k) => k.settle()));
  draw(sc, t);
}
const send = (i) =>
  new Promise((r) => out.toBlob((b) => fetch('/__frame?i=' + i, { method: 'POST', body: b }).then(r), 'image/jpeg', 0.94));
window.__live = {
  LONG: LONG + T0,
  T0,
  ready: ready.then(() => 'ready'),
  st,
  sc: ready,
  async at(t) {
    await exact(await ready, t);
    return t;
  },
  async shot(name, t) {
    await exact(await ready, t);
    await send(name);
    return name;
  },
  // before: seconds of the recorded game before it. 0 = what goes into assets/music/<id>.mp3
  async sound(before = T0) {
    const b = await render(Sound, before, LONG),
      l = b.getChannelData(0),
      r = b.getChannelData(1),
      o = new Float32Array(l.length * 2);
    for (let i = 0; i < l.length; i++) (o[i * 2] = l[i]), (o[i * 2 + 1] = r[i]);
    await fetch('/__frame?i=sound' + (before ? '' : '0'), { method: 'POST', body: o.buffer });
    return b.duration;
  },
  Sound,
  render,
  async record(from, to, fps = 60) {
    const sc = await ready;
    for (let i = Math.round(from * fps); i < Math.round(to * fps); i++) {
      await exact(sc, i / fps);
      await send(i);
      window.__live.done = i;
    }
    return 'done';
  },
  async play(from = 0) {
    const sc = await ready,
      t0 = performance.now();
    const step = () => {
      const t = from + (performance.now() - t0) / 1000;
      draw(sc, Math.min(t, T0 + LONG - 0.001));
      if (t < T0 + LONG) requestAnimationFrame(step);
    };
    step();
  },
};
if (location.search.includes('play')) window.__live.play();
