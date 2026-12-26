import { Renderer } from '../../src/render.js';
import { CLEAR } from '../../src/detail.js';
import { Figure, frameOf } from '../../src/figure.js';
import { M } from '../../src/batch.js';
import { paintPart, paintPool, propPoint } from '../../src/drawings/parts.js';
import { paintOx, oxParts } from '../../src/drawings/ox.js';
import { paintCourt, paintHollow } from '../../src/drawings/grove.js';

const el = (n) => document.querySelector(n);
const parts = [
  ...[
    'yin.sit0',
    'yin.sit1',
    'qin.sit',
    'qin.play',
    'zhu.stand',
    'zhu.fly',
    'zhu.sit',
    'string.broken',
    'bridge.left',
    'bridge.right',
    'bridge.board',
    'ice.low',
    'ice.high',
    'lamp.off',
    'lamp.on',
  ],
  ...['body', 'rear', 'fore', 'neck', 'spine'].map((s) => 'hai.' + s),
  ...['jian', 'core'].flatMap((w) =>
    ['walk0', 'walk1', 'wind', 'thrust', 'leap', 'slam', 'hurt', w === 'jian' ? 'husk' : 'stand'].map(
      (n) => w + '.' + n,
    ),
  ),
  ...['crack1', 'crack2', 'crack3', 'shard0', 'shard1', 'shard2', 'shard3', 'shard4', 'shard5'].map((n) => 'jian.' + n),
  ...['stand', 'walk0', 'walk1', 'side', 'sweep', 'over', 'crush', 'hurt'].map((n) => 'lu.' + n),
  'pool.warn',
  'pool.hot',
  'pool.cold',
];
const partTitles = {
  yin: '隐几',
  qin: '琴师',
  zhu: '宵烛',
  string: '断弦',
  bridge: '断桥',
  ice: '玄冰',
  lamp: '宫灯',
  hai: '玉骸',
  jian: '玉壳',
  core: '内身',
  lu: '司炉',
  pool: '金池',
};
const room = [
  ['大椿庭院', ['树下', '听琴', '望门', '全院'], '切换近景看敲盆和抚琴。琴弦由程序补齐，六道金线交给剧情控制。', 9],
  ['雪夜断桥', ['初见', '引路', '通桥', '歇脚'], '逐段点亮宫灯，十二块桥板分别铺开。拖动进度观察裙摆渐隐。', 8],
  ['空心古椿', ['树洞', '试壳', '碎玉'], '洞口中心在 8060，右侧 8290 是空壳。打开锚点看预留座位与裂纹中心。', 5],
  [
    '玉骸',
    ['行走', '甩角', '人立', '断前腿', '断颈背'],
    '五处零件可独立转动与脱落。青点是关节，金线是预留的三道金缝。',
    4,
  ],
  ['玉骨剑侍', ['平刺', '回身', '直劈', '破壳', '步态'], '左为白玉外壳，右为深青内身。锚点显示脚底、头和剑尖。', 3.8],
  [
    '流金司炉',
    ['泼金', '直突', '炉钩', '粘住', '金池'],
    '泼金、冲锋和砸钩按姿势取帧。金池可并接，预警、炽热和结壳分别控制。',
    4,
  ],
  ['零件', parts, '单独看原画，青色标记为定位点，金色标记为器物或剑尖。', 0],
];
const r = new Renderer(el('canvas')),
  b = r.main;
const PI = Math.PI,
  tau = Math.PI * 2,
  clamp = (v) => Math.max(0, Math.min(1, v));
let scene = 0,
  variant = 0,
  actors = true,
  guides = false,
  f = 1,
  playing = true,
  phase = 0,
  time = 0,
  last = 0,
  ready = false;
const cyan = [0.08, 0.88, 0.97, 1],
  gold = [1, 0.61, 0.13, 1];
let draws = [];
const stroke = (a, x, y, w, h, c, weight = 1) =>
  a.quad((x + w) / 2, (y + h) / 2, Math.hypot(w - x, h - y), weight, Math.atan2(h - y, w - x), c, M.GLOW, 0.16);
function mark(x, y, c = cyan) {
  if (!guides) return;
  for (let i = 0; i < 2; i++) {
    b.quad(x, y, 14, 3.6, (i * PI) / 2, [0.01, 0.03, 0.04, 1], M.GLOW, 0);
    b.quad(x, y, 13, 1.5, (i * PI) / 2, c, M.GLOW, 0.2);
  }
}
function draw(name, x, y, opts = {}) {
  const visible = paintPart(b, name, x, y, opts);
  if (!visible) throw Error('无法绘制 ' + name);
  draws.push(name);
}
function person(name, x, y, dir = 1, opts = {}) {
  if (!actors) return;
  draw(name, x, y, { f: dir, ...opts });
  mark(x, y);
  const p = propPoint(name, x, y, dir);
  if (p) mark(...p, gold);
}
const light = (x, y, size, brightness) => b.quad(x, y, size, size, 0, [1, 0.59, 0.2, 0.83], M.DISC, brightness);
function shadow(x, y, w) {
  if (actors) b.quad(x, y, w, 13, 0, [0.035, 0.041, 0.041, 0.36], M.INK, 0, 2);
}
function foe(name, x, y, dir, scale) {
  if (!actors) return;
  const [role, pose] = name.split('.');
  const q = new Figure('valley', role, { scale, first: pose });
  q.t = time;
  q.still = true;
  q.update(0, x, y, dir, pose);
  q.draw(b);
  draws.push(name);
  mark(x, y);
  mark(...q.j.head);
  if (q.frame().t) mark(...q.j.tip, gold);
}
function stage(x, y, zoom, base = 'far_ribs') {
  r.cam = { x, y, zoom, roll: 0 };
  return (q) => {
    const width = Math.max(1760, (2 * r.halfW) / zoom + 10);
    q.sprite(base, x - width / 2, y - width / 5, width, width * 0.4, 1, {
      tint: [0.5, 0.58, 0.62, 1],
      fog: [0.11, 0.17, 0.18, 0.36],
      blur: 2.5,
    });
    q.sprite('ground_bone', x - width / 2, -167, width, 212, 1, {
      tint: [0.65, 0.77, 0.76, 1],
      fog: [0.12, 0.18, 0.19, 0.22],
      blur: 1.1,
    });
  };
}
function court() {
  const [x, y, zoom] = [
    [146, 114, 1.55],
    [323, 106, 1.98],
    [586, 126, 1.25],
    [350, 137, 1],
  ][variant];
  r.cam = { x: x + 14 * Math.sin(phase * tau), y, zoom, roll: 0 };
  shadow(0, 0, 206);
  shadow(385, 0, 192);
  const beat = time % 3.1,
    tap = beat < 0.1 || (beat > 0.33 && beat < 0.44) || (beat > 0.93 && beat < 1.17);
  const play = time % 3 > 1.4;
  person(tap ? 'yin.sit1' : 'yin.sit0', 0, 0, -f);
  person(play ? 'qin.play' : 'qin.sit', 385, 0, f);
  if (actors)
    for (let i = 0; i < (phase < 0.33 ? 6 : 7); i++) {
      const h = 49.2 + i * 0.61,
        c = [0.98, 0.82, 0.59, 0.78];
      const mid = h + (play ? Math.sin(beat * 31 + i) * 1.1 : 0);
      stroke(b, 385 - f * 92, h, 385, mid, c, 0.47);
      stroke(b, 385, mid, 385 + f * 96, h, c, 0.47);
    }
  if (guides) {
    mark(385 - f * 92, 49);
    mark(385 + f * 96, 53);
  }
  return (q) => paintCourt(q, { desk: actors, flipDesk: f < 0 });
}
function bridge() {
  const n = variant === 0 ? 0 : variant === 1 ? Math.floor(clamp(phase * 1.45) * 12) : 12;
  r.cam = { x: 0, y: 152, zoom: 1.04, roll: 0 };
  for (let i = 0; i < 12; i++) {
    const x = -319 + i * 58;
    if (i < n) draw('bridge.board', x, 0);
    else draw(i % 3 === 1 ? 'ice.high' : 'ice.low', x, -24, { sx: 0.85, sy: 0.75 + 0.25 * Math.cos(i * 14) });
  }
  draw('bridge.left', -350, 0);
  draw('bridge.right', 350, 0);
  for (let i = -6; i <= 6; i++) {
    const x = i * 89,
      y = 414 + i * i * 1.28;
    if (i < 6) stroke(b, x, y, x + 89, 414 + (i + 1) * (i + 1) * 1.28, [0.16, 0.14, 0.15, 0.97], 2);
    const on = i + 6 < n + 1;
    draw(on ? 'lamp.on' : 'lamp.off', x, y);
    if (on) light(x, y - 20, 111, 0.495);
  }
  const id = ['zhu.stand', 'zhu.fly', 'zhu.stand', 'zhu.sit'][variant];
  const zx = variant === 3 ? 395 : variant === 1 ? f * (696 * clamp(phase * 1.45) - 348) : -337 + variant * 333;
  const zy = variant === 3 ? 0 : 34 + 3 * Math.sin(time * 3);
  person(id, zx, zy, f, { fade: variant === 2 ? phase * 0.94 : 0 });
  if (actors) light(...propPoint(id, zx, zy, f), 89, 0.55);
  if (guides) {
    mark(-350, 0);
    mark(350, 0);
  }
  return (q) => {
    q.sprite('far_winter', -980, -240, 1960, 798, 1, {
      tint: [0.29, 0.34, 0.5, 1],
      fog: [0.049, 0.1, 0.16, 0.36],
      blur: 2.3,
    });
    q.sprite('ground_wood', -1266, -80, 916, 87, 1);
    q.sprite('ground_wood', 350, -80, 916, 87, 1);
  };
}
function hollow() {
  const scene = stage(variant ? 8175 : 8060, 147, variant ? 1.78 : 1.26, 'far_grove');
  mark(8060, 0, gold);
  const count = variant ? 1 + Math.floor(phase * 3) : 0;
  if (actors) {
    if (variant !== 2 || phase < 0.5) {
      shadow(8290, 0, 80);
      foe('jian.husk', 8290, 0, -f, 0.835);
      if (count) draw('jian.crack' + count, 8290, 98, { f: -f });
      mark(8290, 98, gold);
    } else shards(8290, 98, (phase - 0.5) * 2);
  }
  return (q) => {
    scene(q);
    paintHollow(q);
  };
}
function shards(x, y, t) {
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6 + 0.16;
    draw('jian.shard' + i, x + Math.cos(a) * t * 156, y + Math.sin(a) * t * 90 + 146 * t - 278 * t * t, {
      angle: a + t * 5,
      alpha: clamp((1 - t) * 4),
    });
  }
}
function ox() {
  const scene = variant === 2 ? stage(0, 220, 1.27) : variant === 1 ? stage(0, 150, 1.55) : stage(0, 121, 1.67);
  const swing = Math.sin(phase * tau * 2),
    p = {};
  if (variant === 0) {
    p.neck = { angle: -0.16 + 0.08 * swing };
    p.rear = { angle: 0.13 * swing };
    p.fore = { angle: -0.11 * swing };
  }
  if (variant === 1) p.neck = { angle: 0.29 + 0.48 * Math.sin(tau * phase) };
  if (variant === 2) {
    p.angle = 0.035 + 0.412 * Math.sin(phase * PI) ** 4;
    p.fore = { angle: 0.45 * Math.sin(phase * PI) };
    p.neck = { angle: -0.12 };
  }
  if (variant === 3) {
    p.fore = { gone: true };
    p.angle = -0.145;
    p.neck = { angle: -0.197 + 0.067 * swing };
  }
  if (variant === 4) {
    p.neck = { gone: true };
    p.spine = { gone: true };
  }
  if (actors) {
    shadow(0, 0, 575);
    if (p.angle) p.rear = { angle: -p.angle };
    paintOx(b, 0, 0, f, p);
    draws.push('hai');
    if (guides) {
      for (const { pivot, at } of oxParts) mark(f * (pivot || at)[0], (pivot || at)[1]);
      for (const [x, y, w, a] of [
        [128, 78, 150, 0],
        [160, 168, 130, 1.19],
        [-20, 246, 230, 0],
      ]) {
        b.quad(x * f, y, w, 2.1, f * a, gold, M.GLOW, 0.55);
        mark(f * x, y, gold);
      }
    }
  }
  return scene;
}
function sword() {
  const scene = stage(0, 98, 1.52);
  const seq = [
    ['wind', 'wind', 'thrust', 'thrust'],
    ['leap', 'thrust', 'leap', 'slam'],
    ['leap', 'leap', 'leap', 'slam'],
    ['walk0', 'walk0', 'walk0', 'hurt'],
    ['walk0', 'walk1', 'walk0', 'walk1'],
  ][variant];
  const k = Math.min(3, Math.floor(phase * 4)),
    pose = seq[k];
  for (let i = 0; i < 2; i++) {
    const x = f * (i === 0 ? -268 : 122);
    shadow(x, 0, 180);
    foe((i ? 'core.' : 'jian.') + pose, x, 0, f, 1.12);
    if (!i && variant === 3 && actors) {
      if (k < 3) draw('jian.crack' + (k + 1), x, 98, { f });
      else shards(x, 98, (phase - 0.75) * 4);
    }
  }
  return scene;
}
function furnace() {
  const scene = stage(0, 92, 1.49);
  const pose = [
    ['side', 'sweep'],
    ['walk1', 'walk0'],
    ['over', 'crush'],
    ['stand', 'hurt'],
    ['stand', 'stand'],
  ][variant][phase < 0.5 ? 0 : 1];
  if (variant === 4) {
    for (let i = 0; i < 3; i++) {
      const state = ['warn', 'hot', 'cold'][i];
      paintPool(b, state, -118, 120 - i * 62, { right: true });
      paintPool(b, state, 118, 120 - i * 62, { left: true });
    }
  } else {
    const x = f * (-180 + (variant === 1 ? 340 * phase : 0));
    const name = phase < 0.36 ? 'warn' : phase < 0.8 ? 'hot' : 'cold';
    paintPool(b, variant === 3 ? 'hot' : name, variant === 3 ? x : f * 127, 2);
    shadow(x, 0, 170);
    foe('lu.' + pose, x, 0, f, 1.06);
  }
  return scene;
}

function single() {
  const name = parts[variant];
  const q = frameOf('people', name) || frameOf('valley', name);
  const w = q.r[2] * q.s,
    h = q.r[3] * q.s;
  const zoom = Math.min(6, (r.halfH * 1.54) / h, (r.halfW * 1.6) / w);
  r.cam = { x: f * (w / 2 - q.o[0] * q.s), y: q.o[1] * q.s - h / 2, zoom, roll: 0 };
  draw(name, 0, 0, { f });
  mark(0, 0);
  if (q.t) mark(f * (q.t[0] - q.o[0]) * q.s, (q.o[1] - q.t[1]) * q.s, gold);
  if (q.h) mark(f * (q.h[0] - q.o[0]) * q.s, (q.o[1] - q.h[1]) * q.s);
  return (gl) =>
    gl.sprite('court_floor', -r.halfW - 2, 115 - r.halfH, 2 * r.halfW + 4, 2 * r.halfH + 2, 0, {
      tint: [0.136, 0.217, 0.202, 1],
      blur: 3,
    });
}
function gallery() {
  const parent = el('#variants');
  const menu = document.createElement('select');
  menu.setAttribute('aria-label', '选择零件');
  for (const [n, key] of parts.entries()) {
    menu.append(new Option(partTitles[key.split('.')[0]] + ' · ' + key, key, false, variant === n));
  }
  menu.onchange = () => show(6, menu.selectedIndex);
  option('#variants', ['上一件', '下一件'], -1, (k) =>
    show(6, (variant + parts.length + (k === 0 ? -1 : 1)) % parts.length),
  );
  parent.firstElementChild.after(menu);
}

function render() {
  if (!ready) return;
  r.clear();
  draws = [];
  time = phase * room[scene][3];
  const sceneFn = [court, bridge, hollow, ox, sword, furnace, single][scene]();
  const env = {
    sun: [0.46, 0.8, 0.31],
    key: [0.89, 0.77, 0.55],
    sky: [0.79, 0.89, 0.95],
    gnd: [0.43, 0.48, 0.48],
    rim: [1, 0.9, 0.64],
    exp: scene === 0 ? 0.91 : 0.94,
  };
  if (scene === 1)
    Object.assign(env, { water: -25, ripple: 0.4, sunX: 240, deep: [0.05, 0.12, 0.18, 0.91], glint: 0.13 });
  r.frame({
    cam: r.cam,
    t: time,
    env,
    scene: sceneFn,
    fx: { vig: 0.34, thr: scene === 0 ? 1.01 : 0.91, sat: scene === 0 ? 1.17 : scene === 1 ? 0.76 : 1 },
  });
  el('#seek').value = phase * 1000;
}
function option(parent, list, current, choose) {
  const nodes = list.map((label, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('aria-pressed', String(current === i));
    btn.onclick = () => choose(i);
    return btn;
  });
  el(parent).replaceChildren(...nodes);
}
function show(i, j = 0) {
  scene = i;
  variant = j;
  phase = 0.08;
  option(
    'nav',
    room.map((v) => v[0]),
    i,
    (k) => show(k),
  );
  if (i === 6) gallery();
  else option('#variants', room[i][1], j, (k) => show(i, k));
  for (const k of ['#actors', '#play', '#seek']) el(k).disabled = i === 6;
  el('#info').innerHTML = '<strong>〇' + '一二三四五六七'[i] + '　' + room[i][0] + '</strong>' + room[i][2];
  render();
}
function pause(paused) {
  playing = !paused;
  el('#play').textContent = playing ? '暂停' : '播放';
}
function tick(now) {
  if (playing && scene !== 6 && !document.hidden && ready) {
    phase = (phase + Math.min(now - last, 60) / 1000 / room[scene][3]) % 1;
    render();
  }
  last = now;
  requestAnimationFrame(tick);
}
async function start() {
  if (!r.gl) throw Error('请用支持 WebGL 2 的浏览器打开。');
  if (DETAIL_BUILD) {
    r.setDetail(CLEAR);
    el('h1 small').textContent = '藏画册 · 清晰';
  }
  await r.load(Object.keys(assets), (key) => assets[key]);
  for (const key of Object.keys(assets)) if (!r.tex[key]) throw Error('缺少图层 ' + key);
  ready = true;
  el('#status').hidden = true;
  el('#actors').onclick = (e) => {
    actors = !actors;
    e.target.setAttribute('aria-pressed', actors);
    render();
  };
  el('#guides').onclick = (e) => {
    guides = !guides;
    e.target.setAttribute('aria-pressed', guides);
    render();
  };
  el('#mirror').onclick = (e) => {
    f = -f;
    e.target.setAttribute('aria-pressed', f < 0);
    render();
  };
  el('#play').onclick = () => pause(playing);
  el('#seek').oninput = (e) => {
    pause(true);
    phase = Math.min(0.999, Number(e.target.value) / 1000);
    render();
  };
  addEventListener('resize', () => {
    r.resize();
    render();
  });
  addEventListener('keydown', (e) => {
    if (e.target.matches('input,button,select')) return;
    if (scene === 6 && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      show(6, (variant + parts.length + (e.key === 'ArrowRight' ? 1 : -1)) % parts.length);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      pause(playing);
    }
    if (e.key === 'ArrowRight') show((scene + 1) % room.length);
    if (e.key === 'ArrowLeft') show((scene + room.length - 1) % room.length);
  });
  // A deterministic inspection point for offline capture. No game or save is instantiated.
  window.inspectFrame = (i, j = 0, p = 0.12, landmarks = false, dir = 1) => {
    pause(true);
    show(i, j);
    phase = Math.min(0.99999, p);
    guides = landmarks;
    f = dir;
    render();
    return { draws, vertices: b.n, error: r.gl.getError() };
  };
  show(0, 3);
  requestAnimationFrame(tick);
}
start().catch((e) => {
  el('#status').textContent = e.message;
  console.error(e);
});
