// The nine strings are a trap during a pluck. Only the hanging silver ends after it can be cut.
// She plucks them too: three of them shiver and turn red, and then they come all the way down. Whoever goes through them is not cut.
import { mark, split } from '../drawings/strikes.js';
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

  // A finisher can seize one exposed strand, never all nine.
  catchOne() {
    const w = this.boss.window;
    if (!this.boss.challengeWindow || w.taken >= w.limit) return;
    const p = this.g.player;
    const q = this.L.filter((a) => !a.cut && !a.hum && !(a.down > 0)).sort(
      (a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x),
    )[0];
    if (q) this.click(null, [q]);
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
    if (this.boss.challengeWindow && this.travel?.hits === s.hits && this.travel.window === this.boss.window)
      s.harp = this.travel.harp;
  }

  trace(s, x0, y0, x1, y1) {
    for (const q of this.L) {
      if (
        q.cut ||
        q.hum ||
        q.down > 0 ||
        s.harp?.includes(q) ||
        q.k < 0.6 ||
        (q.x - x0) * (q.x - x1) > 0 ||
        Math.abs(x1 - x0) < 1
      )
        continue;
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
    const d = this.boss;
    if (!d?.challengeWindow || d.phase !== 3) return null;
    const w = d.window;
    const L = [...new Set(S.flatMap((s) => (d.ownsEnd(s) ? s.harp || [] : [])))]
      .filter((q) => !q.cut)
      .slice(0, Math.min(d.left, w.limit - w.taken));
    return L.length ? L : null;
  }

  click(seq, mine) {
    if (!mine || !this.boss?.challengeWindow) return;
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
      if (!this.boss?.challengeWindow && !q.hum && !(q.down > 0) && !q.cut) continue;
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
        b.seam(q.x, 0, q.x, 900, 16 * clamp(q.down / 0.2), [1, 0.3, 0.2, 1], M.BEAM, 1);
        b.glow(q.x, 30, 120, RED, 0.7);
      }
      if (k) split(b, q.x, 0, 83, k);
      const safe = !k && !(q.down > 0);
      // Fine dark binding under the warm metal stays legible against sky.
      b.tube(
        P,
        P.map(() => 2.12 + k * 1.26 + q.lit),
        safe ? [0.066, 0.112, 0.22, a] : [0.33, 0.017, 0.007, a],
        M.GLOW,
        0,
        0,
      );
      b.tube(
        P,
        P.map(() => 1.01 + k * 0.57 + q.lit * 0.5),
        [...C, a],
        M.GLOW,
        safe ? 0.1 : 0.41,
        0,
      );
      if (q.cut) continue;
      const t = q.x * 0.028 + this.t * 2.6;
      if (safe) {
        mark(
          b,
          'chime',
          q.x,
          end + 5,
          30 + 8 * q.lit,
          55 + 12 * q.lit,
          0.1 * Math.sin(t),
          0.97,
          0.2 + 0.18 * q.lit,
          null,
          0.5,
          0.48,
        );
        if (q.lit > 0.4) mark(b, 'clang', q.x, end, 59, 26, 0, q.lit, 0.37, null, 0.5, 0.36);
      } else if (k) mark(b, 'scarlet', q.x, end, 82, 21, -PI / 2, 1, 0.38, null, 0.87, 0.5);
    }
  }
}
