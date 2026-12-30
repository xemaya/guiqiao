// The game: owns the parts, keeps the time, and is the one thing everybody on stage can talk to (they call it g).
//   flow.js     title, dreams, films, saving, the last page        stage.js    who comes on, and when
//   player.js   how she moves and cuts                             sheath.js   归鞘
//   blows.js    what flies and falls                               painter.js  one picture
import { clamp, damp, rnd } from './util.js';
import { Renderer } from './render.js';
import { STRIDE } from './batch.js';
import { Camera } from './camera.js';
import { Scenery } from './scenery.js';
import { WATER } from './level.js';
import { Player, CYAN, AU, T } from './player.js';
import { Combat } from './combat/index.js';
import { Lamp } from './foes/lamp.js';
import { EASE, nap } from './ease.js';
import { FX } from './fx.js';
import { shatter, centre } from './slice.js';
import { UI } from './ui.js';
import { Menu } from './menu.js';
import { Input } from './input.js';
import { Sound, CUES } from './sound.js';
import { Save } from './save.js';
import { Words } from './words.js';
import { Beats } from './beats.js';
import { Talk } from './talk.js';
import { Film } from './film.js';
import { hang } from './slips.js';
import { shelf } from './yao.js';
import { CELADON } from './vial.js';
import { LABEL } from './story.js';
import { Sheath } from './sheath.js';
import { Stage } from './stage.js';
import { Blows } from './blows.js';
import { Painter } from './painter.js';
import { Pace } from './pace.js';
import { Display } from './display.js';
import { Flow } from './flow.js';
import { Nap } from './pages.js';
import { ORDER, ART, dreamOf, placeOf, lostBefore } from './dreams/index.js';
import { PAINTINGS, titlePaintings, paintingUrl, ChapterArt } from './paintings.js';

const STEP = 1 / 120,
  GOLDEN = '0 0 24px #ffb84d, 0 0 4px #7a4300';
for (const d of ORDER) Object.assign(CUES, d.cues);

// Everything that lasts exactly as long as one stay in a dream. It is made anew each time she comes in or wakes up; nothing of it can leak into the next.
const stay = () => ({
  // who and what is there
  foes: [], // everybody: lanterns, slips, bottles, people, the boss
  groups: [], // from level.js, with st: wait, on, done
  bossFoe: null,
  rules: [], // what this dream brings of its own (rules/)
  beats: null, // who speaks to her on the way (beats.js)
  arena: null, // { lock: [from, to], t }: shut in
  shots: [],
  waves: [],
  haz: [], // arrows, fire on the ground, everything else that hurts
  // what is going on
  lesson: null, // only on the first road
  seq: null, // the blade is going home (sheath.js)
  pro: null, // she is just appearing (pages.js)
  dying: null, // she is on her way to waking (pages.js)
  exit: null, // { t, x }: the way out is open from x on
  hintNow: null, // what a script wants to say about the keys
  later: [], // see after()
  combo: 0,
  comboT: 0,
  wind: 1, // over the clouds
  // set by load
  check: null, // where she would wake again
  thin: false, // she has left her thickness at a door, and casts no shadow
});

export class Game {
  constructor(canvas, profile) {
    this.canvas = canvas;
    this.r = new Renderer(canvas, profile);
    this.ui = new UI(this);
    if (!this.r.gl) {
      this.ui.title.innerHTML = '<p>这台浏览器没有 WebGL2，画面打不开。</p>';
      return;
    }
    this.save = new Save();
    this.book = this.save.book;
    // Difficulty follows the title setting, independent of the checkpoint.
    // Old saves have no such preference and start on normal.
    this.challenge = this.book.challenge === true;
    this.snd = new Sound();
    this.fx = new FX(this);
    this.words = new Words(this);
    this.talk = new Talk(this);
    this.film = new Film(this);
    this.menu = new Menu(this);
    this.input = new Input(
      (k, w) => this.key(k, w),
      () => !!this.menu.btns || !!this.scn?.choice?.on,
      this.book,
      () => {
        this.ui.titleScreen?.sync();
        if (this.mode === 'pause') {
          const guide = this.ui.stat.querySelector('.combatGuide');
          if (guide) guide.innerHTML = this.flow.pauseGuide();
        }
      },
    );
    this.player = new Player(this);
    this.combat = new Combat(this);
    this.cam = new Camera();
    this.flow = new Flow(this);
    this.stage = new Stage(this);
    this.blows = new Blows(this);
    this.painter = new Painter(this);
    this.pace = new Pace(this.r);
    // lasts longer than a stay: how often she lost to this boss, how often she has seen the room, what has been counted
    this.mode = 'boot';
    this.tries = 0;
    this.tried = null;
    this.naps = 0;
    this.stat = {};
    Object.assign(this, stay());
    // time: t since the start, acc not yet used up by steps, freeze everything stands, slow it crawls, ts how fast it runs
    this.t = 0;
    this.acc = 0;
    this.freeze = 0;
    this.slow = 0;
    this.v = { flash: 0, ab: 0, hurt: 0, sat: 1, dark: 0, ink: 0, paper: 0 }; // what the whole picture goes through
    addEventListener('resize', () => this.r.resize());
    this.boot();
  }

  async boot() {
    this.ui.title.innerHTML = '<div class="grind" role="status"><i></i>研墨</div>';
    const bar = this.ui.title.querySelector('.grind');
    const say = (p) => bar.style.setProperty('--progress', String(p));
    const font = document.fonts ? document.fonts.load('40px MSZ', '间蝶归鞘断').catch(() => {}) : null;
    this.chapterArt = new ChapterArt(this.r);
    const end = this.save.book.end;
    try {
      await Promise.all([this.r.load(titlePaintings(end), paintingUrl, say), end && ORDER.at(-1).art?.(this.r), font]);
    } catch (e) {
      console.warn('标题画卷', e);
      this.ui.title.innerHTML = '<section><p>画卷未能载入</p><div class="menu"><button>重试</button></div></section>';
      this.menu.open([...this.ui.title.querySelectorAll('button')], () => this.boot());
      return;
    }
    this.flow.home();
    const preview = new URLSearchParams(globalThis.location?.search || '');
    if (preview.has('trial'))
      this.ui.titleScreen.showTrials(
        preview.get('trial'),
        preview.has('challenge') ? preview.get('challenge') === '1' : this.challenge,
      );
    this.display = new Display(this);
    this.r.onResize = () => this.display.redraw();
  }

  more() {
    return Promise.all(ART.map((f) => f(this.r)));
  }

  // The practice room and frame-by-frame tools can jump between any
  // two chapters without a transition. They explicitly request every atlas.
  async paintings() {
    await Promise.all([this.r.load(PAINTINGS, paintingUrl), this.more()]);
    this.chapterArt.full = true;
  }

  // ---- into a dream. at: { x, y } or its beginning; hold: the first lesson waits until she has appeared
  load(id, at, hold) {
    this.scn?.choice?.close();
    this.input.haptics?.stop();
    const D = dreamOf(id),
      lv = D.level(),
      lost = lostBefore(D),
      p = this.player,
      deaths = this.stat.deaths || 0;
    lv.id = D.id;
    this.dream = D;
    this.combat.load(D);
    this.level = lv;
    this.ui.pops.innerHTML = '';
    this.ui.el.classList.remove('atBlade', 'closeView');
    this.ui.card.classList.remove('on');
    this.talk.clear();
    this.film.strike();
    this.words.load(D, lv);
    Object.assign(this, stay());
    Object.assign(this.v, { ink: 0, paper: 0, sat: 1, ab: 0, dark: 0, flash: 0, hurt: 0 });
    this.cam.tz = 1;
    this.cam.bx = this.cam.by = undefined;
    this.cam.sx = this.cam.sy = this.cam.sh = 0;
    p.hide = false;
    this.r.lose = [lost.red || 0, lost.blue || 0];
    this.thin = !!lost.shadow; // each door has kept something of hers
    this.ui.el.classList.toggle('pale', D.look.pale);
    this.scn = new Scenery(lv, D.look);
    this.fx.clear();
    this.foes = [
      ...lv.lamps.map(([x, y]) => new Lamp(this, { x, y })),
      ...hang(this, lv.slips),
      ...shelf(this, lv.bottles),
    ];
    this.rules = (D.uses || []).map((K) => new K(this, lv));
    if (D.beats && !this.trial) this.rules.push((this.beats = new Beats(this, lv)));
    this.ui.bossBar(null);
    const s = at || this.trial?.position(lv) || { x: lv.start[0], y: lv.start[1] };
    this.groups = lv.groups.map((g) => ({ ...g, st: g.at < s.x - 100 ? 'done' : 'wait' }));
    for (const R of this.rules) R.enter(s);
    p.reset(s.x, s.y);
    this.check = { ...s };
    this.cam.cut(s.x);
    this.stat = { t: 0, kills: 0, hurt: 0, silent: 0, best: 0, hulls: 0, deaths };
    if (placeOf(D.id) >= 0 && !lv.boss) this.exit = { t: -1e9, x: lv.x1 - 150 }; // nobody holds this dream: she can walk out of it
    this.ui.lesson(null);
    this.ui.press(null);
    if (D.lesson && !this.trial) this.lesson = new D.lesson(this, hold);
  }

  key(k, w) {
    if (this.display) this.display.idle = 0;
    if (k !== 'blur') this.snd.unlock();
    if (k === 'view') {
      // Standard controller button 8 is separate from A (jump/accept).
      // In a scene it follows Return, including hold-to-skip for a film.
      if (this.mode !== 'play' && this.mode !== 'film') return;
      if (this.seq) return;
      k = 'ok';
      w = 'view';
    }
    if (k === 'mute') {
      this.snd.toggle();
      this.ui.titleScreen?.sync();
      if (this.snd.muted) this.combat.audio.stop();
      return;
    }
    if (this.mode === 'film') {
      if (k !== 'blur' && k !== 'u') this.film.press();
      return;
    }
    if (this.menu.key(k, w)) return;
    if (k === 'pause' || (k === 'blur' && this.mode === 'play' && !this.fast)) {
      if (this.mode === 'play' && (k !== 'blur' || !this.seq)) this.flow.pause();
      return;
    }
    if (this.mode !== 'play' || k === 'blur') return;
    if (this.scn?.choice?.on) return this.scn.choice.key(k, w);
    // whoever is first to want it gets it: a spoken line, the room, the boss, the lesson, she
    if (k === 'ok' && w === 'pad') return; // on a pad that button is also the jump, and has been heard already
    const sony = w === 'pad' && this.input.ps5;
    if (this.talk.reading) {
      if (!sony || k === 'dash') this.talk.putBack(sony ? 'atk' : k);
      return;
    }
    if (this.talk.on) {
      if (sony ? k === 'dash' : ['jump', 'atk', 'dash', 'sheath', 'ok'].includes(k)) this.talk.press(k);
      return;
    }
    if (this.scn?.insert?.timed && !this.player.ctl) {
      if (k === 'ok') this.scn.insert.skipped = true;
      return;
    }
    if (this.pro && this.pro.key && this.pro.key(k)) return;
    if (k === 'ok' && this.beats && this.beats.skip()) return;
    if (this.dying) {
      this.dying.hurry();
      return;
    }
    if (this.combat.ultimate) return; // U is a single press. Other attacks do not queue behind it.
    if (this.bossFoe?.key(k) || this.lesson?.key(k, w)) return;
    // Once the blade clicks home, a jump can lead out of the cut. A second
    // L in the same cut has nothing left to sheath.
    if (this.seq && (k === 'sheath' || (k === 'jump' && !this.seq.done))) return;
    if (k === 'ult') this.combat.request();
    if (['jump', 'atk', 'dash', 'sheath', 'drink', 'guard', 'heavy'].includes(k)) this.player.press(k, sony);
  }

  // ---- what anybody on stage may ask for
  sfx(n, v) {
    if (!this.hush) this.snd.play(n, v);
  }

  stop(t) {
    this.freeze = Math.max(this.freeze, t);
  }

  shake(a, kx, ky) {
    this.cam.shake(a, kx, ky);
  }

  // f, t seconds from now, unless she has left by then
  after(t, f) {
    this.later.push({ t, f });
  }

  // something has happened that a story may be waiting for: 'mid:ge', 'pillar'. who: whom it happened to
  beat(name, who) {
    if (this.beats) this.beats.hear(name, who);
  }

  teach(ev, d) {
    if (this.lesson) this.lesson.on(ev, d);
  }

  popAt(x, y, s, o) {
    const [u, v] = this.cam.project(this.r, x, y);
    this.ui.pop(clamp(u, 0.1, 0.9), clamp(1 - v, 0.12, 0.8), s, o);
  }

  bounds() {
    return this.arena ? this.arena.lock : [this.level.x0, this.level.x1];
  }

  spawn(o, awake) {
    return this.stage.spawn(o, awake);
  }

  brew() {
    this.stage.brew();
  }

  targets() {
    return this.stage.targets();
  }

  token(e) {
    return this.stage.token(e);
  }

  alarm(from) {
    this.stage.alarm(from);
  }

  shoot(...a) {
    this.blows.shoot(...a);
  }

  wave(...a) {
    this.blows.wave(...a);
  }

  fall(...a) {
    this.blows.fall(...a);
  }

  burstUp(...a) {
    this.blows.burstUp(...a);
  }

  // is there a fight on? near: whoever is awake this near is one
  hot(near = 900) {
    const p = this.player;
    return !!(
      this.arena ||
      this.seq ||
      p.dead ||
      (this.bossFoe && !this.bossFoe.over) ||
      this.shots.length ||
      this.foes.some((e) => !e.lamp && !e.gone && !e.over && e.awake && Math.abs(e.x - p.x) < near)
    );
  }

  // and has she both feet on the ground and nothing in hand?
  free() {
    const p = this.player;
    return (
      this.mode === 'play' &&
      p.ctl &&
      p.ground &&
      !p.dashing &&
      !p.atk &&
      !this.talk.on &&
      !this.combat.ultimate &&
      !this.dying &&
      !this.hot()
    );
  }

  // ---- the places where the dream's own rules have a say (rules/rule.js)
  // a boss may bring one along
  rule(K) {
    let r = this.rules.find((q) => q instanceof K);
    if (!r) this.rules.push((r = new K(this, this.level)));
    return r;
  }
  gaps() {
    const L = [];
    for (const R of this.rules) R.gaps(L);
    for (const e of this.foes) if (!e.gone && e.gap) L.push(e.gap);
    for (const h of this.haz) if (h.gap) L.push(h.gap);
    return L;
  }

  block(ox, x, y, w = 20) {
    this.blocker = null;
    for (const R of this.rules) {
      const q = R.block(ox, x, y, w);
      if (q) {
        this.blocker = q.by;
        return q.x;
      }
    }
    return null;
  }

  landed(e) {
    for (const R of this.rules) R.landed(e);
  }

  // ---- how the world answers her
  onDash(p) {
    if (p.ctl) this.input.haptics?.play('dash');
    this.sfx('dash', p.dashN);
    this.v.ab = Math.max(this.v.ab, 0.35);
    this.shake(0, -p.d[0] * 10, -p.d[1] * 10);
  }

  onSeam(p) {
    const s = p.seams[p.seams.length - 1];
    if (s) {
      for (const R of this.rules) R.crossed(s);
      if (this.bossFoe) this.bossFoe.crossed(s);
      for (const e of this.foes) if (!e.gone && !e.boss && e.crossed) e.crossed(s);
    }
    this.sfx('seam', p.seams.length);
    if (p.hull() && !p.nHull) {
      p.nHull = true;
      this.sfx('hull');
      this.v.flash = 0.12;
    }
  }

  threaded(p, q) {
    for (const R of this.rules) R.threaded(p, q);
    q.src.onThread(p, q);
    this.v.ab = Math.max(this.v.ab, 0.6);
    this.fx.petals(p.x, p.cy, 8, AU, 300, 1.1);
    this.teach('thread');
  }

  // 无厚: she went through a live blade
  perfect(p, src) {
    this.teach('pass');
    this.slow = T.perfect;
    this.sfx('perfect');
    this.v.ab = 1;
    if (!src?.paintedBreak) {
      if (this.bossFoe) this.fx.slip(p.x, p.cy, p.d || [p.f, 0]);
      else this.fx.ring(p.x, p.cy, 170, AU, 2.6, 0.45);
    }
    this.fx.petals(p.x, p.cy, 14, AU, 480, 1.4);
    this.popAt(p.x, p.cy + 120, '无厚', { size: 9, color: '#ffe9b8', glow: GOLDEN, life: 620 });
    if (src && src.onFoiled) src.onFoiled();
  }

  sheath(manual = false) {
    this.seq = new Sheath(this, manual);
  }

  stealthHit(e) {
    this.fx.ring(e.x, e.cy, 90, CYAN, 1.6, 0.3);
  }

  flashHurt(amount = 1) {
    this.v.hurt = Math.max(this.v.hurt, amount);
    this.v.ab = Math.max(this.v.ab, 0.8 * amount);
  }

  drank(p) {
    const n = this.book.drunk || 0;
    this.fx.ring(p.x, p.cy, 130, CELADON, 2, 0.5);
    this.fx.petals(p.x, p.cy, 12, CELADON, 260, 0.9);
    for (let i = 0; i < 4; i++)
      this.fx.fly(p.x + rnd(-24, 24), p.y + rnd(20, 90), {
        vy: rnd(120, 320),
        size: rnd(10, 16),
        life: 1.1,
        c: CELADON,
      });
    if (!n)
      this.ui.pop(0.5, 0.3, LABEL, {
        size: 5.4,
        color: '#f6f1e4',
        life: 2300,
        ls: '.2em',
        glow: '0 0 18px #000c, 0 1px 4px #000',
      });
    this.book.drunk = n + 1;
    this.save.keep();
  }

  // somebody comes apart along these lines. dir: which way it is thrown; clean: by the sheathed blade
  slay(e, lines, dir, pw = 1, clean = false) {
    if (!e.bodyPart) {
      this.stat.kills++;
      this.combo++;
      this.comboT = 2.6;
    }
    e.repaint && e.repaint();
    const fx = this.fx,
      small = e.d && e.i,
      slide = clean ? 46 : 200,
      head = e.rig ? e.rig.j.head : [e.x, e.cy];
    this.sfx(clean ? 'split' : 'kill');
    for (const q of shatter(e.own.copy(0, e.own.n), lines, 8)) {
      const [ox, oy] = centre(q.v);
      let y0 = 1e9;
      for (let i = 1; i < q.v.length; i += STRIDE * 5) y0 = Math.min(y0, q.v[i]);
      const vx = q.sx * 190 * pw + dir * rnd(60, 230) * pw + e.vx * 0.2,
        vy = q.sy * 150 * pw + rnd(120, 380) * pw,
        vr = rnd(-3.4, 3.4) * pw + dir * -1.2;
      fx.shed(q.v, {
        ox,
        oy,
        half: Math.min(26, Math.max(6, (oy - y0) * 0.5)),
        wait: clean ? 0.03 : 0,
        hold: clean ? 0.2 : 0.02,
        slide: [q.sx * slide, q.sy * slide],
        vx,
        vy,
        vr,
        life: rnd(1.3, 1.9),
      });
    }
    fx.petals(
      e.x,
      e.cy,
      small ? 5 : clean ? 16 : 22,
      [
        [1, 0.35, 0.08, 1],
        [1, 0.62, 0.2, 1],
        [0.8, 0.05, 0.04, 1],
      ],
      520,
      0.5,
    );
    fx.burst(head[0], head[1], 105, [1, 0.45, 0.12, 1], e.d ? 0.2 : 0.65, 0.2);
    for (let i = 0; i < (e.d ? 1 : 4); i++)
      fx.fly(e.x + rnd(-20, 20), e.cy + rnd(-30, 40), { c: [1, 0.5, 0.18, 1], life: rnd(1.2, 2.6) });
    if (clean) for (const [x, y, a] of lines.slice(0, e.d ? 1 : 3)) fx.spark(x, y, a, 6, [0.6, 0.95, 1, 1], 1000, 0.15);
    else {
      if (!e.bodyPart) this.player.gain(1);
      this.stop(0.07);
    }
  }

  // she fell out of the world: it costs a little, and she stands where she last stood
  fell() {
    const p = this.player,
      water = this.level.water || WATER;
    if (p.dead) return;
    for (const R of this.rules) R.fell(p);
    this.sfx('splash');
    this.fx.petals(p.x, water + 10, 16, [0.7, 0.9, 1, 1], 500, 0.3);
    this.fx.ring(p.x, water, 120, [0.7, 0.95, 1, 1], 1.4, 0.5, 0.25);
    if (!this.god) p.hp -= EASE.fall;
    if (p.hp <= 0) {
      p.hp = 0;
      p.y = this.level.deep + 5;
      p.die();
      return;
    }
    const { hp, mp, breathDelay } = p;
    p.reset(p.safeX, p.safeY);
    Object.assign(p, { hp, mp, breathDelay });
    p.inv = 1.2;
    this.flashHurt();
  }

  onDeath() {
    this.input.haptics?.stop();
    this.stat.deaths++;
    if (this.trial) {
      this.sfx('die');
      this.talk.clear();
      return;
    }
    if (this.bossFoe) this.tries++;
    this.slow = 1.1;
    this.sfx('die');
    this.snd.duck(true);
    this.talk.clear();
    if (this.fast) {
      setTimeout(() => this.flow.wake(), 2);
      return;
    }
    this.ui.veil.style.background = '#05070b';
    this.dying = new Nap(this, nap(this.bossFoe, this.tries));
  }

  // ---- time
  get mode() {
    return this._mode;
  }
  set mode(value) {
    if (value === this._mode) return;
    if (this._mode) this.input?.haptics?.stop();
    this._mode = value;
    if (value === 'title' && !this.book.end) {
      // The portrait no longer ticks a hidden level. Do not carry the
      // previous fight's hit stop or slow motion into the next start.
      this.acc = this.freeze = this.slow = 0;
      this.ts = 1;
      this.r.releaseTargets();
    }
    this.display?.reset();
  }

  get held() {
    return this._held;
  }
  set held(value) {
    this._held = value;
    this.display?.reset();
  }

  tick(real) {
    if (this.mode === 'play' && !this.fast && real > 0) this.pace.step(real);
    if (this.mode === 'film') {
      this.input.poll();
      this.film.tick(real);
      this.snd.update(real, this);
      if (this.mode === 'film') return;
    }
    if (this.mode !== 'pause') this.update(real);
    else this.input.poll();
    this.render(real);
  }

  update(real) {
    const v = this.v,
      p = this.player;
    this.input.poll();
    if (this.mode === 'pause') return;
    if (this.mode === 'play') this.input.haptics?.advance(real);
    this.trial?.advance(real);
    // an old slip is held up: the water goes on, and nothing else does
    if (this.mode === 'play' && this.talk.read(real)) {
      this.t += real;
      this.cam.update(this, real);
      this.snd.update(real, this);
      return;
    }
    this.combat.flush(real);
    if (this.combat.ultimate && this.mode === 'play') {
      this.combat.ultimate.step(real);
      this.gauges(real, 0);
      return;
    }
    this.t += real;
    if (this.dying) this.dying.step(real);
    if (this.pro) this.pro.step(real);
    this.talk.update(real);
    if (this.later.length) {
      const L = this.later;
      this.later = [];
      for (const q of L) {
        q.t -= real;
        if (q.t > 0) this.later.push(q);
        else q.f();
      }
    }
    v.flash = Math.max(0, v.flash - real * 5);
    v.ab = damp(v.ab, 0, 7, real);
    v.hurt = damp(v.hurt, 0, 3.2, real);
    if (this.freeze > 0) {
      this.freeze -= real;
      this.cam.update(this, real);
      return;
    }
    let ts = 1;
    if (this.slow > 0) {
      this.slow -= real;
      ts = p.dead ? 0.3 : 0.28;
    }
    if (this.lesson) ts *= this.lesson.scale();
    this.ts = damp(this.ts === undefined ? 1 : this.ts, ts, ts < 1 ? 60 : 9, real);
    let dt = real * this.ts;
    if (this.seq) {
      this.seq.step(real);
      dt = real * (this.seq && !this.seq.done ? 0.03 : 0.12);
    }
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < 12 && this.freeze <= 0) {
      this.acc -= STEP;
      n++;
      this.world(STEP);
    }
    if (n >= 12) this.acc = 0;
    this.fx.update(dt, real);
    this.cam.update(this, real);
    if (this.mode === 'play') this.gauges(real, dt);
    this.trial?.watch();
    this.snd.update(real, this);
  }

  gauges(real, dt) {
    const p = this.player,
      ui = this.ui;
    this.stat.t += real;
    this.comboT -= dt;
    if (this.comboT < 0) this.combo = 0;
    ui.count(this.combo);
    ui.life(clamp(p.hp / p.maxHp), real);
    // Blows and the sheath settle after stage.direct. Sample health
    // alongside the seals, including the very frame that starts hitstop.
    const b = this.bossFoe;
    if (b) ui.bossBar(b.over || b.st === 'intro' ? null : b.say, b.hp / b.maxHp, b.cells);
    ui.combat(p, this.combat);
    ui.flasks(this.lesson ? 0 : p.flaskMax, p.flask, p.hp < EASE.low);
  }

  world(dt) {
    const p = this.player,
      play = this.mode === 'play';
    if (play) {
      this.stage.direct(dt);
      this.words.step(dt);
      if (this.lesson && !this.pro) this.lesson.step(dt);
    }
    p.seamLife =
      p.seams.some((s) => s.gap) || this.foes.some((e) => !e.lamp && !e.gone && Math.abs(e.x - p.x) < 800) ? 7 : 1.1; // with nobody near, seams fade soon
    if (play && !this.scn.choice?.on && !this.seq && !this.talk.on && p.ctl) this.combat.step(dt);
    for (const R of this.rules) R.step(dt);
    if (!this.scn.choice?.on && !this.seq && !p.hide) p.step(dt, play ? this.input : { x: 0, y: 0 });
    for (const e of this.foes) if (!e.gone && (e.boss || Math.abs(e.x - p.x) < 1700)) e.update(dt);
    if (this.foes.some((e) => e.gone)) this.foes = this.foes.filter((e) => !e.gone);
    this.blows.step(dt);
  }

  render(real) {
    this.painter.draw(real);
  }

  // ---- for tools: a picture into .shots/, and time by hand
  shot(name) {
    this.render(0);
    return fetch('/__shot?name=' + name, { method: 'POST', body: this.canvas.toDataURL('image/jpeg', 0.92) }).then(
      () => name,
    );
  }

  advance(s, f) {
    const n = Math.round(s * 60);
    for (let i = 0; i < n; i++) {
      f && f(i);
      this.update(1 / 60);
    }
    this.render(1 / 60);
  }
}
