// The painted films. The picture is one silent video; words, music and sounds are laid on it here, so they stay sharp and can be muted or skipped.
import { FILMS } from './story.js';
import { spans } from './talk.js';
const CSS = `
#film{position:fixed;inset:0;background:#05070b;display:none;overflow:hidden;color:#f8f3e6}#film.on{display:block}#film video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#film .cap{position:absolute;left:0;right:0;bottom:9.4vh;text-align:center;white-space:nowrap;font:400 clamp(24px,min(6.4vh,5.2vw),68px)/1.2 MSZ,"Kaiti SC",serif;letter-spacing:.14em;padding-left:.14em;text-shadow:0 0 2px #000c,0 1px 8px #000d,0 0 30px #000c;transition:opacity .45s,filter .45s}#film .cap.dk{color:#151114;text-shadow:0 0 8px #fffaf0,0 0 24px #fffaf0}#film .cap.side{left:auto;right:7vw;top:13vh;bottom:auto;writing-mode:vertical-rl;font-size:clamp(32px,8vh,86px);text-align:left;padding:0}#film .cap.mid{right:46%;font-size:clamp(20px,min(6.4vh,3.5vw),68px);top:39vh;bottom:auto}#film .cap.ctr{top:44vh;bottom:auto}#film .cap.out{opacity:0;filter:blur(6px)}
#film .cap span{display:inline-block;opacity:0;animation:wet .7s cubic-bezier(.2,.7,.2,1) forwards}
#film .skip{position:absolute;right:3.2vw;bottom:3vh;font:clamp(12px,1.8vh,17px) "Songti SC",serif;letter-spacing:.12em;opacity:0;transition:opacity .4s;text-shadow:0 1px 6px #000;padding:.4em .9em;border-radius:3px;background:linear-gradient(90deg,#f4efe24d var(--p,0%),#0007 var(--p,0%))}#film .skip.on{opacity:.9}#film kbd{font:600 .9em ui-monospace,monospace;border:1px solid #f4efe2aa;border-radius:4px;padding:.05em .5em;margin:0 .25em}`;
export class Film {
  constructor(g) { this.g = g; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); this.el = document.createElement('div'); this.el.id = 'film'; document.body.append(this.el); this.v = {}; this.on = null; document.addEventListener('visibilitychange', () => { if (!this.on) return; if (document.hidden) { this.vid.pause(); this.g.snd.clip(null); } else this.vid.play().catch(() => this.end()); }); }
  ready(id) { if (this.v[id] || this.g.fast) return this.v[id]; const v = (this.v[id] = document.createElement('video')); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = `assets/film/${id}.mp4`; v.load(); return v; }
  play(id, done) {
    const g = this.g; if (g.fast && !g.slowTalk) { done(); return; } const v = (this.vid = this.ready(id)), F = FILMS[id]; this.on = id; this.F = F; this.done = done; this.caps = []; this.cue = 0; this.still = 0; this.lt = -1; this.hold = 0; this.key = 0; g.mode = 'film'; g.ui.show(false); g.ui.tell(null); this.el.innerHTML = ''; this.el.append(v); this.skip = document.createElement('div'); this.skip.className = 'skip'; this.skip.innerHTML = '按住<kbd>Enter</kbd>跳过'; this.el.append(this.skip); this.el.classList.add('on'); if (F.music) g.snd.music(null);
    try { v.currentTime = 0; } catch { /* not loaded yet */ } v.play().catch((e) => { if (e.name !== 'AbortError') this.end(); });
  }
  press() { this.key = 2.6; }
  tick(real) {
    const v = this.vid, F = this.F, t = v.currentTime, g = this.g; if (t === this.lt && !document.hidden) { this.still += real; if (this.still > (t > 0 ? 9 : 14) || v.error) { this.end(); return; } } else this.still = 0; this.lt = t; if (F.music) g.snd.clip(this.still > 0.25 ? null : F.music, t);
    for (const c of F.caps) { const live = t >= c[0] && t < c[1], q = this.caps.find((o) => o.c === c); if (live && !q) { const e = document.createElement('div'), n = [...c[2]].length; e.className = `cap ${c[3] || ''} ${this.white(c) ? 'dk' : ''}`; e.innerHTML = spans(c[2], Math.min(0.13, (c[1] - c[0]) * 0.45 / n)); if (c[3] === 'side') e.innerHTML = e.innerHTML.replace(/(<span[^>]*>，<\/span>)/, '$1<br>'); // a long line stands in two columns
      this.el.append(e); this.caps.push({ c, e }); } else if (!live && q) { q.e.classList.add('out'); setTimeout(() => q.e.remove(), 460); this.caps.splice(this.caps.indexOf(q), 1); } }
    while (F.cues[this.cue] && t >= F.cues[this.cue][0]) { const [, n, a] = F.cues[this.cue++]; g.sfx(n, a); }
    this.key -= real; const h = g.input.h; this.hold = h.ok || h.pause || g.input.pad.ok ? this.hold + real : 0; this.skip.classList.toggle('on', this.key > 0 || this.hold > 0); this.skip.style.setProperty('--p', Math.min(100, this.hold / 0.007) + '%'); if (this.hold > 0.7 || v.ended || (v.duration && t > v.duration - 0.06)) this.end();
  }
  white(c) { return (this.F.dark || []).some(([a, b]) => c[0] >= a && c[0] < b); }
  end() { if (!this.on) return; const d = this.done, id = this.on; this.on = null; this.vid.pause(); if (this.F.music) this.g.snd.clip(null, 0, 3.5); this.g.input.h = {}; const V = this.g.ui; V.veil.style.background = '#f8f3e8'; V.fade(1, 0); this.el.classList.remove('on'); this.el.innerHTML = ''; delete this.v[id]; d(); }
}
