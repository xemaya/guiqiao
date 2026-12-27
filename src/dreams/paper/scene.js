// The page, and what comes through it. dawn: 0 nothing but white, 1 the bank of 濠梁 as it was painted for the first road.
import { clamp, hash, lerp, mix, smooth } from '../../util.js';
import ART from '../../art.json' with { type: 'json' };
import { HaoliangScenery, tint as COLOURS } from '../haoliang/scene.js';
import { pieces, sizes } from '../haoliang/layout.js';
import look from './look.js';
import { overTheLake } from './flight.js';
import { imprint } from './wash.js';

const INK = [0.5, 0.5, 0.52, 1],
  SHEET = [1024, 420];

// a sheet of paper with nothing on it: a little warmer than white, a few fibres. Made once
let sheet = null;
function blank(r) {
  if (sheet && sheet.r === r) return sheet.tex;
  const cv = document.createElement('canvas'),
    [w, h] = SHEET;
  cv.width = w;
  cv.height = h;
  const x = cv.getContext('2d');
  x.fillStyle = '#f6f2e9';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const u = hash(i * 1.7) * w,
      v = hash(i * 3.1) * h,
      a = hash(i * 5.3) * 6.3,
      l = 5 + hash(i * 7.9) * 22;
    x.strokeStyle = i % 3 ? 'rgba(150,132,100,.10)' : 'rgba(255,255,255,.5)';
    x.lineWidth = 0.6 + hash(i * 2.3) * 0.7;
    x.beginPath();
    x.moveTo(u, v);
    x.quadraticCurveTo(
      u + Math.cos(a) * l,
      v + Math.sin(a) * l,
      u + Math.cos(a + 0.7) * l * 1.6,
      v + Math.sin(a + 0.7) * l * 1.6,
    );
    x.stroke();
  }
  sheet = { r, tex: r.pageTexture(cv) };
  return sheet.tex;
}

export class PaperScenery extends HaoliangScenery {
  constructor(level) {
    super(level, level.haoliang);
    this.look = look;
    this.looks = look.lights;
    this.dawn = 0;
    this.shore = 0; // the first stone and its reeds
    this.k = {}; // how much is there of each of the six memories (page.js)
    this.hush = 1; // and of all of them together
    Object.assign(this.state, { seals: 0, showThreads: false, swordTaken: true, letterTaken: true });
  }

  weight() {
    return Math.min(this.dawn, 0.9999); // the whole number would be the next light, with nothing of it yet
  }

  // there is no water in a sheet of paper
  env(x) {
    const env = super.env(x);
    if (this.dawn < 0.03) env.water = -9999;
    return env;
  }

  back(r, env) {
    const { gl, cam } = r,
      duel = this.page?.opponent && this.page,
      t = env.mix,
      white = blank(r),
      far = r.tex['haoliang/dawn'] || white;
    gl.disable(gl.BLEND);
    r.full(r.P.sky, {
      uA: white.tex,
      uB: far.tex,
      uMix: t,
      uT: r.t,
      uAsp: r.asp,
      uPan: clamp(-0.015 + (cam.x - this.lv.mid) * 0.000021, -0.17, 0.17),
      uZoom: 1 + (cam.zoom - 1) * 0.12,
      uY: 0,
      uARa: [SHEET[0] / SHEET[1], far === white ? 2.4 : sizes.dawn[0] / sizes.dawn[1]],
      uTint: duel
        ? mix([1.015, 0.973, 0.9, 1], [0.78, 0.9, 0.965, 1], duel.wet)
        : mix([1, 1, 1, 1], [1.01, 0.99, 0.985, 1], t),
      uStar: 0,
    });
    gl.enable(gl.BLEND);
    env.sunX = cam.x + 400;
    if (this.flight?.on && !this.flight.returning) {
      const u = this.flight.progress;
      const lake = smooth(0.13, 0.35, u) * (1 - smooth(0.68, 0.92, u));
      if (lake > 0.001) {
        // Only a wash on the page. This branch never reaches morning.
        const a = Math.max(r.halfW, r.halfH * 2.60);
        r.sprite('haoliang/dawn', -a, 116 - a / 2.60, a * 2, a * 2 / 2.60, 0, { alpha: 0.56 * lake });
        const tint = [0.55, 0.57, 0.62, 1];
        r.sprite('marsh_barge', 2360 * 0.44 - 460, 4, 920, 325, 0.44, { tint, alpha: 0.28 * lake });
        r.sprite('marsh_barge', 2360 * 0.44 - 460, -214, 920, 218, 0.44,
          { uv: [0, 1, 1, 0], tint, alpha: 0.15 * lake, sway: 0.78, blur: 1.2 });
        r.mist(-2800, -80, 7500, 200, 0.3, [0.59, 0.7, 0.72, lake * 0.35], 0.002);
      }
    }
    for (const o of this.lv.props) this.memory(r, o, duel);
    if (duel) {
      r.mist(cam.x - 1800, -162, 3600, 195, 1, [0.18, 0.3, 0.33, 0.064 + duel.wet * 0.13], 0.004);
      const arch = this.landscape.find((o) => o.kind === 'bridge');
      if (arch) imprint(r, duel, pieces.bridge.texture, [
        arch.x - arch.width / 2, arch.y, arch.width, arch.width * pieces.bridge.ratio,
      ], arch.p, 0.26, null, false, pieces.bridge.uv);
      return;
    }
    if (t > 0.05) r.mist(cam.x * 0.28 - 2300, -66, 4600, 295, 0.28, [...env.mist.slice(0, 3), env.mist[3] * t], 0.002);
    if (!r.tex['haoliang/stele']) return;
    for (const o of this.landscape) this.piece(r, env, o, t);
  }

  // a stroke of the bank: grey and thin on the paper, itself in the morning
  piece(r, env, o, t, grounded = true) {
    const a = lerp(o.ink || 0, 1, t) * (o.shore ? this.shore : 1);
    if (a < 0.01) return;
    this.state.inscription = o.mark || '';
    const c = COLOURS[o.kind] || [1, 1, 1, 1];
    this.paint(
      r,
      { ...env, water: this.water },
      { ...o, alpha: a, haze: lerp(0.24, o.haze || 0, t), tint: mix(INK, c, smooth(0, 0.8, t)) },
      grounded,
    );
  }

  memory(r, o, duel) {
    const k = (this.k[o.show] || 0) * this.hush * (1 - this.dawn);
    if (k < 0.01) return;
    const [aw, ah] = ART[o.n];
    if (duel) {
      // Keep a roof, a bough and the top of the chime below the blank upper
      // margin. No animation of the scale or stretching of a source painting.
      const elevated = o.y > 0;
      const y = elevated ? o.y * 0.68 : o.y;
      const h = Math.min(o.w * ah / aw, 337 - y);
      const w = h * aw / ah;
      const x = (this.lv.mid + (o.x - this.lv.mid) * 0.84) * o.p;
      const left = duel.stains[o.show]?.leaving;
      const fade = left === undefined ? 1 : 1 - smooth(0.02, 0.46, duel.t - left);
      const alpha = Math.sqrt(k) * (o.p < 0.65 ? 0.5 : 0.61) * fade;
      return imprint(r, duel, o.n, [x - w / 2, y, w, h], o.p, alpha, o.show, o.flip);
    }
    r.sprite(o.n, o.x * o.p - o.w / 2, o.y, o.w, (o.w * ah) / aw, o.p, {
      flip: o.flip,
      sway: o.sway,
      seed: o.x,
      base: o.base,
      fog: [1, 1, 1, o.fog],
      tint: INK,
      alpha: k * 0.8,
    });
  }

  near() {}
  edge() {}

  fore(r, env) {
    overTheLake(r, this.flight);
    this.flock?.fore(r);
    if (this.noFore || env.mix < 0.02 || !r.tex['haoliang/plumes']) return;
    for (const o of this.foreground) this.piece(r, env, o, env.mix, false);
  }
}
