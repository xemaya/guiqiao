import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Self } from '../../bosses/self.js';
import { Scribe } from './scribe.js';

export default {
  id: 'paper',
  name: '庄周',
  sub: '',
  level,
  look,
  words,
  boss: Self,
  hand: Scribe,
  music: 'paper',
  cues: { paper: { src: 'paper', v: 0.6 }, self: { src: 'paper', v: 0.7 } },
};
