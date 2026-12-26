// What happens along a road that is not a fight: somebody calls out, a string is found, a lamp is lit. The file itself knows nobody by name.
//
// A dream that has such things names a function in its index.js: beats(S). It puts people and things on the road and hands back the list of what may happen:
//   { id        kept in the save, so that nothing is told twice
//     at, to    it begins when she is past `at`; once she is past `to` it is too late (at + 1000 if left out)
//     on        or: it begins when somebody calls g.beat(name). 'over' is called here, when the one at the end is beaten and the way out is open
//     when()    and only if this holds
//     run()     what happens, written like the moves of a boss: yield a number of seconds
//     after(before) } how things stand once it has happened. Called at its end, and when she comes in later (before = true); so it has to say everything that is left of it
// What S can do inside run():
//   yield* S.say(lines, each)   said while she walks. It stops for a fight and goes on after it; Enter skips the rest
//   yield* S.talk(lines, each)  she stops and listens; J turns the page, Enter closes the book
//   yield* S.film(L, before)    a scene played live on the whole screen says the first lines of L. It has to be set up when the dream begins: S.scene(what, x)
//                               -> true: it was seen or skipped, and talk(L) goes on with what is left of L; false: it could not be played, so talk has to tell everything
// What must not be missed is told with talk(). Whoever goes along with her can also slow her down to a walk: g.player.stroll = 0.5, and 1 again in after()
// Beside the list: S.murmur(lines, { near, when }), what people say to themselves while she passes (murmur.js)
// The lines themselves are in words.js, under `said`.
import { Rule } from './rules/rule.js';
import { Slip } from './slips.js';
import { Murmur } from './murmur.js';
import { ALL } from './save.js';
import { sign } from './util.js';

const WALK = 5000, // a scene is laid out when she is this near to it
  PATIENCE = 5, // seconds she waits for one that is not ready yet
  CALM = 0.9, // seconds of quiet before anybody opens his mouth again
  LATE = 1000;

export class Beats extends Rule {
  constructor(g, level) {
    super(g, level);
    this.who = {}; // everybody who can speak here, by the name words.js calls them
    this.things = []; // they and whatever else stands about: update(dt), draw(b); if they like enter(at), front(b), mirror(m)
    this.slips = [];
    this.words = g.dream.words.said || {};
    this.t = 0;
    this.calm = CALM;
    this.live = []; // what is going on
    this.voice = null; // which of them is speaking
    this.reel = null; // a scene that is going to be played live
    this.over = false;
    this.beats = g.dream.beats(this).map((b) => Object.assign(b, { st: 'wait' }));
    this.byId = Object.fromEntries(this.beats.map((b) => [b.id, b]));
  }

  // ---- for the dream's own file
  cast(name, who) {
    this.who[name] = who;
    return this.put(who);
  }

  put(thing) {
    this.things.push(thing);
    return thing;
  }

  murmur(lines, o) {
    return this.put(new Murmur(this, lines, o));
  }

  // what (live/live.js) will be played at x. Whoever does not listen to stories does not need it
  scene(what, x) {
    if (this.mute) return;
    const g = this.g,
      live = (this.reel = g.film.build(what));
    this.put({
      update() {
        if (g.mode !== 'play') return; // the title stands in a dream too
        if (g.player.x < x - WALK) live.prepare();
        else live.load(g.player.x > x - 900 ? 0 : 60);
      },
      draw() {},
    });
  }

  // an old slip that hangs where level.js has none
  slip(i, x, y, Kind = Slip) {
    this.slips.push({ i, x, y, Kind, e: null });
  }

  // has it happened? (tonight; a new night starts from the beginning)
  done(id) {
    return this.heard(id) === ALL;
  }

  // ---- what the save remembers
  heard(id) {
    return this.g.save.told(`${this.g.dream.id}.${id}`);
  }

  mark(id, n) {
    this.g.save.tell(`${this.g.dream.id}.${id}`, n);
  }

  // ---- the game calls these
  enter(at) {
    for (const q of this.things) if (q.enter) q.enter(at);
    for (const b of this.beats) if (this.done(b.id)) this.settle(b, true);
    this.hang();
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      B = g.bossFoe,
      last = B && g.dream.boss && B instanceof g.dream.boss; // the one at the end, not one of those on the way
    this.t += dt;
    for (const q of this.things) q.update(dt);
    if (g.mode !== 'play') return;
    this.hang();
    this.busy = this.fight();
    this.calm = this.busy ? 0 : this.calm + dt;
    if (this.busy) this.quietly();
    if (p.dead) return;
    if (last && !B.over) {
      while (this.live.length) this.end(this.live[0]); // nobody goes on talking over him
      return;
    }
    if (last && g.exit && !this.over) {
      this.over = true;
      this.hear('over', B);
    }
    for (const b of this.beats)
      if (b.at !== undefined && p.x > b.at && p.x < (b.to === undefined ? b.at + LATE : b.to)) this.start(b);
    this.drive(dt);
  }

  draw(b, x, hw) {
    for (const q of this.things) q.draw(b, x, hw);
  }

  overlay(b, x, hw) {
    for (const q of this.things) if (q.front) q.front(b, x, hw);
  }

  mirror(m, x, hw) {
    for (const q of this.things) if (q.mirror) q.mirror(m, x, hw);
  }

  // somebody says that something has happened. who: whom it happened to
  hear(name, who) {
    for (const b of this.beats) if (b.on === name) this.start(b, who);
  }

  // Enter. -> true: there was something to skip
  skip() {
    if (!this.voice || !this.g.talk.along) return false;
    this.voice.skip = true;
    return true;
  }

  // ---- the works
  // is this a moment for words?
  fight() {
    return this.g.talk.on || this.g.hot();
  }

  get mute() {
    return this.g.fast && !this.g.slowTalk;
  }

  // a lesson sweeps the road clean before it begins; the slips stay
  hang() {
    for (const q of this.slips)
      if (!q.e || q.e.gone) {
        q.e = new q.Kind(this.g, q.i, q.x, q.y);
        this.g.foes.push(q.e);
      }
  }

  start(b, who) {
    if (b.st !== 'wait' || (b.when && !b.when())) return;
    b.st = 'on';
    this.live.push({ b, gen: b.run(who), wait: 0, had: this.heard(b.id) || 0, n: 0, skip: false });
  }

  drive(dt) {
    for (const r of this.live.slice()) {
      r.wait -= dt;
      for (let i = 0; i < 40 && r.wait <= 0 && r.b.st === 'on'; i++) {
        this.now = r;
        const q = r.gen.next();
        if (q.done) this.end(r);
        else r.wait += q.value || 0;
      }
    }
  }

  // it is over, one way or another
  end(r) {
    this.live = this.live.filter((q) => q !== r);
    if (this.voice === r) this.quietly();
    if (this.voice === r) {
      this.voice = null;
      this.g.talk.call(r.L, false);
    }
    this.mark(r.b.id, ALL);
    this.settle(r.b);
  }

  settle(b, before) {
    b.st = 'done';
    if (b.after) b.after(before);
  }

  quietly() {
    if (this.voice) this.g.talk.hush();
  }

  // out of the picture: too far away to be heard
  far(who) {
    const g = this.g;
    return who !== 'me' && Math.abs(g.talk.who(who).x - g.cam.x) > g.r.halfW / g.cam.zoom + 120;
  }

  // somebody who has only just been called is not there yet
  seen(who) {
    const q = this.who[who];
    return !q || !q.ask || q.alpha > 0.45;
  }

  // said while she walks. each(i): what goes with a line
  *say(L, each) {
    const g = this.g,
      r = this.now;
    // one at a time, and whoever comes later has the word
    if (this.voice) this.voice.skip = true;
    while (this.voice) yield 0.03;
    this.voice = r;
    r.skip = false;
    g.talk.call((r.L = L), true);
    for (const [i, [who, s]] of L.entries()) {
      const again = r.n++ < r.had; // she has heard this one before she was cut off
      if (each) each(i, again);
      for (let left = !again && !this.mute; left && !r.skip;) {
        if (this.calm < CALM || this.far(who) || !this.seen(who)) {
          yield 0.05;
          continue;
        }
        const T = g.talk.road(who, s),
          t0 = this.t;
        while (this.t - t0 < T && !r.skip && !this.busy && !this.far(who)) yield 0.03;
        left = this.t - t0 < T * 0.7; // broken off before it could be read: once more
        g.talk.hush();
      }
      if (!again) this.mark(r.b.id, r.n);
    }
    g.talk.call(L, false);
    this.voice = null;
    r.skip = false;
  }

  // see above. before(): the last thing she does before the picture is cut open
  *film(L, before) {
    const g = this.g,
      r = this.now,
      v = this.reel;
    if (this.mute || !v || v.gone) return false;
    const { id, times, music } = v.what;
    for (let t = 0; !v.ready && !v.error && t < PATIENCE; t += 0.05) yield 0.05;
    if (!v.ready) return false;
    if (before) yield before();
    const cue = g.snd.want;
    let over = 0;
    g.film.play(
      id,
      {
        live: v,
        music,
        caps: times.map(([a, b], i) => [a, b, L[i][1].replaceAll('|', ''), L[i][0] === 'me' ? '' : 'warm']),
      },
      (skipped) => {
        over = 1;
        r.had = skipped ? L.length : Math.max(r.had, times.length);
        this.mark(r.b.id, r.had);
        g.mode = 'play';
        g.snd.music(cue);
        if (r.had >= L.length) g.ui.show(true);
        g.ui.fade(0, 900);
      },
    );
    while (!over) yield 0.02;
    return true;
  }

  // she stops and listens. each(i): what goes with a line, as above
  *talk(L, each) {
    const g = this.g,
      p = g.player,
      r = this.now,
      from = Math.min(L.length, Math.max(0, r.had - r.n)),
      n0 = r.n;
    r.n += L.length;
    if (from >= L.length || this.mute) return;
    while (this.voice || this.fight() || !p.ctl || !p.ground) yield 0.03;
    p.ctl = false;
    g.talk.call(L.slice(from), true);
    // the picture comes to rest on the two of them before the first word
    let at = g.talk.who((L.slice(from).find(([w]) => w !== 'me') || L[0])[0]).x;
    p.f = sign(at - p.x);
    g.cam.look = [(p.x + at) / 2, 0.85];
    g.cam.tz = 1.1;
    yield 0.55;
    if (each) for (let i = 0; i < from; i++) each(i, true);
    let last = -1;
    g.talk.start(L.slice(from));
    while (g.talk.on) {
      if (each && last !== g.talk.i) each(from + (last = g.talk.i), false);
      const q = g.talk.L[g.talk.i];
      if (q && q[0] !== 'me') at = g.talk.who(q[0]).x;
      p.f = sign(at - p.x);
      g.cam.look = [(p.x + at) / 2, 0.85];
      this.mark(r.b.id, n0 + from + g.talk.i);
      yield 0.03;
    }
    g.cam.look = null;
    g.cam.tz = 1;
    p.ctl = true;
  }
}
