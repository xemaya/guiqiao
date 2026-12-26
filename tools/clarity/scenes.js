// Snapshot the real game render path at the same time and camera on both sides.
// The alternate atlas is bound only for this tool. No creature AI or level triggers.
import { Figure, stamp, frameOf } from '../../src/figure.js';
import { M } from '../../src/batch.js';
import { HaoliangScenery, haoliangLevel } from '../../src/dreams/haoliang/scene.js';
import { Scenery } from '../../src/scenery.js';
import valleyLevel from '../../src/dreams/ding/level.js';
import valleyLook from '../../src/dreams/ding/look.js';
import { paintCourt } from '../../src/drawings/grove.js';

const shore = new HaoliangScenery(haoliangLevel(), { state: { showThreads: false, props: false } });
const valley = new Scenery(valleyLevel(), valleyLook);
valley.lv.props = [];
valley.lv.frames = [];
valley.lv.beasts = [];
for (const tile of valley.lv.plats) tile.bare = true;
export const scenes = [
  {
    title: '濠梁 · 守渡',
    x: 4100,
    y: 135,
    spots: [
      ['胸甲', 4244, 190],
      ['断戈', 4190, 267],
      ['蝶的面具', 3960, 145, 'idle'],
    ],
    subject: '断戈卫',
    scale: 1.16,
    hint: '先看胸甲中缝和盔檐，再看蝶的面具。蝶用现有图集，只改变渲染。',
  },
  {
    title: '大椿 · 庭院',
    x: 192,
    y: 96,
    spots: [
      ['隐几', 29, 126],
      ['宵烛', 201, 166],
      ['琴师', 363, 123],
    ],
    subject: '庭院人物',
    scale: 1,
    hint: '看眼睑、琴弦和白衣褶边。远景、树、院墙与琴弦两侧相同。',
  },
  {
    title: '无厚 · 剑侍',
    x: 11980,
    y: 102,
    spots: [
      ['玉面', 11894, 128],
      ['剑镡', 12019, 109],
      ['蝶的发带', 12158, 111, 'sh1'],
    ],
    subject: '玉骨剑侍',
    scale: 1.12,
    hint: '看面具边缘、护肩刻纹和剑镡。两侧沿用相同的雾与水面。',
  },
];
function person(r, sheet, role, pose, x, y, f, scale, shadow = 91, reflection = false) {
  const rig = new Figure(sheet, role, { scale, first: pose });
  rig.still = true;
  rig.clean = true;
  rig.t = 0;
  rig.update(0, x, y, f, pose);
  if (shadow) r.back.quad(x, 1, shadow, 12, 0, [0.005, 0.012, 0.016, 0.46], M.INK, 0, 2);
  rig.draw(r.main);
  if (reflection) rig.draw(r.mirror, 1);
}
export function draw(r, index, zoom, dense) {
  const shot = scenes[index];
  const atlas = r.tex[dense ? 'sample2' : 'sample1'];
  for (const name of ['ding', 'people', 'valley']) r.tex['cast_' + name] = atlas;
  const cam = { x: shot.x, y: shot.y, zoom, roll: 0 };
  r.clear();
  r.cam = cam;
  let env, scene, near, fore;
  if (index === 0) {
    env = shore.env(cam.x);
    person(r, 'hero', '', 'idle', 3940, 0, 1, 1);
    person(r, 'ding', 'ge', 'stand', 4260, 0, -1, 1.16, 136, true);
    r.mirror.quad(3940, 91, 130, 130, 0, [0.3, 0.85, 1, 0.95], M.FLY, 0.9, 0.5);
    scene = (q) => shore.back(q, env);
    near = (q) => shore.near(q, env);
    fore = (q) => shore.fore(q, env);
  } else if (index === 1) {
    env = {
      sun: [0.45, 0.62, 0.64],
      key: [1, 0.82, 0.56],
      sky: [0.74, 0.78, 0.78],
      gnd: [0.54, 0.5, 0.45],
      rim: [1, 0.84, 0.58],
      exp: 0.98,
      water: -9999,
      vig: 0.22,
    };
    const seat = (name, x, y, f) =>
      stamp(r.main, 'people', name, (u, v) => {
        const q = frameOf('people', name);
        return [x + f * (u - q.o[0]) * q.s, y + (q.o[1] - v) * q.s];
      });
    r.back.quad(0, 1, 165, 14, 0, [0.03, 0.04, 0.04, 0.38], M.INK, 0, 2);
    r.back.quad(385, 1, 178, 14, 0, [0.03, 0.04, 0.04, 0.38], M.INK, 0, 2);
    seat('yin.sit0', 0, 0, -1);
    seat('qin.play', 385, 0, 1);
    for (let i = 0; i < 7; i++) r.main.quad(385, 50 + i * 0.55, 176, 0.85, 0, [0.92, 0.82, 0.62, 0.78], M.GLOW, 0.1);
    seat('zhu.stand', 205, 28, -1);
    r.main.quad(171, 152, 52, 52, 0, [1, 0.62, 0.22, 0.42], M.DISC, 0.45);
    scene = (q) => paintCourt(q);
  } else {
    env = valley.env(cam.x);
    person(r, 'valley', 'jian', 'thrust', 11855, 0, 1, 1.12, 118, true);
    person(r, 'hero', '', 'sh1', 12158, 0, -1, 1);
    r.mirror.quad(12158, 91, 130, 130, 0, [0.3, 0.85, 1, 0.95], M.FLY, 0.9, 0.5);
    scene = (q) => valley.back(q, env);
    near = (q) => valley.near(q, env);
    fore = (q) => valley.fore(q, env);
  }
  r.frame({ cam, t: 1.25, env, scene, near, fore, fx: { vig: env.vig } });
}
