// 化蝶. Press once. The spirit crosses, the body returns to the original foothold.
// Flight uses an independent real-time clock. No simulated dash, hit or puzzle callbacks.
import { PI, clamp, hyp, lerp, segBox, smooth, hash } from '../util.js';
import { MOVES } from '../moves.js';
import { TUNE } from './tuning.js';
import { ButterflyInk } from './wing-ink.js';

const touches = (s, e) => segBox(...s.a, ...s.b, e.x - e.w - 9, e.y - 7, e.x + e.w + 9, e.y + e.h + 7);
export function strength(lines, e) {
  const hits = lines.filter((s) => touches(s, e));
  if (!hits.length) return 0;
  if (hits.length < 2) return 0.5;
  for (const a of hits)
    for (const b of hits) {
      const x = a.b[0] - a.a[0],
        y = a.b[1] - a.a[1];
      const u = b.b[0] - b.a[0],
        v = b.b[1] - b.a[1];
      if (Math.abs(x * v - y * u) > 0.38 * hyp(x, y) * hyp(u, v)) return 1;
    }
  return 0.5;
}

const { duration: END, click: CLICK } = TUNE.ultimate;
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const ease = (t) => t * t * (3 - 2 * t);

function flight(p, target) {
  const start = [p.x, p.cy],
    x = target.x,
    y = target.cy;
  const dir = Math.sign(x - p.x) || p.f;
  const point = (u, v) => [x + u * dir, y + v];
  const low = Math.max(-90, -target.h * 0.39),
    high = Math.min(188, target.h * 0.86);
  // Each pair of strokes draws one wing. The diagonals intersect at the actual enemy,
  // independent of held keys or where the cursor happens to be.
  return [
    { start: 0, end: 0.17, a: start, b: point(272, 24) },
    { start: 0.31, end: 0.465, a: point(235, high), b: point(-286, low) },
    { start: 0.59, end: 0.725, a: point(-258, high), b: point(288, low) },
    { start: 0.84, end: 0.995, a: point(268, 22), b: start },
  ];
}

export class Butterfly {
  constructor(combat, target) {
    this.combat = combat;
    this.g = combat.g;
    const g = this.g,
      p = g.player;
    this.target = target;
    this.origin = [p.x, p.cy];
    this.emblem = [(p.x + target.x) / 2, (p.cy + target.cy) / 2 + 66];
    this.centre = [target.x, target.cy];
    this.face = Math.sign(target.x - p.x) || p.f;
    this.trails = flight(p, target);
    this.t = this.cuts = 0;
    this.hit = false;
    this.previous = { x: g.cam.x, y: g.cam.y, zoom: g.cam.zoom, roll: g.cam.roll };
    this.priorDuck = !!g.snd.ducked;
    g.snd.duck(true);
    this.view = new ButterflyInk(this);
    this.retired = p.seams.filter((s) => !s.gap);
    p.seams = p.seams.filter((s) => s.gap);
    p.syncWings();
    p.to(p.ground ? 'idle' : 'air');
    p.buf = {};
    p.combo = p.comboT = p.airN = p.freshAttack = p.holdT = 0;
    p.vx = p.vy = 0;
    p.f = this.face;
    p.rig.play('huadie-out', [[0.17, 'dash', {}, {}]]);
    combat.audio.play('wing');
    this.snapCamera(0);
  }

  get progress() {
    return clamp(this.t / END);
  }

  // The gap between cuts is traversed as a continuous bank, never a teleport.
  at(time) {
    if (time < 0 || time >= this.trails.at(-1).end) return this.origin;
    for (let i = 0; i < this.trails.length; i++) {
      const a = this.trails[i];
      if (time < a.start) {
        const prior = this.trails[i - 1],
          u = (time - prior.end) / (a.start - prior.end);
        const q = mix(prior.b, a.a, ease(u));
        q[0] += this.face * (i === 2 ? -1 : 1) * Math.sin(PI * u) * 82;
        return q;
      }
      if (time <= a.end) return mix(a.a, a.b, ease((time - a.start) / (a.end - a.start)));
    }
    return this.origin;
  }

  resolve() {
    if (this.hit) return;
    this.hit = true;
    const g = this.g;
    // Group multi-part enemies by their actual owner. No normal onCut, pillar,
    // door or puzzle callback is called from the automatic finisher.
    const touched = new Map();
    for (const e of g.targets()) {
      if (e.lamp || e.hidden || e.over || e.gone || !e.awake || e.st === 'intro') continue;
      const parent = e.boss && e.d?.boss ? e.d : e;
      const marked = this.retired.some((line) => line.hits.has(e) || touches(line, e));
      const k = Math.max(marked ? 0.5 : 0, strength(this.trails, e));
      if (k && k > (touched.get(parent) || 0)) touched.set(parent, k);
    }
    let s = 0;
    for (const [e, k] of touched) {
      if (e.gone || e.over || e.hidden || e.parting) continue;
      if (e.boss) {
        if (!e.onButterfly?.(k)) continue;
      } else if (
        e.onHit({
          move: 'butterfly',
          from: g.player,
          committed: false,
          charged: false,
          dmg: TUNE.ultimate.normal * k,
          dir: Math.sign(e.x - g.player.x) || 1,
          push: 0,
        }) === false
      )
        continue;
      if (e.rig) e.rig.flash = 0.055;
      s = Math.max(s, k);
      g.fx.spark(e.x, e.cy, 0, 23, [1, 0.8, 0.45, 1], 890, PI);
    }
    this.power = s;
    this.combat.audio.play('seal');
    g.freeze = 0; // contact hold is part of this sequence, not an extra stun after it
    g.player.rig.play('huadie-click', MOVES.click);
    g.player.rig.squash(-3);
    g.ui.bossBar(g.bossFoe && !g.bossFoe.over ? g.bossFoe.say : null, g.bossFoe ? g.bossFoe.hp / g.bossFoe.maxHp : 0);
  }

  snapCamera(t) {
    const { cam, r } = this.g,
      [x, y] = this.centre;
    const move = smooth(0, 0.19, t),
      zoomOut = smooth(CLICK + 0.07, END, t);
    const span = Math.abs(this.origin[0] - x);
    const midY = (y + this.origin[1]) / 2;
    const lean = clamp((r.halfW - span / 2 - 90) / Math.max(1, span), 0, 0.5);
    const weight = 0.5 + lean * 0.42 * (1 - smooth(0.63, 0.96, t));
    const swing = this.at(t);
    const focusX = lerp(this.origin[0], x, weight);
    const echo = t - CLICK;
    const jolt = echo >= 0 ? Math.exp(-echo * 15) : 0;
    const punch = 1 + 0.16 * move + 0.1 * smooth(0.86, 1.16, t) - 0.17 * smooth(CLICK, CLICK + 0.1, t);
    const fit = r.halfW / Math.max(Math.abs(focusX - this.origin[0]) + 72, Math.abs(focusX - x) + 298);
    const z = Math.min(punch, Math.max(0.62, fit), r.halfH / 294);
    const a = move * (1 - zoomOut),
      sign = this.face;
    cam.x = lerp(this.previous.x, focusX + (swing[0] - x) * 0.059, a) + sign * 17 * jolt * Math.cos(echo * 79);
    cam.y =
      lerp(this.previous.y, lerp(midY, y, 0.68) + 57 + (swing[1] - y) * 0.06, a) + 10 * jolt * Math.sin(echo * 92);
    cam.roll = this.previous.roll * (1 - a) + sign * a * (0.019 * Math.sin(5.2 * t) + 0.019 * jolt);
    cam.zoom = lerp(this.previous.zoom, z, a);
  }

  step(dt) {
    const g = this.g,
      p = g.player;
    const old = this.t,
      t = (this.t = Math.min(END, old + dt));
    const arrival = this.trails.at(-1).end;
    while (this.cuts < this.trails.length && t >= this.trails[this.cuts].start) {
      this.combat.audio.play('slice', this.cuts++);
    }
    if (old < arrival && t >= arrival) {
      p.rig.play('huadie-sheath', MOVES.sheath);
      this.combat.audio.play('wing');
    }
    p.rig.update(dt, p.x, p.y, p.f, t < arrival ? 'dash' : 'sh1');
    if (t >= CLICK) this.resolve();
    if (this.hit && t >= CLICK + 0.12) for (const enemy of g.foes) if (enemy.rig) enemy.rig.flash = 0;
    this.snapCamera(t);
    g.snd.update(dt, g);
    const fade = 1 - smooth(CLICK + 0.12, END, t);
    g.v.sat = 1 - smooth(0, 0.13, t) * 0.22 * fade;
    g.v.dark = smooth(0, 0.12, t) * 0.14 * (1 - smooth(0.98, CLICK, t));
    g.v.ink = smooth(1.095, CLICK + 0.005, t) * (1 - smooth(CLICK + 0.122, CLICK + 0.34, t));
    g.v.ab =
      0.4 * (1 - smooth(0.02, 0.185, t)) +
      0.55 * smooth(CLICK - 0.018, CLICK, t) * (1 - smooth(CLICK, CLICK + 0.21, t));
    g.v.flash = t >= CLICK ? 0.23 * (1 - smooth(CLICK, CLICK + 0.052, t)) : 0;

    if (t >= END) {
      this.combat.ultimate = null;
      g.snd.duck(this.priorDuck);
      Object.assign(g.v, { sat: 1, dark: 0, ink: 0, ab: 0, flash: 0 });
      Object.assign(g.cam, this.previous, { bx: this.previous.x, by: this.previous.y, sh: 0, sx: 0, sy: 0, tz: 1 });
      p.inv = Math.max(p.inv, 0.26);
      p.hang = 0.28;
      p.buf = {};
      p.holdT = p.freshAttack = 0;
      p.holdLock = true;
      p.rig.play('draw', MOVES.draw);
      g.slow = 0.09;
      for (let n = 0; n < 16; n++) {
        const u = hash(n + 18);
        g.fx.fly(this.centre[0] + (u - 0.5) * 490, this.centre[1] + hash(n + 39) * 235, {
          vx: (u - 0.5) * 400,
          vy: 70 + hash(n) * 180,
          life: 0.45 + hash(n + 2) * 0.53,
          size: 8 + 13 * hash(n + 77),
          c: n % 4 ? [0.29, 0.89, 1] : [1, 0.74, 0.31],
        });
      }
    }
  }

  draw(b) {
    this.view.actors(b);
  }
}
