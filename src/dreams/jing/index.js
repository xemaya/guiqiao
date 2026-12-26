import beats from './beats.js';
import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Boards } from './boards.js';
import { Ying } from '../../bosses/ying.js';
import { Ci } from '../../foes/ci.js';
import { Deng } from '../../foes/deng.js';
import { Ti } from '../../foes/ti.js';

export default {
  id: 'jing',
  chapter: 4,
  name: '罔两城',
  sub: '水镜长街',
  verse: '曩子行，今子止；|曩子坐，今子起',
  beats,
  level,
  look,
  words,
  boss: Ying,
  pillar: 4,
  foes: { ti: Ti, ci: Ci, deng: Deng },
  uses: [Boards],
  music: 'jing',
  // borrowed until this city has music of its own
  cues: {
    jing: { src: 'four', v: 0.55, key: 'Am', bpm: 144.34, beat: 0.032 },
    ying: { src: 'paper', v: 0.68, key: 'Am', bpm: 132.01, beat: 0.076 },
  },
  keeps: { shadow: 1 },
};
