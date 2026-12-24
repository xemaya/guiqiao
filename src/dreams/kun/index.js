import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Dragon } from '../../bosses/dragon.js';

export default {
  id: 'kun',
  name: '鲲鹏',
  sub: '其翼若垂天之云',
  level,
  look,
  words,
  boss: Dragon,
  music: 'kun',
  cues: {
    kun: { src: 'kun', v: 0.62, key: 'Em', bpm: 124, beat: 0.005 },
    dragon: { src: 'kun', v: 0.7, key: 'Em', bpm: 124, beat: 0.005 },
  },
  keeps: { blue: 1 },
};
