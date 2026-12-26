import { clamp, hex } from '../../util.js';
import { look, PAPER } from '../../look.js';
import { Scenery } from '../../scenery.js';
import { paintMoonWall } from '../../drawings/grove.js';
import { Level, G } from '../../level.js';
import { Rule } from '../../rules/rule.js';
import { artKeys, pieces, sizes, landscape, furniture, foreground, initial } from './layout.js';

// The sky and water are lit by the game's existing shaders. No new particles on the quiet water.
const light = {
  ...PAPER, name: '濠梁', far: 'far_spring', mid: null,
  sky: hex(0xe0eaed), key: hex(0xfff3dc), kk: .72,
  gnd: hex(0x78959e), rim: hex(0xeefbff), fog: hex(0xe6eeef), deep: hex(0x78b2bd),
  glint: .035, ripple: .148, exp: .88, vig: .08, gain: [1.015, 1, 1],
  mist: [...hex(0xf1f5f1).slice(0, 3), .085],
};
export const haoliangLook = look({
  lights: [light], air: { count: 0, kind: () => 0 }, dust: false, underSeam: true, fixedSky: true, pale: true,
});

// Tiny runtime overlays. The calligraphy, six marks and distant threads never touch the paintings.
function stamp(r, name, width, height, paint) {
  if (r.tex[name]) return;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  r.tex[name] = r.upload(canvas);
}

export const tint = {
  bank: [.72, .77, .81, 1], plumes: [.94, .97, 1, 1],
  willow: [.74, .79, .86, 1], chun: [.81, .86, .9, 1],
  bridge: [.78, .81, .87, 1],
};
// The courtyard shares this one mark without loading the whole riverbank.
export function stampThread(r) {
  stamp(r, 'hl:thread', 1536, 96, (c) => {
    const g = c.createLinearGradient(0, 0, 1536, 0);
    g.addColorStop(0, '#ca933500');
    g.addColorStop(.22, '#c79652b0');
    g.addColorStop(.72, '#deb15f');
    g.addColorStop(1, '#cd943100');
    c.strokeStyle = g;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, 10);
    c.quadraticCurveTo(786, 130, 1536, 19);
    c.stroke();
  });
}

export const bankTextures = [...artKeys, 'hl:濠', 'hl:梁', 'hl:band', 'hl:thread'];
const loads = new WeakMap(), complete = Promise.resolve();
export function loadHaoliang(r, url = (name) => 'assets/' + name) {
  // Deduplicate work in progress. A completed promise alone would hide
  // missing textures when we return after another chapter released them.
  if (loads.has(r)) return loads.get(r);
  if (bankTextures.every((name) => r.tex[name])) return complete;
  const ready = (async () => {
    const type = typeof FontFace !== 'undefined' && document.fonts &&
      !Array.from(document.fonts).some((f) => f.family === 'HaoliangStele')
      ? new FontFace('HaoliangStele', 'url("' + url('font/haoliang.woff2') + '")')
      : null;
    const [, font] = await Promise.all([
      r.load(artKeys, (name) => url('art/' + name + '.webp')),
      type?.load().catch(() => null),
    ]);
    const missing = artKeys.filter((name) => !r.tex[name]);
    if (missing.length) throw new Error('序幕素材未载入 ' + missing.join(', '));
    if (font) document.fonts.add(font);
    for (const glyph of ['濠', '梁'])
      stamp(r, 'hl:' + glyph, 192, 192, (c) => {
        c.translate(96, 96);
        c.rotate(.27);
        c.font = '142px HaoliangStele, "Kaiti SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#23383b';
        c.fillText(glyph, 0, 5);
      });
    stamp(r, 'hl:band', 96, 18, (c) => {
      const g = c.createLinearGradient(0, 0, 96, 0);
      g.addColorStop(0, '#966435');
      g.addColorStop(.44, '#ffdf8c');
      g.addColorStop(1, '#ba8541');
      c.fillStyle = g;
      c.fillRect(0, 0, 96, 18);
    });
    stampThread(r);
  })().finally(() => loads.delete(r));
  loads.set(r, ready);
  return ready;
}

export class HaoliangScenery extends Scenery {
  constructor(level, options = {}) {
    super(level, haoliangLook);
    this.state = { ...initial, ...options.state };
    this.landscape = options.landscape || landscape;
    this.furniture = options.furniture || furniture;
    this.foreground = options.foreground || foreground;
    this.threads = options.threads || [[1590, -900, 300], [5650, -525, 346]]; // [focus, dx, height of the lowest]
    this.origin = options.origin ?? 0;
    this.water = options.water ?? level.water ?? -3;
  }

  env(x) {
    const env = super.env(x);
    env.water = this.water;
    return env;
  }

  get seals() {
    return clamp(Math.trunc(this.state.seals) || 0, 0, 6);
  }

  // Match the projected waterline, even when the camera jumps or zooms in.
  // Otherwise the lower-parallax bridge floats above its reflection.
  paint(r, env, o, grounded = true) {
    if (o.hidden && this.state[o.hidden]) return;
    const { texture, ratio, uv } = pieces[o.kind];
    const w = o.width, h = w * ratio * (o.heightScale || 1), x = o.x + this.origin * o.p;
    let y = o.y;
    if (grounded && o.p !== 1) {
      const [, cy, zoom] = r.camP(o.p);
      y += cy + (env.water - r.cam.y) * r.cam.zoom / zoom - env.water;
    }
    const style = {
      uv, flip: o.flip, sway: o.sway, seed: o.x, blur: o.blur, edge: o.edge,
      alpha: o.alpha, tint: o.tint || tint[o.kind], fog: [...env.fog.slice(0, 3), o.haze || 0],
    };
    if (o.kind === 'courtyard') return paintMoonWall(r, x - w / 2, y, w, h, o.p, style, true);
    r.sprite(texture, x - w / 2, y, w, h, o.p, style);
    if (o.kind === 'stele' && ['濠', '梁'].includes(this.state.inscription))
      r.sprite('hl:' + this.state.inscription, x - w * .137, y + h * .37, w * .223, w * .223, o.p, { alpha: .85 });
    if (o.kind === 'sword')
      for (let i = 0; i < this.seals; i++)
        r.sprite('hl:band', x - w * .173, y + h * (.709 - i * .017), w * .35, h * .007, o.p);
  }

  back(r, env) {
    const { gl, cam } = r, x = cam.x - this.origin;
    const far = r.tex['haoliang/dawn'], ar = sizes.dawn[0] / sizes.dawn[1];
    if (!far) return super.back(r, env);
    gl.disable(gl.BLEND);
    r.full(r.P.sky, {
      uA: far.tex, uB: far.tex, uMix: 0, uT: r.t, uAsp: r.asp,
      uPan: clamp(-.015 + x * .000021, -.17, .17), uZoom: 1 + (cam.zoom - 1) * .12,
      uY: 0, uARa: [ar, ar], uTint: [1.01, .99, .985, 1], uStar: 0,
    });
    gl.enable(gl.BLEND);
    env.sunX = this.origin - 114;
    if (this.state.showThreads)
      for (const [place, dx, foot] of this.threads)
        for (let i = 0; i < this.seals; i++)
          r.sprite('hl:thread', (place + this.origin) * .92 + dx,
            foot + i * 15, 1300, 75 + i * 2, .92, { alpha: .98 });
    if (this.state.mist)
      r.mist(cam.x * .28 - 2300, -66, 4600, 295, .28, env.mist, .002);
    for (const o of this.landscape) this.paint(r, env, o);
    if (this.state.props) for (const o of this.furniture) this.paint(r, env, o);
  }

  // The standard near and edge passes still paint ordinary raised platforms.
  // A hidden shallow floor keeps collision while the water reflects the scenery.
  fore(r, env) {
    if (this.noFore || !this.state.foreground) return;
    for (const o of this.foreground) this.paint(r, env, o, false);
  }
}

// Optional level skeleton. Replace the path and add encounters in the chapter module.
// The camera opens on the stele, then travels to the court. Never advance quests here.
export function haoliangLevel(overrides = {}) {
  const dx = overrides.haoliang?.origin ?? 0;
  const x0 = dx - 730, x1 = dx + 6430;
  return new Level({
    x0, x1, mid: (x0 + x1) / 2, start: [dx - 505, 0], opens: dx - 505,
    end: dx + 5870, water: -3, plats: [G(x0 - 180, x1 + 180, 0, { hide: true })],
    ...overrides,
  });
}

// Opt in on the prologue dream only. No changes to the four-dream build or its startup budget.
export class HaoliangArt extends Rule {
  enter() {
    const g = this.g, level = this.level;
    const scene = new HaoliangScenery(level, level.haoliang);
    this.scene = scene;
    this.state = scene.state;
    g.scn = scene;
    if (!g.r?.gl) {
      this.ready = Promise.resolve();
      return;
    }
    this.ready = loadHaoliang(g.r);
    this.ready.catch((error) => console.error(error));
  }
}
