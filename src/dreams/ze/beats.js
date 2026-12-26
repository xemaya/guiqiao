// 涸辙泽: boats in the sky; a small fish that asks for water; the sluice that must not be let go of; two old ones in the mud, and a tassel smoothed down; rain, and what the water shows.
import { Zhu } from '../../people/zhu.js';
import { Ling } from '../../people/fish.js';
import { playDetail } from '../../drawings/insert.js';
import { tassel } from '../../drawings/touch.js';
import { Passer } from '../../people/passer.js';
import { Sleeper } from '../../murmur.js';
import { Bed } from './bed.js';
import { Mirror, Old } from './folk.js';
import { Sluice } from './sluice.js';

const PALE = [0.3, 0.46], // what two pillars have cost her, and what the third does
  STROLL = 0.32,
  FISH = 1260, // where the small one waits
  OLD = 13180,
  GOLD = [1, 0.78, 0.4, 1],
  NEAR = 420, // so far from the break she stands before the sluice
  PATIENCE = 12, // seconds she may look at it before the key is written there; or she has run into the gate twice
  THROUGH = { k: [['K'], '穿过去'] };

export default (S) => {
  const { g, level: lv, words } = S,
    p = g.player,
    END = lv.end,
    POOL = END + 1280,
    gate = g.rule(Sluice),
    bed = g.rule(Bed),
    { count, rail, drunk } = g.dream.words.aside;
  // whom she passes
  S.cast('count', new Passer(g, 3420, { sheet: 'barge', like: 'folk', names: { sleep: 'fisher' }, side: -1, y: 3 }));
  S.cast(
    'tally',
    new Passer(g, 3510, { sheet: 'barge', like: 'folk', names: { sleep: 'reader' }, f: -1, side: 1, y: 3 }),
  );
  S.murmur(count, { near: 420 });
  S.cast(
    'lord',
    new Passer(g, 9660, { y: 300, sheet: 'barge', like: 'folk', names: { sleep: 'lord' }, f: -1, side: -1 }),
  );
  S.cast(
    'lady',
    new Passer(g, 9760, { y: 300, sheet: 'barge', like: 'folk', names: { sleep: 'lady' }, f: -1, side: 1 }),
  );
  S.murmur(rail, { near: 420 });
  S.cast('drunk', new Sleeper(g, 10040 + 96 * 4));
  S.murmur(drunk);
  const old = S.put(new Old(g, OLD)),
    pool = S.put(new Mirror(g, POOL)),
    zhu = S.cast('zhu', new Zhu(g, { pale: PALE[0] })),
    fish = S.cast('fish', new Ling(g, { x: FISH, y: 70, ring: [40, 20] }));
  pool.lamp = zhu;
  bed.pool = pool;
  bed.gate = gate;
  const walk = () => {
      zhu.side = 0;
      zhu.follow();
    },
    // under the lamp, and nowhere else: when the lamp is out nobody sees it either
    keep = () => {
      fish.lamp = zhu;
      fish.at = () => {
        const [x, y] = zhu.lamp();
        return [x, y - 26];
      };
      fish.ring = [46, 24];
    };
  S.put({
    enter(at) {
      zhu.follow(true);
      if (at.x > FISH) keep();
    },
    update() {},
    draw() {},
  });
  // Who stands before the gate and has not been through the break is told of the key. Whoever has been through knows it, and is not told again
  let stands = 0,
    knows = false;
  S.put({
    update(dt) {
      if (gate.seam || gate.wedged) knows = true;
      const here = !knows && g.mode === 'play' && !g.arena && Math.abs(p.x - gate.gap.x) < NEAR;
      if (here && !g.talk.on) stands += dt;
      if (here && (stands > PATIENCE || gate.bonks > 1)) g.hintNow = g.hintNow || THROUGH;
      else if (g.hintNow === THROUGH) g.hintNow = null;
    },
    draw() {},
  });
  return [
    {
      id: 'mouth',
      at: lv.start[0] + 10,
      to: 700,
      *run() {
        if (!S.mute) p.stroll = STROLL;
        yield S.mute ? 0 : 1.2;
        yield* S.say(words.mouth, (i, again) => {
          if (again || S.mute) return;
          g.cam.look = i === 0 || i === 2 ? [p.x + 260, 0.6, 330] : null;
        });
      },
      after(before) {
        p.stroll = 1;
        if (!before) g.cam.look = null;
      },
    },
    {
      id: 'fish',
      at: FISH - 190,
      to: FISH + 400,
      when: () => !g.arena && !S.busy,
      *run() {
        yield* S.talk(words.fish, (i) => {
          if (i !== 2) return;
          keep();
          g.sfx('drip');
        });
      },
      after(before) {
        keep();
        if (!before) walk();
      },
    },
    {
      id: 'sluice',
      at: gate.gap.x - 720,
      to: gate.gap.x + 100,
      when: () => !g.arena && !S.busy && !gate.seam && !gate.wedged,
      run: () => S.say(words.sluice),
      after(before) {
        if (!before) walk();
      },
    },
    // the sluice: what the lamp has to say when it comes down. The third time she says what there is to wait for, and once more if that was not heard
    ...[1, 2, 3].map((n) => ({ id: 'drop' + n, on: 'sluice:drop' + n, run: () => S.say(words['drop' + n]) })),
    { id: 'drop6', on: 'sluice:drop6', run: () => S.say(words.drop3) },
    {
      id: 'water',
      on: 'sluice:held',
      *run() {
        fish.joy = 5;
        yield* S.say(words.water);
      },
      after() {},
    },
    {
      id: 'old',
      at: OLD - 300,
      to: OLD + 200,
      when: () => !g.arena && !S.busy,
      *run() {
        if (S.mute) return void old.bite();
        p.ctl = false;
        p.vx = 0;
        zhu.come(p.x - 118, 30);
        g.cam.look = [OLD - 90, 0.85];
        g.cam.tz = 1.18;
        yield 2.6;
        old.bite();
        yield 1.8;
        p.ctl = true;
        yield* S.talk(words.old.slice(0, 1));
        p.ctl = false;
        // for once she has nothing to say
        yield 3.4;
        p.ctl = true;
        yield* S.talk(words.old.slice(1));
        // no answer. She puts out her hand and smooths the tassel of the lamp down
        p.ctl = false;
        zhu.come(p.x - 58, 26);
        yield 0.7;
        p.f = -1;
        g.cam.look = [p.x - 30, 1, 60];
        g.cam.tz = 1.5;
        zhu.want = 0.72;
        yield 0.8;
        p.rig.play('reach', [
          [0.5, 'guard', { x: 0 }, { x: 5 }],
          [2.2, 'guard', { x: 5 }, { x: 4 }],
        ]);
        g.sfx('silk');
        yield* playDetail(
          g,
          'insert_tassel',
          2.7,
          0.7,
          () => {
            zhu.want = 1.15;
            g.sfx('lamp');
            g.fx.ring(...zhu.lamp(), 60, GOLD, 0.8, 0.6);
          },
          tassel,
        );
        p.rig.stop();
        yield 0.4;
        zhu.want = 1;
      },
      after(before) {
        old.bite();
        if (before) return;
        p.ctl = true;
        g.cam.look = null;
        g.cam.tz = 1;
        walk();
      },
    },
    {
      id: 'home',
      on: 'over',
      *run() {
        g.exit = null;
        pool.open = 1;
        zhu.pale = PALE[1];
        if (S.mute) return;
        // she walks up to it by herself
        walk();
        g.hintNow = null;
        // she may have run past it while the fish king was still speaking
        const near = () => p.x > POOL - 250;
        for (let t = 0; !near() && t < 40; t += 0.1) yield 0.1;
        p.ctl = false;
        p.vx = 0;
        const d = p.x < POOL ? 1 : -1;
        p.f = d;
        zhu.come(p.x - d * 120, 26);
        g.cam.look = [Math.max(POOL, (POOL + p.x) / 2), 0.9, -79];
        g.cam.tz = 1.3;
        yield 1.4;
        for (let t = 0; t < 1.6; t += 0.03) {
          pool.show = Math.min(1, t / 1.4);
          yield 0.03;
        }
        yield 0.5;
        // two light, one heavy: in the water, and then on her own scabbard
        for (const who of [0, 1]) {
          for (const [w, v] of [
            [0.34, 0],
            [0.34, 0],
            [0.95, 1],
          ]) {
            if (!who) {
              pool.tap(v);
              g.sfx('pot', v ? 1 : 0.6);
            } else g.sfx('click', v);
            if (who) g.fx.ring(p.x - p.f * 24, p.y + 74, 14 + v * 12, [0.8, 0.95, 1, 1], 0.7, 0.25);
            yield w;
          }
          yield who ? 1.1 : 0.4;
        }
        pool.show = 0.2;
        p.ctl = true;
        yield* S.talk(words.pool);
      },
      after(before) {
        zhu.pale = PALE[1];
        pool.open = 1;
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
