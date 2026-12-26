import { Renderer, CAM_Y } from '../../src/render.js';
import { clamp, damp } from '../../src/util.js';
import { HaoliangScenery, haoliangLevel, loadHaoliang } from '../../src/dreams/haoliang/scene.js';
import { stops } from '../../src/dreams/haoliang/layout.js';

const $ = (id) => document.querySelector(id);
async function start() {
  const canvas = $('canvas'), track = $('#track'), run = $('#run');
  if (matchMedia('(pointer: coarse)').matches)
    $('#help').textContent = '拖动画面横移，点镜头名跳转。只看画面时，轻点画面恢复工具。';
  const r = new Renderer(canvas);
  if (!r.gl) throw new Error('当前浏览器未启用 WebGL 2。请在桌面浏览器中打开。');
  const resources = JSON.parse($('#assets').textContent);
  await loadHaoliang(r, (path) => resources[path]);
  const level = haoliangLevel();
  const scene = new HaoliangScenery(level);
  const cam = { x: 0, y: CAM_Y, zoom: 1, roll: 0 };
  let goal = 0, zoom = 1, y = CAM_Y, playing = false, t = 0, last = 0, drag;
  const keys = new Set();
  const fixed = new URLSearchParams(location.search).has('still');
  const buttons = stops.map(([label, x, lens = 1, centre = CAM_Y]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => move(x, fixed || matchMedia('(prefers-reduced-motion: reduce)').matches, lens, centre);
    $('nav').appendChild(b);
    return b;
  });
  function play(value) {
    playing = value;
    run.textContent = value ? '暂停横移' : '自动横移';
    run.setAttribute('aria-pressed', value);
  }
  function move(x, jump = false, scale = 1, centre = CAM_Y) {
    play(false);
    goal = clamp(x, +track.min, +track.max);
    zoom = scale;
    y = centre;
    if (jump) Object.assign(cam, { x: goal, zoom, y });
  }
  function clean() {
    document.body.classList.toggle('pure');
    r.resize();
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!fixed) t += dt;
    const dir = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    if (dir) move(cam.x + dt * 540 * dir, true);
    if (playing) {
      goal = Math.min(+track.max, goal + dt * 232);
      if (goal >= +track.max) play(false);
    }
    cam.x = damp(cam.x, goal, 8, dt);
    cam.y = damp(cam.y, y, 8, dt);
    cam.zoom = damp(cam.zoom, zoom, 8, dt);
    if (Math.abs(cam.x - goal) < .05) cam.x = goal;
    const at = Math.round(cam.x);
    if (Number(track.value) !== at) track.value = at;
    buttons.forEach((b, i) => {
      const on = String(Math.abs(cam.x - stops[i][1]) < 100);
      if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
    });
    const env = scene.env(cam.x);
    r.clear();
    r.cam = cam;
    r.frame({
      cam, t, env,
      scene: (q) => scene.back(q, env),
      near: (q) => scene.near(q, env),
      fore: (q) => scene.fore(q, env),
      fx: { vig: env.vig },
    });
    requestAnimationFrame(frame);
  }
  $('form').oninput = () => {
    for (const field of ['foreground', 'mist', 'props', 'swordTaken', 'letterTaken', 'showThreads'])
      scene.state[field] = $('#' + field).checked;
    scene.state.inscription = $('#lettering').checked ? '濠' : '';
    scene.state.seals = Number($('#seals').value);
    $('#remaining').value = scene.seals;
  };
  track.oninput = () => move(+track.value, true);
  run.onclick = () => {
    if (!playing) move(goal === +track.max ? +track.min : cam.x, goal === +track.max);
    play(!playing);
  };
  $('#clean').onclick = clean;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, screen: e.clientX, start: cam.x, zoom: cam.zoom, y: cam.y };
    move(cam.x, true, drag.zoom, drag.y);
  };
  canvas.onpointermove = (e) => {
    if (drag?.id === e.pointerId) move(drag.start + (drag.screen - e.clientX) * r.halfW * 2 / (canvas.clientWidth * drag.zoom), true, drag.zoom, drag.y);
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (document.body.classList.contains('pure') && Math.abs(e.clientX - drag.screen) < 4) clean();
    drag = null;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key.toLowerCase() === 'f' || (e.key === 'Escape' && document.body.classList.contains('pure'))) && !e.repeat) clean();
    if (e.target.type === 'range') return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); keys.add(e.key); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));
  window.addEventListener('blur', () => { keys.clear(); play(false); });
  new ResizeObserver(() => r.resize()).observe(canvas);
  $('#status').hidden = true;
  requestAnimationFrame(frame);
}
start().catch((error) => {
  $('#status').textContent = '预览未能加载。' + error.message;
  console.error(error);
});
