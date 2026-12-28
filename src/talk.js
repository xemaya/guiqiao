// People speaking: brush columns beside whoever speaks, one line at a time. Any action key turns the page, Enter closes the book.
// Who speaks: me = 蝶, it = the one across from her, or the name somebody goes by in the dream's beats (beats.js): zhu, yin, qin.
// Three ways to say a thing: start() stops her and waits; road() goes along while she walks; bark() is thrown out in the middle of a fight.
import CSS from './talk.css';
import { labels } from './controller.js';
import { WASHED, TO } from './story.js';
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

// how fast the brush goes, by voice: the lamp chatters, the old man takes his time; and there are two swords, one fast, one slow
const PACE = { zhu: 0.045, yin: 0.085, qin: 0.065, fei: 0.026, chen: 0.12 };
const TURN = '<kbd>J</kbd> 往下　<kbd>Enter</kbd> 跳过',
  SKIP = '<kbd>Enter</kbd> 跳过',
  advance = (pad) => (pad?.guard ? pad.accept : pad?.J || 'J'),
  HELD = 0.35; // the blow that found the slip must not put it back as well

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
    this.turn.innerHTML = TURN;
    this.on = false;
    this.along = null; // the line that goes along with her
    this.barks = [];
    this.lows = []; // what others say to themselves
  }

  // foe: who stands across from her, if anybody does
  start(lines, foe) {
    this.hush();
    this.L = lines;
    this.foe = foe;
    this.i = -1;
    this.on = true;
    this.t = 0;
    // A short courtyard arrival can hand off to a line before its title fades.
    // Never let the old title return when that line is skipped.
    this.g.ui.card.classList.remove('on');
    this.bars.classList.add('on');
    this.prompts(false);
    this.turn.classList.add('on');
    this.g.ui.show(false);
    this.g.ui.tell(null);
    this.call(lines, true);
    this.facing((lines.find(([w]) => w !== 'me') || ['it'])[0], foe);
    this.next();
  }

  // some of them are only there while they are wanted: whoever has a line in it is told when it begins, and when it is over
  call(lines, yes) {
    const who = (this.g.beats && this.g.beats.who) || {};
    for (const n of new Set(lines.map(([w]) => w))) if (who[n] && who[n].ask) who[n].ask(yes);
  }

  // whoever goes by that name. Nobody there: the words still have a place, at her side
  who(name, foe) {
    const g = this.g;
    if (name === 'me') return g.player;
    return (name !== 'it' && g.beats && g.beats.who[name]) || foe || { x: g.player.x + 260, w: 30 };
  }

  // she answers whoever spoke last
  facing(who, foe) {
    if (who !== 'me') this.other = this.who(who, foe);
  }

  // beside the speaker, on the side away from the other; never out of the picture, and not across anybody's body if the other side is free
  place(e, who, foe, right) {
    const g = this.g,
      c = g.cam,
      sx = (x) => ((x - c.x) * c.zoom) / g.r.halfW / 2 + 0.5,
      q = this.who(who, foe),
      me = sx(g.player.x),
      X = Math.max(0.05, Math.min(0.95, sx(q.x))),
      off = who === 'me' ? 0.055 : q.gap || (q.w > 50 ? 0.14 : 0.085),
      left = (r) => (r ? Math.min(X + off, 0.975 - e.wide) : Math.max(X - off - e.wide, 0.025));
    if (right === undefined) {
      const d = me <= sx((this.other || q).x) ? 1 : -1,
        there = [me, X, ...(this.other ? [sx(this.other.x)] : []), ...(g.bossFoe ? [sx(g.bossFoe.x)] : [])],
        over = (r) => there.filter((u) => u > left(r) - 0.03 && u < left(r) + e.wide + 0.03).length;
      right = who === 'me' ? d < 0 : d > 0;
      if (over(right) > over(!right)) right = !right;
    }
    if (q.side) right = q.side > 0;
    e.style.top = q.top || (who === 'me' ? '21vh' : '13vh');
    e.style.left = left(right) * 100 + '%';
    return right;
  }

  line(who, s, foe, low) {
    const e = document.createElement('div'),
      other = who !== 'me' && who !== 'it';
    e.className = `ln ${other ? 'it ' : ''}${low ? 'low ' : ''}${who}${this.g.dream.look.pale || (this.g.env && this.g.env.ink > 0.5) ? ' dk' : ''}`;
    e.innerHTML = spans(s, PACE[who] || 0.06);
    this.facing(who, foe);
    this.box.append(e);
    e.wide = e.offsetWidth / innerWidth;
    e.right = this.place(e, who, foe);
    if (!low) this.g.sfx(who === 'me' ? 'say' : 'sayIt', s.length);
    return e;
  }

  drop(e) {
    if (!e) return;
    this.lows = this.lows.filter((q) => q.e !== e);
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
    this.full = [...s].length * (PACE[who] || 0.06) + 0.35;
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
    this.call(this.L, false);
    this.bars.classList.remove('on');
    this.turn.classList.remove('on');
    if (this.g.mode === 'play') this.g.ui.show(true);
  }

  // said in the middle of a fight; nobody waits for it
  bark(s, foe) {
    const e = this.line('it', s, foe);
    // The singer's greeting starts while the camera releases the stage.
    // Set the columns once in the gap the two actors leave, so the pan
    // cannot push him into his own line or make it jump from side to side.
    const g = this.g;
    if (g.dream.id === 'four' && foe && foe === g.bossFoe && !foe.k && s === foe.script?.p1) {
      e.style.fontSize = 'clamp(17px, min(3.9vh, 5.6vw), 42px)';
      e.style.top = innerWidth < 700 && innerHeight > 440 ? '14vh' : '6.5vh';
      e.wide = e.offsetWidth / innerWidth;
      const [hero] = g.cam.project(g.r, g.player.x, 0),
        [actor] = g.cam.project(g.r, foe.x, 0);
      if (Math.abs(actor - hero) > e.wide + 0.24)
        e.style.left = Math.max(0.025, Math.min(0.975 - e.wide, (actor + hero - e.wide) / 2)) * 100 + '%';
    }
    this.barks.push({ e, t: 0, life: 1.7 + [...s].length * 0.12 });
  }

  // a line that goes along with her: it stays beside whoever says it, while both of them move. -> how many seconds it takes to read
  road(who, s) {
    this.hush();
    this.along = { e: this.line(who, s), who };
    this.along.e.classList.add('road');
    this.prompts(true);
    this.turn.classList.add('on');
    return 1 + [...s].length * 0.13;
  }

  // what somebody says to himself: smaller, silent, beside him as he moves. It stays until it is given back to drop()
  low(who, s) {
    const e = this.line(who, s, null, true);
    this.lows.push({ e, who });
    return e;
  }

  // and is gone at once when something else matters more
  hush() {
    if (!this.along) return;
    this.drop(this.along.e);
    this.along = null;
    if (!this.on) this.turn.classList.remove('on');
  }

  clear() {
    this.box.innerHTML = '';
    this.barks = [];
    this.lows = [];
    this.cur = null;
    this.hush();
    if (this.on) this.end();
    this.close();
  }

  prompts(skipOnly) {
    this.pad = labels(this.g.input);
    const skip = this.pad ? '<kbd>' + this.pad.skip + '</kbd> 跳过' : SKIP;
    this.turn.innerHTML = skipOnly ? skip : this.pad ? '<kbd>' + advance(this.pad) + '</kbd> 往下　' + skip : TURN;
  }

  update(real) {
    if ((this.on || this.along) && this.pad !== labels(this.g.input)) this.prompts(!!this.along);
    if (this.on) {
      this.t += real;
      if (this.t > this.hold) this.next();
    }
    if (this.along) this.place(this.along.e, this.along.who, null, this.along.e.right);
    for (const q of this.lows) this.place(q.e, q.who, null, q.e.right);
    for (const q of this.barks)
      if ((q.t += real) > q.life) {
        this.drop(q.e);
        q.dead = 1;
      }
    this.barks = this.barks.filter((q) => !q.dead);
  }

  // an old slip. It is held up as soon as nobody is in the way; then everything stands still until she puts it back (J)
  slip(s) {
    this.readPad = labels(this.g.input);
    this.bam.innerHTML = `<div class="leaf">${strips(s)}</div><div class="put"><kbd>${advance(this.readPad)}</kbd> 收起</div>`;
    this.waits = !this.g.fast || this.g.slowTalk;
    this.reading = false;
  }

  // the world asks: is she reading?
  read(real) {
    if (this.reading) this.rt += real;
    else if (this.waits && this.g.free()) {
      this.waits = false;
      this.reading = true;
      this.rt = 0;
      this.bam.classList.add('on');
      this.box.classList.add('aside');
      this.turn.classList.add('aside');
    }
    if (this.reading && this.readPad !== labels(this.g.input)) {
      this.readPad = labels(this.g.input);
      this.bam.querySelector('.put kbd').textContent = advance(this.readPad);
    }
    return this.reading;
  }

  putBack(k) {
    if (this.rt < HELD || (k !== 'atk' && k !== 'ok')) return;
    this.close();
    this.g.player.holdLock = true; // and J still held down is no blow
    this.g.sfx('slip');
  }

  close() {
    this.waits = this.reading = false;
    this.bam.classList.remove('on');
    for (const e of [this.box, this.turn]) e.classList.remove('aside');
  }
}

// □□: two characters the water got at. Something was written there once; nobody can read it now
const wash = `<span class="wash">${[...TO].map((c) => `<i>${c}</i>`).join('')}</span>`;
export const strips = (s, no) =>
  (s || '|')
    .split('|')
    .map(
      (q) =>
        `<div class="strip${no ? ' no' : ''}">${q.replace(/[，。、：]/g, '<span class="pt">$&</span>').replace(WASHED, wash) || '　'}</div>`,
    )
    .join('');
