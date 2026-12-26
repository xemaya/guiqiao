import beats from './beats.js';
import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Sluice } from './sluice.js';
import { Bed } from './bed.js';
import { Fu } from '../../bosses/fu.js';
import { Han } from '../../foes/han.js';
import { Jiao } from '../../foes/jiao.js';
import { Nu } from '../../foes/nu.js';
import { Shi } from '../../foes/shi.js';
import { Zui } from '../../foes/zui.js';

export default {
  id: 'ze',
  chapter: 3,
  name: '涸辙泽',
  sub: '琉璃画舫',
  verse: '相濡以沫，|不如相忘于江湖',
  beats,
  level,
  look,
  words,
  boss: Fu,
  pillar: 3,
  foes: { han: Han, jiao: Jiao, nu: Nu, shi: Shi, zui: Zui },
  uses: [Bed, Sluice],
  music: 'ze',
  // borrowed until this road has music of its own
  cues: {
    ze: { src: 'lamp', v: 0.6, key: 'Am', bpm: 72, beat: 0 },
    fu: { src: 'kun', v: 0.68, key: 'Em', bpm: 124, beat: 0.005 },
  },
  keeps: { shadow: 1 },
};
