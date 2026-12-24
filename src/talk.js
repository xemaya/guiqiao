// People speaking: brush columns beside whoever speaks, one line at a time. Any action key turns the page, Enter closes the book.
import CSS from './talk.css';
export const spans = (s, gap = 0.055, d0 = 0) => {
  let n = 0;
  return [...s]
    .map((c) =>
      c === '|'
        ? '\n'
        : `<span${'，。、'.includes(c) ? ' class="pt"' : ''} style="animation-delay:${(d0 + n++ * gap).toFixed(3)}s">${c}</span>`,
    )
    .join('');
};

export class Talk {
  constructor(g) {
    this.g = g;
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    const el = (c) => {
      const e = document.createElement('div');
      e.className = c;
      g.ui.el.insertBefore(e, g.ui.veil);
      return e;
    };
    this.bars = el('bars');
    this.box = el('lines');
    this.turn = el('turn');
    this.bam = el('bamboo');
    this.turn.innerHTML = '<kbd>J</kbd> 往下　<kbd>Enter</kbd> 跳过';
    this.on = false;
    this.barks = [];
  }

  start(lines, foe) {
    this.L = lines;
    this.foe = foe;
    this.i = -1;
    this.on = true;
    this.t = 0;
    this.bars.classList.add('on');
    this.turn.classList.add('on');
    this.g.ui.show(false);
    this.g.ui.tell(null);
    this.next();
  }

  place(e, who, foe) {
    // beside the speaker, on the side away from the other
    const g = this.g,
      p = g.player,
      r = g.r,
      c = g.cam,
      sx = (x) => Math.max(0.09, Math.min(0.91, ((x - c.x) * c.zoom) / r.halfW / 2 + 0.5)),
      me = sx(p.x),
      it = sx(foe.x),
      d = me <= it ? 1 : -1,
      right = who === 'me' ? d < 0 : d > 0,
      X = who === 'me' ? me : it,
      off = who === 'me' ? 0.055 : foe.w > 50 ? 0.14 : 0.085;
    e.style.top = who === 'me' ? '21vh' : '13vh';
    if (right) e.style.left = Math.min(0.84, X + off) * 100 + '%';
    else e.style.right = Math.min(0.84, 1 - X + off) * 100 + '%';
  }

  line(who, s, foe) {
    const e = document.createElement('div');
    e.className = `ln ${who}${this.g.env && this.g.env.ink > 0.5 ? ' dk' : ''}`;
    e.innerHTML = spans(s, 0.06);
    this.place(e, who, foe);
    this.box.append(e);
    this.g.sfx(who === 'me' ? 'say' : 'sayIt', s.length);
    return e;
  }

  drop(e) {
    if (!e) return;
    e.classList.add('out');
    setTimeout(() => e.remove(), 320);
  }

  next() {
    this.drop(this.cur);
    this.cur = null;
    if (++this.i >= this.L.length) {
      this.end();
      return;
    }
    const [who, s] = this.L[this.i];
    this.cur = this.line(who, s, this.foe);
    this.t = 0;
    this.full = [...s].length * 0.06 + 0.35;
    this.hold = this.full + 0.95 + [...s].length * 0.11;
  }

  press(k) {
    if (!this.on) return false;
    if (k === 'ok') this.end();
    else if (this.t < this.full) {
      this.cur && this.cur.classList.add('all');
      this.t = this.full;
    } else this.next();
    return true;
  }

  end() {
    this.drop(this.cur);
    this.cur = null;
    this.on = false;
    this.bars.classList.remove('on');
    this.turn.classList.remove('on');
    if (this.g.mode === 'play') this.g.ui.show(true);
  }

  // said in the middle of a fight; nobody waits for it
  bark(s, foe) {
    const e = this.line('it', s, foe);
    this.barks.push({ e, t: 0, life: 1.7 + [...s].length * 0.12 });
  }

  clear() {
    this.box.innerHTML = '';
    this.barks = [];
    this.cur = null;
    if (this.on) this.end();
    this.bam.classList.remove('on');
    this.bt = 0;
  }

  update(real) {
    if (this.on) {
      this.t += real;
      if (this.t > this.hold) this.next();
    }
    for (const q of this.barks)
      if ((q.t += real) > q.life) {
        this.drop(q.e);
        q.dead = 1;
      }
    this.barks = this.barks.filter((q) => !q.dead);
    if (this.bt > 0 && (this.bt -= real) <= 0) this.bam.classList.remove('on');
  }

  // an old slip, held up at the side while the game goes on
  slip(s) {
    this.bam.innerHTML = strips(s);
    this.bam.classList.add('on');
    this.bt = 3.4 + [...s].length * 0.16;
  }
}

export const strips = (s, no) =>
  (s || '|')
    .split('|')
    .map(
      (q) =>
        `<div class="strip${no ? ' no' : ''}">${q.replace(/[，。、]/g, '<span class="pt">$&</span>') || '　'}</div>`,
    )
    .join('');
