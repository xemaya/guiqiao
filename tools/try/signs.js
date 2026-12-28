// What reaches where, and how long until it does: drawn over the picture on a sheet of its own, so that the game paints exactly what it always paints.
//   白 a ring    红 two strokes    弹 a hollow ring with a dot    地 a bar on the ground        every one of them closes until the blow lands
//   her outline and theirs are the ones that count: they touch, she is hit
import { labels } from '../../src/controller.js';
import { Fall, Burst, Moth, Sent, Ring } from '../../src/hazards.js';

const INK = { 白: '#fff3cf', 红: '#ff4326', 弹: '#8fe9ff', 地: '#ffa03a' },
  DO = { 白: 'J 格', 红: 'K 穿', 弹: 'J 打回', 地: '走开' },
  LEAD = 0.34,
  HER = [14, 56]; // half of her, as every blow measures her

export class Signs {
  constructor(g) {
    const c = (this.c = document.createElement('canvas')),
      me = this,
      glint = Object.getPrototypeOf(g.fx).glint;
    c.id = 'signs';
    g.canvas.after(c);
    this.g = g;
    this.x = c.getContext('2d');
    this.on = false;
    // Move counters must never shadow part(), wind, or other state belonging
    // to a fighter. Each entry lives only as long as its practice-room actor.
    this.notes = new WeakMap();
    this.known = {}; // where a blow has landed before, seen from where he stood: shown while he lifts it again
    this.wipe();
    g.fx.glint = function (x, y, col, r) {
      if (!this.mute) me.light(x, y, col[1] < 0.5);
      return glint.apply(this, arguments);
    };
  }

  wipe() {
    this.t = 0;
    this.lights = [];
    this.blows = [];
  }

  light(x, y, red) {
    this.lights.push({ x, y, red, t: this.t });
    for (const e of this.g.foes) {
      const note = this.notes.get(e);
      if (e.boss && note?.doing) {
        note.nth++;
        note.from = e.x;
      }
    }
  }

  // from now on he tells what he does. A move is known by the names in `is`
  listen(e, c) {
    const note = { card: c, nth: 0 };
    this.notes.set(e, note);
    const me = this,
      { strike } = e;
    if (strike)
      e.strike = function (box, d, red) {
        me.blow(this, box, red);
        return strike.call(this, box, d, red);
      };
    if (!e.boss) return;
    for (const { id } of c.moves) {
      const m = e[id];
      if (typeof m !== 'function') continue;
      e[id] = function* (...a) {
        // a move that is made of others keeps its own name
        const first = !note.doing || note.owner !== this.co;
        if (first) Object.assign(note, { doing: id, owner: this.co, nth: 0, from: this.x, wind: null });
        const result = yield* m.apply(this, a);
        if (first) note.doing = note.wind = null;
        return result;
      };
    }
    const { lead } = e;
    if (lead)
      e.lead = function* (T, red, L) {
        note.wind = { t: this.t, T, red };
        const result = yield* lead.call(this, T, red, L);
        note.wind = null;
        return result;
      };
    // blows that are no box
    if (e.lash) {
      const { touch } = e;
      e.touch = function (q, r, d, red) {
        const n = touch.call(this, q, r, d, red);
        if (q.pts) me.blows.push({ e: this, line: q.pts.map((v) => [v[0], v[1]]), r, red, t: me.t });
        return n;
      };
    } else if (e.bite && e.touch) {
      const { bite, touch } = e;
      e.bite = function (d, red) {
        me.blow(this, [this.x, this.cy, 82, 48], red);
        return bite.call(this, d, red);
      };
      e.touch = function (d) {
        for (const q of [this, ...this.segs]) me.blow(this, [q.x, q === this ? this.py : q.cy, 34, 36], true);
        return touch.call(this, d);
      };
    }
  }

  name(e) {
    if (e.boss) {
      const note = this.notes.get(e);
      return note?.doing && note.owner === e.co ? note.doing : null;
    }
    return ['wind', 'hit', 'rest'].includes(e.st) ? e.lastMove : null;
  }

  blow(e, [x, y, w, h], red) {
    this.blows.push({ e, x, y, w, h, red, t: this.t });
    const m = this.name(e);
    if (!m || e.segs) return;
    const note = this.notes.get(e);
    const k = `${note.card.key}.${m}.${note.nth}`,
      o = this.known[k],
      dx = (x - (note.from ?? e.x)) * e.f,
      dy = y - e.y,
      B = [dx - w, dx + w, dy - h, dy + h];
    this.known[k] = { red, B: o ? [0, 1, 2, 3].map((i) => Math[i & 1 ? 'max' : 'min'](o.B[i], B[i])) : B };
  }

  step(dt, cards) {
    this.t += dt;
    for (const e of this.g.foes) {
      if (!this.notes.has(e) && !e.lamp && !e.gone) {
        const c = e.boss ? cards.boss : cards.of(e.kind);
        if (c && (!e.boss || e === this.g.bossFoe)) this.listen(e, c);
      }
      if (e.st === 'wind') {
        const note = this.notes.get(e);
        if (note) note.from = e.x;
      }
    }
    this.lights = this.lights.filter((q) => this.t - q.t < LEAD + 0.05);
    this.blows = this.blows.filter((q) => this.t - q.t < 0.12);
  }

  // ---- the sheet
  draw() {
    const { c, x, g } = this,
      k = Math.min(2, devicePixelRatio || 1),
      W = innerWidth,
      H = innerHeight;
    if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) {
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
    }
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, W, H);
    if (!this.on || g.mode === 'title') return;
    this.S = (g.cam.zoom / g.r.halfW / 2) * W;
    this.at = (a, b) => {
      const [u, v] = g.cam.project(g.r, a, b);
      return [u * W, (1 - v) * H];
    };
    this.shut = []; // when the marks of this picture close
    const p = g.player;
    // what stands there
    for (const e of g.foes)
      if (!e.lamp && !e.gone && !e.hidden && !e.over) this.box(e.x, e.cy, e.w, e.h / 2, '#f4d9a0', 0, 0.55);
    this.box(p.x, p.cy, ...HER, '#53e6ff', p.safe || p.outT > 0 ? 0 : 0.12, 1);
    const a = p.st === 'atk' && p.atk && p.atk.box && p.t >= p.atk.t0 && p.t < p.atk.t1 && p.atk;
    if (a) this.box(p.x + p.f * a.box[0], p.y + a.box[1], a.box[2], a.box[3], '#53e6ff', 0.1, 0.9);
    this.thrown();
    for (const e of g.foes) if (this.notes.has(e) && !e.gone && !e.over) this.told(e);
    // only where he reaches now: a rush would paint him over from one end to the other
    for (const q of this.blows) if (!this.blows.some((v) => v.e === q.e && v.t > q.t)) this.landed(q);
    // a flash nobody has a mark for yet
    for (const q of this.lights) {
      const left = LEAD - (this.t - q.t);
      if (!this.shut.some((v) => Math.abs(v - left) < 0.12)) this.mark(q.x, q.y, q.red ? '红' : '白', left, LEAD);
    }
  }

  box(x, y, w, h, col, fill = 0.14, line = 1, dash = null) {
    const q = this.x,
      [a, b] = this.at(x - w, y + h),
      s = this.S;
    q.save();
    q.strokeStyle = q.fillStyle = col;
    if (fill) {
      q.globalAlpha = fill;
      q.fillRect(a, b, 2 * w * s, 2 * h * s);
    }
    q.globalAlpha = line;
    q.lineWidth = 1.5;
    if (dash) q.setLineDash(dash);
    q.strokeRect(a, b, 2 * w * s, 2 * h * s);
    q.restore();
  }

  landed(q) {
    const col = INK[q.red ? '红' : '白'];
    if (!q.line) {
      this.box(q.x, q.y, q.w, q.h, col, 0.24, 1);
      return;
    }
    const x = this.x;
    x.save();
    x.globalAlpha = 0.3;
    x.strokeStyle = col;
    x.lineWidth = Math.max(4, 2 * (q.r - HER[0]) * this.S);
    x.lineCap = 'round';
    x.beginPath();
    q.line.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](...this.at(...v)));
    x.stroke();
    x.restore();
  }

  // what he is about to do, over his head; and where it landed the last time
  told(e) {
    const m = this.name(e);
    if (!m) return;
    const note = this.notes.get(e),
      c = note.card.moves.find((v) => v.id === m),
      w = e.boss ? note.wind : e.st === 'wind' && { t: 0, T: e.act.wind, red: e.act.red },
      left = w ? (e.boss ? w.T - (e.t - w.t) : w.T - e.t) : 0,
      sign =
        w && c && !e.boss
          ? c.sign
          : w
            ? c && (c.sign === '红' || c.sign === '地') === !!w.red
              ? c.sign
              : w.red
                ? '红'
                : '白'
            : c && c.sign,
      y = e.y + e.h + (e.boss ? 120 : 60);
    if (w) {
      const nth = note.nth + (e.boss && left > LEAD ? 1 : 0);
      const o = this.known[`${note.card.key}.${m}.${nth}`];
      if (o) {
        const [a, b, d, f] = o.B;
        this.box(
          e.x + (e.f * (a + b)) / 2,
          e.y + (d + f) / 2,
          (b - a) / 2,
          (f - d) / 2,
          INK[o.red ? '红' : '白'],
          0.07,
          0.8,
          [7, 6],
        );
      }
      this.mark(e.x, y, sign, left, w.T, c?.name);
    } else if (c && (e.boss || e.st === 'hit')) this.word(e.x, y, c.name, INK[sign] || '#fff', 0.75);
  }

  thrown() {
    const g = this.g,
      p = g.player;
    for (const h of g.haz) {
      if (h.back || h.spent || h.gone) continue;
      if (h instanceof Fall || h instanceof Burst) {
        const w = h instanceof Fall ? 30 : h.w,
          left = h.wait - h.t;
        this.box(
          h.x,
          h.y + (h instanceof Fall ? 190 : h.h * 0.4),
          w,
          h instanceof Fall ? 190 : h.h * 0.4,
          INK.地,
          left > 0 ? 0.08 : 0.34,
          0.8,
          left > 0 ? [7, 6] : null,
        );
        if (left > 0) this.mark(h.x, h.y + 20, '地', left, h.wait);
      } else if (h instanceof Ring) {
        const d = (p.x - h.x) * h.dir;
        this.box(h.x, h.y + h.h * 0.36, 20, h.h * 0.36, INK.弹, 0.2, 1);
        if (d > 0 && !h.calm) this.mark(h.x, h.y + h.h + 40, '弹', (d - 34) / h.v, 1.2);
      } else if (h.curtain) {
        if (!h.past) this.box(h.x, 300, 14, 300, INK.红, 0.12, 0.8, [7, 6]);
      } else if (h.x !== undefined && h.y !== undefined) {
        const r = h instanceof Sent ? h.r : h instanceof Moth ? 34 : 46,
          red = h instanceof Moth && !h.petal;
        this.round(h.x, h.cy === undefined ? h.y : h.cy, r - 8, INK[red ? '红' : '弹']);
      }
    }
    for (const s of g.shots) this.round(s.x, s.y, 12, INK.弹);
    for (const w of g.waves) this.box(w.x, w.y + 23, 16, 23, INK.地, 0.3, 1);
    for (const e of g.foes) {
      if (!e.boss || e.over) continue;
      const m = e.mark || e.drop;
      if (m && m.x !== undefined && m.r) this.box(m.x, (m.y || 0) + 30, m.r, 30, INK.地, 0.1, 0.9, [7, 6]);
      if (e.wheel) this.box(e.x, e.y + 104, e.wheel.r * 0.95 - HER[0], 104 - HER[1], INK.红, 0.24, 1);
      for (const q of e.roads || []) this.landed({ line: [q.a, q.b], r: 42, red: true });
      if (e.home && e.home.T) this.mark(e.x, e.y + e.h + 120, '红', e.home.T - e.home.t, e.home.T, '收刀');
      for (const q of e.rains || [])
        if (q.t < 0) {
          this.box(q.x, 200, 40, 200, INK.地, 0.08, 0.8, [7, 6]);
          this.mark(q.x, 20, '地', -q.t, 0.68);
        }
    }
  }

  round(a, b, r, col) {
    const x = this.x;
    x.save();
    x.strokeStyle = x.fillStyle = col;
    x.lineWidth = 2;
    x.beginPath();
    x.arc(...this.at(a, b), Math.max(6, r * this.S), 0, 7);
    x.stroke();
    x.globalAlpha = 0.18;
    x.fill();
    x.restore();
  }

  word(a, b, s, col, size = 1) {
    const x = this.x,
      [u, v] = this.at(a, b);
    x.save();
    x.font = `600 ${Math.round(17 * size)}px "Songti SC", serif`;
    x.textAlign = 'center';
    x.lineWidth = 4;
    x.strokeStyle = '#05070bcc';
    x.fillStyle = col;
    x.strokeText(s, u, v);
    x.fillText(s, u, v);
    x.restore();
  }

  // the sign itself: its shape says what to do even without the colour, and it is shut when the blow lands
  mark(a, b, sign, left, total, name) {
    if (left < 0) return;
    this.shut.push(left);
    const x = this.x,
      [u, v] = this.at(a, b),
      col = INK[sign] || '#fff',
      k = Math.max(0, Math.min(1, left / total)),
      r = 15 + 34 * k,
      hot = left < LEAD;
    x.save();
    x.translate(u, Math.max(74, v));
    x.strokeStyle = x.fillStyle = col;
    x.lineWidth = hot ? 4 : 2.5;
    x.lineCap = 'round';
    if (sign === '白') {
      x.beginPath();
      x.arc(0, 0, r, 0, 7);
      x.stroke();
      x.beginPath();
      x.arc(0, 0, 11, 0, 7);
      x.globalAlpha = hot ? 0.95 : 0.35;
      x.fill();
    } else if (sign === '红') {
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(s * (r * 0.6) - 9, 20);
        x.lineTo(s * (r * 0.6) + 9, -20);
        x.stroke();
      }
    } else if (sign === '弹') {
      x.setLineDash([6, 5]);
      x.beginPath();
      x.arc(0, 0, r, 0, 7);
      x.stroke();
      x.setLineDash([]);
      x.beginPath();
      x.arc(0, 0, 4, 0, 7);
      x.fill();
    } else {
      x.beginPath();
      x.moveTo(-r - 12, 12);
      x.lineTo(-10, 12);
      x.moveTo(10, 12);
      x.lineTo(r + 12, 12);
      x.stroke();
    }
    x.globalAlpha = 1;
    x.textAlign = 'center';
    x.strokeStyle = '#05070bdd';
    x.lineWidth = 4;
    const say = (s, y, px) => {
      x.font = `600 ${px}px "Songti SC", serif`;
      x.strokeText(s, 0, y);
      x.fillText(s, 0, y);
    };
    say(left.toFixed(2), 40 + (sign === '地' ? 0 : 14), 15);
    if (name) {
      const pad = labels(this.g.input);
      let cue = DO[sign] || '';
      if (pad) cue = cue.replace('J', pad.guard || pad.J).replace('K', pad.K);
      say(`${name}　${sign}·${cue}`, -r - 12, 17);
    }
    x.restore();
  }
}
