// 司礼天工: he used to measure palaces, and never in his life was anything of his out of true. The city has stopped and he measures on; whoever stands crooked gets a line snapped at him.
// What he asks: do not run about through everything. A line of ink and gold hangs in the air for a second before it lashes. Straight along it she is only stung;
// across it, aslant (S or W and a side, K), and it is cut, flies home and opens his plate.
import { clamp, damp, hex, lerp, PI, segDist, sign } from '../util.js';
import { cutout } from '../drawings/cutout.js';
import { M } from '../batch.js';
import { hard } from '../heavy.js';
import { turn } from '../gap.js';
import { RED } from './foe.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 250,
  w: 48,
  h: 232,
  dmg: 15,
  sp: 170,
  want: 250,
  far: 700,
  heavy: true,
  sure: 1,
  cast: 'bronze',
  as: 'gong',
  poses: { sleep: 'walk0', walk1: 'walk0', wind: 'over', side: 'walk0', hurt: 'crush' },
  notice: 'walk0',
  step: 3,
  bob: 3, // every step of his is as long as the last
  fig: { lamp: 0, hip: 100, scale: 1.02 },
  plate: 0.34, // what gets through it
  gape: 2.5, // so long he stands with his plate loose
  shaken: 1.1,
};
const LINE = {
  hang: 1.0, // so long after it is laid it lashes
  lead: 0.34,
  slant: 0.3,
  high: 118, // over her feet
  long: 640,
  d: 13,
  tilt: [0.05, -0.16, 0.2],
};
const BLOW = {
  xian: { wind: 0.8, time: 0.3, rest: 0.95, lead: -9 }, // the hand hurts nobody: the light belongs to the line
  chi: { wind: 0.7, time: 0.4, rest: 0.9, push: 520 },
  chui: { wind: 0.95, time: 0.5, rest: 1.05, red: 1, push: 380, add: 7, wave: 12 },
};
const INK = [0.05, 0.04, 0.04, 1],
  GOLD = [1, 0.76, 0.34, 1],
  COPPER = hex(0xa87038);

export class Gong extends Soldier {
  static is = {
    name: '司礼天工',
    rank: '精英',
    moves: { xian: ['弹线', '地'], chi: ['尺击', '白'], chui: ['落锤', '红'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  // what of his hangs in the air just now
  get lines() {
    return this.g.haz.filter((h) => h.cord && h.from === this && !h.gone);
  }

  clear() {
    for (const h of this.lines) h.gone = true;
  }

  get closed() {
    return this.awake && this.st !== 'hurt';
  }

  get moves() {
    return ['xian', 'chi', 'chui'];
  }

  may(d) {
    if (d > 360) return ['xian'];
    const L = super.may().filter((m) => m !== 'xian' || !this.lines.length);
    return L.length ? L : ['chi'];
  }

  // ---- the plate
  onHit(a) {
    if (!this.closed) return super.onHit(a);
    const g = this.g;
    if (hard(a) && !this.shook) {
      this.shook = 1;
      super.onHit({ ...a, dmg: a.dmg * N.plate });
      if (this.gone) return true;
      this.loosen(N.shaken, '松');
      return true;
    }
    g.sfx('clang');
    this.refuse('厚');
    return super.onHit({ ...a, dmg: a.dmg * N.plate });
  }

  onCut(n, lines, ins, gold, L) {
    const was = this.hp,
      shut = this.closed,
      over = super.onCut(n, lines, ins, gold, L);
    if (over || !shut) return over;
    this.hp = was - (was - this.hp) * N.plate;
    this.stun = Math.min(this.stun, 0.35);
    this.refuse('厚');
    return false;
  }

  loosen(t, say) {
    const g = this.g;
    this.clear();
    this.open(t);
    this.rig.flash = 0.08;
    g.sfx('beng');
    g.sfx('break');
    g.stop(0.1);
    g.shake(11, 0, -6);
    g.fx.spark(this.x, this.cy + 30, PI / 2, 20, GOLD, 900, 0.8);
    g.popAt(this.x, this.y + this.h + 56, say, { size: 8, color: '#ffe9b8', glow: '0 0 18px #7a4300', life: 760 });
  }

  // ---- the lines
  lay() {
    const g = this.g,
      p = g.player,
      n = this.hp > this.maxHp * 0.66 ? 1 : this.hp > this.maxHp * 0.33 ? 2 : 3,
      x0 = this.x + this.f * 46,
      [lo, hi] = g.bounds();
    for (let i = 0; i < n; i++) {
      const a = LINE.tilt[i] * (this.odd ? -1 : 1),
        y0 = this.y + LINE.high + (i ? (i === 1 ? 76 : 34) : 0),
        x1 = clamp(x0 + this.f * Math.max(LINE.long, Math.abs(p.x - x0) + 220), lo + 10, hi - 10);
      g.haz.push(new Cord(this, x0, y0, x1, y0 + Math.abs(x1 - x0) * Math.tan(a), i));
    }
    this.odd = !this.odd;
    g.sfx('silk');
  }

  // a seam of hers over one of them
  crossed(s) {
    const L = this.lines;
    if (!L.length || this.gone) return;
    const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    for (const q of L) {
      if (q.t < 0 || q.done) continue;
      const at = Math.atan2(q.y1 - q.y0, q.x1 - q.x0),
        x = clamp((s.a[0] + s.b[0]) / 2, Math.min(q.x0, q.x1), Math.max(q.x0, q.x1)),
        near = [s.a, s.b, [x, (s.a[1] + s.b[1]) / 2]].some((c) => segDist(c[0], c[1], q.x0, q.y0, q.x1, q.y1) < 58);
      if (!near && !crosses(s, q)) continue;
      if (turn(a, at) < LINE.slant && !this.dip) {
        // straight along it: it stings at once
        q.t = Math.max(q.t, LINE.hang - LINE.lead);
        this.g.sfx('qing', 0);
        continue;
      }
      return this.snap(q, x);
    }
  }

  snap(q, x) {
    const g = this.g,
      y = lerp(q.y0, q.y1, (x - q.x0) / (q.x1 - q.x0 || 1));
    g.sfx('snip');
    g.fx.spark(x, y, 0, 12, GOLD, 900, 0.7);
    g.fx.spark(x, y, PI, 12, GOLD, 900, 0.7);
    g.player.gain(1);
    this.back = { x, y, t: 0 };
    this.clear();
    this.rig.stop();
    this.loosen(N.gape, '断');
    this.hp -= 24;
    if (this.hp <= 0) this.kill([[this.x, this.cy, 0.5]], sign(this.x - g.player.x), 0.8);
  }

  kill(...a) {
    if (this.gone) return;
    this.clear();
    const g = this.g;
    // his rule breaks before he does, and he sees the place: aslant
    g.sfx('snip');
    for (const s of [-1, 1])
      g.fx.add({
        x: this.x + this.f * 60,
        y: this.y + 120,
        vx: s * 160 + this.f * 90,
        vy: 420,
        g: 1500,
        drag: 0.3,
        vr: s * 7,
        life: 1.1,
        size: 64,
        c: COPPER,
        m: M.PETAL,
        e: 0.2,
      });
    super.kill(...a);
  }

  update(dt) {
    const g = this.g,
      p = g.player;
    if (p.dashN !== this.heard) {
      this.heard = p.dashN;
      this.dip = g.input.y < -0.35;
    }
    super.update(dt);
    if (this.gone) return;
    if (this.st === 'fight') this.shook = 0;
    if (this.back && (this.back.t += dt) > 0.3) this.back = null;
  }

  // ---- what he does
  look() {
    this.f = sign(this.g.player.x - this.x || 1);
  }

  xian() {
    this.do(BLOW.xian, {
      w: [
        [0.4, 'side', { x: 0 }, { x: -8, r: 0.02 }],
        [0.5, 'side', { x: -8, r: 0.02 }, { x: -16, r: 0.05 }],
      ],
      hit: [
        [0.1, 'sweep', { sx: 1.1, x: 16 }, { x: 8 }],
        [0.6, 'sweep', { x: 8 }, {}],
      ],
      aim: () => this.t < 0.5 && this.look(),
      go: () => this.lay(),
    });
  }

  chi() {
    const g = this.g;
    this.melee(BLOW.chi, {
      w: [
        [0.35, 'side', { x: 0 }, { x: -14, r: 0.04 }],
        [0.5, 'side', { x: -14, r: 0.04 }, { x: -24, r: 0.07 }],
      ],
      hit: [
        [0.1, 'sweep', { sx: 1.18, x: 26 }, { x: 10 }],
        [0.6, 'sweep', { x: 10 }, { x: 6 }],
      ],
      aim: () => this.t < 0.36 && this.look(),
      go: () => {
        this.vx = this.f * BLOW.chi.push;
        g.sfx('swing', 4);
        this.arc(0, 118, 130, 320, { a0: 2.8, a1: -0.8, sq: 0.34, life: 0.26 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.14) this.hitbox(140, 100, 160, 44);
      },
    });
  }

  chui() {
    const g = this.g,
      B = BLOW.chui,
      contact = 0.05;
    this.do(B, {
      w: [
        [0.4, 'over', { y: 0 }, { x: -10, r: 0.05 }],
        [0.6, 'over', { x: -10, r: 0.05 }, { x: -18, r: 0.1, sy: 1.04 }],
      ],
      hit: [
        [contact, 'over', { r: 0 }, { r: -0.35, x: 30 }],
        [0.16 - contact, 'crush', { sy: 0.8, sx: 1.14, x: 26 }, { x: 14 }],
        [1, 'crush', { x: 14 }, { x: 10 }],
      ],
      aim: () => this.t < 0.6 && this.look(),
      go: () => {
        this.vx = this.f * B.push;
        g.sfx('swing', 4);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t > contact && !this.fired) {
          this.fired = 1;
          const x = this.x + this.f * 130;
          this.arc(20, 130, 120, 270);
          g.shake(16, 0, -14);
          g.sfx('slam');
          g.fx.impact(x, this.y, 240, this.f);
          g.fx.dust(x, this.y, 16, 0);
        }
        // The ground wave follows the hammer, still on its original beat.
        if (this.t > 0.07 && this.fired === 1) {
          this.fired = 2;
          const x = this.x + this.f * 130;
          for (const s of [-1, 1]) g.wave(x, this.y, s, B.wave, 0.3);
        }
        if (this.t < 0.18 && this.t > contact) this.hitbox(124, 70, 104, 90, this.dmg + B.add);
      },
    });
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    const { x, y, f, t } = this,
      open = this.st === 'hurt';
    // the seams of his plate, with a ruler's marks along them; they stand open when he does
    for (let i = 0; i < 6; i++) {
      const v = 58 + i * 21;
      b.quad(
        x + f * (16 + (i & 1) * 7),
        y + v,
        i % 3 ? 8 : 14,
        2.4,
        0,
        [...GOLD.slice(0, 3), open ? 1 : 0.7],
        M.GLOW,
        open ? 1 : 0.25,
      );
    }
    if (open) b.glow(x, y + 110, 120, GOLD, 0.4 + 0.12 * Math.sin(t * 16));
    if (this.rig.frame() && this.rig.fr !== 'crush') {
      const [u, v] = this.rig.j.hip;
      cutout(b, 'bronze', 'tool.spool', u - f * 21, v + 7, 36 * f, 31);
    }
    if (this.back) {
      const u = this.back.t / 0.3,
        X = lerp(this.back.x, x, u),
        Y = lerp(this.back.y, this.cy, u);
      b.seam(X, Y, X + (x - X) * 0.4, Y + (this.cy - Y) * 0.4, 6, GOLD, M.SEAM, 1.2);
    }
  }
}

// one of his lines, between two nails. It hangs, and then it lashes, from end to end
class Cord {
  constructor(from, x0, y0, x1, y1, i) {
    Object.assign(this, { from, x0, y0, x1, y1, i, t: -i * 0.28, k: 0, cord: 1, wait: LINE.hang });
  }

  at(x) {
    const X = clamp(x, Math.min(this.x0, this.x1), Math.max(this.x0, this.x1));
    return [X, lerp(this.y0, this.y1, (X - this.x0) / (this.x1 - this.x0 || 1))];
  }

  step(dt, g) {
    const p = g.player,
      o = this.from;
    this.t += dt;
    this.k = damp(this.k, 1, 12, dt);
    if (this.gone || o.gone) return false;
    const left = LINE.hang - this.t;
    if (left <= LINE.lead && !this.lit) {
      this.lit = 1;
      const [x, y] = this.at(p.x);
      g.combat.signal(o, true, Math.max(left, 0.02), () => this.at(p.x));
      g.sfx('glint');
      g.fx.glint(x, y, RED, 1.35, true);
    }
    if (left <= 0 && !this.done) {
      const [x, y] = this.at(p.x);
      if (!this.on) {
        this.on = 1;
        g.sfx('shing');
        g.shake(4);
      }
      if (Math.abs(p.x - x) < 8 && Math.abs(p.cy - y) < 74 && p.hurt(LINE.d, sign(p.x - o.x), o, true)) this.done = 1;
      if (left < -0.13) this.done = 1;
    }
    return this.t < LINE.hang + 0.34;
  }

  draw(b, g) {
    const u = clamp(this.t / LINE.hang),
      on = this.t >= LINE.hang,
      a = this.t < 0 ? 0.4 : on ? clamp(1 - (this.t - LINE.hang) / 0.3) : 1,
      hot = this.lit && !on ? 1 : 0,
      k = clamp(this.k * 1.1),
      { x0, y0, i } = this,
      X = lerp(x0, this.x1, k),
      Y = lerp(y0, this.y1, k),
      w = on ? 11 * a : 2.6 + hot * 2.4 + u * 1.4,
      sh = hot ? Math.sin(this.t * 90) * 2.4 : 0;
    b.seam(x0, y0 + sh, X, Y + sh, w + 4, [INK[0], INK[1], INK[2], 0.85 * a], M.GLOW, 0, 1, i);
    b.seam(
      x0,
      y0 + sh,
      X,
      Y + sh,
      w,
      hot || on ? [1, 0.2, 0.08, a] : [GOLD[0], GOLD[1], GOLD[2], a],
      M.AIM,
      hot || on ? 1.2 : 0.7,
      1,
      i,
    );
    for (const [nx, ny] of [
      [x0, y0],
      [X, Y],
    ]) {
      b.quad(nx, ny, 13, 13, PI / 4, INK, M.GLOW, 0);
      b.quad(nx, ny, 8, 8, PI / 4, GOLD, M.GLOW, 0.8);
    }
  }
}

function crosses(s, q) {
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    c = [q.x0, q.y0],
    d = [q.x1, q.y1];
  return o(s.a, s.b, c) * o(s.a, s.b, d) < 0 && o(c, d, s.a) * o(c, d, s.b) < 0;
}
