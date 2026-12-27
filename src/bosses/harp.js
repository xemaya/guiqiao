// The sky full of strings: nine of them, from one end of the place to the other, and none of them reaches the ground. Any road that goes up through one marks it; sheathed, it is gone.
// She plucks them too: three of them shiver and turn red, and then they come all the way down. Whoever goes through them is not cut.
import { clamp, damp, hash, lerp, rnd, sign, PI } from '../util.js';
import { M } from '../batch.js';
import { Rule } from '../rules/rule.js';

const MANY = 9,
  EDGE = 110,
  SKY = 1500,
  SILVER = [0.88, 0.94, 1, 1],
  RED = [1, 0.14, 0.06, 1];

// Use the visible end of a descending string, including its silver bead.
const tip = (q) => (q.down > 0 ? 0 : lerp(SKY, q.y, clamp(q.k)));

export class Harp extends Rule {
  constructor(g, level) {
    super(g, level);
    this.L = [];
    this.t = 0;
  }

  of(boss) {
    this.boss = boss;
    this.L = [];
    this.lock = boss.lock || boss.stage;
  }

  // let them down, one after the other. The ones that still hang there stay
  string() {
    const [a, b] = this.lock;
    for (let i = 0; i < MANY; i++) {
      const q = this.L[i];
      if (q && !q.cut) continue;
      this.L[i] = {
        i,
        x: lerp(a + EDGE, b - EDGE, i / (MANY - 1)),
        y: 148 + hash(i * 5.7) * 28,
        k: 0,
        wait: 0.08 + i * 0.075,
        lit: 0,
        hum: 0,
        down: 0,
        cut: 0,
      };
    }
  }

  off() {
    for (const q of this.L) this.snip(q, true);
  }

  quiet() {
    for (const q of this.L) q.hum = q.T = 0;
  }

  snip(q, still) {
    if (q.cut) return false;
    q.cut = 0.001;
    q.hum = q.T = q.down = 0;
    if (!still) {
      this.g.fx.petals(q.x, q.y + 30, 7, [SILVER], 380, 0.8);
      this.g.fx.spark(q.x, q.y + 40, PI / 2, 9, SILVER, 800, 0.7);
    }
    return true;
  }

  // whoever does not go one by one
  all() {
    const n = this.L.filter((q) => this.snip(q)).length;
    this.g.sfx('snip');
    this.g.sfx('beng');
    if (n) this.boss.plucked(n);
  }

  // ---- she plays on them
  hum(x, T) {
    const L = this.L.filter((q) => !q.cut).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)),
      on = L.slice(0, 1),
      rest = L.slice(1, 6);
    while (on.length < 3 && rest.length) on.push(rest.splice(Math.floor(rnd(rest.length)), 1)[0]);
    for (const q of on) {
      q.hum = 0.01;
      q.T = T;
    }
    this.g.sfx('qing', 1);
  }

  strike(d) {
    const g = this.g;
    let n = 0;
    for (const q of this.L)
      if (q.hum && !q.cut) {
        q.hum = q.T = 0;
        q.down = 0.3;
        q.d = d;
        q.met = 0;
        n++;
        g.fx.dust(q.x, 0, 4, 0);
      }
    if (!n) return;
    g.sfx('shing');
    g.sfx('beng');
    g.shake(7);
  }

  // An active K can cross a strand before it becomes a completed line.
  // Keep the contacts made while it was visible, keyed by that dash.
  track(p, x, y, window) {
    if (this.travel?.hits !== p.passed || this.travel?.window !== window) this.travel = { hits: p.passed, window };
    this.trace(this.travel, x, y, p.x, p.cy);
    if (this.travel.harp) this.boss.claimEnd();
  }

  crossed(s) {
    if (!this.boss || this.boss.open || this.boss.phase < 3) return;
    if (this.g.challenge) {
      if (this.boss.challengeWindow && this.travel?.hits === s.hits && this.travel.window === this.boss.window)
        s.harp = this.travel.harp;
      return;
    }
    this.trace(s, ...s.a, ...s.b);
  }

  trace(s, x0, y0, x1, y1) {
    for (const q of this.L) {
      if (q.cut || s.harp?.includes(q) || q.k < 0.6 || (q.x - x0) * (q.x - x1) > 0 || Math.abs(x1 - x0) < 1) continue;
      const y = lerp(y0, y1, (q.x - x0) / (x1 - x0));
      if (y < tip(q) - 10) continue;
      (s.harp || (s.harp = [])).push(q);
      q.lit = 1;
      q.at = y;
      this.g.sfx('qing', q.i);
      this.g.fx.spark(q.x, y, PI / 2, 7, SILVER, 640, 0.8);
    }
  }

  sheath(S) {
    const L = [...new Set(S.flatMap((s) => (this.g.challenge && !this.boss?.ownsEnd(s) ? [] : s.harp || [])))].filter(
      (q) => !q.cut,
    );
    return L.length && !this.boss.over ? L : null;
  }

  click(seq, mine) {
    if (!mine) return;
    const g = this.g,
      n = mine.filter((q) => this.snip(q)).length;
    if (!n) return;
    g.sfx('snip');
    g.sfx('beng');
    g.popAt(g.player.x, g.player.y + 250, ['断', '断', '断断', '断断断'][Math.min(3, n)], {
      size: 7,
      color: '#f4f8ff',
      glow: '0 0 18px #305080',
      life: 700,
    });
    this.boss.plucked(n);
  }

  step(dt) {
    this.t += dt;
    const p = this.g.player;
    for (const q of this.L) {
      if ((q.wait -= dt) < 0 && !q.k) this.g.sfx('qing', q.i);
      if (q.wait < 0) q.k = damp(q.k, 1, 7, dt) + 1e-4;
      q.lit = damp(q.lit, 0, 0.8, dt);
      if (q.cut) q.cut += dt;
      if (q.hum) q.hum = Math.min(1, q.hum + dt / q.T);
      if (q.down > 0) {
        q.down -= dt;
        if (!q.met && q.down > 0.1 && Math.abs(p.x - q.x) < 30 && p.y < 420) {
          const h = p.hurt(q.d, sign(p.x - q.x || 1), this.boss, true);
          if (h) q.met = 1;
        }
      }
    }
  }

  overlay(b, x, hw) {
    for (const q of this.L) {
      if (this.g.challenge && !this.boss?.challengeWindow && !q.hum && !(q.down > 0) && !q.cut) continue;
      if (q.cut > 1.4 || q.k < 0.01 || Math.abs(q.x - x) > hw + 60) continue;
      const c = q.cut * q.cut * 2600,
        end = tip(q),
        am = q.hum ? 2 + 9 * q.hum : 2 * (1 - q.k) + q.lit * 4,
        P = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        P.push([
          q.x +
            Math.sin(u * PI) * Math.sin(this.t * (q.hum ? 60 : 3) + q.i) * am +
            (q.cut ? Math.sin(u * 12 + q.cut * 18) * 60 * q.cut : 0),
          lerp(end, SKY, u) + c,
        ]);
      }
      const k = q.hum,
        C = [lerp(SILVER[0], RED[0], k), lerp(SILVER[1], RED[1], k), lerp(SILVER[2], RED[2], k)],
        a = q.cut ? clamp(1 - q.cut) : 0.62 + 0.38 * Math.max(k, q.lit);
      if (q.down > 0) {
        b.seam(q.x, 0, q.x, 900, 16 * clamp(q.down / 0.2), [1, 0.3, 0.2, 1], M.SEAM, 1);
        b.glow(q.x, 30, 120, RED, 0.7);
      }
      if (k) b.quad(q.x, 4, 60 + 40 * k, 16, 0, RED, M.RING, 0.6 + k, 0.3);
      b.tube(
        P,
        P.map(() => 1.7 + k * 1.2 + q.lit),
        [...C, a],
        M.GLOW,
        0.9 + k,
        0,
      );
      if (q.cut) continue;
      // a bead of silver at the end: that is how far down it hangs
      b.quad(q.x, end - 5, 13, 20, 0, [...C, 1], M.PETAL, 1);
      b.glow(q.x, end, 34 + 30 * k, [...C, 1], 0.5 + 0.5 * k + q.lit * 0.6);
    }
  }
}
