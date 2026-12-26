// The old man is always there. The others move in one by one, each after the dream they come from.
import { Yin } from '../../people/yin.js';
import { Qin } from '../../people/qin.js';
import { Zhu } from '../../people/zhu.js';
import { Li } from '../../people/li.js';
import { Ling } from '../../people/fish.js';
import { Shower } from '../../people/passer.js';
import { placeOf } from '../index.js';
import { PLACES } from './level.js';

export default (S) => {
  const { g, level: lv, words } = S,
    from = g.flow.from,
    past = placeOf(from) + 1; // how many pillars are down
  const go = () => {
    g.exit = { t: 0, x: lv.x1 - 170 };
  };
  // one thread less in the sky for every pillar
  S.put({ update() {}, draw() {}, enter: () => (g.scn.state.seals = 6 - past) });
  S.cast('yin', new Yin(g, { x: PLACES.yin }));
  if (past > 0) {
    S.cast('qin', new Qin(g, { x: PLACES.qin, whole: true, side: 1 }));
    S.cast('zhu', new Zhu(g, { x: PLACES.zhu, pale: [0.16, 0.3, 0.46, 0.66, 0.84][Math.min(past, 5) - 1] })); // she has the lamp, and waits to go on
  }
  if (past > 1) S.cast('li', new Li(g, { x: PLACES.li, f: 1, side: 1 })); // by the wall she comes in at: he was here before her
  if (past > 2) {
    // the old man's basin has somebody in it, and it rains: real rain
    const rain = new Shower(lv.x0 - 700, lv.x1 + 700);
    S.cast('fish', new Ling(g, { x: PLACES.yin + 62, y: 62, ring: [20, 9], size: 0.8, side: 1 }));
    S.put({ update: (dt) => rain.update(dt), draw() {}, front: (b, x, hw) => rain.front(b, x, hw) });
  }
  // and one thing more from each, for whoever walks up to them
  for (const q of g.dream.words.aside[from] || []) S.murmur([q], { near: 170, when: () => S.done(from) });
  // nothing left to say: she can walk on
  S.put({ update() {}, draw() {}, enter: () => words[from] || go() });
  return Object.keys(words).map((id) => ({
    id,
    at: id === from ? -400 : undefined,
    to: 400,
    *run() {
      yield 0.5;
      yield* S.talk(words[id]);
    },
    after() {
      if (id === from) go();
    },
  }));
};
