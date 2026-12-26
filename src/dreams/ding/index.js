import beats from './beats.js';
import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Cook } from '../../bosses/cook.js';
import { Stones } from '../../rules/stones.js';
import { Chop } from '../../foes/chop.js';
import { Hook } from '../../foes/hook.js';
import { Ward } from '../../foes/ward.js';
import { Jian } from '../../foes/jian.js';
import { Lu } from '../../foes/lu.js';

export default {
  id: 'ding',
  chapter: 2, // the heavy blow is learnt here (combat/tuning.js, skills)
  name: '无厚谷',
  sub: '白玉剑炉',
  verse: '彼节者有间，|而刀刃者无厚',
  beats,
  level,
  look,
  words,
  boss: Cook,
  pillar: 2,
  foes: { chop: Chop, hook: Hook, ward: Ward, jian: Jian, lu: Lu },
  uses: [Stones],
  music: 'ding',
  cues: {
    ding: { src: 'ding', v: 0.62, key: 'Dm', bpm: 132.04, beat: 0.438 },
    cook: { src: 'cook', v: 0.68, key: 'Gm', bpm: 150, beat: 0.115 },
  },
  keeps: { red: 1, shadow: 1 }, // the red of her sash, and her thickness
};
