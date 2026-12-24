import { clamp, lerp, damp, smooth, hyp, rnd, E, sign, PI, TAU, inHull, segBox, wob, chance, hull, hash } from './util.js';
import { Renderer, CAM_Y } from './render.js';
import { M, STRIDE } from './batch.js';
import { Scenery, WATER } from './scenery.js';
import { Player, CYAN, AU, VER, T } from './player.js';
import { MOVES } from './moves.js';
import { Soldier, Lamp } from './foes.js';
import { Fall, Burst } from './hazards.js';
import { FX } from './fx.js';
import { shatter, centre } from './slice.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { fourSeasons, cloudSea, paperWorld, sleeperRoom, learnRoad } from './levels.js';
import { Learn } from './learn.js';
import { Actor } from './boss.js';
import { Dragon } from './dragon.js';
import { Self } from './self.js';
import { Words } from './words.js';
import { Talk, strips } from './talk.js';
import { Film } from './film.js';
import { hang } from './slips.js';
import { Bottle, shelf } from './yao.js';
import { CELADON } from './vial.js';
import { slipText, woke, LABEL } from './story.js';
import ART from './art.json' with { type: 'json' };
const MEM = { get(k = 'guiqiao.v1') { try { return localStorage.getItem(k); } catch { return null; } }, set(v, k = 'guiqiao.v1') { try { localStorage.setItem(k, v); } catch { /* private window: play on, just do not remember */ } } };
const PAINTINGS = [...Object.keys(ART).filter((n) => !/^room_[a-d]$/.test(n)), 'cast_hero', 'cast_foes', 'cast_boss', 'cast_kite'];
const SIP = { k: [['H'], '喝药'] };
const STEP = 1 / 120, HAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const WHITE = '#f8f3e8', BLACK = '#05070b';
const LEVELS = { four: fourSeasons, kun: cloudSea, paper: paperWorld, room: sleeperRoom, learn: learnRoad }, ORDER = ['four', 'kun', 'paper'], BOSS = { actor: Actor, dragon: Dragon, self: Self };

class Game {
  constructor() {
    this.canvas = document.getElementById('c'); this.r = new Renderer(this.canvas); this.ui = new UI(this); if (!this.r.gl) { this.ui.title.innerHTML = '<p>这台浏览器没有 WebGL2，画面打不开。</p>'; return; }
    this.book = { slips: 0, runs: 0, seen: {}, last: null, ...JSON.parse(MEM.get('guiqiao.book') || '{}') }; this.snd = new Sound(); this.fx = new FX(this); this.words = new Words(this); this.talk = new Talk(this); this.film = new Film(this); this.tries = 0; this.naps = 0; this.input = new Input((k, w) => this.key(k, w)); this.player = new Player(this); this.cam = { x: 0, y: CAM_Y, zoom: 1, roll: 0, vx: 0, sx: 0, sy: 0, tz: 1 };
    this.t = 0; this.acc = 0; this.freeze = 0; this.slow = 0; this.sh = 0; this.foes = []; this.shots = []; this.waves = []; this.haz = []; this.stat = {}; this.mode = 'boot'; this.seq = null; this.v = { flash: 0, ab: 0, hurt: 0, sat: 1, dark: 0, ink: 0, paper: 0 }; addEventListener('resize', () => this.r.resize());
    this.save = JSON.parse(MEM.get() || '{}'); this.boot();
  }
  async boot() {
    this.ui.title.innerHTML = '<p>研墨…</p>'; const url = (n) => `assets/art/${n}.webp`; const font = document.fonts ? document.fonts.load('40px MSZ', '间蝶归鞘断').catch(() => {}) : null;
    const first = PAINTINGS.filter((n) => !/kun|peng|cloud|dawn|paper|room|boss|kite/.test(n)); await this.r.load(first, url, (p) => { this.ui.title.innerHTML = `<p>研墨… ${Math.round(p * 100)}</p>`; }); await font; this.load('four'); this.toTitle(); this.loop(performance.now()); this.r.load(PAINTINGS, url);
  }
  // ---- scenes
  load(id, at, hold) { // lose: each door has kept one of her colours
    this.ui.pops.innerHTML = ''; this.talk.clear(); this.words.load(id); this.pro = this.exit = this.dying = null; this.wind = 1; this.grab = false; this.v.paper = 0; this.player.hide = false; this.r.lose = id === 'kun' ? [1, 0] : id === 'paper' ? [1, 1] : [0, 0]; const lv = (this.level = LEVELS[id]()); this.scn = new Scenery(lv); this.fx.clear(); this.foes = lv.lamps.map(([x, y]) => new Lamp(this, { x, y })).concat(hang(this, id), shelf(this, id)); this.shots = []; this.waves = []; this.haz = []; this.arena = null; this.bossFoe = null; this.seq = null; this.hintNow = null; this.cam.look = null; this.later = []; this.ui.bossBar(null); this.groups = lv.groups.map((g) => ({ ...g, st: 'wait' }));
    const s = at || { x: lv.start[0], y: lv.start[1] }; for (const g of this.groups) if (g.at < s.x - 100) g.st = 'done'; this.player.reset(s.x, s.y); this.check = { ...s }; Object.assign(this.cam, { x: s.x + 200, y: CAM_Y, zoom: 1, roll: 0, vx: 0 }); this.stat = { t: 0, kills: 0, hurt: 0, silent: 0, best: 0, hulls: 0, deaths: this.stat.deaths || 0 }; this.combo = 0; this.comboT = 0; this.ui.lesson(null); this.ui.press(null); this.lesson = id === 'learn' ? new Learn(this, hold) : null;
  }
  toTitle() {
    this.mode = 'title'; if (!this.book.seen.xu) this.film.ready('xu'); this.ui.show(false); this.player.ctl = false; const m = this.ui.title; m.style.opacity = 1; m.innerHTML = `<section><h1>间蝶<em>归鞘</em></h1><div class="menu">${this.save.id ? '<button data-a="go">续梦</button>' : ''}<button data-a="new">入梦</button>${this.save.learnt ? '<button data-a="learn">学步</button>' : ''}${['', '鲲鹏', '庄周'].map((n, i) => (n && (this.save.reach || 0) >= i ? `<button data-a="${i}">第${HAN[i + 1]}梦 ${n}</button>` : '')).join('')}${this.book.slips || this.book.seen.xu ? '<i style="flex-basis:100%"></i>' : ''}${this.book.slips ? '<button data-a="slips">旧简</button>' : ''}${this.book.seen.xu ? '<button data-a="xu">序</button>' : ''}</div><p style="opacity:.8"><kbd>A</kbd><kbd>D</kbd> 走　<kbd>W</kbd> 跳　<kbd>J</kbd> 斩与格　<kbd>K</kbd> 穿　<kbd>L</kbd> 归鞘　<kbd>H</kbd> 喝药</p></section>`;
    this.menu([...m.querySelectorAll('button')], (a) => this.begin(a)); this.snd.music('title');
  }
  menu(btns, act) { this.btns = btns; this.sel = 0; const mark = () => btns.forEach((b, i) => b.classList.toggle('sel', i === this.sel)); this.mark = mark; btns.forEach((b, i) => { b.onmouseenter = () => { this.sel = i; mark(); }; b.onclick = () => { this.snd.unlock(); this.btns = null; act(b.dataset.a); }; }); mark(); }
  async all() { if (PAINTINGS.some((n) => !this.r.tex[n])) { this.ui.title.innerHTML = '<p>研墨…</p>'; this.ui.title.style.opacity = 1; await this.r.load(PAINTINGS, (n) => `assets/art/${n}.webp`); } }
  keep() { MEM.set(JSON.stringify(this.book), 'guiqiao.book'); }
  begin(a) {
    this.snd.unlock(); if (a === 'slips') { this.rack(); return; } this.sfx('sheath'); const film = a === 'xu' || (a === 'new' && !this.book.seen.xu && !this.fast); this.ui.veil.style.background = film || a !== 'new' ? BLACK : WHITE; this.ui.fade(1, 500);
    setTimeout(async () => { if (!film) { await this.all(); this.start(a); return; } this.film.play('xu', async () => { this.book.seen.xu = 1; this.keep(); if (a === 'xu') { this.load('four'); this.toTitle(); this.ui.fade(0, 1600); } else { await this.all(); this.start(a); } }); }, this.fast ? 0 : 560);
  }
  start(a) {
    const old = this.save, s = a === 'go' && old.id ? old : +a ? { id: ORDER[+a], fresh: 1, wings: 3 + +a } : a === 'learn' || !old.learnt ? { id: 'learn', fresh: 1 } : null, pro = a === 'new' && !this.fast; this.stat = {}; this.sum = s && !s.fresh ? s.sum : null; this.player.maxWings = (s && s.wings) || T.wings; const id = (s && s.id) || 'four'; this.load(id, s && !s.fresh ? { x: s.x, y: s.y || 0 } : pro ? { x: this.opens(id), y: 0 } : null, pro); if (s && !s.fresh && s.stat) Object.assign(this.stat, s.stat);
    if (!s || s.fresh) this.save = { ...(a === 'learn' ? old : {}), reach: old.reach || 0, learnt: old.learnt }; this.ui.title.style.opacity = 0; this.ui.title.innerHTML = ''; this.mode = 'play'; this.player.ctl = true; if (pro) { this.pro = { t: 0, st: 0, x: this.player.x }; this.v.paper = 1; this.player.hide = true; this.player.ctl = false; this.ui.show(false); this.snd.music(null); this.ui.fade(0, 1500); return; } this.ui.show(true); this.ui.fade(0, 1200); if (!s || s.fresh) this.ui.chapter(this.level.name, this.level.sub); this.snd.music(this.lesson ? 'four' : this.level.id);
  }
  opens(id) { return id === 'learn' ? -390 : -330; }
  // a white page, a drop of ink, and she stands up out of it. The colours come as she walks
  dawn(dt) {
    const q = this.pro, p = this.player; q.t += dt; if (q.st === 0 && q.t > 1.7) { q.st = 1; q.y = 640; q.v = 0; }
    if (q.st === 1) { q.v += 2400 * dt; q.y -= q.v * dt; if (q.y < p.y + 26) { q.st = 2; q.t = 0; p.hide = false; this.sfx('splash'); this.shake(9); this.fx.ink(p.x, 40, 40, 620); this.fx.ink(p.x, 14, 26, 300); this.fx.dust(p.x, 4, 14, -1, [0.02, 0.02, 0.03, 0.8]); this.fx.dust(p.x, 4, 14, 1, [0.02, 0.02, 0.03, 0.8]); p.rig.fresh = true; p.rig.play('down', [[0.12, 'down', { sy: 0.2, sx: 1.7 }, { sy: 0.8, sx: 1.15 }], [0.95, 'down', { sy: 0.8, sx: 1.15 }, {}], [0.4, 'land', { sy: 0.96 }, {}], [0.2, 'idle', {}, {}]]); } }
    if (q.st === 2 && q.t > 1.75) { q.st = 3; q.t = 0; p.ctl = true; } if (q.st === 3) { this.hintNow = p.x < q.x + 60 && q.t > 0.5 ? { k: [['D']] } : null; this.v.paper = Math.min(this.v.paper, 1 - clamp((p.x - q.x - 20) / 820)); if (this.v.paper < 0.004) { this.v.paper = 0; this.pro = null; this.hintNow = null; this.ui.show(true); this.ui.chapter(this.level.name, this.level.sub); this.snd.music(this.lesson ? 'four' : this.level.id); if (this.lesson) this.lesson.next(); } }
  }
  readSlip(i) { this.book.slips |= 1 << i; this.keep(); this.talk.slip(slipText(i, this.book.last)); }
  rack() { const s = this.ui.stat; this.sfx('slip'); this.ui.title.style.opacity = 0; s.classList.add('on'); s.innerHTML = `<section><h2>旧简</h2><div class="rack">${Array.from({ length: 9 }, (_, i) => `<div>${this.book.slips & (1 << i) ? strips(slipText(i, this.book.last)) : strips('', 1)}</div>`).join('')}</div><div class="menu" style="display:grid;justify-items:center"><button data-a="t">放回去</button></div></section>`; this.menu([...s.querySelectorAll('button')], () => { s.classList.remove('on'); this.toTitle(); }); }
  learnt() { this.save.learnt = 1; MEM.set(JSON.stringify(this.save)); this.player.ctl = false; this.ui.veil.style.background = BLACK; this.ui.fade(1, 1100); this.after(1.2, () => { this.load('four'); this.player.ctl = true; this.ui.fade(0, 1400); this.ui.chapter(this.level.name, this.level.sub); }); }
  teach(ev, d) { if (this.lesson) this.lesson.on(ev, d); }
  store() { const i = ORDER.indexOf(this.level.id); this.save = { id: this.level.id, x: this.check.x, y: this.check.y, wings: this.player.maxWings, reach: Math.max(i, this.save.reach || 0), learnt: 1, sum: this.sum, stat: this.stat }; MEM.set(JSON.stringify(this.save)); }
  key(k, w) {
    this.snd.unlock(); if (k === 'mute') { this.snd.toggle(); return; } if (this.mode === 'film') { if (k !== 'blur' && k !== 'u') this.film.press(); return; }
    if (this.btns) { if (k === 'u' || k === 'l') this.sel = (this.sel + this.btns.length - 1) % this.btns.length; if (k === 'd' || k === 'r') this.sel = (this.sel + 1) % this.btns.length; this.mark(); if (k === 'ok' || k === 'atk' || (k === 'jump' && w !== 'u')) this.btns[this.sel].click(); return; }
    if (k === 'pause' || (k === 'blur' && this.mode === 'play' && !this.fast)) { if (this.mode === 'play' && (k !== 'blur' || !this.seq)) this.pause(); return; } if (this.mode !== 'play' || k === 'blur') return; if (this.talk.on) { if (['jump', 'atk', 'dash', 'sheath', 'ok'].includes(k)) this.talk.press(k); return; } if (this.dying) { if (this.dying.t > 1.2) this.dying.t = 99; return; } if (this.bossFoe && this.bossFoe.mk) { if (k !== 'jump' && k !== 'u') this.grab = true; return; } if (this.lesson && this.lesson.key(k, w)) return; if (k === 'jump' && this.seq) return; if (['jump', 'atk', 'dash', 'sheath', 'drink'].includes(k)) this.player.press(k);
  }
  pause() { this.mode = 'pause'; this.snd.duck(true); const s = this.ui.stat; s.classList.add('on'); s.innerHTML = `<section><h2>歇</h2><div class="menu" style="margin-top:5vh;display:grid;gap:.8em;justify-items:center"><button data-a="r">继续</button>${this.lesson ? '<button data-a="s">跳过学步</button>' : '<button data-a="c">回到上一处白纸</button>'}<button data-a="t">回到开头</button></div></section>`; this.menu([...s.querySelectorAll('button')], (a) => { s.classList.remove('on'); this.snd.duck(false); this.mode = 'play'; if (a === 'c') this.revive(); if (a === 's') this.learnt(); if (a === 't') { this.load('four'); this.toTitle(); } }); }
  // ---- services for actors
  sfx(n, v) { this.snd.play(n, v); }
  bounds() { return this.arena ? this.arena.lock : [this.level.x0, this.level.x1]; }
  targets(all) { return this.foes.filter((e) => !e.gone && !e.over && (e.lamp ? e.aim : !e.hidden) && Math.abs(e.x - this.player.x) < 900); }
  stop(t) { this.freeze = Math.max(this.freeze, t); }
  shake(a, kx = 0, ky = 0) { this.sh = Math.min(26, Math.max(this.sh, a)); this.cam.sx += kx; this.cam.sy += ky; }
  flashHurt() { this.v.hurt = 1; this.v.ab = Math.max(this.v.ab, 0.8); }
  token(e) { const a = this.foes.filter((f) => !f.lamp && !f.gone && f.awake && f.rig && !f.boss); if (e.st === 'wind' || e.st === 'hit') return true; const busy = a.filter((f) => f !== e && (f.st === 'wind' || f.st === 'hit')).length; const near = a.filter((f) => f.st === 'fight').sort((p, q) => Math.abs(p.x - this.player.x) + p.cool * 60 - Math.abs(q.x - this.player.x) - q.cool * 60); const i = near.indexOf(e); e.slot = Math.max(0, i - 1); return busy + i < 2; }
  alarm(from) { for (const f of this.foes) if (!f.lamp && !f.gone && !f.boss && !f.awake && Math.abs(f.x - from.x) < 620) f.wake(f === from ? 0 : 0.18 + rnd(0.3)); }
  stealthHit(e) { this.fx.ring(e.x, e.cy, 90, CYAN, 1.6, 0.3); }
  onDash(p) { this.sfx('dash', p.dashN); this.v.ab = Math.max(this.v.ab, 0.35); this.cam.sx -= p.d[0] * 10; this.cam.sy -= p.d[1] * 10; }
  onSeam(p) { const nw = p.seams[p.seams.length - 1]; if (nw && this.bossFoe && this.bossFoe.crossed) this.bossFoe.crossed(nw); this.sfx('seam', p.seams.length); if (p.hull() && !p.nHull) { p.nHull = true; this.sfx('hull'); this.v.flash = 0.12; } }
  perfect(p, src) { this.teach('pass'); this.slow = T.perfect; this.sfx('perfect'); this.v.ab = 1; this.fx.ring(p.x, p.cy, 170, AU, 2.6, 0.45); this.fx.petals(p.x, p.cy, 14, AU, 480, 1.4); this.popAt(p.x, p.cy + 120, '无厚', { size: 9, color: '#ffe9b8', glow: '0 0 24px #ffb84d, 0 0 4px #7a4300', life: 620 }); if (src && src.onFoiled) src.onFoiled(); }
  popAt(x, y, s, o) { const r = this.r, c = this.cam; this.ui.pop(clamp(((x - c.x) * c.zoom) / r.halfW / 2 + 0.5, 0.1, 0.9), clamp(0.5 - ((y - c.y) * c.zoom) / r.halfH / 2, 0.12, 0.8), s, o); }
  shoot(x, y, a, v, dmg, from) { this.shots.push({ x, y, a, v, dmg, from, t: 0 }); }
  fall(x, wait, dmg, from) { const [a, b] = this.bounds(); x = clamp(x, a + 20, b - 20); const y = this.level.floorAt(x, this.player.y + 60); if (y !== null) this.haz.push(new Fall(x, y, wait, dmg, from)); }
  burstUp(x, y, dmg, h, w, wait) { const [a, b] = this.bounds(); if (x > a && x < b) this.haz.push(new Burst(x, y, dmg, h, w, wait)); }
  wave(x, y, dir, dmg, life = 0.8) { this.waves.push({ x, y, dir, dmg, life, t: 0, x0: x }); }
  cutProps() {}
  // ---- 归鞘
  sheath() {
    const p = this.player, S = p.seams, H = p.hull(), hits = []; p.to('sheath'); p.rig.play('sheath', MOVES.sheath); p.rig.hot = 1.5;
    for (const e of this.foes) { if (e.gone || e.lamp || e.hidden || e.over) continue; const L = []; let gold = 0; for (const s of S) if (s.hits.has(e) || segBox(s.a[0], s.a[1], s.b[0], s.b[1], e.x - e.w, e.y, e.x + e.w, e.y + e.h)) { L.push(s); if (s.gold) gold++; } const ins = H && (inHull(H, e.x, e.cy, 20) || L.length > 0); if (L.length || ins) hits.push({ e, L, ins, gold }); }
    const n = S.length, gap = Math.min(0.045, 0.15 / n), big = n >= 3 || hits.length >= 2 || (!!H && hits.length > 0); this.seq = { t: 0, S: S.slice(), H, hits, n, gap, big, click: (big ? 0.19 : 0.12) + n * gap, hold: big ? 0.13 : 0.05, done: false }; p.seams = []; p.nHull = false; this.sfx('sheath'); this.slow = 0;
  }
  seqStep(real) {
    const q = this.seq, p = this.player; q.t += real; p.t += real; p.rig.update(real, p.x, p.y, p.f, 'sh1'); p.inv = 0.25; const k = q.t; for (let i = 0; i < q.n; i++) if (!q.S[i].lit && k > 0.05 + i * q.gap) { q.S[i].lit = true; this.sfx('stroke', i); }
    this.v.ink = q.big ? clamp(k / 0.13) : 0; this.v.sat = q.big ? 1 : 1 - 0.7 * clamp(k / 0.08); this.v.dark = q.big ? 0 : 0.35 * clamp(k / 0.08); this.cam.tz = q.big ? 1.1 : 1.05;
    if (!q.done && k >= q.click) {
      q.done = true; p.rig.play('click', MOVES.click); this.sfx('click', q.hits.length); this.freeze = 0; this.v.flash = q.big ? 0.5 : 0.25; this.shake(q.big ? 14 : 6); p.rig.squash(-3); let kills = 0, silent = q.hits.length > 0;
      for (const h of q.hits) { const asleep = !h.e.awake; const a = h.L.map((s) => [h.e.x + rnd(-6, 6), h.e.cy + rnd(-26, 26), Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) + rnd(-0.14, 0.14)]); if (h.ins && a.length < 2) a.push([h.e.x, h.e.cy + rnd(-20, 20), rnd(-0.9, 0.9)], [h.e.x, h.e.cy + rnd(-30, 30), rnd(1, 2)]); if (h.e.onCut(Math.max(1, h.L.length), a, h.ins, h.gold)) { kills++; if (!asleep) silent = false; } else silent = false; }
      for (const s of q.S) { const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]); if (!s.free) this.fx.fly(m[0], m[1], { to: () => [p.x, p.cy], life: 3, size: 15, done: () => p.gain(1) }); for (let i = 0; i < 3; i++) this.fx.spark(lerp(s.a[0], s.b[0], rnd()), lerp(s.a[1], s.b[1], rnd()), a + (chance(0.5) ? 0 : PI), 4, s.gold ? AU : [0.5, 0.95, 1, 1], 900, 0.3); }
      const others = this.foes.filter((f) => !f.gone && !f.lamp && !f.awake && hits(q, f)); if (others.length) this.alarm(others[0]); else if (kills) { const w = this.foes.find((f) => !f.gone && !f.lamp && !f.awake && !f.boss && Math.abs(f.x - p.x) < 560); if (w) this.alarm(w); }
      this.teach('sheath', { kills, hull: !!q.H }); this.stat.best = Math.max(this.stat.best, kills); if (q.H && q.hits.length) this.stat.hulls++; if (kills) p.hp = Math.min(p.maxHp, p.hp + kills * (q.H ? 6 : 3)); const ink = q.big ? '#0b0a0c' : '#f6f1e4', gl = q.big ? 'none' : '0 0 18px #000a';
      if (kills >= 2 && silent) { this.stat.silent++; this.ui.pop(0.5, 0.25, '无声', { size: 21, color: ink, life: 1100, ls: '.3em' }); this.ui.pop(0.5, 0.42, HAN[Math.min(kills, 10)] + '断', { size: 8, color: '#b3201a', life: 1000 }); } else if (kills >= 2) this.ui.pop(0.5, 0.27, HAN[Math.min(kills, 10)] + '断', { size: 20, color: ink, life: 1000 }); else if (q.big && kills) this.ui.pop(0.5, 0.27, '断', { size: 20, color: ink, life: 900 }); else if (kills) this.popAt(p.x, p.cy + 150, '断', { size: 9, color: '#f6f1e4', glow: '0 0 18px #000c', life: 600 });
    }
    if (k > q.click + q.hold) { const u = clamp((k - q.click - q.hold) / (q.big ? 0.16 : 0.1)); this.v.ink = q.big ? 1 - u : 0; this.v.sat = lerp(q.big ? 1 : 0.3, 1, u); this.v.dark *= 1 - u; if (u >= 1) { this.seq = null; this.v.ink = 0; this.v.sat = 1; this.v.dark = 0; this.cam.tz = 1; this.slow = q.hits.length ? 0.16 : 0; p.to(p.ground ? 'idle' : 'air'); p.rig.play('draw', MOVES.draw); p.hang = 0.34; p.vy = 0; } }
  }
  slay(e, lines, dir, pw = 1, clean = false) {
    this.stat.kills++; this.combo++; this.comboT = 2.6; e.repaint && e.repaint(); const v = e.own.copy(0, e.own.n), P = shatter(v, lines, 8), hot = clean ? [0.6, 0.95, 1, 1] : [1, 0.72, 0.4, 1]; this.sfx(clean ? 'split' : 'kill');
    for (const q of P) { const [ox, oy] = centre(q.v); let y0 = 1e9; for (let i = 1; i < q.v.length; i += STRIDE * 5) y0 = Math.min(y0, q.v[i]); this.fx.shed(q.v, { ox, oy, half: Math.min(26, Math.max(6, (oy - y0) * 0.5)), wait: clean ? 0.03 : 0, hold: clean ? 0.2 : 0.02, slide: [q.sx * (clean ? 46 : 200), q.sy * (clean ? 46 : 200)], vx: q.sx * 190 * pw + dir * rnd(60, 230) * pw + e.vx * 0.2, vy: q.sy * 150 * pw + rnd(120, 380) * pw, vr: rnd(-3.4, 3.4) * pw + dir * -1.2, life: rnd(1.3, 1.9) }); }
    this.fx.petals(e.x, e.cy, e.d && e.i ? 5 : clean ? 16 : 22, [[1, 0.35, 0.08, 1], [1, 0.62, 0.2, 1], [0.8, 0.05, 0.04, 1]], 520, 0.5); this.fx.burst(e.rig ? e.rig.j.head[0] : e.x, e.rig ? e.rig.j.head[1] : e.cy, 105, [1, 0.45, 0.12, 1], e.d ? 0.2 : 0.65, 0.2); for (let i = 0; i < (e.d ? 1 : 4); i++) this.fx.fly(e.x + rnd(-20, 20), e.cy + rnd(-30, 40), { c: [1, 0.5, 0.18, 1], life: rnd(1.2, 2.6) }); for (const [x, y, a] of clean ? lines.slice(0, e.d ? 1 : 3) : []) this.fx.spark(x, y, a, 6, hot, 1000, 0.15);
    if (!clean) { this.player.gain(1); this.stop(0.07); }
  }
  // ---- falling, dying, waking again
  fell() { const p = this.player; if (p.dead) return; this.sfx('splash'); this.fx.petals(p.x, (this.level.water || WATER) + 10, 16, [0.7, 0.9, 1, 1], 500, 0.3); this.fx.ring(p.x, WATER, 120, [0.7, 0.95, 1, 1], 1.4, 0.5, 0.25); if (!this.god) p.hp -= 12; if (p.hp <= 0) { p.hp = 0; p.y = this.level.deep + 5; p.die(); return; } const k = { hp: p.hp, wings: p.wings }; p.reset(p.safeX, p.safeY); p.hp = k.hp; p.inv = 1.2; this.flashHurt(); }
  onDeath() { this.stat.deaths++; if (this.bossFoe) this.tries++; this.slow = 1.1; this.sfx('die'); this.snd.duck(true); this.talk.clear(); if (this.fast) { setTimeout(() => this.revive(), 2); return; } this.ui.veil.style.background = BLACK; this.dying = { t: 0, st: 0, d: this.bossFoe && this.tries < 3 ? 1.9 : this.tries > 4 ? 0.6 : 1.1 }; }
  // between two dreams there is a room, for a breath: he stirs, and goes under again
  sink(real) { const q = this.dying; q.t += real; if (q.st === 0 && q.t > 0.95) { q.st = 1; this.ui.fade(1, 480); } if (q.st === 1 && q.t > 1.45) { q.st = 2; this.ui.nap(this.naps++); this.sfx('breath'); } if (q.st === 2 && q.t > 1.45 + q.d) { const long = q.d > 1.5; this.ui.nap(null); this.dying = null; this.revive(); this.snd.duck(false); if (this.naps < 4 || long) this.ui.pop(0.5, 0.42, '又醒了一个', { size: 8, color: '#f6f1e4', life: 1900, ls: '.3em', glow: '0 0 20px #000' }); this.ui.fade(0, 800); } }
  // ---- 药
  drank(p) { this.fx.ring(p.x, p.cy, 130, CELADON, 2, 0.5); this.fx.petals(p.x, p.cy, 12, CELADON, 260, 0.9); for (let i = 0; i < 4; i++) this.fx.fly(p.x + rnd(-24, 24), p.y + rnd(20, 90), { vy: rnd(120, 320), size: rnd(10, 16), life: 1.1, c: CELADON }); if (!this.book.drunk) this.ui.pop(0.5, 0.3, LABEL, { size: 5.4, color: '#f6f1e4', life: 2300, ls: '.2em', glow: '0 0 18px #000c, 0 1px 4px #000' }); this.book.drunk = (this.book.drunk || 0) + 1; this.keep(); }
  brew() { const p = this.player, [a, b] = this.bounds(), B = this.bossFoe, s = B && B.x > p.x ? -1 : 1, x = clamp(p.x + s * 190, a + 140, b - 140); this.foes.push(new Bottle(this, x, this.level.floorAt(x, 60) || 0, 800)); } // something is still on her side: every time a boss changes, one comes down
  revive() { this.player.flaskMax = T.flask + (this.bossFoe ? Math.min(2, this.tries) : 0); const d = this.stat.deaths; this.load(this.level.id, this.check); this.stat.deaths = d; this.player.ctl = true; }
  // ---- who is on stage
  spawn(o, awake) { const e = this.make(o); this.foes.push(e); if (awake) { e.wake(0.1); this.fx.ink(e.x, e.y + 70, 9, 260); this.fx.petals(e.x, e.y + 80, 8, [1, 0.4, 0.1, 1], 300, 0.6); } return e; }
  make(o) { return new Soldier(this, { ...o, kind: o.k, y: o.y || 0 }); }
  direct(dt) {
    const p = this.player, lv = this.level; for (const g of this.groups) {
      if (g.st === 'wait') { if (g.foes && p.x > g.at - 900) { g.st = 'on'; g.live = g.foes.map((o) => this.spawn(o)); } if (g.waves && p.x > g.at) { g.st = 'on'; g.w = 0; this.arena = { lock: g.lock, t: 0 }; this.sfx('gong'); g.live = g.waves[0].map((o) => this.spawn(o, true)); } }
      else if (g.st === 'on' && g.live.every((e) => e.gone)) { if (g.waves && ++g.w < g.waves.length) g.live = g.waves[g.w].map((o) => this.spawn(o, true)); else { g.st = 'done'; if (g.waves) { this.arena = null; this.sfx('open'); this.slow = Math.max(this.slow, 0.5); } if (p.x < lv.end - 200 && !p.dead) { if (p.flask < p.flaskMax && !this.lesson) { p.flask++; this.sfx('yao'); this.ui.gotFlask(); } this.check = { x: clamp(p.safeX, g.lock ? g.lock[0] + 80 : -1e9, 1e9), y: p.safeY }; this.store(); } } }
    }
    if (this.arena) this.arena.t += dt; const B = lv.boss; if (B && !this.bossFoe && p.x > B.at && !p.dead && !this.arena) { for (const f of this.foes) if (!f.gone && !f.lamp) { f.gone = true; this.fx.ink(f.x, f.y + 70, 9, 260); } for (const g of this.groups) g.st = 'done'; this.film.ready('abc'[ORDER.indexOf(this.level.id)]); /* it has the whole fight to arrive */ this.bossFoe = new BOSS[B.kind](this, { ...B, y: B.y || 0 }); if (this.tried !== B.kind) { this.tried = B.kind; this.tries = 0; } this.bossFoe.hp *= 1 - Math.min(0.4, this.tries * 0.08); this.bossFoe.maxHp = this.bossFoe.hp; p.flaskMax = T.flask + Math.min(2, this.tries); p.flask = p.flaskMax; this.foes.push(this.bossFoe); // the same dream wears thinner every time you wake from it
    if (B.lock) this.arena = { lock: B.lock, t: 0 }; this.check = { x: B.at - 60, y: B.py || 0 }; this.store(); this.snd.music(B.cue || 'boss'); }
    const bf = this.bossFoe; if (bf) { if (bf.season !== undefined) this.scn.force = damp(this.scn.force === undefined ? this.scn.s : this.scn.force, bf.season, 2.2, dt); this.ui.bossBar(bf.over || bf.st === 'intro' ? null : bf.say, bf.hp / bf.maxHp); }
    if (this.exit) { this.exit.t += dt; if (p.x > this.exit.x) { const f = this.exit.f; this.exit = null; this.hintNow = null; f(); } else if (this.exit.t > 2.6) this.hintNow = { k: [['D'], '往前走'] }; }
    let h = this.hintNow; if (!h && !this.lesson && p.hp < 46 && p.hp > 0 && p.flask > 0 && (this.book.drunk || 0) < 4 && p.st !== 'drink' && p.heal <= 0) h = SIP; if (!h && !bf && this.mode === 'play' && !p.dead) for (const q of lv.hints) if (p.x > q.x && p.x < q.to) h = q; this.ui.tell(h);
  }
  cleared(foe, how) { this.arena = null; this.ui.bossBar(null); const p = this.player; this.snd.music('calm'); this.after(1.1, () => { this.fx.fly(this.bossFoe.x, this.bossFoe.cy, { to: () => [p.x, p.cy], life: 6, size: 22, done: () => { p.maxWings++; p.gain(1); this.sfx('perfect'); this.fx.ring(p.x, p.cy, 150, CYAN, 2, 0.6); this.ui.pop(0.5, 0.3, '又添一蝶', { size: 8, color: '#f6f1e4', life: 1800, ls: '.3em', glow: '0 0 20px #000a' }); } }); }); if (how === 'walk' && !this.fast) this.exit = { t: 0, x: this.level.x1 - 150, f: () => this.nextDream() }; else this.after(how ? 5.2 : 4.4, () => this.nextDream()); }
  nextDream() {
    const i = ORDER.indexOf(this.level.id), id = ORDER[i + 1]; this.player.ctl = false; if (!id) { this.ending(); return; } const w = this.player.maxWings; this.film.ready(i ? 'b' : 'a'); this.ui.veil.style.background = BLACK; this.ui.fade(1, 1300);
    this.after(1.5, () => { this.total(this.stat); this.film.play(i ? 'b' : 'a', () => { this.mode = 'play'; this.load(id); this.player.maxWings = this.player.wings = w; this.store(); this.player.ctl = true; this.ui.show(true); this.ui.fade(0, 1900); this.ui.chapter(this.level.name, this.level.sub); this.snd.music(this.level.id); }); });
  }
  total(s) { const T = (this.sum = this.sum || {}); for (const k of ['t', 'kills', 'hurt', 'silent', 'hulls', 'deaths']) T[k] = (T[k] || 0) + (s[k] || 0); T.best = Math.max(T.best || 0, s.best || 0); }
  // ---- the last page: morning, a man at a window, and the keys move the butterfly. Nothing is explained here
  ending() {
    this.total(this.stat); this.stat.deaths = 0; this.book.last = { kills: this.sum.kills, best: this.sum.best }; this.book.runs++; this.keep(); this.save = { reach: 2, learnt: 1, sum: this.sum, done: 1 }; MEM.set(JSON.stringify(this.save)); this.film.ready('c'); this.ui.veil.style.background = BLACK; this.ui.fade(1, 1500); this.ui.show(false); this.snd.music(null);
    this.after(1.8, () => this.film.play('c', () => { this.load('room'); this.player.ctl = false; this.mode = 'end'; this.snd.duck(false); this.end = { x: -36, y: -34, vx: 0, vy: 0, t: 0, sit: 2, ph: 0, idle: 0, bird: 2 }; this.ui.fade(0, 2400); }));
  }
  endStep(dt) {
    const q = this.end, I = this.input; q.t += dt; q.ph += dt * (q.sit > 0.1 ? 1.6 : 13); let ax = I.x, ay = I.y || (I.jump ? 1 : 0); if (q.out) { ax = q.out[0]; ay = q.out[1]; } if ((q.bird -= dt) < 0) { q.bird = rnd(3, 7); this.sfx('bird'); } if (ax || ay) { q.idle = 0; if (q.sit > 0) { q.sit = 0; q.vy = 130; this.sfx('flap'); } } else q.idle += dt; if (q.idle > 16 && !q.out) q.out = [0.8, 0.7];
    const land = [[-36, -34], [0, 236], [285, -26], [-270, 6]].find(([x, y]) => hyp(q.x - x, q.y - y) < 30); if (land && !ax && !ay && q.t > 1) { q.sit += dt; q.x = damp(q.x, land[0], 4, dt); q.y = damp(q.y, land[1], 4, dt); q.vx = q.vy = 0; } else if (q.sit <= 0) { q.vx = damp(q.vx, ax * 240 + wob(q.t * 2.1, 1) * 46, 3, dt); q.vy = damp(q.vy, ay * 205 + wob(q.t * 2.7, 5) * 60, 3, dt); q.x += q.vx * dt; q.y = Math.max(-150, q.y + q.vy * dt); }
    this.ui.tell(q.t > 5 && !q.moved && q.sit > 0 ? { k: [['W', 'A', 'S', 'D']] } : null); const w = this.r.halfW + 40; if (!q.done && (Math.abs(q.x) > w || q.y > CAM_Y + this.r.halfH + 40)) { q.done = 1; this.closing(); }
  }
  closing() { this.ui.tell(null); this.ui.veil.style.background = WHITE; this.ui.fade(1, 2200); this.after(2.9, () => { this.snd.music('calm'); this.ui.last('间蝶'); }); this.after(8.6, () => this.results()); }
  results() {
    this.ui.last(null); const T = this.sum || {}, s = this.ui.stat, m = Math.floor((T.t || 0) / 60), c = Math.floor((T.t || 0) % 60), n = [...Array(9).keys()].filter((i) => this.book.slips & (1 << i)).length; s.classList.add('on', 'white'); const row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`; s.innerHTML = `<section><dl>${row('梦长', `${m} 分 ${String(c).padStart(2, '0')} 秒`)}${row('断', T.kills || 0)}${row('一鞘最多', T.best || 0)}${row('无声', T.silent || 0)}${row('成界', T.hulls || 0)}${row('旧简', `${n} / 9`)}${row('醒来', woke(T.deaths))}</dl><div class="menu" style="display:grid;justify-items:center"><button data-a="t">再睡一会</button></div></section>`; this.menu([...s.querySelectorAll('button')], () => { s.classList.remove('on', 'white'); this.sum = null; this.load('four'); this.toTitle(); this.ui.fade(0, 1400); });
  }
  after(t, f) { this.later.push({ t, f }); }
  // ---- time
  loop(now) { requestAnimationFrame((t) => this.loop(t)); if (this.held) return; const real = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.tick(real); }
  tick(real) {
    // a slow machine gets fewer pixels, never fewer frames
    if (!this.fast && real > 0 && this.mode === 'play') { this.ema = (this.ema || real) * 0.985 + real * 0.015; this.emaT = (this.emaT || 0) + real; if (this.emaT > 3 && this.ema > 1 / 46 && this.r.quality > 0.5) { this.r.quality *= 0.8; this.r.resize(); this.emaT = 0; this.ema = 1 / 60; } }
    if (this.mode === 'film') { this.film.tick(real); this.snd.update(real, this); if (this.mode === 'film') return; } if (this.mode !== 'pause') this.update(real); this.render(real);
  }
  update(real) {
    this.input.poll(); this.t += real; if (this.dying) this.sink(real); if (this.pro) this.dawn(real); this.talk.update(real); if (this.later.length) { const L = this.later; this.later = []; for (const q of L) { q.t -= real; if (q.t > 0) this.later.push(q); else q.f(); } } const v = this.v; v.flash = Math.max(0, v.flash - real * 5); v.ab = damp(v.ab, 0, 7, real); v.hurt = damp(v.hurt, 0, 3.2, real);
    if (this.freeze > 0) { this.freeze -= real; this.camera(real); return; } let ts = 1; if (this.slow > 0) { this.slow -= real; ts = this.player.dead ? 0.3 : 0.28; } if (this.lesson) ts *= this.lesson.scale(); this.ts = damp(this.ts === undefined ? 1 : this.ts, ts, ts < 1 ? 60 : 9, real); let dt = real * this.ts;
    if (this.mode === 'end') this.endStep(real); if (this.seq) { this.seqStep(real); dt = real * (this.seq && !this.seq.done ? 0.03 : 0.12); }
    this.acc += dt; let n = 0; while (this.acc >= STEP && n < 12 && this.freeze <= 0) { this.acc -= STEP; n++; this.world(STEP); } if (n >= 12) this.acc = 0;
    this.fx.update(dt, real); this.camera(real); if (this.mode === 'play') { this.stat.t += real; this.comboT -= dt; if (this.comboT < 0) this.combo = 0; this.ui.count(this.combo); this.ui.life(clamp(this.player.hp / this.player.maxHp), real); this.ui.flasks(this.lesson ? 0 : this.player.flaskMax, this.player.flask, this.player.hp < 46); }
    this.snd.update(real, this);
  }
  world(dt) {
    const p = this.player; if (this.mode === 'play') { this.direct(dt); this.words.step(dt); if (this.lesson && !this.pro) this.lesson.step(dt); } T.seamLife = this.foes.some((e) => !e.lamp && !e.gone && Math.abs(e.x - p.x) < 800) ? 7 : 1.1; if (!this.seq && !p.hide) p.step(dt, this.mode === 'play' ? this.input : { x: 0, y: 0 });
    for (const e of this.foes) if (!e.gone && (e.boss || Math.abs(e.x - p.x) < 1700)) e.update(dt); if (this.foes.some((e) => e.gone)) this.foes = this.foes.filter((e) => !e.gone);
    this.shots = this.shots.filter((s) => { s.t += dt; s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt; const hitB = segBox(s.x, s.y, s.x - Math.cos(s.a) * 50, s.y - Math.sin(s.a) * 50, p.x - 16, p.y + 10, p.x + 16, p.y + 158); if (!s.back && p.atk && p.atk.hits && p.t > p.atk.t0 - 0.03 && p.t < p.atk.t1 + 0.05 && hyp(s.x - p.x - p.f * 50, s.y - p.cy) < 125) { s.back = true; const tx = s.from.gone ? s.x + p.f * 500 : s.from.x, ty = s.from.gone ? s.y : s.from.cy; s.a = Math.atan2(ty - s.y, tx - s.x); s.v = 2100; this.sfx('clang'); this.stop(0.06); this.fx.spark(s.x, s.y, s.a, 12); return true; } if (s.back) { for (const e of this.targets()) if (!e.lamp && Math.abs(e.x - s.x) < e.w + 30 && Math.abs(e.cy - s.y) < e.h / 2 + 10) { e.onHit({ dmg: 60, push: 300 * sign(Math.cos(s.a)), lift: 300, dir: sign(Math.cos(s.a)), launch: 1, heavy: 1, pierce: 1 }); return false; } } else if (!s.spent && hitB) { const q = p.hurt(s.dmg, sign(Math.cos(s.a)), s.from, true); if (q === 'hit') return false; if (q === 'pass') s.spent = 1; } const fl = this.level.floorAt(s.x, s.y + 20); if (fl !== null && s.y < fl && s.y > fl - 34) { this.fx.spark(s.x, s.y, PI / 2, 5); return false; } return s.t < 2.4; });
    if (this.haz.length) this.haz = this.haz.filter((h) => h.step(dt, this) !== false);
    this.waves = this.waves.filter((w) => { w.t += dt; w.x += w.dir * 640 * dt; if (!w.hit && Math.abs(p.x - w.x) < 30 && p.y < w.y + 46 && p.y > w.y - 40) { const q = p.hurt(w.dmg, w.dir, null, true); if (q) w.hit = 1; } if (chance(dt * 50)) this.fx.dust(w.x, w.y, 1, w.dir, [0.9, 0.5, 0.25, 0.5]); return w.t < w.life && w.x > this.bounds()[0] && w.x < this.bounds()[1]; });
  }
  camera(real) {
    const c = this.cam, p = this.player, lv = this.level; let tx = p.x + p.f * 90 + p.vx * 0.2, ty = CAM_Y + Math.max(0, p.y - 60) * 0.7, z = 1; if (this.mode === 'end') { c.bx = 0; tx = 0; ty = CAM_Y; } const bz = this.bossFoe && !this.bossFoe.gone && this.bossFoe.zoom; if (bz) { z = bz; ty += 40; } if (this.arena) { const m = (this.arena.lock[0] + this.arena.lock[1]) / 2; tx = lerp(tx, m, 0.25); } if (this.talk.on && this.bossFoe) { z = 1.12; ty = CAM_Y + 14; tx = lerp(p.x, this.bossFoe.x, 0.5); } if (c.look) tx = lerp(tx, c.look[0], c.look[1]); if (this.mode === 'title') { tx = p.x + 230 + Math.sin(this.t * 0.1) * 30; z = 1.16; ty = CAM_Y - 6; }
    const hw = this.r.halfW / c.zoom, [b0, b1] = this.arena ? [this.arena.lock[0] - 120, this.arena.lock[1] + 120] : [lv.x0 - 60, lv.x1 + 60]; tx = b1 - b0 > hw * 2 ? clamp(tx, b0 + hw, b1 - hw) : (b0 + b1) / 2; const ox = c.bx === undefined || Math.abs(c.bx - tx) > 1600 ? tx : c.bx, k = this.seq ? 2 : 5.2; c.bx = damp(ox, tx, k, real); c.by = damp(c.by === undefined ? ty : c.by, ty, 4.6, real); c.zoom = damp(c.zoom, z * c.tz, c.tz > 1 ? 9 : 5, real); c.vx = (c.bx - ox) / Math.max(real, 0.001);
    this.sh = damp(this.sh, 0, 9, real); c.sx = damp(c.sx, 0, 11, real); c.sy = damp(c.sy, 0, 11, real); const s = this.sh, t = this.t * 38; c.x = c.bx + c.sx + wob(t, 1) * s; c.y = c.by + c.sy + wob(t, 7) * s; c.roll = damp(c.roll, clamp(-p.vx * 0.000006 + wob(t, 3) * s * 0.0009, -0.02, 0.02), 12, real);
  }
  // ---- drawing
  render(real) {
    const r = this.r, p = this.player, b = r.main, k = r.back, t = this.t, env = this.scn.env(this.cam.x), hw = r.halfW / this.cam.zoom + 60; this.env = env; r.clear(); r.cam = this.cam; const v = this.v;
    this.scn.edge(k, env, this.cam, hw, [p, ...this.foes.filter((e) => !e.lamp && !e.vanish)], t);
    this.fx.ambient(this.mode === 'pause' ? 0 : real * (this.seq ? 0.05 : this.ts || 1), env, this.cam, hw, r.halfH / this.cam.zoom + 60);
    if (this.arena) for (const [x, d] of [[this.arena.lock[0], 1], [this.arena.lock[1], -1]]) this.barrier(b, x, d, Math.min(1, this.arena.t * 2), t);
    for (const e of this.foes) if (e.lamp && Math.abs(e.x - this.cam.x) < hw + 80) e.draw(b); for (const e of this.foes) if (!e.lamp && Math.abs(e.x - this.cam.x) < hw + 200) { const n0 = b.n; e.draw(b); if (!e.noShadow && !e.vanish) this.shadow(k, e.x, e.y, 12 + e.w * 1.1); }
    const her = this.mode !== 'end' && !p.hide; if (her) this.shadow(k, p.x, p.y, 34); if (this.mode === 'end') { const q = this.end; b.quad(q.x + 2, q.y - 2, 88, 88, clamp(q.vx * -0.0022, -0.6, 0.6), [0.16, 0.1, 0.07, 1], M.FLY, 0, Math.sin(q.ph) * 1.25); b.quad(q.x, q.y, 78, 78, clamp(q.vx * -0.0022, -0.6, 0.6), [1, 0.97, 0.9, 1], M.FLY, 0.05, Math.sin(q.ph) * 1.25); } if (this.mode !== 'end') this.fx.drawGhosts(b); if (her) { if (this.lesson) this.lesson.draw(b); p.draw(b); if (!p.dead && this.mode === 'play' && !this.pro) p.drawWings(b, t, real); } if (this.pro && this.pro.st === 1) { const y = this.pro.y; b.quad(p.x, y, 15, 27, 0, [0.01, 0.01, 0.014, 1], M.INK, 0, 3); b.tube([[p.x, y - 8], [p.x, y + 26], [p.x, y + 74], [p.x + 1, y + 170]], [13, 11, 3.4, 0.4], [0.01, 0.01, 0.014, 1], M.GLOW, 0, 0); }
    for (const e of this.foes) if (!e.gone && e.overlay) e.overlay(b); this.seams(b, t); this.marked(b, t); this.missiles(b, t); for (const h of this.haz) h.draw(b, this); this.fx.draw(b); this.fx.drawAmbient(b, env); this.reflect(r.mirror, env, t); this.strokes(r.over);
    if (this.freeze > 0 || !this.seq) { /* keep */ } const H = this.seq ? this.seq.H : p.hull();
    this.hullA = damp(this.hullA || 0, H && !this.seq ? 1 : 0, 9, real); r.frame({ cam: this.cam, t, env, scene: (q) => { this.scn.back(q, env); this.words.draw(q, env); }, near: (q) => this.scn.near(q, env), fore: (q) => this.scn.fore(q, env), fx: { ink: v.ink, paper: v.paper, flash: v.flash, flashC: this.seq && this.seq.big ? [1, 0.97, 0.9] : [0.75, 0.95, 1], ab: v.ab, hurt: v.hurt * 0.8 + (p.hp < 26 && this.mode === 'play' ? 0.35 + Math.sin(t * 5) * 0.12 : 0), sat: v.sat, dark: v.dark, vig: env.vig, hull: H, hullA: this.hullA, focus: this.project(p.x, p.cy) } });
  }
  project(x, y) { const r = this.r, c = this.cam; return [((x - c.x) * c.zoom) / r.halfW / 2 + 0.5, ((y - c.y) * c.zoom) / r.halfH / 2 + 0.5]; }
  shadow(b, x, y, w) { const g = this.level.floorAt(x, y + 12); if (g === null) return; const k = clamp(1 - (y - g) / 320); if (k > 0.02) b.quad(x, g + 1, w * 2.6 * (0.6 + 0.4 * k), 13, 0, [0.005, 0.008, 0.02, 0.62 * k], M.INK, 0, 2); }
  reflect(m, env, t) { // the water shows what each of them really is: hers is a butterfly
    if (env.water < -9000) return; m.reset(); const p = this.player, s = 64 + p.rig.open * 14, y = p.y + 92; if (this.mode === 'end' || p.hide) return; m.quad(p.x, y, s * 2, s * 2, clamp(-p.vx * 0.0007, -0.5, 0.5), [0.3, 0.85, 1, 0.95], M.FLY, 0.9, Math.sin(t * (4 + Math.min(12, Math.abs(p.vx) * 0.02))) * 1.05); m.glow(p.x, y, 120, [0.3, 0.8, 1, 1], 0.3);
    for (const e of this.foes) if (!e.lamp && !e.gone && e.rig && !e.vanish && Math.abs(e.x - this.cam.x) < 1100) { if (m.n + e.own.n < m.max) { m.d.set(e.own.d.subarray(0, e.own.n * STRIDE), m.n * STRIDE); m.n += e.own.n; } }
  }
  // over white cloud a bright seam needs a dark stroke beneath it (the paper dream draws its seams in ink, see the shader)
  under(b, s, a, c) { if (this.level.look !== 'kun' || a < 0.05) return; const p = [], w = [], n = 9; for (let i = 0; i <= n; i++) { const u = i / n; p.push([lerp(s.a[0], s.b[0], u), lerp(s.a[1], s.b[1], u)]); w.push((0.6 + 12 * Math.sin(PI * (0.06 + u * 0.9)) ** 0.7 * (0.8 + 0.25 * hash(i * 3.1 + (s.sd || 0)))) * a); } b.tube(p, w, c, M.GLOW, 0, 0); }
  seams(b, t) { const p = this.player; const S = this.seq && !this.seq.done ? this.seq.S : p.seams; for (const s of S) { const a = clamp((T.seamLife - s.t) * 2, 0, 1) || (this.seq ? 1 : 0.2), k = clamp((s.age = (s.age || 0) + 0.07)); this.under(b, s, a * k, s.gold ? [0.3, 0.1, 0, 1] : [0, 0.07, 0.13, 1]); b.seam(s.a[0], s.a[1], s.b[0], s.b[1], s.gold ? 13 : 10, s.gold ? [1, 0.72, 0.25, a] : [0.3, 0.9, 1, a], M.SEAM, 0.5 + (1 - k) * 2.5, 1, s.sd); this.fx.butterfly(b, s.b[0], s.b[1] + 8, 13 * a, t * 5 + s.ph, 0.4, s.gold ? AU : CYAN, 1); }
    if (p.st === 'dash') { const g = p.goldDash; const dx = p.x - p.da[0], dy = p.cy - p.da[1], l = Math.hypot(dx, dy) || 1, k = Math.max(0, l - 64) / l; if (k > 0) b.seam(p.da[0], p.da[1], p.da[0] + dx * k, p.da[1] + dy * k, 17, g ? AU : [0.4, 0.95, 1, 1], M.SEAM, 1.4, 1, 1); } }
  marked(b, t) { // whoever stands inside the ring wears her butterfly
    const H = !this.seq && this.player.hull(); if (H) for (const e of this.foes) if (!e.lamp && !e.gone && !e.hidden && !e.over && inHull(H, e.x, e.cy, 20)) this.fx.butterfly(b, e.x, (e.rig && e.rig.j.head ? Math.max(e.rig.j.head[1] + 46, e.cy + 60) : e.cy + 90) + Math.sin(t * 4 + e.x) * 4, 17, t * 9 + e.x, 0, CYAN, 1.6);
  }
  strokes(o) { const q = this.seq; if (!q) return; const u = q.t, fade = clamp(1 - (u - q.click - q.hold) / 0.14); q.S.forEach((s, i) => { const k = clamp((u - 0.05 - i * q.gap) / 0.07); if (k <= 0) return; const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l = hyp(dx, dy) || 1, x = (dx / l) * 60, y = (dy / l) * 60, w = q.big ? 13 : 7; o.seam(s.a[0] - x, s.a[1] - y, s.b[0] + x, s.b[1] + y, w * (0.8 + 0.4 * ((i * 7) % 3) / 2), q.big ? [0.72, 0.05, 0.03, fade] : [0.8, 0.98, 1, fade], 0, 0, E.out(k), s.sd); }); }
  missiles(b, t) { for (const s of this.shots) { const c = Math.cos(s.a), n = Math.sin(s.a), col = s.back ? [0.4, 0.95, 1, 1] : [1, 0.72, 0.42, 1]; b.seam(s.x - c * 190, s.y - n * 190, s.x, s.y, 7, [...col.slice(0, 3), 0.8], M.SEAM, 0.6); b.quad(s.x - c * 26, s.y - n * 26, 58, 3.4, s.a, [0.05, 0.02, 0.02, 1], M.GLOW, 0); b.glow(s.x, s.y, 26, col, 1.6); }
    for (const w of this.waves) { const k = clamp(1 - w.t / w.life), h = 62 * k; for (let i = 0; i < 4; i++) b.quad(w.x - w.dir * i * 17, w.y + h * (0.42 - i * 0.07), 34, h * (1.1 - i * 0.2), 0, [1, 0.35, 0.1, 1], M.FLAME, 2.6 - i * 0.5, i * 3 + w.x0); } }
  barrier(b, x, d, k, t) { for (let i = 0; i < 9; i++) { const y = i * 64 + 20, s = Math.sin(t * 1.7 + i) * 5; b.quad(x + s, y, 23 * k, 44 * k, Math.sin(t * 1.3 + i * 2) * 0.14, [0.8, 0.56, 0.2, 0.95 * k], M.PAPER, 0.12); b.quad(x + s, y, 3 * k, 30 * k, 0.1, [0.6, 0.02, 0.02, k], M.GLOW, 0.2); b.quad(x + s, y + 6, 13 * k, 2.6 * k, 0.1, [0.6, 0.02, 0.02, k], M.GLOW, 0.2); } b.seam(x, -10, x, 640, 9, [1, 0.3, 0.08, 0.3 * k], M.SEAM, 0, 1, 4); }
  shot(name, w = 1280, h = 720) { this.render(0); const u = this.canvas.toDataURL('image/jpeg', 0.92); return fetch('/__shot?name=' + name, { method: 'POST', body: u }).then(() => name); }
  advance(s, f) { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { f && f(i); this.update(1 / 60); } this.render(1 / 60); }
}
const hits = (q, f) => q.hits.some((h) => h.e === f);
const game = new Game(); window.__g = game;
