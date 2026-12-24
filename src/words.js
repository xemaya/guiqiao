// Writing that stands in the world: calligraphy hung in the landscape, and the hand that writes the paper dream while she walks through it.
import { clamp, damp, hash } from './util.js';
import { WORDS, SCRIBE } from './story.js';
const C = 104, PAD = 40; // pixels to a character; room for the ink to run
const INK = [0.018, 0.012, 0.016], PALE = [0.86, 0.93, 0.95], WARM = [0.1, 0.018, 0.012];
const SIDE = '，。、', TURN = '—…';
export class Words {
  constructor(g) { this.g = g; this.pages = new Map(); this.list = []; }
  // one page of writing as a texture. red = the stroke, green = when it is written, blue = the wet rim round it
  page(t) {
    if (this.pages.has(t)) return this.pages.get(t); const cols = t.split('|').map((s) => [...s]), rows = Math.max(...cols.map((c) => c.length)), cw = C * 1.22, w = Math.ceil(cols.length * cw + PAD * 2), h = Math.ceil(rows * C + PAD * 2), total = cols.reduce((a, c) => a + c.length, 0);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; x.textAlign = 'center'; x.textBaseline = 'middle'; let n = 0;
    cols.forEach((col, k) => col.forEach((ch, i) => {
      const cx = w - PAD - cw * (k + 0.5), cy = PAD + C * (i + 0.5), q = x.createLinearGradient(0, cy - C / 2, 0, cy + C / 2), g = (v) => `rgb(0,${Math.round(v * 255)},0)`; q.addColorStop(0, g(n / total)); q.addColorStop(1, g((n + 1) / total)); n++; x.fillStyle = q; x.fillRect(cx - cw / 2, cy - C / 2, cw, C);
      const put = (dx) => { x.save(); x.translate(cx + dx, cy); if (SIDE.includes(ch)) x.translate(C * 0.42, -C * 0.5); if (TURN.includes(ch)) x.rotate(Math.PI / 2); x.rotate((hash(n * 7.3 + t.length) - 0.5) * 0.09); const z = 1 + (hash(n * 3.1) - 0.5) * 0.16; x.scale(z, z); x.fillText(ch, 0, 0); x.restore(); };
      x.font = `${C * 0.98}px MSZ, "Kaiti SC", serif`; x.fillStyle = '#f00'; put(0); x.shadowColor = '#00f'; x.shadowBlur = 26; x.shadowOffsetX = 4000; x.fillStyle = '#00f'; put(-4000); x.shadowBlur = 9; put(-4000); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetX = 0;
    }));
    const p = { tex: this.g.r.pageTexture(cv), w, h, rows, n: total }; this.pages.set(t, p); return p;
  }
  // x: where the camera stands when the page is in the middle; top: upper edge; size: world units to a character
  write(t, x, o = {}) { const p = this.page(t), k = (o.size || 74) / C, w = { t, p, x, z: o.p || 0.84, w: p.w * k, h: p.h * k, top: o.top || 430, col: o.col || INK, rev: 0, dur: p.n * (o.pace || 0.17), a: 1, sd: hash(x) * 40, quiet: o.quiet }; for (const q of this.list) if (Math.abs(q.x * q.z - x * w.z) < (q.w + w.w) / 2 - 26) q.out = 1; this.list.push(w); if (!o.quiet) this.g.sfx('brush', p.n); return w; }
  load(id) { for (const w of this.pages.values()) w.tex.free(); this.pages.clear(); this.list = []; this.wait = (WORDS[id] || []).slice(); this.hand = id === 'paper' ? new Scribe(this.g, this) : null; this.todo = this.hand ? Object.values(SCRIBE) : this.wait.map((q) => q.t); }
  colour(q) { const lv = this.g.level; if (lv.look === 'kun') return this.g.scn.s > 0.5 ? WARM : PALE; if (lv.look !== 'four' || lv.id === 'learn') return INK; const k = Math.floor(q.x / 5200); return k === 1 || k === 3 ? PALE : INK; }
  step(dt) {
    if (this.todo.length) this.page(this.todo.shift()); // one page a frame, so that writing never costs a stutter later
    const p = this.g.player; if (this.wait.length && p.x > this.wait[0].at && !this.g.pro) { const q = this.wait.shift(); if (p.x < q.x + 1200) this.write(q.t, q.x, { col: this.colour(q), top: q.top, size: q.size }); } if (this.hand) this.hand.step(dt);
    for (const w of this.list) { w.rev = Math.min(1, w.rev + dt / w.dur); if (w.out) w.a = damp(w.a, 0, 2.2, dt); } if (this.list.length > 14) this.list[0].out = 1; this.list = this.list.filter((w) => w.a > 0.02);
  }
  draw(r, env) { for (const w of this.list) { const f = env.fog, lt = w.col[1] > 0.3, k = lt ? 0.1 : 1.25, X = w.x * w.z - w.w / 2, Y = w.top - w.h, ex = 90, ey = 70; if (this.g.level.look !== 'paper') r.page(w.p, X - ex, Y - ey, w.w + ex * 2, w.h + ey * 2, w.z, { rev: clamp(w.rev * 2.2), alpha: w.a, seed: w.sd, mist: [f[0] * k, f[1] * k, f[2] * k + (lt ? 0.02 : 0), lt ? 0.8 : 0.72] }); } for (const w of this.list) r.page(w.p, w.x * w.z - w.w / 2, w.top - w.h, w.w, w.h, w.z, { rev: w.rev, col: w.col, alpha: w.a * 0.94, seed: w.sd }); }
}
// Someone is writing her down. Near the end the sentence stands there before she has done it.
class Scribe {
  constructor(g, w) { this.g = g; this.w = w; this.said = new Set(); this.cool = 1.4; this.idle = 0; this.n = 0; this.x0 = null; this.max = -1e9; }
  say(k, x, o = {}) { if (this.said.has(k) || (this.cool > 0 && !o.now)) return false; this.said.add(k); this.cool = 3.2; this.n++; this.w.write(SCRIBE[k], x, { p: 0.9, size: 66, top: [486, 430, 474, 446][this.n % 4], ...o }); return true; }
  step(dt) {
    const g = this.g, p = g.player, bf = g.bossFoe; this.cool -= dt; if (this.x0 === null) this.x0 = p.x; if (bf) { if (!this.said.has('door') && bf.st === 'intro') this.say('door', bf.mid - 60, { now: 1 }); return; } if (p.dead) return;
    const s = p.f, ah = p.x + s * 230; this.max = Math.max(this.max, p.x); this.idle = Math.abs(p.vx) < 20 && p.ground && !p.atk && p.st === 'idle' ? this.idle + dt : 0; const awake = g.foes.some((e) => !e.lamp && !e.gone && e.awake);
    if (p.x > this.x0 + 190) this.say('walk', ah + 40); if (this.said.has('walk') && this.idle > 2.2 && !g.arena) this.say('stop', ah); if (this.said.has('stop') && this.idle > 6) this.say('read', ah + 90); if (!p.ground && p.st === 'air' && p.x > this.x0 + 500) this.say('jump', ah); if (p.x < this.max - 520 && !g.arena && !awake) this.say('back', p.x - 200);
    if (awake) this.say('fight', ah); if (p.st === 'dash' && awake) this.say('dash', ah); if (p.hurtFlag) this.say('hurt', ah); if (p.st === 'drink') this.say('drink', ah); if (g.seq && g.seq.done && g.seq.big) this.say('sheath', ah); if (g.groups[0].st === 'done' && !awake && p.x > 2450 && p.x < 3200) this.say('alone', ah); if (p.x > 4250) this.say('before', 4980, { now: 1 });
  }
}
