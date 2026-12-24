// Someone is writing her down. Near the end the sentence stands there before she has done it.
export class Scribe {
  constructor(g, w, lines) {
    this.g = g;
    this.w = w;
    this.lines = lines;
    this.pages = Object.values(lines);
    this.said = new Set();
    this.cool = 1.4;
    this.idle = 0;
    this.n = 0;
    this.x0 = null;
    this.max = -1e9;
  }

  say(k, x, o = {}) {
    if (this.said.has(k) || (this.cool > 0 && !o.now)) return false;
    this.said.add(k);
    this.cool = 3.2;
    this.n++;
    this.w.write(this.lines[k], x, { p: 0.9, size: 66, top: [486, 430, 474, 446][this.n % 4], ...o });
    return true;
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      bf = g.bossFoe;
    this.cool -= dt;
    if (this.x0 === null) this.x0 = p.x;
    if (bf) {
      if (!this.said.has('door') && bf.st === 'intro') this.say('door', bf.mid - 60, { now: 1 });
      return;
    }
    if (p.dead) return;
    const s = p.f,
      ah = p.x + s * 230;
    this.max = Math.max(this.max, p.x);
    this.idle = Math.abs(p.vx) < 20 && p.ground && !p.atk && p.st === 'idle' ? this.idle + dt : 0;
    const awake = g.foes.some((e) => !e.lamp && !e.gone && e.awake);
    if (p.x > this.x0 + 190) this.say('walk', ah + 40);
    if (this.said.has('walk') && this.idle > 2.2 && !g.arena) this.say('stop', ah);
    if (this.said.has('stop') && this.idle > 6) this.say('read', ah + 90);
    if (!p.ground && p.st === 'air' && p.x > this.x0 + 500) this.say('jump', ah);
    if (p.x < this.max - 520 && !g.arena && !awake) this.say('back', p.x - 200);
    if (awake) this.say('fight', ah);
    if (p.st === 'dash' && awake) this.say('dash', ah);
    if (p.hurtFlag) this.say('hurt', ah);
    if (p.st === 'drink') this.say('drink', ah);
    if (g.seq && g.seq.done && g.seq.big) this.say('sheath', ah);
    if (g.groups[0].st === 'done' && !awake && p.x > 2450 && p.x < 3200) this.say('alone', ah);
    if (p.x > 4250) this.say('before', 4980, { now: 1 });
  }
}
