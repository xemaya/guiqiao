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

const { duration: END, click: CLICK, strokes } = TUNE.ultimate;
const ARRIVAL = strokes.at(-1).end;
const beats = [ARRIVAL, CLICK, END];
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const ease = (t) => t * t * (3 - 2 * t);

function flight(p, target) {
  const start = [p.x, p.cy],
    x = target.x,
    y = target.cy;
  const dir = Math.sign(x - p.x) || p.f;
  const point = (u, v) => [x + u * dir, y + v];
  const drop = clamp(target.h * 0.93, 135, 223);
  const low = Math.min(-Math.min(67, target.h * 0.27), target.h * 0.25 - drop * 0.5);
  const high = low + drop;
  // Start at the real body. For an aerial target, extend the first cut along
  // its line of sight so that even a nearly vertical flight still hits it.
  const dx = Math.abs(x - start[0]),
    dy = y - start[1];
  const run = Math.abs(dy) <= target.h * 0.4 ? 272 : Math.min(272, (dx * (dy > 0 ? high : low)) / dy);
  const end = point(run, clamp((dy * 272) / Math.max(dx, 1), low, high));
  const paths = [
    [start, end],
    [point(254, high), point(-254, low)],
    [point(-269, high), point(269, low)],
  ];
  return paths.map(([a, b], i) => {
    const timing = strokes[i],
      vx = b[0] - a[0],
      vy = b[1] - a[1];
    // Project the hit point onto each actual cut. The opening distance is variable.
    const contact = i ? 0.5 : clamp(((x - a[0]) * vx + (y - a[1]) * vy) / Math.max(1, vx * vx + vy * vy));
    const at = timing.start + (0.5 - Math.sin(Math.asin(1 - 2 * contact) / 3)) * (timing.end - timing.start);
    // The brightest part of the recorded cut lands 100ms into the sample.
    return {
      ...timing,
      a,
      b,
      contact,
      at,
      point: mix(a, b, contact),
      cue: Math.max(timing.start, at - 0.1 / timing.rate),
    };
  });
}

// Ease into each turn, but also dwell at the enemy. The same clock drives the
// figure, the tip of the brush and the flock, so none run ahead of the cut.
function travel(s, t) {
  const q = smooth(s.start, s.end, t);
  if (q === 0 || q === 1) return q;
  const d = q - s.contact,
    span = d < 0 ? s.contact : 1 - s.contact;
  return span === 0 ? q : q - (0.68 * span * Math.sin((PI * d) / span)) / PI;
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
    p.rig.play('huadie-out', [[strokes[0].end, 'dash', {}, {}]]);
    combat.audio.play('wing');
    this.snapCamera(0);
  }

  get progress() {
    return clamp(this.t / END);
  }

  // The gap between cuts is traversed as a continuous bank, never a teleport.
  at(time) {
    if (time <= 0) return this.origin;
    for (let i = 0; i < this.trails.length; i++) {
      const a = this.trails[i];
      if (time < a.start) {
        const prior = this.trails[i - 1],
          u = (time - prior.end) / (a.start - prior.end);
        const q = mix(prior.b, a.a, ease(u));
        q[0] += this.face * (i === 2 ? -1 : 1) * Math.sin(PI * u) * 82;
        return q;
      }
      if (time <= a.end) return mix(a.a, a.b, travel(a, time));
    }
    // The third crossing dissolves into the flock. The physical body is
    // already at its original foothold, so there is no fourth return slash.
    return this.trails.at(-1).b;
  }

  progressOn(line) {
    return travel(line, this.t);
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
    // Leave room for the sword beyond the third endpoint; only then frame
    // the returned body and its target for the sheath.
    const settle = smooth(ARRIVAL - 0.012, CLICK, t);
    const weight = 0.5 + lean * 0.42 * (1 - settle);
    const swing = mix(this.at(t), this.origin, settle);
    const focusX = lerp(this.origin[0], x, weight);
    const echo = t - CLICK;
    const jolt = echo >= 0 ? Math.exp(-echo * 15) : 0;
    const punch =
      1 + 0.16 * move + 0.1 * smooth(ARRIVAL - 0.12, CLICK - 0.03, t) - 0.17 * smooth(CLICK, CLICK + 0.1, t);
    const fit =
      r.halfW / Math.max(Math.abs(focusX - this.origin[0]) + 116, Math.abs(focusX - x) + lerp(426, 298, settle));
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
    const old = this.t;
    // Snap shared boundaries that land on a frame, including 2.05 at 60 Hz.
    let t = Math.min(END, old + dt);
    for (const beat of beats) if (Math.abs(t - beat) < 1e-9) t = beat;
    this.t = t;
    while (this.cuts < this.trails.length && t >= this.trails[this.cuts].cue) {
      this.combat.audio.play('slice', this.cuts++);
    }
    if (old < ARRIVAL && t >= ARRIVAL) {
      p.rig.play('huadie-sheath', MOVES.sheath);
      this.combat.audio.play('wing');
    }
    p.rig.update(dt, p.x, p.y, p.f, t < ARRIVAL ? 'dash' : 'sh1');
    if (t >= CLICK) this.resolve();
    if (this.hit && t >= CLICK + 0.12) for (const enemy of g.foes) if (enemy.rig) enemy.rig.flash = 0;
    this.snapCamera(t);
    g.snd.update(dt, g);
    const fade = 1 - smooth(CLICK + 0.12, END, t);
    g.v.sat = 1 - smooth(0, 0.13, t) * 0.22 * fade;
    g.v.dark = smooth(0, 0.12, t) * 0.14 * (1 - smooth(ARRIVAL, CLICK, t));
    g.v.ink = smooth(CLICK - 0.095, CLICK + 0.005, t) * (1 - smooth(CLICK + 0.122, CLICK + 0.34, t));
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
          // FX.fly draws both the butterfly and its halo using RGBA.
          c: n % 4 ? [0.29, 0.89, 1, 0.92] : [1, 0.74, 0.31, 0.92],
          e: 0.68,
        });
      }
    }
  }

  draw(b) {
    this.view.actors(b);
  }
}
