// 濠梁: a walk of stone in shallow water. The stele and the sword, the great tree, six lessons (lesson.js), three who are asleep, a bridge that has been mended,
// and the one who still guards it. How it looks is place.js.
import { Level, G, S } from '../../level.js';
import place, { O, SWORD, TREE, WATER } from './place.js';

export default function level() {
  const GAP = [560, 1190],
    PLANKS = [9560, 9960],
    END = 12350;
  const stone = (x0, x1) => G(x0, x1, 0, { hide: true });
  return new Level({
    mid: END / 2,
    water: WATER,
    deep: -190,
    haoliang: place({ gap: GAP, planks: PLANKS, end: END }),
    start: [TREE - 460, 0], // for whoever only wants the lessons again: before the tree
    x0: O - 730,
    x1: END + 700,
    end: END,
    // nobody stands between the beginning and the water: that is where she is spoken to, and where she learns to jump
    plats: [
      stone(O - 1000, GAP[0]),
      stone(GAP[1], PLANKS[0]),
      G(...PLANKS, 0, { t: 'wood', h: 24, bare: true }), // mended three times
      stone(PLANKS[1], END + 1300),
    ],
    lookAt: () => 0,
    opens: SWORD,
    letter: PLANKS[0] - 190,
    groups: [
      // three of them in a row, and none of them wakes: one sheath for all
      { at: 9000, foes: [S('spear', 9010, { f: 1 }), S('spear', 9140, { f: 1 }), S('spear', 9270, { f: 1 })] },
    ],
    mids: [{ k: 'ge', at: 10200, lock: [10040, 11380], x: 10960 }],
    writing: [
      { at: 2240, x: 2560 },
      { at: 5380, x: 5720 },
      { at: 7900, x: 8260 },
    ],
  });
}
