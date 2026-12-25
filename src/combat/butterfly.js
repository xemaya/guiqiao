// 化蝶. Press once. Two quick crosses and one decisive stroke, all resolved at the click.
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

const { duration: END, click: CLICK, hold: HOLD, strokes } = TUNE.ultimate;
const ARRIVAL = strokes[2].end,
  CHARGE = strokes[1].end,
  STRIKE = strokes[2].start;
const beats = [CHARGE, STRIKE, ARRIVAL, CLICK, CLICK + HOLD, END];
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

// Finish on the far side only on a continuous, solid arena floor. The flight
// itself never moves a collider or calls a dash, platform or puzzle hook.
function landing(g, target, dir, distance) {
  const p = g.player;
  if (!g.arena || !p.ground || p.seams.some((s) => s.gap) || Math.abs(target.y - p.y) > 12) return p.x;
  const [lo, hi] = g.bounds();
  const room = (dir > 0 ? hi - target.x : target.x - lo) - 64;
  const offset = Math.min(room, distance);
  if (offset < Math.max(135, target.w + 75)) return p.x;
  const x = target.x + dir * offset;
  const floor = g.level.floorAt(p.x, p.y + 2, 0, true);
  if (!floor || floor.thin || floor.move || floor.vx || floor.y !== p.y || x < floor.x0 + 55 || x > floor.x1 - 55)
    return p.x;
  if (g.rules.some((r) => r.block(p.x, x, p.y, 24))) return p.x;
  if (
    g.foes.some(
      (e) => !e.gone && !e.hidden && !e.lamp && Math.abs(e.x - x) < (e.w || 24) + 52 && Math.abs(e.y - p.y) < 156,
    )
  )
    return p.x;
  const unsafe = (e) => !e.spent && !e.back && Math.abs(x - e.x) < (e.w || e.r || 40) + 55;
  if (g.haz.some(unsafe) || g.shots.some(unsafe)) return p.x;
  return x;
}

function flight(m) {
  const {
    target,
    face,
    centre: [x, y],
    origin,
  } = m;
  const reach = clamp(target.h * 1.42, 168, 246);
  const rise = clamp(target.h * 0.36, 57, 104);
  const first = clamp(Math.abs(x - origin[0]), reach * 0.96, reach * 1.62);
  const point = (dx, dy) => [x + face * dx, y + dy];
  m.exit = [landing(m.g, target, face, reach), origin[1]];
  m.crossed = m.exit[0] !== origin[0];
  const right = m.crossed ? Math.abs(m.exit[0] - x) : reach;
  // All three lines meet at one point on the enemy. The long white flash
  // beyond the last endpoint is light only, never a screen-wide hitbox.
  const paths = [
    [point(-first, -rise), point(reach, (rise * reach) / first)],
    [point(reach, -rise), point(-reach, rise)],
    [point(-reach, 0), point(right, 0)],
  ];
  return paths.map(([a, b], i) => {
    const timing = strokes[i];
    const contact = (x - a[0]) / (b[0] - a[0]);
    // Inverse smoothstep gives the instant her leading edge crosses the target.
    const at = lerp(timing.start, timing.end, 0.5 - Math.sin(Math.asin(1 - 2 * contact) / 3));
    const cue = Math.max(0, at - timing.peak / timing.rate);
    return { ...timing, a, b, at, cue, index: strokes.slice(0, i).filter((s) => s.sound === timing.sound).length };
  });
}

export class Butterfly {
  constructor(combat, target) {
    this.combat = combat;
    this.g = combat.g;
    const g = this.g,
      p = g.player;
    this.target = target;
    this.origin = [p.x, p.cy];
    this.centre = [target.x, target.cy + Math.min(22, target.h * 0.1)];
    this.face = Math.sign(target.x - p.x) || p.f;
    this.trails = flight(this);
    const takeoff = this.trails[2].a;
    this.brace = [takeoff[0], Math.max(target.y + 82, takeoff[1] - 65)];
    this.emblem = [this.brace[0] - this.face * 18, this.brace[1] + 42];
    this.struck = new Map();
    this.displayTime = 0;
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
    p.rig.play('huadie-out', [
      [0.085, 'guard', {}, { r: 0.045, sy: 0.94 }],
      [0.065, 'land', { y: 4 }, { x: -9 }],
    ]);
    this.snapCamera(0);
  }

  get progress() {
    return clamp(this.t / END);
  }

  get wake() {
    const age = this.displayTime - CLICK;
    if (age <= 0) return null;
    const span = END - CLICK - HOLD;
    return [
      this.centre[0],
      70 + 760 * (1 - Math.exp(-5.2 * age)),
      smooth(0.005, 0.047, age) * (1 - smooth(0.149, span, age)),
    ];
  }
  get hush() {
    return 0.11 - 0.102 * smooth(STRIKE, ARRIVAL, this.t) + 0.242 * smooth(CLICK, END, this.t);
  }

  // The blade stops completely between strokes. The slight arc on the first
  // turn and the landing before the third are unarmed; they leave no new line.
  at(t) {
    const [first, second, last] = this.trails;
    if (t < first.start) return mix(this.origin, first.a, smooth(first.start - 0.065, first.start, t));
    if (t <= first.end) return mix(first.a, first.b, smooth(first.start, first.end, t));
    if (t < second.start) {
      const k = smooth(first.end + 0.065, second.start, t);
      const q = mix(first.b, second.a, k);
      q[0] += this.face * 30 * Math.sin(PI * k);
      return q;
    }
    if (t <= second.end) return mix(second.a, second.b, smooth(second.start, second.end, t));
    if (t < STRIKE - 0.044) return mix(second.b, this.brace, smooth(CHARGE + 0.018, CHARGE + 0.168, t));
    if (t < STRIKE) return mix(this.brace, last.a, smooth(STRIKE - 0.044, STRIKE, t));
    if (t < ARRIVAL) return mix(last.a, last.b, smooth(STRIKE, ARRIVAL, t));
    return last.b;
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
      this.struck.set(e, k);
      if (e.rig) e.rig.flash = 0.055;
      s = Math.max(s, k);
    }
    this.power = s;
    this.combat.audio.play('seal');
    g.freeze = 0; // contact hold is part of this sequence, not an extra stun after it
    g.player.rig.play('huadie-click', MOVES.click);
    g.player.rig.update(0, this.exit[0], this.exit[1] - 82, this.face, 'sh2');
    g.player.rig.squash(-3);
    g.ui.bossBar(g.bossFoe && !g.bossFoe.over ? g.bossFoe.say : null, g.bossFoe ? g.bossFoe.hp / g.bossFoe.maxHp : 0);
  }

  snapCamera(t) {
    const { cam, r } = this.g,
      [x, y] = this.centre,
      prev = this.previous,
      f = this.face;
    // A locked wide shot reads both diagonals. The camera only travels on the final pass.
    const focusIn = smooth(0, 0.186, t),
      follow = smooth(STRIKE - 0.012, ARRIVAL + 0.157, t);
    const charge = smooth(CHARGE, STRIKE - 0.028, t);
    const wideX = x - f * 91,
      closeX = (this.exit[0] + x) / 2;
    const centreX = lerp(wideX, closeX, follow);
    const wideY = y + 28,
      closeY = lerp(y, this.exit[1], 0.58) + 9;
    const echo = t - CLICK,
      kick = echo >= 0 ? Math.exp(-17 * echo) : 0;
    const release = smooth(0.034, END - CLICK - HOLD, echo);
    const wideZoom = Math.min(1.08 + 0.082 * charge, r.halfW / 508, r.halfH / 309);
    const closeZoom = Math.min(
      1.25 + 0.15 * smooth(ARRIVAL, CLICK, t),
      r.halfW / (Math.abs(this.exit[0] - x) * 0.5 + 178),
      r.halfH / (Math.abs(this.exit[1] - y) * 0.58 + 182),
    );
    const travel = lerp(prev.x, centreX, focusIn);
    const exitCam = this.crossed ? closeX : prev.x;
    cam.x = lerp(travel, exitCam, release) + f * kick * 14 * Math.cos(echo * 78);
    cam.y =
      lerp(lerp(prev.y, lerp(wideY, closeY, follow), focusIn), prev.y, release) + kick * (7 * Math.sin(echo * 96) - 4);
    cam.zoom = lerp(lerp(prev.zoom, lerp(wideZoom, closeZoom, follow), focusIn), prev.zoom, release) + kick * 0.071;
    cam.roll = prev.roll * (1 - focusIn + release) + f * 0.014 * kick * Math.cos(echo * 71);
    if (this.crossed) {
      const [a, b] = this.g.bounds();
      const hw = r.halfW / cam.zoom;
      const edge = Math.min(hw - 110, (b - a) / 2);
      const restrained = clamp(cam.x, a + edge, b - edge);
      cam.x = lerp(cam.x, restrained, release);
    }
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      old = this.t;
    let t = Math.min(END, old + dt);
    for (const beat of beats) if (Math.abs(t - beat) < 1e-9) t = beat;
    this.t = t;
    // Time for the renderer stops for exactly five 60Hz frames. UI, input and
    // the clip clock keep running. No extra freeze leaks back into combat.
    const age = t - CLICK;
    const v = (this.displayTime = age < 0 ? t : CLICK + Math.max(0, age - HOLD));
    const release = v - CLICK;
    if (old < CHARGE && t >= CHARGE) this.combat.audio.play('wing');
    for (const line of this.trails) {
      if (old < line.cue && t >= line.cue) this.combat.audio.play(line.sound, line.index);
      if (old < line.at && t >= line.at) this.cuts++;
    }
    if (old < ARRIVAL && t >= ARRIVAL) p.rig.play('huadie-sheath', MOVES.sheath);
    if (t < ARRIVAL) {
      const lead = this.at(Math.min(t, strokes[0].start));
      p.rig.update(dt, lead[0], Math.max(lead[1] - 82, Math.min(p.y, this.target.y)), this.face, 'guard');
    } else if (t < CLICK) p.rig.update(dt, this.exit[0], p.y, this.face, 'sh1');
    else {
      if (!this.hit) this.resolve();
      if (release > 0) p.rig.update(Math.min(dt, release), this.exit[0], p.y, this.face, 'sh2');
      if (release > 0.08) for (const e of this.struck.keys()) if (e.rig) e.rig.flash = 0;
    }
    this.snapCamera(v);
    g.snd.update(dt, g);
    const fade = 1 - smooth(0.062, END - CLICK - HOLD, release);
    g.v.sat = 1 - smooth(0, 0.105, v) * 0.2 * fade;
    g.v.dark = smooth(0, 0.105, v) * 0.115 * (1 - smooth(ARRIVAL, CLICK, v));
    g.v.ink = release >= 0 ? 1 - smooth(0.067, 0.206, release) : 0;
    g.v.ab =
      0.14 * (1 - smooth(0, 0.09, v)) +
      0.2 * smooth(STRIKE, STRIKE + 0.045, v) * (1 - smooth(STRIKE + 0.052, ARRIVAL, v));
    g.v.flash = 0;
    if (t >= END) this.finish();
  }

  finish() {
    const g = this.g,
      p = g.player;
    this.combat.ultimate = null;
    g.snd.duck(this.priorDuck);
    Object.assign(g.v, { sat: 1, dark: 0, ink: 0, ab: 0, flash: 0 });
    Object.assign(g.cam, { bx: g.cam.x, by: g.cam.y, vx: 0, sh: 0, sx: 0, sy: 0, tz: 1 });
    if (this.crossed) p.x = this.exit[0];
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
        // FX.fly and its halo require RGBA.
        c: n % 4 ? [0.29, 0.89, 1, 0.92] : [1, 0.74, 0.31, 0.92],
        e: 0.68,
      });
    }
  }

  draw(b) {
    this.view.actors(b);
  }
}
