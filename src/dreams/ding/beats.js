// 无厚谷: the lamp that is not the brightest here; the rows of jade; the dial, and the light on the river; 支离疏, who shows her the heavy blow; the old ox; a face that itches.
import { Zhu } from '../../people/zhu.js';
import { Li } from '../../people/li.js';
import { Jade, Rows } from '../../people/jade.js';
import { Passer } from '../../people/passer.js';
import { Sleeper } from '../../murmur.js';
import { Sun } from './sun.js';

const LI = 10474, // the mouth of the hollow tree
  ROWS = [5190, 6470],
  PALE = [0.16, 0.3], // what the first pillar has cost her, and what the second does
  STROLL = 0.32; // how fast she goes while the lamp talks beside her
const GOLD = [1, 0.78, 0.4, 1],
  WIND = [
    [0.92, 1, 0.96, 0.8],
    [1, 0.86, 0.6, 0.8],
  ];

export default (S) => {
  const { g, level: lv, words } = S,
    p = g.player,
    [A, B] = lv.river,
    END = lv.end,
    { queue, mason, half } = g.dream.words.aside;
  S.put(new Rows(g, ...ROWS));
  const sun = S.put(new Sun(g, lv));
  // whom she passes, and what they say to themselves
  for (const [i, x] of [540, 618, 694].entries())
    S.cast(
      ['wait', 'ahead', 'first'][i],
      new Passer(g, x, { sheet: 'carve', like: 'queue', names: { sleep: String(i) }, side: i ? 1 : -1 }),
    );
  S.murmur(queue, { near: 520 });
  S.cast('mason', new Sleeper(g, 14690));
  S.murmur(mason);
  S.cast('half', new Jade(g, END - 830, { rough: 1, f: 1, scale: 1.02, deep: 0.1 }));
  S.murmur(half, { near: 260 });
  // on both sides of the furnace. One of them will feel something
  for (const [i, x] of [400, 490, 670].entries())
    S.put(new Jade(g, END + x, { form: [0, 2, 3][i], f: i & 1 ? 1 : -1, deep: 0.5 }));
  const jade = S.cast('jade', new Jade(g, END + 580, { itch: true, deep: 0.3, scale: 0.96 })),
    li = S.cast('li', new Li(g, { x: LI, y: 2 })),
    zhu = S.cast('zhu', new Zhu(g, { pale: PALE[0] }));
  let over = false; // she and her lamp are up at the dial
  const walk = () => {
    zhu.side = 0;
    zhu.follow();
  };
  S.put({
    enter(at) {
      if (at.x > LI) g.combat.unlock('heavy');
      zhu.follow(true);
    },
    update() {
      // A dash or a sheathed strike can still carry her back out of range
      // while the scene waits for the bridge and she cannot move herself.
      const up = (S.byId.sun.st === 'on' && !p.ctl) || (p.x > A - 440 && p.x < B + 90),
        [x, y] = sun.hub;
      if (up !== over) {
        over = up;
        if (up) zhu.perch(x, y);
        else walk();
      }
      sun.lamp = up && Math.hypot(zhu.x - x, zhu.y - y) < 60;
      // and before its light lies on the water there is no way across
      if (!sun.whole && p.x > A - 40 && p.x < B) {
        p.x = A - 40;
        p.vx = Math.min(p.vx, 0);
      }
    },
    draw() {},
  });
  return [
    {
      id: 'gate',
      at: lv.start[0] + 10,
      to: 700,
      *run() {
        if (!S.mute) p.stroll = STROLL;
        yield S.mute ? 0 : 1.2;
        yield* S.say(words.gate);
      },
      after() {
        p.stroll = 1;
      },
    },
    {
      id: 'row',
      at: ROWS[0] - 60,
      to: ROWS[1],
      when: () => !g.arena,
      *run() {
        if (!S.mute) p.stroll = STROLL;
        yield* S.say(words.row, (i, again) => {
          if (again || S.mute) return;
          // the wind goes over all those faces, and nobody so much as blinks
          p.ctl = i !== 1;
          g.cam.look = i === 1 ? [p.x + 120, 0.7] : null;
          if (i !== 1) return;
          g.wind = 1;
          g.sfx('wind');
          for (let n = 0; n < 5; n++)
            g.after(n * 0.4, () => g.fx.petals(p.x - 620, 120 + (n % 3) * 60, 9, WIND, 760, 0.1));
        });
      },
      after(before) {
        if (before) return;
        p.stroll = 1;
        p.ctl = true;
        g.cam.look = null;
      },
    },
    {
      id: 'sun',
      at: A - 420,
      to: B,
      when: () => !S.busy,
      *run() {
        if (S.mute) return;
        p.ctl = false;
        g.cam.look = [(A + B) / 2 - 110, 0.7, 133];
        for (let t = 0; !sun.lamp && t < 6; t += 0.03) yield 0.03;
        g.sfx('lamp');
        yield 0.5;
        g.sfx('lotus');
        while (!sun.whole) yield 0.03;
        yield 0.7;
        g.cam.look = null;
        p.ctl = true;
        yield* S.say(words.sun);
      },
      after(before) {
        if (before) return;
        g.cam.look = null;
        p.ctl = true;
      },
    },
    {
      id: 'li',
      at: LI - 220,
      to: LI + 400,
      when: () => !g.arena && !S.busy,
      *run() {
        yield* S.talk(words.li, (i) => {
          if (i === 2 || i === 5) li.laugh();
          // he takes the sword, and turns it over
          if (i === 6 && li.pose !== 'hold') {
            li.pose = 'hold';
            p.emptySheath();
          }
        });
        li.pose = 'sit';
        if (S.mute) return;
        g.sfx('perfect');
        g.fx.ring(p.x, p.y + 80, 110, GOLD, 1.3, 0.5);
        g.popAt(p.x, p.y + 190, '重击', { size: 8, color: '#fff1cf', glow: '0 0 20px #a06a10', life: 1300 });
      },
      after(before) {
        li.pose = 'sit';
        g.combat.unlock('heavy');
      },
    },
    // at the empty shell
    { id: 'rash', on: 'husk:light', run: () => S.say(words.rash) },
    { id: 'crisp', on: 'husk:broken', run: () => (li.laugh(), S.say(words.crisp)) },
    {
      id: 'ox',
      on: 'mid:hai',
      *run() {
        yield S.mute ? 0 : 0.6;
        yield* S.talk(words.ox);
      },
      after(before) {
        if (!before) walk(); // she had come to look at it (bosses/hai.js)
      },
    },
    {
      id: 'home',
      on: 'over',
      *run() {
        g.exit = null;
        if (!S.mute) {
          p.ctl = false;
          yield 1;
          g.cam.look = [jade.x - 20, 1, 46]; // close: it is a small thing to see
          g.cam.tz = 1.5;
          yield 1.1;
        }
        jade.want = 1;
        g.sfx('qing', 5);
        yield S.mute ? 0 : 2.1;
        g.cam.tz = 1;
        p.ctl = true;
        yield* S.talk(words.itch, (i) => i && jade.touch());
        const d = jade.x > p.x ? -1 : 1;
        zhu.side = d;
        zhu.come(p.x + 210 * d, 0);
        yield S.mute ? 0 : 1.6;
        yield* S.talk(words.home);
        // a spark drifts by. She reaches for it, and one can see the light through her fingers
        if (!S.mute) g.fx.fly(zhu.x + zhu.f * 60, 150, { vy: 40, size: 12, life: 2.4, c: GOLD });
        zhu.pale = PALE[1];
        yield S.mute ? 0 : 1.2;
      },
      after(before) {
        jade.want = 1;
        zhu.pale = PALE[1];
        if (before) return;
        p.ctl = true;
        g.cam.look = null;
        g.cam.tz = 1;
        g.exit = { t: 0, x: lv.x1 - 150 };
        walk();
      },
    },
  ];
};
