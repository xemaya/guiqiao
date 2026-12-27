// The films. The picture is one silent video, or a scene played live on the game's own screen (live/live.js);
// words, music and sounds are laid on it here, so they stay sharp and can be muted or skipped.
import { spans } from './talk.js';
import { Live, DARK } from './live/live.js';
import CSS from './film.css';
import { labels } from './controller.js';

export class Film {
  constructor(g) {
    this.g = g;
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    this.el = document.createElement('div');
    this.el.id = 'film';
    document.body.append(this.el);
    this.v = {};
    this.on = null;
    document.addEventListener('visibilitychange', () => {
      if (!this.on) return;
      if (document.hidden) {
        this.vid.pause();
        this.g.snd.clip(null);
      } else this.vid.play().catch(() => this.end());
    });
  }

  // a scene to be played live gets a stage, one at a time
  build(what) {
    this.strike();
    return (this.set = new Live(this.g, what));
  }

  strike() {
    if (this.set) this.set.free();
    this.set = null;
  }

  ready(id) {
    if (this.v[id] || this.g.fast) return this.v[id];
    const v = (this.v[id] = document.createElement('video'));
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = `assets/film/${id}.mp4`;
    v.load();
    return v;
  }

  // F: { caps: [[from, to, words, how]], music, cues: [[at, sound, how]], dark: [[from, to]] pale pictures, live: a scene that is ready }. done(skipped)
  play(id, F, done) {
    const g = this.g;
    if (g.fast && !g.slowTalk) {
      done();
      return;
    }
    const v = (this.vid = F.live || this.ready(id));
    this.on = id;
    this.F = F;
    this.done = done;
    this.caps = [];
    this.cue = 0;
    this.still = 0;
    this.lt = -1;
    this.hold = 0;
    this.key = 0;
    g.mode = 'film';
    g.ui.show(false);
    g.ui.tell(null);
    this.el.innerHTML = '';
    if (!F.live) this.el.append(v);
    this.el.classList.toggle('live', !!F.live);
    this.skip = document.createElement('div');
    this.skip.className = 'skip';
    this.skipDevice = undefined;
    this.el.append(this.skip);
    this.el.classList.add('on');
    if (F.music) g.snd.music(null);
    try {
      v.currentTime = 0;
    } catch {
      /* not loaded yet */
    }
    v.play().catch((e) => {
      if (e.name !== 'AbortError') this.end();
    });
  }

  press() {
    this.key = 2.6;
  }

  tick(real) {
    const v = this.vid,
      F = this.F;
    if (F.live) {
      this.g.pace.step(real);
      v.step(real);
    }
    const t = v.currentTime,
      g = this.g;
    if (t === this.lt && !document.hidden) {
      this.still += real;
      if (this.still > (t > 0 ? 9 : 14) || v.error) {
        this.end();
        return;
      }
    } else this.still = 0;
    this.lt = t;
    if (F.music) g.snd.clip(this.still > 0.25 ? null : F.music, t, undefined, !!F.live);
    for (const c of F.caps) {
      const live = t >= c[0] && t < c[1],
        q = this.caps.find((o) => o.c === c);
      if (live && !q) {
        const e = document.createElement('div'),
          n = [...c[2]].length;
        e.className = `cap ${c[3] || ''} ${this.white(c) ? 'dk' : ''}`;
        e.innerHTML = spans(c[2], Math.min(0.13, ((c[1] - c[0]) * 0.45) / n));
        if (c[3] === 'side') e.innerHTML = e.innerHTML.replace(/(<span[^>]*>，<\/span>)/, '$1<br>'); // a long line stands in two columns
        this.el.append(e);
        this.caps.push({ c, e });
      } else if (!live && q) {
        q.e.classList.add('out');
        setTimeout(() => q.e.remove(), 460);
        this.caps.splice(this.caps.indexOf(q), 1);
      }
    }
    while (F.cues && F.cues[this.cue] && t >= F.cues[this.cue][0]) {
      const [, n, a] = F.cues[this.cue++];
      g.sfx(n, a);
    }
    this.key -= real;
    const h = g.input.h;
    const key = labels(g.input)?.skip || 'Enter';
    if (this.skipDevice !== key) {
      this.skipDevice = key;
      this.skip.innerHTML = '<span>按住</span><kbd>' + key + '</kbd>跳过';
    }
    this.hold = h.ok || h.pause || g.input.pad.view ? this.hold + real : 0;
    this.skip.classList.toggle('on', this.key > 0 || this.hold > 0);
    this.skip.style.setProperty('--p', Math.min(100, this.hold / 0.007) + '%');
    if (this.hold > 0.7) this.end(true);
    else if (v.ended || (v.duration && t > v.duration - 0.06)) this.end();
  }

  white(c) {
    return (this.F.dark || []).some(([a, b]) => c[0] >= a && c[0] < b);
  }

  end(skipped = false) {
    if (!this.on) return;
    const d = this.done,
      id = this.on;
    this.on = null;
    this.vid.pause();
    if (this.F.music) this.g.snd.clip(null, 0, skipped && this.F.live ? 0.8 : 3.5);
    this.g.input.h = {};
    const V = this.g.ui;
    V.veil.style.background = this.F.live ? DARK : '#f8f3e8';
    V.fade(1, 0);
    this.el.classList.remove('on');
    this.el.innerHTML = '';
    delete this.v[id];
    if (this.F.live) this.strike();
    d(skipped);
  }
}
