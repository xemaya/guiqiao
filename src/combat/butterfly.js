// 化蝶. Press once. Out, back and through on one path, all resolved at the click.
// Flight uses an independent real-time clock. No simulated dash, hit or puzzle callbacks.
import { clamp, lerp, segBox, smooth, hash } from '../util.js';
import { MOVES } from '../moves.js';
import { TUNE } from './tuning.js';
import { ButterflyInk } from './wing-ink.js';

const touches = (s, e) => segBox(...s.a, ...s.b, e.x - e.w - 9, e.y - 7, e.x + e.w + 9, e.y + e.h + 7);
// Only the ultimate builds up a single cut by retracing it. Ordinary
// K + L still needs distinct directions to form a crossing.
export function strength(lines, e) {
  let first = 0;
  for (const line of lines) {
    if (!touches(line, e)) continue;
    const dir = Math.sign(line.b[0] - line.a[0]);
    if (first && dir === -first) return 1;
    first = dir;
  }
  return first ? 0.5 : 0;
}

const { duration: END, click: CLICK, paper: PAPER, strokes } = TUNE.ultimate;
const ARRIVAL = strokes[2].end,
  CHARGE = TUNE.ultimate.charge,
  STRIKE = strokes[2].start;
const beats = [CHARGE, STRIKE, ARRIVAL, PAPER, CLICK, END];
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
  // The stroke travels past the spot where she reappears after the wing
  // sweep. Keep the combat landing and its safety checks at their old range.
  const footing = clamp(target.h * 1.42, 168, 246);
  m.exit = [landing(m.g, target, face, footing), origin[1]];
  m.crossed = m.exit[0] !== origin[0];
  const { minApproach, reach } = TUNE.ultimate;
  const approach = clamp(Math.abs(x - origin[0]), minApproach, reach);
  const front = [x - face * approach, y],
    back = [x + face * reach, y];
  // The second stroke starts exactly where the first has settled. No
  // interpolation across the opponent is allowed between the three cuts.
  const paths = [
    [front, back],
    [back, front],
    [front, back],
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
    // Her feet stay on the take-off plane. Only the ink follows a target
    // whose body is above or below the height of her horizontal draw.
    this.base = p.y;
    const top = target.y + target.h;
    const inset = Math.min(24, target.h * 0.25);
    const bladeY = p.cy < target.y ? target.y + inset : p.cy > top ? top - inset : p.cy;
    this.centre = [target.x, bladeY];
    this.face = Math.sign(target.x - p.x) || p.f;
    this.trails = flight(this);
    const takeoff = this.trails[2].a;
    this.brace = [takeoff[0], p.cy];
    this.emblem = [this.brace[0] - this.face * 18, this.brace[1] + 42];
    this.struck = new Map();
    this.displayTime = 0;
    this.t = this.cuts = 0;
    this.hit = false;
    this.previous = { x: g.cam.x, y: g.cam.y, zoom: g.cam.zoom, roll: g.cam.roll };
    this.view = new ButterflyInk(this);
    // Finish short pose crossfades before the world freezes. Otherwise the
    // previous painting stays superimposed for the entire performance.
    for (const e of g.foes) if (e.rig?.oldT > 0) e.rig.oldT = 0;
    this.retired = p.seams.filter((s) => !s.gap);
    p.seams = p.seams.filter((s) => s.gap);
    p.syncWings();
    p.to(p.ground ? 'idle' : 'air');
    p.buf = {};
    p.combo = p.comboT = p.airN = p.freshAttack = p.holdT = 0;
    p.vx = p.vy = 0;
    p.f = this.face;
    p.rig.play('huadie-out', [
      [0.085, 'guard', {}, { sy: 0.94 }],
      [0.065, 'land', { x: -9 }, {}],
    ]);
    this.snapCamera(0);
  }

  get progress() {
    return clamp(this.t / END);
  }

  get wake() {
    const age = this.displayTime - CLICK;
    if (age <= 0) return null;
    const span = END - CLICK;
    return [
      this.centre[0],
      70 + 760 * (1 - Math.exp(-5.2 * age)),
      smooth(0.005, 0.047, age) * (1 - smooth(0.149, span, age)),
    ];
  }

  // Holds and turns are planted; the centre of the blade only moves on a cut.
  at(t) {
    const first = this.trails[0];
    // At close range, make room over the full wind-up instead of snapping
    // backwards in the last four frames. In range, this is a planted start.
    if (t < first.start) return mix(this.origin, first.a, smooth(0, first.start, t));
    for (const s of this.trails) {
      if (t < s.start) return s.a;
      if (t <= s.end) return mix(s.a, s.b, smooth(s.start, s.end, t));
    }
    return this.trails.at(-1).b;
  }

  resolve() {
    if (this.hit) return;
    this.hit = true;
    const g = this.g;
    // Group multi-part enemies by their actual owner. No normal onCut, pillar,
    // door or puzzle callback is called from the automatic finisher.
    // Lock-on searches near the player. The far end of the cut can reach
    // past that search radius, but only within the current encounter.
    const candidates = new Set(g.targets());
    const [lo, hi] = g.bounds();
    for (const e of g.foes) {
      if (!e.awake || e.x < lo || e.x > hi || candidates.has(e)) continue;
      if (touches(this.trails[0], e)) candidates.add(e);
    }
    const touched = new Map();
    for (const e of candidates) {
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
        if (!e.onButterfly?.(k, this.trails)) continue;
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
    g.input?.haptics?.play('seal');
    g.freeze = 0; // contact hold is part of this sequence, not an extra stun after it
    g.player.rig.play('huadie-click', MOVES.click);
    g.player.rig.update(0, this.exit[0], this.base, this.face, 'sh2');
    g.player.rig.squash(-3);
    g.ui.bossBar(g.bossFoe && !g.bossFoe.over ? g.bossFoe.say : null, g.bossFoe ? g.bossFoe.hp / g.bossFoe.maxHp : 0);
  }

  snapCamera(t) {
    const { cam, r } = this.g,
      [x, y] = this.centre,
      prev = this.previous,
      f = this.face;
    // Track the two passes gently, push in on the opening wings, then whip
    // across to the sheath. The paper composition locks before the impact.
    const first = smooth(0.11, strokes[0].end, t),
      second = smooth(strokes[1].start - 0.05, strokes[1].end, t);
    const intro = smooth(0, 0.17, t),
      charge = smooth(CHARGE, STRIKE - 0.038, t);
    const whip = smooth(STRIKE + 0.003, ARRIVAL + 0.073, t);
    const wingX = lerp(x, this.emblem[0], 0.55);
    const wideX = lerp(x + f * (-78 + 115 * first - 125 * second), wingX, charge);
    // Only reframe vertically for distant targets. A short enemy must
    // not drag the ground up the screen when the blade dips to meet it.
    const level = this.base + 101;
    const dy = y - this.origin[1];
    const lift = dy * smooth(180, 320, Math.abs(dy));
    const wideY = lerp(clamp(prev.y, level - 24, level + 24), level, charge) + lift * 0.5;
    const closeX = (this.exit[0] + x) / 2,
      closeY = this.base + 121 + lift * 0.45;
    const echo = t - CLICK,
      kick = echo >= 0 ? Math.exp(-16 * echo) : 0;
    const reserve = smooth(0.025, 0.179, echo);
    const release = smooth(0.132, END - CLICK, echo);
    const wingRoom = Math.abs(this.emblem[0] - wingX) + 315;
    const wideZoom = Math.min(
      1 + 0.2 * charge,
      r.halfW / Math.max(521, wingRoom),
      r.halfH / (303 + Math.abs(lift) * 0.5),
    );
    const closeZoom = Math.min(
      1.24 + 0.16 * smooth(ARRIVAL, PAPER - 0.045, t),
      r.halfW / (Math.abs(this.exit[0] - x) * 0.5 + 174),
      r.halfH / (Math.abs(this.exit[1] - y) * 0.58 + 171),
    );
    const track = lerp(prev.x, lerp(wideX, closeX, whip), intro);
    const tilt = -0.017 * Math.sin(Math.PI * whip);
    cam.x =
      lerp(track, this.crossed ? closeX : prev.x, release) +
      f * (20 * kick * Math.cos(echo * 85) + reserve * (1 - release) * 21);
    cam.y =
      lerp(lerp(prev.y, lerp(wideY, closeY, whip), intro), prev.y, release) + kick * (11 * Math.sin(echo * 97) - 6);
    cam.zoom = lerp(lerp(prev.zoom, lerp(wideZoom, closeZoom, whip), intro), prev.zoom, release) + 0.12 * kick;
    cam.roll = prev.roll * (1 - intro + release) + f * (tilt + 0.023 * kick * Math.cos(85 * echo));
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
    // Five still frames on paper. HP and all three cuts wait for the click.
    const v = (this.displayTime = t >= PAPER && t < CLICK ? PAPER : t);
    const release = v - CLICK;
    if (old < CHARGE && t >= CHARGE) this.combat.audio.play('wing');
    for (const line of this.trails) {
      if (old < line.cue && t >= line.cue) this.combat.audio.play(line.sound, line.index);
      if (old + 1e-9 < line.at && t + 1e-9 >= line.at) {
        this.cuts++;
        // Use actual crossings, including a shorter approach near a wall.
        g.input?.haptics?.play(this.cuts === 1 ? 'light' : this.cuts === 2 ? 'return' : 'heavy');
      }
    }
    // Only the attack samples fall quiet before the latch. The score keeps playing.
    if (old < ARRIVAL + 0.092 && t >= ARRIVAL + 0.092) this.combat.audio.seat();
    if (old < ARRIVAL && t >= ARRIVAL) p.rig.play('huadie-sheath', MOVES.sheath);
    if (t < ARRIVAL) {
      const lead = this.at(Math.min(t, strokes[0].start));
      p.rig.update(dt, lead[0], p.y, this.face, 'guard');
    } else if (t < CLICK) {
      if (old < PAPER) p.rig.update(Math.min(dt, PAPER - old), this.exit[0], p.y, this.face, 'sh1');
    } else {
      if (!this.hit) this.resolve();
      if (release > 0) p.rig.update(Math.min(dt, release), this.exit[0], p.y, this.face, 'sh2');
      if (release > 0.08) for (const e of this.struck.keys()) if (e.rig) e.rig.flash = 0;
    }
    this.snapCamera(v);
    g.snd.update(dt, g);
    const fade = 1 - smooth(0.038, END - CLICK, release);
    g.v.sat = 1 - smooth(0, 0.105, v) * 0.2 * fade;
    g.v.dark = smooth(0, 0.105, v) * 0.115 * (1 - smooth(ARRIVAL, CLICK, v));
    g.v.ink = v >= PAPER ? 1 - smooth(0.067, 0.17, release) : 0;
    g.v.paper = v >= PAPER ? 1 - smooth(0.008, 0.085, release) : 0;
    g.v.ab =
      0.11 * (1 - smooth(0, 0.09, v)) +
      0.22 * smooth(STRIKE, STRIKE + 0.05, v) * (1 - smooth(STRIKE + 0.061, ARRIVAL + 0.01, v)) +
      (release < 0 ? 0 : 0.56 * (1 - smooth(0.004, 0.091, release)));
    g.v.flash = 0;
    if (t >= END) this.finish();
  }

  finish() {
    const g = this.g,
      p = g.player;
    this.combat.ultimate = null;
    Object.assign(g.v, { sat: 1, dark: 0, ink: 0, paper: 0, ab: 0, flash: 0 });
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
