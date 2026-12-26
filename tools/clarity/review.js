/* global resources */
import { Renderer } from '../../src/render.js';
import { frameOf } from '../../src/figure.js';
import { CLASSIC, CLEAR } from '../../src/detail.js';
import { scenes, draw } from './scenes.js';
import { loadHaoliang } from '../../src/dreams/haoliang/scene.js';
import { courtTextures } from '../../src/drawings/grove.js';
import { clamp } from '../../src/util.js';

const by = (id) => document.getElementById(id);
const stage = by('stage'),
  status = by('status');
const options = [
  ['atlas', '原稿密度'],
  ['native', '高分屏'],
  ['rim', '轮廓光'],
  ['lod', '纹理采样'],
  ['bloom', '人物泛光'],
  ['grain', '细颗粒'],
];
const plates = [by('a'), by('b')],
  loupes = [by('la'), by('lb')];
const gpu = document.createElement('canvas');
let r,
  scene = 0,
  zoom = 1.4,
  spot = 0,
  uv = null,
  split = 0.5,
  loaded = false,
  pending,
  held = null,
  baselineKey = '';
const buttons = (id, labels, click) =>
  by(id).replaceChildren(
    ...labels.map((label, i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => click(i);
      return b;
    }),
  );
function selected(id, n) {
  for (const [i, el] of [...by(id).children].entries()) el.setAttribute('aria-pressed', String(i === n));
}
function divide(value) {
  split = clamp(value);
  stage.style.setProperty('--pos', 100 * split + '%');
  by('left').hidden = split < 0.14;
  by('right').hidden = split > 0.86;
  by('line').hidden = split <= 0 || split >= 1;
  selected('compare', [1, 0.5, 0].indexOf(split));
}
function focal() {
  const sc = scenes[scene];
  if (uv) return uv;
  const [, x, y] = sc.spots[spot];
  return [0.5 + ((x - sc.x) * zoom) / (2 * r.halfW), 0.5 - ((y - sc.y) * zoom) / (2 * r.halfH)];
}
function densityNote() {
  const sc = scenes[scene];
  const hero = !uv && sc.spots[spot][3];
  const ratios = plates.map((canvas, i) => {
    const density = hero ? 1 / frameOf('hero', hero).s : (i && by('atlas').checked ? 4 : 2) / sc.scale;
    return ((density * 2 * r.halfH) / (canvas.height * zoom)).toFixed(2);
  });
  const subject = hero ? '蝶（原图集）' : sc.subject;
  const same = plates[0].height === plates[1].height;
  by('stats').textContent =
    subject +
    '每个渲染像素对应的图集像素为 ' +
    ratios.join(' → ') +
    '。' +
    (same ? '当前两侧输出尺寸相同。' : '原版限高 1440，试制在高分屏上限高 2160。');
}
function magnify() {
  if (!loaded) return;
  densityNote();
  const [u, v] = focal(),
    ratio = +by('lens').value;
  const pin = by('pin');
  pin.hidden = !uv;
  pin.style.left = u * 100 + '%';
  pin.style.top = v * 100 + '%';
  selected('spots', uv ? -1 : spot);
  // One region in world space, even if one framebuffer has hit its cap.
  const w = Math.round(loupes[0].clientWidth * devicePixelRatio);
  const crop = Math.min(plates[1].height, Math.max(1, Math.round(w / ratio)));
  const bounds = crop / plates[1].width / 2;
  const x = clamp(u, bounds, 1 - bounds),
    y = clamp(v, (bounds * 16) / 9, 1 - (bounds * 16) / 9);
  for (const [i, src] of plates.entries()) {
    const out = loupes[i];
    if (out.width !== w || out.height !== w) out.width = out.height = w;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const span = (crop * src.width) / plates[1].width;
    ctx.drawImage(
      src,
      Math.round(x * src.width - span / 2),
      Math.round(y * src.height - span / 2),
      span,
      span,
      0,
      0,
      w,
      w,
    );
  }
}
function profile() {
  const b = { ...CLASSIC };
  for (const [name] of options) if (name !== 'atlas' && by(name).checked) b[name] = CLEAR[name];
  return b;
}
function render() {
  const h = +by('resolution').value;
  const height = h || Math.max(90, Math.round((stage.clientWidth * 9) / 16));
  const view = {
    width: h ? 1920 : Math.round((height * 16) / 9),
    height: h ? 1080 : height,
    dpr: h ? h / 1080 : devicePixelRatio,
  };
  const B = profile();
  const sc = scenes[scene];
  // A frozen baseline can be reused. Avoid re-allocating two sets of render
  // targets on every high-DPI comparison checkbox change.
  const key = [scene, zoom, view.width, view.height, view.dpr].join('/');
  for (const [i, dst] of plates.entries()) {
    if (i === 0 && key === baselineKey) continue;
    const dense = i === 1 && by('atlas').checked;
    r.setDetail(i === 0 ? CLASSIC : B, view);
    draw(r, scene, zoom, dense);
    if (r.gl.getError() !== r.gl.NO_ERROR || r.gl.isContextLost())
      throw new Error('显卡无法生成画面，请先选择 1080p。');
    if (dst.width !== r.W) dst.width = r.W;
    if (dst.height !== r.H) dst.height = r.H;
    dst.getContext('2d', { alpha: false }).drawImage(gpu, 0, 0);
    by(i ? 'rb' : 'ra').textContent = r.W + ' × ' + r.H;
    if (i === 0) baselineKey = key;
  }
  by('hint').textContent = sc.hint;
  selected('scenes', scene);
  selected('zooms', levels.indexOf(zoom));
  status.hidden = true;
  magnify();
  stage.dataset.ready = 'true';
}
function request() {
  if (!loaded) return;
  stage.dataset.ready = 'false';
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => {
    try {
      render();
    } catch (e) {
      status.textContent = e.message;
      status.hidden = false;
      console.error(e);
    }
  });
}
function choose(i) {
  scene = i;
  spot = 0;
  uv = null;
  buttons(
    'spots',
    scenes[i].spots.map(([name]) => name),
    (j) => {
      spot = j;
      uv = null;
      magnify();
    },
  );
  request();
}
const levels = [1, 1.4, 2.45];
buttons(
  'scenes',
  scenes.map((s) => s.title),
  choose,
);
buttons('zooms', ['实战 1×', '近景 1.4×', '特写 2.45×'], (i) => {
  zoom = levels[i];
  uv = null;
  request();
});
buttons('compare', ['看原版', '滑动对照', '看试制'], (i) => divide([1, 0.5, 0][i]));
for (const [id, label] of options) {
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  input.checked = true;
  input.onchange = request;
  const l = document.createElement('label');
  l.append(input, label);
  by('options').append(l);
}
by('reset').onclick = () => {
  for (const [id] of options) by(id).checked = true;
  request();
};
by('resolution').onchange = request;
by('lens').onchange = magnify;
let drag = null;
function coords(e) {
  const b = stage.getBoundingClientRect();
  return [clamp((e.clientX - b.left) / b.width), clamp((e.clientY - b.top) / b.height)];
}
stage.onpointerdown = (e) => {
  if (!loaded) return;
  stage.setPointerCapture(e.pointerId);
  const [u] = coords(e);
  drag = Math.abs(u - split) * stage.clientWidth < 24 ? 'divide' : 'spot';
  if (drag === 'spot') {
    uv = coords(e);
    magnify();
  }
};
stage.onpointermove = (e) => {
  if (!drag) return;
  if (drag === 'divide') divide(coords(e)[0]);
  else {
    uv = coords(e);
    magnify();
  }
};
stage.onlostpointercapture = () => {
  drag = null;
};
stage.onkeydown = (e) => {
  if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
    divide(split + (e.code === 'ArrowLeft' ? -0.03 : 0.03));
  }
};
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.target.matches('select,input')) return;
  e.preventDefault();
  if (held === null) {
    held = split;
    divide(1);
  }
});
function restore() {
  if (held !== null) {
    divide(held);
    held = null;
  }
}
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') restore();
});
window.addEventListener('blur', restore);
window.addEventListener('resize', () => {
  if (+by('resolution').value === 0) request();
  else magnify();
});
async function boot() {
  choose(0);
  divide(0.5);
  r = new Renderer(gpu);
  if (!r.gl) throw new Error('请在支持 WebGL 2 的浏览器中打开。');
  const keys = [
    ...new Set([
      ...courtTextures,
      'cast_hero',
      'sample1',
      'sample2',
      'far_jade',
      'jade_arch',
      'jade_cluster',
      'ground_bone',
      'ground_jade',
    ]),
  ];
  await loadHaoliang(r, (k) => resources[k]);
  await r.load(keys, (k) => resources[k] || resources['art/' + k + '.webp']);
  if (keys.some((k) => !r.tex[k])) throw new Error('素材读取失败。');
  loaded = true;
  request();
}
boot().catch((e) => {
  status.textContent = e.message;
  console.error(e);
});
