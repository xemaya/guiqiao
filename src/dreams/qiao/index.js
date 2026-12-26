import beats from './beats.js';
import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Door } from './door.js';
import { Still } from './still.js';
import { Dun } from '../../bosses/dun.js';
import { Ji, She } from '../../foes/frost.js';
import { Gong } from '../../foes/gong.js';
import { Wei } from '../../foes/wei.js';

export default {
  id: 'qiao',
  chapter: 6,
  name: '七窍京',
  sub: '凝雪皇城',
  verse: '日凿一窍，|七日而浑沌死',
  beats,
  level,
  look,
  words,
  boss: Dun,
  pillar: 6,
  foes: { ji: Ji, she: She, wei: Wei, gong: Gong },
  uses: [Still, Door],
  // both borrowed until this city has music of its own: the lamp's air for a street where nothing moves, the stone hall's for whoever has nails in him
  music: 'qiao',
  cues: {
    qiao: { src: 'lamp', v: 0.5, key: 'Am', bpm: 72, beat: 0 },
    shuang: { src: 'actor', v: 0.62, key: 'D', bpm: 159.97, beat: 0.024 },
    dun: { src: 'ding', v: 0.62, key: 'Dm', bpm: 132.04, beat: 0.438 },
  },
  keeps: {},
};
