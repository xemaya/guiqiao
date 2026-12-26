// What people along the road say to themselves, over and over: 闲话. Nobody says it to her, nobody waits for it, and it can be missed.
// One has to come near. It grows faint as she goes, there is none of it while anybody fights or speaks to her, and nothing of it is kept in the save.
const REST = 3.4, // before they begin again
  GAP = 0.45,
  CALM = 0.7;

export class Murmur {
  // lines as in words.js: [who, words]; who is known by S.cast. near: from how far one hears it. when(): and only if this holds
  constructor(S, lines, { near = 420, when } = {}) {
    Object.assign(this, { S, lines, near, when, i: 0, wait: 0.5, e: null });
  }

  get heard() {
    const { S } = this,
      { g } = S,
      who = S.who[this.lines[this.i][0]];
    return (
      g.mode === 'play' &&
      !S.mute &&
      !S.voice &&
      !g.talk.on &&
      S.calm > CALM &&
      who &&
      !who.gone &&
      Math.abs(who.x - g.player.x) < this.near &&
      (!this.when || this.when())
    );
  }

  update(dt) {
    const talk = this.S.g.talk;
    if (!this.heard) {
      if (this.e) talk.drop(this.e);
      this.e = null;
      this.i = 0;
      this.wait = Math.max(this.wait, 0.5);
      return;
    }
    if ((this.wait -= dt) > 0) return;
    if (!this.e) {
      const [who, s] = this.lines[this.i];
      this.e = talk.low(who, s);
      this.wait = 1.6 + [...s].length * 0.17;
      return;
    }
    talk.drop(this.e);
    this.e = null;
    this.i = (this.i + 1) % this.lines.length;
    this.wait = this.i ? GAP : REST;
  }

  draw() {}
}

// somebody asleep on the road at x, who talks in his sleep, until he wakes or is cut
export class Sleeper {
  constructor(g, x) {
    Object.assign(this, { g, x, at: x, w: 34, top: '21vh', gone: true });
  }

  update() {
    const e = this.g.foes.find((q) => !q.lamp && !q.gone && q.awake === false && Math.abs(q.x - this.at) < 60);
    this.gone = !e;
    if (e) this.x = e.x;
  }

  draw() {}
}
