import beats from './beats.js';
import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Bridge } from './bridge.js';
import { Winds } from './winds.js';
import { Dragon } from '../../bosses/dragon.js';
import { Dove } from '../../foes/dove.js';
import { Gale } from '../../foes/gale.js';
import { Freed } from '../../foes/freed.js';
import { Xian } from '../../foes/xian.js';
import { Zhong } from '../../foes/zhong.js';

export default {
  id: 'kun',
  chapter: 5,
  name: '扶摇海',
  sub: '天穹母轴',
  verse: '风之积也不厚，|则其负大翼也无力',
  beats,
  level,
  look,
  words,
  boss: Dragon,
  pillar: 5,
  foes: { dove: Dove, gale: Gale, xian: Xian, zhong: Zhong },
  uses: [Winds, Bridge, Freed],
  music: 'kun',
  cues: {
    kun: { src: 'kun', v: 0.62, key: 'Em', bpm: 124, beat: 0.005 },
    dragon: { src: 'kun', v: 0.7, key: 'Em', bpm: 124, beat: 0.005 },
  },
  keeps: { blue: 1 },
};
