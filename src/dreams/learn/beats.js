// 序: under the great tree a man in white is beating a pot. The old letter by the bridge.
import { Yin } from '../../people/yin.js';
import { Sleeper } from '../../murmur.js';
import { Letter } from './letter.js';
import { TREE } from './place.js';

export default (S) => {
  const { g, level: lv, words } = S;
  S.cast('yin', new Yin(g, { x: TREE }));
  S.slip(0, lv.letter, 0, Letter);
  S.cast('armour', new Sleeper(g, 9140));
  S.murmur(g.dream.words.aside.armour);
  // whoever comes in later has the sword already. landing.js puts it back for her who has not
  S.put({ update() {}, draw() {}, enter: () => (g.scn.state.swordTaken = true) });
  return [
    {
      id: 'tree',
      at: TREE - 210,
      to: TREE + 160,
      *run() {
        yield* S.talk(words.tree);
      },
    },
  ];
};
