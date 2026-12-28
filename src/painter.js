// One picture: everybody and everything of the play plane laid down in order. What is behind and in front of it is scenery.js, how it is lit is render.js.
import { clamp, lerp, damp, hash, inHull, PI } from './util.js';
import { front } from './opening/front.js';
import { cutout } from './drawings/cutout.js';
import { paintOmens } from './combat/omens.js';
import { drawCloseUp } from './drawings/insert.js';
import { M, STRIDE } from './batch.js';
import { CYAN, AU } from './player.js';

export class Painter {
  constructor(g) {
    this.g = g;
    this.ringA = 0;
  }

  draw(real) {
    if (front(this.g)) return;
    const g = this.g,
      r = g.r,
      p = g.player,
      b = r.main,
      k = r.back,
      t = g.t,
      cam = g.cam,
      ult = g.combat.ultimate,
      env = (g.env = g.scn.env(cam.x)),
      hw = r.halfW / cam.zoom + 60,
      seen = (e, more) => Math.abs(e.x - cam.x) < hw + more;
    r.clear();
    r.cam = cam;
    g.scn.edge(k, env, cam, hw, [p, ...g.foes.filter((e) => !e.lamp && !e.vanish)], t);
    if (!ult)
      g.fx.ambient(g.mode === 'pause' ? 0 : real * (g.seq ? 0.05 : g.ts || 1), env, cam, hw, r.halfH / cam.zoom + 60);
    // the others
    if (g.bossFoe && g.bossFoe.behind) g.bossFoe.behind(k, b);
    for (const R of g.rules) R.draw(b, cam.x, hw);
    for (const e of g.foes) if (e.lamp && seen(e, 80)) e.draw(b);
    for (const e of g.foes)
      if (!e.lamp && seen(e, 200)) {
        const start = b.n;
        e.draw(b);
        ult?.view.recoil(b, e, start);
        if (!e.noShadow && !e.vanish && (!ult || g.v.ink < 0.5)) this.shadow(k, e.x, e.y, 12 + e.w * 1.1);
      }
    // she
    const her = !p.hide;
    if (her && !g.thin && !g.combat.ultimate) this.shadow(k, p.x, p.y, 34);
    // Metal, hands and face stay in front of the moving brush. The
    // blocking cues and active attacks of opponents are still on top.
    if (!ult) {
      g.fx.drawGhosts(b);
      if (!g.talk.on && !g.talk.reading) {
        this.seams(b, t);
        if (her) g.fx.edges(b);
      }
    }
    if (her && !g.combat.ultimate) {
      if (g.lesson) g.lesson.draw(b);
      if (g.scn.choice?.on) g.scn.choice.actor(b);
      else if (g.scn.grip) g.scn.grip.take(b);
      else if (g.scn.stride) g.scn.stride.draw(b);
      else if (g.scn.seated) cutout(b, 'sky', 'rest.sword', p.x + 1, p.y + 57, 127, 124 + Math.sin(t * 1.7));
      else if (!g.pro?.near) p.draw(b);
      if (!p.dead && p.ctl && g.mode === 'play' && !g.pro && !g.scn.seated && !g.scn.grip && !g.scn.choice?.on)
        p.drawWings(b, t, real);
    }
    if (g.pro) g.pro.draw(b);
    // what is laid over them
    if (!ult) {
      for (const R of g.rules) R.overlay(b, cam.x, hw);
      for (const e of g.foes) if (!e.gone && e.overlay) e.overlay(b);
      // A modal conversation parks the combat marks. Keep the real
      // seams intact for the player's next input, including a gold counter.
      if (!g.talk.on && !g.talk.reading) {
        this.marked(b, t);
      }
      g.blows.draw(b);
      for (const h of g.haz) h.draw(b, g);
      g.fx.draw(b);
      g.fx.drawAmbient(b, env);
    }
    if (g.mode === 'play' || g.combat.ultimate) g.combat.draw(b);
    this.reflect(r.mirror, env, t);
    if (g.seq) g.seq.draw(r.over);
    r.frame({
      cam,
      t,
      env,
      scene: (q) => {
        g.scn.back(q, env);
        g.bossFoe?.backdrop?.(q, env);
        g.words.draw(q, env);
      },
      near: (q) => {
        g.scn.near(q, env);
        if (g.arena && !g.arena.bare && !ult && !g.talk.on) this.barrier(q, g.arena, t);
        for (const rule of g.rules) rule.waterLayer?.(q);
        g.pro?.near?.(q);
        g.combat.ultimate?.view.back(q, env);
      },
      fore: (q) => {
        g.scn.fore(q, env);
        paintOmens(q, b);
        drawCloseUp(g, q);
      },
      fx: this.lens(real),
    });
    g.pro?.over?.(r);
    g.combat.ultimate?.view.over(r, env);
  }

  // what the whole picture goes through at the end
  lens(real) {
    const g = this.g,
      v = g.v,
      p = g.player,
      H = g.seq ? g.seq.H : p.hull();
    this.ringA = damp(this.ringA, H && !g.seq ? 1 : 0, 9, real);
    const low = p.hp < 26 && g.mode === 'play' ? 0.35 + Math.sin(g.t * 5) * 0.12 : 0;
    return {
      ink: v.ink,
      paper: v.paper,
      flash: v.flash,
      flashC: g.seq && g.seq.big ? [1, 0.97, 0.9] : [0.75, 0.95, 1],
      ab: v.ab,
      hurt: v.hurt * 0.8 + low,
      sat: v.sat,
      dark: v.dark,
      vig: g.env.vig,
      hull: H,
      hullA: this.ringA * (g.bossFoe?.dimMarks ? 0.18 : 1),
      focus: g.combat.ultimate ? g.cam.project(g.r, ...g.combat.ultimate.centre) : g.cam.project(g.r, p.x, p.cy),
      wake: g.combat.ultimate?.wake,
    };
  }

  shadow(b, x, y, w) {
    const f = this.g.level.floorAt(x, y + 12);
    if (f === null) return;
    const k = clamp(1 - (y - f) / 320);
    if (k > 0.02) b.quad(x, f + 1, w * 2.6 * (0.6 + 0.4 * k), 13, 0, [0.005, 0.008, 0.02, 0.62 * k], M.INK, 0, 2);
  }

  // the water shows what each of them really is: hers is a butterfly. Whoever is not in it what he is above it has a mirror(m, t) of his own;
  // it is drawn as if it stood on the water, and turned over by the painter: high up there is deep down here
  reflect(m, env, t) {
    if (env.water < -9000) return;
    const g = this.g,
      p = g.player;
    m.reset();
    if (p.hide || g.combat.ultimate) return;
    const s = 64 + p.rig.open * 14,
      y = p.y + 92;
    m.quad(
      p.x,
      y,
      s * 2,
      s * 2,
      clamp(-p.vx * 0.0007, -0.5, 0.5),
      [0.3, 0.85, 1, 0.95],
      M.FLY,
      0.9,
      Math.sin(t * (4 + Math.min(12, Math.abs(p.vx) * 0.02))) * 1.05,
    );
    m.glow(p.x, y, 120, [0.3, 0.8, 1, 1], 0.3);
    for (const R of g.rules) R.mirror(m, g.cam.x, 1100);
    for (const e of g.foes)
      if (e.lamp || e.gone || Math.abs(e.x - g.cam.x) > 1100) continue;
      else if (e.mirror) e.mirror(m, t);
      else if (e.rig && !e.vanish && m.n + e.own.n < m.max) {
        m.d.set(e.own.d.subarray(0, e.own.n * STRIDE), m.n * STRIDE);
        m.n += e.own.n;
      }
  }

  // over white cloud a bright seam needs a dark stroke beneath it (on white paper seams are drawn in ink, see the shader)
  under(b, s, a, c) {
    if (!this.g.dream.look.underSeam || a < 0.05) return;
    const p = [],
      w = [],
      n = 9;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      p.push([lerp(s.a[0], s.b[0], u), lerp(s.a[1], s.b[1], u)]);
      w.push((0.6 + 12 * Math.sin(PI * (0.06 + u * 0.9)) ** 0.7 * (0.8 + 0.25 * hash(i * 3.1 + (s.sd || 0)))) * a);
    }
    b.tube(p, w, c, M.GLOW, 0, 0);
  }

  seams(b, t) {
    const g = this.g,
      p = g.player;
    for (const s of g.seq && !g.seq.done ? g.seq.S : p.seams) {
      const a = clamp((p.seamLife - s.t) * 2, 0, 1) || (g.seq ? 1 : 0.2),
        k = clamp(s.t / 0.17);
      // The floating bridge has its own moving support. A second additive
      // line would wash out both the blue thread and the gold release cue.
      if (g.seq || !s.gap?.paintsSeam) {
        const alpha = a * (g.bossFoe?.dimMarks ? 0.095 : g.seq ? 0.32 : 1);
        const ink = s.gold ? [1, 0.76, 0.29, alpha] : [0.29, 0.8, 0.92, alpha * 0.9];
        if (!g.bossFoe?.dimMarks)
          this.under(b, s, alpha * (0.63 + 0.17 * k), s.gold ? [0.24, 0.08, 0.012, 0.69] : [0.018, 0.085, 0.11, 0.71]);
        b.seam(...s.a, ...s.b, (s.gold ? 10 : 7) + (1 - k) * 7, ink, M.TRACE, 0.18 + (1 - k) * 0.65, 1, s.sd);
        // A narrow cold edge preserves the exact centre and the true length
        // at low resolutions. The lunge itself leaves a much wider wake.
        b.seam(
          ...s.a,
          ...s.b,
          s.gold ? 5 : 3.5,
          [...ink.slice(0, 3), alpha * (0.39 - 0.18 * k)],
          M.SEAM,
          0.12,
          1,
          s.sd,
        );
      }
      if (!g.bossFoe?.dimMarks) g.fx.butterfly(b, s.b[0], s.b[1] + 8, 13 * a, t * 5 + s.ph, 0.4, s.gold ? AU : CYAN, 1);
    }
    if (p.st !== 'dash') return; // the one being drawn right now
    const dx = p.x - p.da[0],
      dy = p.cy - p.da[1],
      l = Math.hypot(dx, dy) || 1,
      k = Math.max(0, l - 64) / l;
    if (k > 0)
      b.seam(
        p.da[0],
        p.da[1],
        p.da[0] + dx * k,
        p.da[1] + dy * k,
        22,
        p.goldDash ? AU : [0.4, 0.95, 1, 0.94],
        M.TRACE,
        1.14,
        1,
        1,
      );
  }

  // whoever stands inside the ring wears her butterfly
  marked(b, t) {
    const g = this.g,
      H = !g.seq && g.player.hull();
    if (!H) return;
    for (const e of g.foes)
      if (!e.lamp && !e.gone && !e.hidden && !e.over && inHull(H, e.x, e.cy, 20))
        g.fx.butterfly(
          b,
          e.x,
          (e.rig && e.rig.j.head ? Math.max(e.rig.j.head[1] + 46, e.cy + 60) : e.cy + 90) + Math.sin(t * 4 + e.x) * 4,
          17,
          t * 9 + e.x,
          0,
          CYAN,
          1.6,
        );
  }

  // The cords hang behind the fighters, never over a stroke or an actor.
  barrier(r, arena, t) {
    const k = clamp(arena.t * 2);
    if (!k) return;
    for (let i = 0; i < 2; i++) {
      const x = arena.lock[i],
        a = t * 1.65 + i * 2.3,
        y = 4 + Math.sin(a) * 2 + (1 - k) ** 2 * 92;
      r.sprite('close/wards', x - 26 + Math.sin(a * 0.6) * 1.4, y, 52, 624, 1, {
        uv: [i * 0.5, 0, (i + 1) * 0.5, 1],
        alpha: 0.86 * k,
        sway: 1.15,
        seed: i * 3.2,
        tint: [1, 0.95, 0.84, 1],
      });
    }
  }
}
