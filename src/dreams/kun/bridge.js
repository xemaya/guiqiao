// 浮桥. It has parted in the middle, and both ends pull. She goes through the break (K), and her seam holds it: as long as it hangs there people can come over, one after the other.
// Sheathed too early it falls and they go back; it is hauled up again, and can be tried for ever. The marsh taught the same with a sluice, and here nobody says a word about it.
import { chance, clamp, damp, hash, hex, lerp, PI } from '../../util.js';
import { M } from '../../batch.js';
import { Figure } from '../../figure.js';
import { gapOf, joint, strained } from '../../gap.js';
import { Rule } from '../../rules/rule.js';

const WHO = ['fan', 'spear', 'bow'],
  PACE = 260, // how fast they come
  APART = 0.8, // seconds from one to the next
  BACK = 1.1, // after a fall: so long till the bridge is there again
  WOOD = hex(0x6e4a34),
  RAIL = hex(0xa04030),
  ROPE = hex(0xc8a878),
  SILK = [0.86, 0.93, 1, 1];

export class Bridge extends Rule {
  constructor(g, level) {
    super(g, level);
    // from, to: the two banks; a, b: where it has parted; home: where they stand once they are over
    const { from, to, a, b, home } = (this.at = level.crossing);
    this.x = (a + b) / 2;
    this.t = 0;
    this.st = 'hang'; // hang, drop, rise, over, down
    this.falls = 0;
    this.sag = 0;
    this.held = 0;
    this.gap = Object.assign(gapOf(this, this.x, 92, 0, 190), { bearing: true });
    this.wall = to + 26; // their strings, drawn tight across the way
    this.folk = WHO.map((as, i) => {
      const x = to + 90 + i * 74,
        rig = new Figure('foes', as, { hip: 78, first: 'sleep', scale: 0.88, lamp: 0 });
      rig.tint = [0.94, 0.98, 1.12, 1];
      return { i, x, x0: x, y: 0, f: -1, home: home + i * 92, rig, st: 'wait', t: hash(i) * 5 };
    });
    this.from = from;
  }

  get done() {
    return this.st === 'over' || this.st === 'down';
  }

  tell(name) {
    this.g.beat && this.g.beat('bridge:' + name, this);
  }

  enter(at) {
    if (at.x < this.wall) return;
    this.st = 'down';
    this.gap.bearing = false;
    for (const q of this.folk) Object.assign(q, { x: q.home, st: 'home' });
  }

  gaps(list) {
    if (this.st === 'hang' && !this.seam) list.push(this.gap);
  }

  onThread() {
    this.g.sfx('perfect');
  }

  // nobody goes past them while they are waiting
  block(ox, x, y, w) {
    if (this.done) return null;
    const X = this.wall;
    if (ox <= X - w + 1 && x > X - w) return { x: X - w, by: this };
    if (ox >= X + w - 1 && x < X + w) return { x: X + w, by: this };
    return null;
  }

  onBonk() {
    this.shook = 1;
  }

  sheath(seams) {
    return this.st === 'over' && seams.some((s) => s.gap === this.gap) ? true : null;
  }

  click(seq, mine) {
    if (!mine) return;
    this.fall();
  }

  // for good this time
  fall() {
    const g = this.g;
    this.st = 'down';
    this.dropT = 0;
    g.sfx('break');
    g.sfx('wood');
    g.shake(7);
    for (const s of [-1, 1])
      g.fx.spark(this.gap.x + s * 80, this.gap.y, s > 0 ? 0 : PI, 12, [1, 0.8, 0.4, 1], 700, 0.7);
    this.tell('down');
  }

  step(dt) {
    const g = this.g,
      p = g.player;
    this.t += dt;
    this.shook = damp(this.shook || 0, 0, 7, dt);
    const seam = p.seams.find((s) => s.gap === this.gap) || null;
    if (this.st === 'hang') {
      if (seam && !this.seam) {
        g.sfx('snag');
        g.shake(4);
        this.tell('held');
      }
      if (this.seam && !seam) {
        this.st = 'drop';
        this.wait = BACK;
        g.sfx('break');
        g.sfx('wood');
        g.shake(9, 0, -6);
        this.tell('drop' + ++this.falls);
      }
      this.held = seam ? this.held + dt : 0;
    } else if (this.st === 'drop') {
      if ((this.wait -= dt) <= 0 && this.folk.every((q) => q.st === 'wait')) {
        this.st = 'hang';
        this.gap.bearing = true;
      }
    } else if (this.st === 'over' && this.seam && !seam) this.fall();
    this.sag = damp(this.sag, this.st === 'drop' ? 1 : 0, 6, dt);
    if (this.dropT !== undefined) this.dropT += dt;
    this.seam = seam;
    let home = 0;
    for (const q of this.folk) {
      q.t += dt;
      const go = this.st === 'hang' && seam && this.held > 0.35 + q.i * APART;
      if (q.st === 'wait' && go) q.st = 'come';
      if (q.st === 'come' && this.st === 'drop') q.st = 'back';
      const to = q.st === 'come' ? q.home : q.x0,
        ox = q.x;
      if (q.st === 'come' || q.st === 'back') {
        q.x += clamp(to - q.x, -PACE * dt * (q.st === 'back' ? 2 : 1), PACE * dt * (q.st === 'back' ? 2 : 1));
        if (q.st === 'come' && ox > this.at.a && q.x <= this.at.a) this.count(q.i);
        if (Math.abs(to - q.x) < 2) {
          q.st = q.st === 'come' ? 'home' : 'wait';
          q.f = q.st === 'home' ? 1 : -1;
        } else q.f = Math.sign(to - q.x);
      }
      if (q.st === 'home' || (q.st === 'come' && q.x < this.at.a - 20)) home++; // over is over, wherever he stands
      const go_ = Math.abs(q.x - ox) > 0.1,
        // solid ground: once they are there each of them stamps on it, now and then
        u = (q.t * 0.8 + q.i * 0.37) % 2.4,
        hop = q.st === 'home' && u < 0.3 ? Math.sin((u / 0.3) * PI) * 9 : 0;
      q.y = go_ ? 5 : hop;
      q.rig.update(
        dt,
        q.x,
        q.y,
        q.f,
        go_ ? (q.i ? `walk${Math.floor(q.t * 6) & 1}` : 'glide') : 'sleep',
        go_ ? { r: -0.05, y: Math.abs(Math.sin(q.t * 9)) * 4 } : null,
      );
    }
    if (this.st === 'hang' && home === 3) {
      this.st = 'over';
      this.gap.bearing = false;
      if (seam) seam.t = 0;
      g.sfx('open');
      this.tell('over');
    }
  }

  // the third one is on this side
  count(i) {
    this.g.sfx('step');
    this.tell('one' + (i + 1));
  }

  // how low the boards hang at x
  low(x) {
    const { from, to, a, b } = this.at,
      l = x < this.x,
      u = l ? clamp((x - from) / (a - from)) : clamp((to - x) / (to - b)),
      gone = this.dropT !== undefined ? Math.min(1, this.dropT * 1.4) ** 2 * 420 : 0;
    return u * u * (10 + this.sag * 70 + gone * 0.5) + Math.sin(this.t * 2 + x * 0.01) * 2 * u;
  }

  draw(b, x, hw) {
    const { from, to, a, b: c } = this.at,
      t = this.t;
    if (this.x - x > hw + 900 || x - this.x > hw + 900) return;
    for (const [s, e] of [
      [from, a],
      [c, to],
    ]) {
      const n = Math.round((e - s) / 26);
      for (let i = 0; i < n; i++) {
        const u = s + ((i + 0.5) * (e - s)) / n;
        b.quad(u, -8 - this.low(u), 23, 11, (hash(i) - 0.5) * 0.06, WOOD, M.BODY, 0.03);
      }
      // hand ropes, and a red cord every so often
      const P = Array.from({ length: 13 }, (_, i) => {
        const u = lerp(s, e, i / 12);
        return [u, 74 - this.low(u) - Math.sin((i / 12) * PI) * 12];
      });
      b.tube(P, Array(13).fill(2.4), ROPE, M.BODY, 0.05, 0);
      for (let i = 1; i < 12; i += 2)
        b.tube([P[i], [P[i][0] + 2, -6 - this.low(P[i][0])]], [1.4, 1.4], ROPE, M.BODY, 0.03, 0);
      b.quad(s === from ? s + 6 : e - 6, 40, 12, 108, 0, RAIL, M.BODY, 0.06);
    }
    for (const q of this.folk) {
      if (Math.abs(q.x - x) > hw + 160) continue;
      this.thread(b, q);
      q.rig.draw(b);
    }
    // what bars the way: their strings, pulled over the bank by the falling end
    if (!this.done)
      for (let i = 0; i < 3; i++) {
        const q = this.folk[i],
          k = 0.5 + 0.3 * Math.sin(t * 22 + i * 2),
          X = this.wall + i * 5;
        b.tube(
          [
            [q.x, q.y + 118],
            [X, 210 + i * 26],
            [X - 26 - i * 8, 900],
          ],
          [1.3, 1.6, 1.3],
          [1, 0.6 + 0.3 * k, 0.6 + 0.3 * k, 0.75],
          M.GLOW,
          0.5 + this.shook,
          0,
        );
      }
  }

  thread(b, q) {
    if (!this.done && q.st !== 'come' && q.st !== 'home') return;
    b.tube(
      [
        [q.x, q.y + 118],
        [q.x + 8, 600],
        [q.x + 20, 1400],
      ],
      [1, 1, 1],
      [...SILK.slice(0, 3), 0.5],
      M.GLOW,
      0.5,
      0,
    );
  }

  overlay(b, x, hw) {
    const { gap: q, t } = this;
    if (Math.abs(this.x - x) > hw + 400 || this.st === 'drop' || this.st === 'down') return;
    const near = clamp(1 - Math.abs(this.g.player.x - q.x) / 420),
      ink = this.g.env ? this.g.env.ink : 0;
    if (this.st === 'over') {
      if (this.seam) joint(b, q, near, 0.6, true, t, ink);
      return;
    }
    if (!this.seam) joint(b, q, near, 0.25, false, t, ink);
    strained(b, q, t, 1, !!this.seam);
    if (this.seam && chance(0.2)) this.g.fx.spark(q.x, q.y, chance(0.5) ? 0 : PI, 1, [0.6, 0.92, 1, 1], 400, 0.4);
  }
}
