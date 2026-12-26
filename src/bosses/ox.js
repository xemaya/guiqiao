// The body of 玉骸: Codex's five pieces of jade and poured gold (src/drawings/ox.js), and how they move, hang loose and come off.
// All places are in the world's units from the middle between its feet, looking to the right.
import { clamp, damp, lerp, rnd } from '../util.js';
import { Batch, M, STRIDE } from '../batch.js';
import { centre, shatter } from '../slice.js';
import { paintOx, oxPoint } from '../drawings/ox.js';

const PAINTED = { leg: 'fore', neck: 'neck', spine: 'spine', ribs: 'body', hind: 'rear' }; // our names, and those of the paintings
const EYE = [250, 166],
  HEAD = [236, 190],
  HORN = [226, 262],
  HIP = [-20, 160];
const POSE = {
  sleep: { head: -0.3, y: -6 },
  stand: { head: -0.06 },
  walk: { head: -0.06, step: 1 },
  hurt: { head: -0.3, body: -0.03, y: -5 },
};
const ZERO = { head: 0, body: 0, x: 0, y: 0, fore: 0, hind: 0, step: 0 };
const TINT = [0.8, 0.92, 0.86, 1]; // a shade under the bones behind it
const box = new Batch(6000);

export class Ox {
  constructor() {
    this.S = 1;
    this.t = rnd(9);
    this.m = { ...ZERO };
    this.on = { leg: 1, spine: 1, neck: 1, ribs: 1, hind: 1 };
    this.slack = { leg: 0, spine: 0, neck: 0 }; // cut once: it hangs
    this.j = { head: [0, 0], tip: [0, 0], hip: [0, 0] };
    this.flash = this.heat = this.hot = this.sq = this.sqv = this.walk = this.tilt = 0;
    this.x = this.y = 0;
    this.f = -1;
    this.done = true;
  }

  play() {} // he is moved by what he is told to be, not by paintings
  stop() {}
  squash(v) {
    this.sqv += v;
  }

  update(dt, x, y, f, pose, mod, k = 14) {
    this.t += dt;
    const go = Math.abs(x - this.x) < 300 ? (x - this.x) * f : 0;
    Object.assign(this, { x, y, f });
    const T = { ...ZERO, ...POSE[/^walk/.test(pose) ? 'walk' : pose], ...mod },
      q = 1 - Math.exp(-k * dt);
    for (const c in ZERO) this.m[c] = lerp(this.m[c], T[c], q);
    this.walk += go * 0.022;
    this.tilt = damp(this.tilt, this.on.leg ? 0 : -0.17, 5, dt); // without his forelegs he lies on his breast
    this.sqv += (-this.sq * 420 - this.sqv * 20) * dt;
    this.sq = clamp(this.sq + this.sqv * dt, -0.12, 0.12);
    this.j.head = this.at('neck', ...HEAD);
    this.j.tip = this.at('neck', ...HORN);
    this.j.hip = this.at('ribs', ...HIP);
  }

  // how the pieces lie just now: all of him round his hind feet, and each round its own joint
  get pose() {
    const { m, on, slack: s, t } = this,
      w = Math.sin(this.walk) * 0.24 * m.step,
      body = m.body + this.tilt;
    const all = {
      angle: body,
      body: { gone: !on.ribs },
      rear: { angle: m.hind - w - body, gone: !on.hind },
      fore: { angle: m.fore + w + s.leg * 0.12, gone: !on.leg, detached: s.leg, dy: -5 * s.leg },
      neck: { angle: m.head + Math.sin(t * 1.7) * 0.012 - s.neck * 0.16, gone: !on.neck, detached: s.neck },
      spine: { dy: s.spine * (4 + 3 * Math.sin(t * 9)), gone: !on.spine, detached: s.spine },
    };
    for (const n of Object.values(PAINTED)) all[n].tint = TINT;
    return all;
  }

  get foot() {
    return [this.x + this.f * this.m.x, this.y + this.m.y];
  }

  // a place on one of the pieces -> the world
  at(n, u, v) {
    return oxPoint(PAINTED[n], u, v, ...this.foot, this.f, this.pose);
  }

  // one piece as it lies there now
  lay(n) {
    box.reset();
    paintOx(box, ...this.foot, this.f, { ...this.pose, only: PAINTED[n] });
    return box.copy(0, box.n);
  }

  draw(b) {
    const from = b.n * STRIDE,
      e = Math.min(0.75, this.flash * 14);
    paintOx(b, ...this.foot, this.f, this.pose);
    for (let o = from; o < b.n * STRIDE; o += STRIDE) {
      b.d[o + 1] = this.y + (b.d[o + 1] - this.y) * (1 + this.sq);
      if (b.d[o + 10] > 15) b.d[o + 11] = Math.max(b.d[o + 11], e);
    }
    if (!this.on.neck) return;
    const [x, y] = this.at('neck', ...EYE);
    b.glow(x, y, 26, [1, lerp(0.75, 0.14, this.heat), lerp(0.3, 0.05, this.heat), 1], 0.35 + this.heat);
    b.quad(x, y, 8, 4, 0, [1, lerp(0.9, 0.3, this.heat), lerp(0.6, 0.2, this.heat), 1], M.DISC, 1.2);
  }

  // it comes off, and breaks on the floor
  drop(g, n, dir) {
    if (!this.on[n]) return;
    const v = this.lay(n),
      [cx, cy] = centre(v),
      L = [0, 1, 2].map((i) => [cx + rnd(-60, 60), cy + rnd(-50, 50), i * 1.1 + rnd(0.5)]);
    this.on[n] = 0;
    for (const q of shatter(v, L, 6)) {
      const [ox, oy] = centre(q.v);
      g.fx.shed(q.v, {
        ox,
        oy,
        half: 20,
        wait: 0,
        hold: 0,
        vx: dir * rnd(40, 200) + (ox - cx) * 1.2,
        vy: rnd(120, 380),
        vr: rnd(-1.6, 1.6),
        life: rnd(1.6, 2.4),
        g: 2300,
        fc: [1, 0.86, 0.55, 1],
      });
    }
  }
}
