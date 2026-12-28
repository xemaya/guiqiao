// 归鞘. The blade goes home: the world turns to ink, every seam is lit again, and on the click everything they run through comes apart.
// One object for each time she does it; while it lasts it is g.seq.
import { clamp, lerp, hyp, rnd, chance, PI, E, inHull, segBox, HAN } from './util.js';
import { MOVES } from './moves.js';
import { AU } from './player.js';
import { EASE } from './ease.js';

export class Sheath {
  constructor(g, manual = false) {
    const p = g.player,
      S = p.seams,
      H = p.hull(),
      hits = [];
    this.g = g;
    this.manual = manual;
    p.to('sheath');
    p.rig.play('sheath', MOVES.sheath);
    p.rig.hot = 1.5;
    for (const e of g.foes) {
      if (e.gone || e.lamp || e.hidden || (e.over && !e.parting)) continue;
      const L = S.filter(
        (s) => s.hits.has(e) || segBox(s.a[0], s.a[1], s.b[0], s.b[1], e.x - e.w, e.y, e.x + e.w, e.y + e.h),
      );
      const ins = H && (inHull(H, e.x, e.cy, 20) || L.length > 0);
      if (L.length || ins) hits.push({ e, L, ins, gold: L.filter((s) => s.gold).length });
    }
    // what the dream's own rules have to add: anything at all makes it a great one
    const more = g.rules.map((R) => [R, R.sheath(S)]);
    this.told = more.some((v) => v[1]);
    this.big =
      S.length >= 3 ||
      hits.length >= 2 ||
      this.told ||
      S.some((s) => s.gap && s.gap.src.parting) ||
      (!!H && hits.length > 0);
    // seams; the closed ring they make; when they light up one after another; when it clicks; how long the ink holds
    this.S = S.slice();
    this.H = H;
    this.hits = hits;
    this.more = more;
    this.n = S.length;
    this.gap = Math.min(0.045, 0.15 / this.n);
    this.t = 0;
    this.done = false;
    this.click = (this.big ? 0.19 : 0.12) + this.n * this.gap;
    this.hold = this.big ? 0.13 : 0.05;
    g.combat.sheathe(this);
    // Keep the click and screen reversal. A straight cut spent into a
    // standing guard shouldn't buy another quarter second of safety.
    const b = g.bossFoe;
    // Several hoops on one dragon (or two swords on a loose cord)
    // still share a single guard. A real multi-enemy cut keeps its reward.
    if (
      b?.G?.school &&
      b.st === 'fight' &&
      !this.told &&
      this.n === 1 &&
      !this.S[0].gold &&
      !this.S[0].gap &&
      !this.counterTarget &&
      hits.every(({ e }) => e === b || e.d === b || e.of === b)
    ) {
      this.guarded = { b, left: b.left, inv: p.inv };
    }
    p.seams = [];
    p.combo = p.airN = p.comboT = 0;
    p.syncWings();
    p.nHull = false;
    g.sfx('sheath', { click: this.click, n: this.n, first: 0.05, gap: this.gap });
    g.slow = 0;
  }

  step(real) {
    const g = this.g,
      p = g.player,
      v = g.v,
      big = this.big;
    this.t += real;
    p.t += real;
    p.rig.perform(p, real, 'sh1');
    p.inv = 0.25;
    const k = this.t;
    v.ink = big ? clamp(k / 0.13) : 0;
    v.sat = big ? 1 : 1 - 0.7 * clamp(k / 0.08);
    v.dark = big ? 0 : 0.35 * clamp(k / 0.08);
    g.cam.tz = big ? 1.1 : 1.05;
    if (!this.done && k >= this.click) this.cut();
    if (k <= this.click + this.hold) return;
    const u = clamp((k - this.click - this.hold) / (big ? 0.16 : 0.1));
    v.ink = big ? 1 - u : 0;
    v.sat = lerp(big ? 1 : 0.3, 1, u);
    v.dark *= 1 - u;
    if (u >= 1) this.end();
  }

  cut() {
    if (this.done) return;
    const g = this.g,
      p = g.player,
      big = this.big;
    this.done = true;
    p.rig.play('click', MOVES.click);
    p.rig.perform(p, 0);
    g.sfx('click', this.hits.length);
    if (this.manual) g.input?.haptics?.play('click', this.hits.length || this.told ? this.n : 0);
    g.freeze = 0;
    g.v.flash = big ? 0.5 : 0.25;
    g.shake(big ? 14 : 6);
    p.rig.squash(-3);
    let kills = 0,
      silent = this.hits.length > 0;
    for (const h of this.hits) {
      const e = h.e,
        asleep = !e.awake,
        lines = h.L.map((s) => [
          e.x + rnd(-6, 6),
          e.cy + rnd(-26, 26),
          Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) + rnd(-0.14, 0.14),
        ]);
      if (h.ins && lines.length < 2)
        lines.push([e.x, e.cy + rnd(-20, 20), rnd(-0.9, 0.9)], [e.x, e.cy + rnd(-30, 30), rnd(1, 2)]);
      if (e.onCut(Math.max(1, h.L.length), lines, h.ins, h.gold, h.L)) {
        kills++;
        if (!asleep) silent = false;
      } else silent = false;
    }
    for (const s of this.S) this.release(s);
    for (const [R, mine] of this.more) R.click(this, mine);
    // whoever slept through it and is still in one piece has heard the click
    const others = g.foes.filter((f) => !f.gone && !f.lamp && !f.awake && this.hits.some((h) => h.e === f));
    if (others.length) g.alarm(others[0]);
    else if (kills) {
      const w = g.foes.find((f) => !f.gone && !f.lamp && !f.awake && !f.boss && Math.abs(f.x - p.x) < 560);
      if (w) g.alarm(w);
    }
    g.combat.atClick(this);
    g.teach('sheath', { kills, hull: !!this.H, lines: this.n });
    g.stat.best = Math.max(g.stat.best, kills);
    if (this.H && this.hits.length) g.stat.hulls++;
    if (kills) p.hp = Math.min(p.maxHp, p.hp + kills * (this.H ? EASE.ringed : EASE.kill));
    this.say(kills, silent);
  }

  // a seam gives its butterfly back
  release(s) {
    const fx = this.g.fx,
      p = this.g.player,
      x = (s.a[0] + s.b[0]) / 2,
      y = (s.a[1] + s.b[1]) / 2,
      a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    if (!s.free) fx.fly(x, y, { to: () => [p.x, p.cy], life: 3, size: 15, done: () => p.gain(1) });
    for (let i = 0; i < 3; i++)
      fx.spark(
        lerp(s.a[0], s.b[0], rnd()),
        lerp(s.a[1], s.b[1], rnd()),
        a + (chance(0.5) ? 0 : PI),
        4,
        s.gold ? AU : [0.5, 0.95, 1, 1],
        900,
        0.3,
      );
  }

  say(kills, silent) {
    const g = this.g,
      p = g.player,
      ink = this.big ? '#0b0a0c' : '#f6f1e4',
      many = HAN[Math.min(kills, 10)] + '断';
    if (kills >= 2 && silent) {
      g.stat.silent++;
      g.ui.pop(0.5, 0.25, '无声', { size: 21, color: ink, life: 1100, ls: '.3em' });
      g.ui.pop(0.5, 0.42, many, { size: 8, color: '#b3201a', life: 1000 });
    } else if (kills >= 2) g.ui.pop(0.5, 0.27, many, { size: 20, color: ink, life: 1000 });
    else if (this.big && kills) g.ui.pop(0.5, 0.27, '断', { size: 20, color: ink, life: 900 });
    else if (kills) g.popAt(p.x, p.cy + 150, '断', { size: 9, color: '#f6f1e4', glow: '0 0 18px #000c', life: 600 });
  }

  end() {
    const g = this.g,
      p = g.player;
    g.seq = null;
    g.v.ink = 0;
    g.v.sat = 1;
    g.v.dark = 0;
    g.cam.tz = 1;
    const h = this.guarded;
    if (h && h.b.st === 'fight' && h.b.left === h.left && !h.b.over && !this.focusPaid) {
      p.inv = Math.max(h.inv, 0.08);
      g.slow = 0;
    } else g.slow = this.hits.length || this.told ? 0.16 : 0;
    p.to(p.ground ? 'idle' : 'air');
    p.rig.play('draw', MOVES.withdraw);
    p.hang = 0.34;
    p.vy = 0;
  }

  // the seams, struck across the ink
  draw(o) {
    const u = this.t,
      big = this.big,
      fade = clamp(1 - (u - this.click - this.hold) / 0.14);
    const { head, mouth, hF } = this.g.player.rig.j;
    o.guard = [...head, ...(mouth || hF)];
    const snap = clamp(1 - Math.abs(u - this.click) / 0.102);
    this.S.forEach((s, i) => {
      const k = clamp((u - 0.05 - i * this.gap) / 0.07);
      if (k <= 0) return;
      const dx = s.b[0] - s.a[0],
        dy = s.b[1] - s.a[1],
        l = hyp(dx, dy) || 1,
        x = (dx / l) * 60,
        y = (dy / l) * 60,
        w = (big ? 24 : 18) * (0.75 + 0.48 * snap);
      o.seam(
        s.a[0] - x,
        s.a[1] - y,
        s.b[0] + x,
        s.b[1] + y,
        w * (0.8 + (0.4 * ((i * 7) % 3)) / 2),
        big ? [0.81, 0.077, 0.024, fade] : [0.65, 0.94, 0.98, fade * 0.9],
        0,
        big ? 1 : 0,
        E.out(k),
        s.sd,
      );
    });
    if (mouth && snap > 0.02) {
      const [x, y] = mouth,
        f = this.g.player.f;
      const w = 7 + 38 * snap;
      o.seam(x - f * w, y + w * 0.2, x + f * w, y - w * 0.2, 5, [1, 0.93, 0.75, snap], 0, 2);
      o.seam(x - 4 * f, y - 17, x + 4 * f, y + 17, 3, [1, 0.84, 0.45, snap], 0, 2);
    }
  }
}
