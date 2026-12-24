import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Cook } from '../../bosses/cook.js';
import { Stones } from '../../rules/stones.js';
import { Chop } from '../../foes/chop.js';
import { Hook } from '../../foes/hook.js';
import { Ward } from '../../foes/ward.js';

export default {
  id: 'ding',
  name: '庖丁',
  sub: '以无厚入有间',
  level,
  look,
  words,
  boss: Cook,
  foes: { chop: Chop, hook: Hook, ward: Ward },
  uses: [Stones],
  music: 'ding',
  cues: {
    ding: { src: 'ding', v: 0.62, key: 'Dm', bpm: 132.04, beat: 0.438 },
    cook: { src: 'cook', v: 0.68, key: 'Gm', bpm: 150, beat: 0.115 },
  },
  keeps: { red: 1, shadow: 1 }, // the red of her sash, and her thickness
};
