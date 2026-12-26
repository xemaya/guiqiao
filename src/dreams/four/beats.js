// 蟪蛄春: the string in the summer pavilion and the old man it belongs to; the broken bridge, and the lamp on the far bank; what is said when the play is over.
import { clamp, damp, lerp, smooth } from '../../util.js';
import { M } from '../../batch.js';
import { Qin } from '../../people/qin.js';
import { Zhu } from '../../people/zhu.js';
import { Passer, Shower } from '../../people/passer.js';
import { Sleeper } from '../../murmur.js';
import { Bridge } from './bridge.js';
import { LAMP } from './lamp.js';
import { paintPart } from '../../drawings/parts.js';

const PILLAR = { x: 7617, p: 0.97, y: 96 }, // where the string is wound round a pillar of the pavilion
  WALL = 11160, // where he sits
  BRIDGE = [16500, 17200], // if level.js does not say
  EAVE = [17075, 252], // the far bank
  PALE = 0.16, // what the first pillar has cost her
  STROLL = 0.5; // how fast she goes while the lamp talks beside her
const SILVER = [1, 0.93, 0.74, 1];

// 断弦
class Thread {
  constructor(g, q) {
    this.g = g;
    this.q = q;
    this.t = 0;
    this.st = 'pillar'; // hers, his, or on its way: from and to are asked again at every step
    this.k = 0;
    this.x = q.x;
    this.y = q.y;
  }

  go(to, done) {
    this.st = 'air';
    this.k = 0;
    this.to = to;
    this.done = done;
    this.a = [this.x, this.y];
  }

  hers() {
    const p = this.g.player;
    return [p.x - p.f * 12, p.y + 74];
  }

  update(dt) {
    this.t += dt;
    if (this.st === 'pillar') {
      const { x, p, y } = this.q;
      this.x = x * p + this.g.cam.x * (1 - p);
      this.y = y;
    } else if (this.st === 'hers') [this.x, this.y] = this.hers();
    else if (this.st === 'air') {
      this.k = Math.min(1, this.k + dt / 0.75);
      const [x, y] = this.to(),
        u = smooth(0, 1, this.k);
      this.x = lerp(this.a[0], x, u);
      this.y = lerp(this.a[1], y, u) + Math.sin(u * Math.PI) * 70;
      if (this.k >= 1) {
        this.st = this.done;
        this.g.sfx('qin', { k: 8, v: 0.8 });
      }
    }
  }

  draw(b, x, hw) {
    if (this.st === 'his' || Math.abs(this.x - x) > hw + 100) return;
    const { t, x: X, y: Y } = this;
    if (this.st === 'pillar') {
      // wound round three times, and an end that hangs. A light runs down it now and then, so that one sees it from the road
      const o = { angle: Math.sin(t * 1.3) * 0.03, scale: 1.2 };
      paintPart(b, 'string.broken', X + 1.6, Y - 1.8, { ...o, solid: [0.02, 0.012, 0.01, 1], alpha: 0.7 });
      paintPart(b, 'string.broken', X, Y, { ...o, tint: [1.6, 1.5, 1.2, 1], e: 0.25 });
      const u = (t * 0.45) % 1.6;
      if (u < 1) b.glow(X + 5, Y + 14 - u * 86, 13, [1, 0.9, 0.6, 1], 1.3 * Math.sin(u * Math.PI));
      return;
    }
    const L = this.st === 'air' ? 46 : 30,
      f = this.g.player.f,
      pts = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      pts.push([X - f * u * L * 0.6 + Math.sin(t * 4 + u * 5) * 5 * u, Y - u * L + Math.cos(t * 3 + u * 6) * 3 * u]);
    }
    b.tube(pts, [1.2, 1.2, 1.1, 1, 0.9, 0.7, 0.4], SILVER, M.GLOW, 0.8, 0);
    if (this.st === 'air') b.glow(X, Y, 60, [1, 0.8, 0.45, 1], 0.6);
  }
}

export default (S) => {
  const { g, level: lv, words } = S,
    p = g.player,
    [A, B] = lv.bridge || BRIDGE,
    roof = [lv.end + 40, 392], // under the eaves of the stage, above everybody's head
    bridge = S.put(new Bridge(g, lv, [A, B])),
    string = S.put(new Thread(g, PILLAR)),
    qin = S.cast('qin', new Qin(g, { x: WALL, plays: true, ear: 4600 })),
    zhu = S.cast('zhu', new Zhu(g, { x: EAVE[0], y: EAVE[1], alpha: 0, here: 0 }));
  zhu.perch(...EAVE, true);
  // whom she passes, and what they say to themselves
  const { flower, rain, crew } = g.dream.words.aside;
  S.cast('flower', new Passer(g, 2090, { sheet: 'festival', like: 'street', names: { sleep: 'flower' }, f: -1 }));
  S.murmur(flower);
  S.put(new Shower(6980, 8060));
  S.cast('brolly', new Passer(g, 7395, { sheet: 'festival', like: 'street', names: { sleep: 'red' }, side: -1 }));
  S.cast(
    'friend',
    new Passer(g, 7520, { sheet: 'festival', like: 'street', names: { sleep: 'green' }, f: -1, side: 1 }),
  );
  S.murmur(rain);
  S.cast('crew', new Sleeper(g, 12330));
  S.murmur(crew);
  S.put({
    // where things stand when she comes in at this place
    enter(at) {
      const met = at.x > A - 60 || S.done('lamp');
      bridge.open();
      if (met) bridge.close(true);
      if (!met) {
        if ((S.heard('lamp') || 0) < LAMP.times.length) S.scene(LAMP, A);
        return;
      }
      if (at.x > lv.end - 400 || S.done('stage')) zhu.perch(...roof, true);
      else zhu.follow(true);
    },
    // whatever she was saying: when he begins she is up there
    update() {
      // no bridge yet: the wind off the water keeps her on this side
      if (!bridge.whole && p.x > A - 70 && p.x < B) {
        p.x = A - 70;
        p.vx = Math.min(p.vx, 0);
      }
      const b = g.bossFoe;
      if (b && !b.over && b.x > lv.end - 800 && !zhu.far) zhu.perch(...roof);
    },
    draw() {},
  });
  return [
    {
      id: 'string',
      at: PILLAR.x - 210,
      to: PILLAR.x + 260,
      *run() {
        g.fx.ring(string.x, string.y - 14, 70, [1, 0.8, 0.45, 1], 1.4, 0.4);
        string.go(() => string.hers(), 'hers');
        while (string.st === 'air') yield 0.02;
      },
      after() {
        if (string.st === 'pillar') string.st = 'hers';
      },
    },
    {
      id: 'qin',
      at: WALL - 520,
      to: WALL + 700,
      *run() {
        yield* S.talk(words.qin, () => (qin.plays = false));
        if (!S.mute) p.ctl = false;
        if (string.st !== 'his') {
          string.go(() => qin.at(30, 60), 'his');
          while (string.st === 'air') yield 0.02;
        }
        qin.whole = true;
        qin.plays = true;
        qin.again();
        g.fx.petals(qin.x, 70, 12, SILVER, 260, 0.6);
        yield S.mute ? 0 : 1.8;
        p.ctl = true;
        yield* S.talk(words.whole);
      },
      after() {
        string.st = 'his';
        qin.whole = qin.plays = true;
      },
    },
    {
      id: 'lamp',
      at: A - 380,
      to: B,
      *run() {
        const again = S.heard('lamp') > 0,
          told = S.heard('lamp') >= LAMP.times.length; // called away before the last words, after she had seen it all
        while (S.busy || !p.ground) yield 0.03;
        if (!S.mute) p.ctl = false; // nobody should run past this
        g.cam.look = [A + 40, 0.6]; // the water, and she in front of it
        if (!told) yield S.mute || again ? 0.1 : 1;
        // 满城灯亮, played live. She puts the sword away, and along that line the picture opens
        if (
          told ||
          (yield* S.film(words.lamp, () => {
            p.emptySheath();
            return 0.34;
          }))
        ) {
          bridge.close(true);
          zhu.here = zhu.want = 1;
          zhu.side = 0;
          zhu.come(B - 330, 34, true);
          zhu.alpha = 1;
          if (!told) {
            p.x = A - 90; // where she stood in it: at the edge
            p.vx = 0;
            p.f = 1;
            g.cam.cut(p.x);
          }
          g.cam.look = null;
          p.ctl = true;
          yield* S.talk(words.lamp);
          return;
        }
        // or, where it cannot be played, on the road itself: one small light, a long way off
        zhu.want = 0.6;
        zhu.here = 1;
        zhu.side = -1; // over the open water
        g.cam.look = [B - 60, 0.5];
        if (!again) yield S.mute ? 0 : 0.6;
        // she turns up the wick
        zhu.want = 1.25;
        g.sfx('lamp');
        yield 0.18;
        bridge.light(...zhu.lamp());
        g.sfx('perfect');
        g.sfx('lotus');
        g.shake(3);
        yield S.mute ? 0 : 0.9;
        zhu.want = 1;
        const n = words.lamp.length;
        g.cam.look = null;
        p.ctl = true;
        yield* S.talk(words.lamp, (i) => {
          bridge.want = Math.max(bridge.want, clamp((i + 1) / (n - 1)));
          // nearer with every word, so that the two of them are in one picture
          if (i === 1) zhu.come(B - 90, 110);
          if (i === 3) zhu.come(B - 330, 34);
        });
      },
      after(before) {
        if (before) return;
        bridge.close();
        g.cam.look = null;
        zhu.want = 1;
        zhu.side = 0;
        zhu.follow();
      },
    },
    {
      id: 'cross',
      at: A - 40,
      to: lv.end - 400,
      when: () => S.done('lamp') && !g.bossFoe,
      *run() {
        if (!S.mute) p.stroll = STROLL;
        yield* S.say(words.cross);
      },
      after() {
        p.stroll = 1;
      },
    },
    {
      id: 'stage',
      at: lv.end - 760,
      to: lv.end - 330,
      when: () => S.done('lamp') && !g.bossFoe,
      *run() {
        if (S.voice) S.voice.skip = true;
        yield* S.talk(words.stage);
      },
      after(before) {
        if (!before) zhu.perch(...roof);
      },
    },
    {
      id: 'home',
      on: 'over',
      *run(him) {
        g.exit = null;
        // down from the eaves, to her back
        zhu.side = him.x > p.x ? -1 : 1;
        zhu.come(p.x + 200 * zhu.side, 0);
        yield S.mute ? 0 : 2.2;
        yield* S.talk(words.home);
        zhu.pale = PALE;
        yield S.mute ? 0 : 0.8;
      },
      after(before) {
        zhu.pale = PALE;
        if (before) return;
        g.exit = { t: 0, x: lv.x1 - 150 };
        zhu.side = 0;
        zhu.follow();
      },
    },
  ];
};
