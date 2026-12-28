// 覆印归鹤. The chancellor calls the city back to the paper. The first
// blow has a locked footprint. The answering crane has no tracking after
// release; turning it brings the order back to the issuing hand.
import { clamp, damp, E, lerp, PI, sign, smooth } from '../../util.js';
import { Sent } from '../../hazards.js';
import { mark, split } from '../../drawings/strikes.js';
import { relic, rupture } from '../../drawings/relics.js';
import { braid } from '../../drawings/kite-silk.js';

const STAMP = { big: '覆印', k: ['玉印落下前，离开朱印'] };
const RETURN = { big: '归鹤', k: ['纸鹤近身时，单按', ['guard'], '送回去'] };
const press = 1.08,
  radius = 104;

function tell(h, prompt) {
  const g = h.g;
  if ((!g.hintNow || g.hintNow === STAMP || g.hintNow === RETURN) && (!h.quiet || !prompt)) g.hintNow = prompt;
}

export function releaseOrder(h) {
  if (!h.order) return;
  // A return can happen in Blows.step(), inside the hazard filter.
  // Mark only this order spent, never replace unrelated hazards.
  if (h.order.crane) {
    const q = h.order.crane;
    q.spent = true;
    q.life = 0;
    q.back = false;
  }
  h.order = null;
  tell(h, null);
}

function paintCrane(b, q) {
  const dir = sign(q.vx || 1),
    tilt = Math.atan2(q.vy, Math.abs(q.vx) || 1) * dir;
  const tint = q.back ? [0.62, 1.46, 1.72] : null;
  mark(b, q.back ? 'foam' : 'silver', q.x - dir * 48, q.y, dir * 159, 42, tilt, 0.84, 0.17);
  relic(b, 'crane', q.x, q.y, dir * 109, 93, tilt + 0.065 * Math.sin(q.t * 22), 1, 0.12, tint);
}

export function* issue(h) {
  const g = h.g,
    p = g.player,
    [l, r] = h.lock;
  const anchor = () => clamp(p.x, l + radius, r - radius);
  const o = (h.order = { t: 0, x: anchor(), y: 326, stage: 'lift', drop: 0, side: sign(h.x - p.x || 1) });
  h.vx = 0;
  h.rig.play('edict', [
    [0.26, 'stand', {}, { x: -9 }],
    [2, 'veil', { x: -9 }, { x: -17, r: 0.038 }],
  ]);
  h.f = sign(p.x - h.x || 1);
  g.sfx('brush', 4);
  tell(h, STAMP);
  h.tick = (dt) => {
    o.t += dt;
    if (o.t < press - 0.53) o.x = damp(o.x, anchor(), 18, dt);
    const flash = g.combat.tells.get(h);
    const k = flash?.red ? clamp(1 - flash.left / 0.34) : 0;
    // The wind-up can be re-announced after an ink page. Shadow and
    // seal must not land on the discarded cue or bounce on its last frame.
    if (!h.inked) o.fall = Math.max(o.fall || 0, smooth(0.49, 1, k));
    o.y = 326 + 27 * Math.sin(Math.min(1, o.t / press) * PI) - 264 * (o.fall || 0);
  };
  yield* h.lead(press, true);
  o.y = 63;
  o.stage = 'land';
  o.drop = 0.001;
  h.rig.play('seal', [
    [0.12, 'slam', { x: 24 }, { x: 7 }],
    [0.4, 'slam', { x: 7 }, { x: 0 }],
    [0.55, 'wind', {}, {}],
  ]);
  g.sfx('slam');
  g.shake(13, 0, -9);
  g.fx.impact(o.x, 0, 240, 0, 150);
  if (Math.abs(p.x - o.x) < radius && p.y < 166) p.hurt(16, -o.side, h, true, false, 'yin');
  h.tick = (dt) => {
    o.drop += dt;
  };
  yield 0.34;
  if (p.dead) return releaseOrder(h);
  // Approach from the side with room. A player at either wall gets the
  // whole flight. A new turn cannot aim through a previous sheath.
  const side = p.x < h.mid ? 1 : -1;
  const from = clamp(p.x + side * 410, l + 50, r - 50);
  const startX = h.x;
  h.f = -side;
  h.rig.play('bird', [
    [0.29, 'veil', {}, { x: -14 }],
    [0.6, 'draw', { x: -14 }, { x: -23, r: 0.08 }],
  ]);
  o.stage = 'unfold';
  o.lift = 0;
  o.source = from - 31 * side;
  o.side = side;
  tell(h, RETURN);
  g.sfx('silk');
  h.tick = (dt) => {
    o.drop += dt;
    o.lift = clamp(o.lift + dt / 0.58);
    h.x = lerp(startX, from, E.io(o.lift));
    h.vx = 0;
  };
  yield 0.58;
  while (g.seq) yield 0.02;
  // When she has run right up to the hand, bank out over her shoulder.
  // Both poses follow the same continuous arc. The bill itself is safe
  // until it has turned back and the white response begins.
  if (Math.abs(p.x - o.source) < 250) {
    const start = o.source;
    o.stage = 'bank';
    o.bank = 0;
    const away = p.x < h.mid ? 1 : -1;
    const end = clamp(p.x + away * 389, l + 26, r - 26);
    o.side = away;
    h.tick = (dt) => {
      o.bank = clamp(o.bank + dt / 0.39);
      o.source = lerp(start, end, E.io(o.bank));
    };
    yield 0.39;
    while (g.seq) yield 0.02;
  }
  const sx = o.source,
    y = 153;
  const dx = p.x - sx,
    flight = 0.61,
    dy = clamp(p.cy, 74, 286) - y;
  // A dash into the circling bird beats it outright. Never issue point
  // blank damage after a correct approach.
  if (Math.abs(dx) < 150) {
    releaseOrder(h);
    yield* h.turned();
    return;
  }
  const q = (o.crane = new Sent(h, sx, y, dx / flight, dy / flight, 13, {
    paint: paintCrane,
    r: 49,
    life: 1.06,
    home: 1430,
    single: g.tries < 3,
  }));
  q.order = o;
  q.originMove = 'yin';
  o.dashAt = p.dashN;
  g.haz.push(q);
  h.f = sign(p.x - h.x || -side);
  h.rig.play('cast', [
    [0.17, 'thrust', { x: 12 }, { x: 18 }],
    [0.43, 'strike', { x: 9 }, {}],
    [0.57, 'stand', {}, {}],
  ]);
  o.stage = 'flight';
  g.sfx('bow');
  h.tick = (dt) => {
    o.drop += dt;
  };
  // Wait for a genuinely returned projectile before deciding to pursue.
  while (g.haz.includes(q) && !p.dead) {
    if (!q.back && !q.spent) {
      // The crane remembers the way she evaded the incoming fold. The
      // next picture is chosen only after the attack, never mid-signal.
      if (p.dashN !== o.dashAt) o.response = 'cross';
      else if (!p.ground && p.y > 124 && !o.response) o.response = 'jump';
    }
    yield 0.012;
  }
  if (h.order !== o) return;
  if (h.strict && !h.broken.size) {
    h.next_ = o.response === 'cross' ? 1 : o.response === 'jump' ? 2 : 0;
  }
  releaseOrder(h);
  if (!p.dead) yield* h.turned();
}

export function returned(h, q) {
  if (!h.order || h.order.crane !== q || h.over || h.phase !== 2 || !q.back) return;
  const g = h.g;
  h.answers = (h.answers || 0) + 1;
  h.printBreak = { x: h.x, y: h.cy + 23, t: 0 };
  releaseOrder(h);
  h.stagger(h.hard ? 1.35 : 1.7);
  h.whole = true;
  h.hurtBy((h.maxHp * 0.025) / 1.35);
  h.whole = false;
  g.sfx('snip');
  g.shake(10);
  g.popAt(h.x, h.cy + 157, '还印', { size: 6, life: 640, color: '#682416', glow: '0 0 12px #fffbed' });
}

export function city(r, h) {
  if (h.over || h.g.combat.ultimate) return;
  const age = h.phase === 3 && h.age3 != null ? clamp((h.t - h.age3) / 25) : 0;
  const final = h.disarming ? 1 : h.phase === 3 ? clamp(1 - h.met_ * 0.2) * (1 - age) : 0;
  const brightness = h.order?.stage === 'lift' ? smooth(0.05, 0.9, h.order.t) : 0;
  const a = h.phase === 3 ? 0.3 * final : h.cityInk;
  if (!(a > 0.005)) return;
  const w = Math.max(1620, r.halfW * 2.4);
  // Parallax is modest; the open space in the city always frames the duel.
  r.sprite('close/liang', h.mid * 0.34 - w * 0.5, -71 - (1 - a) * 26, w, Math.min(w * 0.5, 714), 0.34, {
    alpha: clamp(a + 0.19 * brightness),
    edge: 0.07,
    blur: 0.18,
    glow: 0.25 + 0.66 * brightness,
    tint: [0.91, 0.93, 0.98, 1],
    fog: [0.89, 0.87, 0.84, 0.1],
  });
}

export function stepDream(h, dt) {
  const v =
    h.phase === 1
      ? h.revealing
        ? 0.46
        : h.named
          ? 0.22
          : 0.07
      : h.order
        ? 0.48
        : h.scene
          ? 0.12
          : Math.max(0.085, 0.39 - h.broken.size * 0.11);
  h.cityInk = damp(h.cityInk || 0, v, 3.9, dt);
  for (const k of ['printBreak', 'partingEcho', 'turnInk', 'firstSleeve', 'ember'])
    if (h[k] && (h[k].t += dt) > 0.76) h[k] = null;
}

// Five lights at different depths over the bridge. As an empty hand
// meets the blade, its light goes back to the horizon. Keeping still
// lets them leave on the current without requiring a final attack.
const lamps = [
  [-352, 176, 42],
  [287, 227, 54],
  [-218, 219, 62],
  [152, 266, 41],
  [-94, 284, 36],
];
function lastLights(b, h) {
  if (h.disarming || h.age3 == null) return;
  const t = h.t - h.age3,
    u = smooth(0, 0.68, t);
  const cx = (h.g.player.x + h.x) * 0.5;
  for (let i = 0; i < lamps.length; i++) {
    const [dx, dy, size] = lamps[i];
    const v = h.ember?.lamp === i ? h.ember : null;
    const k = Math.max(smooth(i * 5, i * 5 + 5, t), v ? smooth(0.19, 0.75, v.t) : h.met_ > i ? 1 : 0);
    if (k >= 1) continue;
    const x = cx * 0.58 + h.mid * 0.42 + dx + Math.sin(t * 0.56 + i * 2) * 23 + dx * 0.24 * k;
    const y = dy + Math.sin(t * 1.1 + i) * 7 + 61 * k;
    const a = (1 - k) * u;
    relic(b, 'lantern', x, y, size, size, 0.21 * k, 0.72 * a, 0.055);
    b.glow(x, y + 11, 43, [1, 0.56, 0.11, 1], 0.5 * a);
    if (!v) continue;
    const f = smooth(0, 0.51, v.t);
    for (let j = 0; j < 7; j++) {
      const s = clamp(f - 0.033 * j);
      const px = lerp(v.x, x, s),
        py = lerp(v.y, y, s) + Math.sin(PI * s) * 57;
      b.glow(px, py, 18 - j * 1.5, [1, 0.63, 0.24, 1], 0.73 * (1 - j / 7) * a);
      if (!j) mark(b, 'ore', px, py, 36, 8, Math.atan2(y - v.y + 179 * Math.cos(s * PI), x - v.x), 0.94 * a, 0.33);
    }
  }
}

export function drawOrder(b, h) {
  if (h.g.combat.ultimate || h.over) return;
  if (h.phase === 3) lastLights(b, h);
  if (h.scriptName) {
    const { x, t, cracked } = h.scriptName;
    const k = clamp(t / (cracked ? 0.68 : 1.5));
    const a = 1 - smooth(0.18, 0.92, k);
    relic(b, 'ink', x, 235, 223, 239, 0.12 - 0.4 * k, 0.29 * a);
    if (t < 0.5) mark(b, 'scarlet', x, 240, 175 + 95 * k, 17, 0.39, 0.88 * (1 - smooth(0.08, 0.49, t)), 0.11);
  }
  if (h.sword && h.sword.t < 0.42) rupture(b, h.sword.x, h.sword.y, 217, h.sword.t / 0.42, h.sword.f, 'jade');
  const o = h.order;
  if (o) {
    const lift = o.stage === 'lift';
    const k = clamp(o.t / press);
    if (o.drop < 0.54) {
      const a = lift ? smooth(0, 0.16, k) : 1 - smooth(0.15, 0.54, o.drop);
      const size = 196 * (lift ? 0.63 + 0.37 * smooth(0.03, 0.7, k) : 1);
      if (lift) {
        split(b, o.x, 0, radius * 2, k);
        relic(b, 'silk', o.x, 10, 242, 54, 0, 0.67 * k, 0.08);
        for (const s of [-1, 1]) {
          const pts = [];
          for (let j = 0; j <= 10; j++) {
            const u = j / 10;
            pts.push([o.x + s * (0.32 * size + u * 87 + 12 * Math.sin(u * 7 + o.t * 6)), o.y + 36 + u * 330]);
          }
          braid(b, pts, o.t, 9, 0.69 * a);
        }
      }
      relic(
        b,
        'seal',
        o.x,
        o.y + size * 0.075,
        o.side * size,
        size * 0.96,
        lift ? 0.12 * Math.sin(8 * o.t) * (1 - k) : 0,
        a,
        0.12,
      );
      if (!lift) rupture(b, o.x, 39, 236, o.drop / 0.54, o.side, 'silk');
    }
    if (o.stage === 'bank') {
      const u = o.bank;
      relic(
        b,
        'crane',
        o.source,
        153 + Math.sin(u * PI) * 107,
        -o.side * 109,
        93,
        0.53 * o.side * Math.cos(u * PI),
        1,
        0.13,
      );
    }
    if (o.stage === 'unfold') {
      const f = o.lift,
        x = lerp(o.x, o.source, E.io(f)),
        y = lerp(85, 153, f) + Math.sin(PI * f) * 117;
      relic(b, 'crane', x, y, -o.side * (69 + 40 * f), 88, 0.42 * o.side * Math.cos(f * PI), 1, 0.1);
    }
  }
  if (h.firstSleeve) {
    const { x, y, t } = h.firstSleeve;
    const k = clamp(t / 0.56);
    relic(
      b,
      'sleeve',
      x - 104 * h.f * k,
      y + 94 * Math.sin(k * PI),
      h.f * 143,
      138,
      -h.f * 1.35 * k,
      1 - smooth(0.21, 1, k),
      0.07,
    );
  }
  if (h.printBreak) rupture(b, h.printBreak.x, h.printBreak.y, 266, h.printBreak.t / 0.52, -h.f);
  if (h.turnInk) rupture(b, h.turnInk.x, 83, 218, h.turnInk.t / 0.48, h.turnInk.dir, 'silk');
  if (h.partingEcho) {
    const { x, y, t, key } = h.partingEcho;
    const a = 1 - smooth(0.19, 0.72, t);
    const paint = key === 'tai' ? 'sleeve' : key === 'deng' ? 'lantern' : 'crane';
    for (const s of [-1, 1]) {
      relic(
        b,
        paint,
        x + s * (20 + 157 * E.out(clamp(t / 0.7))),
        y + 180 * t + 52 * Math.sin(5 * t),
        s * (85 + 60 * t),
        86 + 0.4 * t,
        -s * t * 1.35,
        0.82 * a,
        0.22,
      );
    }
    rupture(b, x, y, 258, t / 0.62, h.f);
  }
}
